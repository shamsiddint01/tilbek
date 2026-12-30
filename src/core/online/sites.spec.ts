import { NestFactory } from '@nestjs/core';
import { Controller, Get, Module } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { baselineSecurityHeaders, securityHeaders, serveSites, siteHandler } from './sites';

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return { pong: true };
  }
}

@Module({ controllers: [PingController] })
class PingModule {}

describe('serveSites', () => {
  let folder: string;
  let app: NestExpressApplication;

  function buildSite(name: string) {
    const root = join(folder, name);
    mkdirSync(join(root, 'assets'), { recursive: true });
    writeFileSync(join(root, 'index.html'), `<title>${name}</title>`);
    writeFileSync(join(root, 'assets', 'app-1a2b.js'), '1');
    return root;
  }

  async function start(adminHost?: string, superadminHost?: string) {
    app = await NestFactory.create<NestExpressApplication>(PingModule, { logger: false });
    app.setGlobalPrefix('api');
    app.use(securityHeaders);
    serveSites(app, {
      learnerRoot: join(folder, 'learner'),
      staffSites: [
        { root: join(folder, 'admin'), host: adminHost },
        { root: join(folder, 'superadmin'), host: superadminHost },
      ],
    });
    await app.init();
    return request(app.getHttpServer());
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'sites-'));
    buildSite('learner');
    buildSite('admin');
    buildSite('superadmin');
  });

  afterEach(async () => {
    await app?.close();
    rmSync(folder, { recursive: true, force: true });
  });

  it('sends the baseline security headers on the API, without the page policy', async () => {
    const app = await NestFactory.create<NestExpressApplication>(PingModule, { logger: false });
    app.setGlobalPrefix('api');
    app.use(baselineSecurityHeaders);
    await app.init();
    const response = await request(app.getHttpServer()).get('/api/ping').expect(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['strict-transport-security']).toContain('max-age=');
    expect(response.headers['content-security-policy']).toBeUndefined();
    await app.close();
  });

  it('answers any page address with the learner site and leaves the API alone', async () => {
    const http = await start();
    const page = await http.get('/games/friends?code=ABCDE').expect(200);
    expect(page.text).toContain('learner');
    expect(page.headers['cache-control']).toBe('no-cache');
    expect(page.headers['content-security-policy']).toContain("default-src 'self'");
    await http.get('/api/ping').expect(200, { pong: true });
    await http.get('/api/nothing').expect(404);
  });

  it('keeps built files for a year and never answers a missing one with a page', async () => {
    const http = await start();
    const file = await http.get('/assets/app-1a2b.js').expect(200);
    expect(file.headers['cache-control']).toContain('immutable');
    const missing = await http.get('/assets/old.js').expect(404);
    expect(missing.text).not.toContain('learner');
  });

  it('serves the admin site only on its own host name', async () => {
    const http = await start('Admin.example.com');
    const admin = await http.get('/users').set('Host', 'admin.example.com').expect(200);
    expect(admin.text).toContain('admin');
    expect(admin.headers['x-robots-tag']).toContain('noindex');
    const learner = await http.get('/users').set('Host', 'example.com').expect(200);
    expect(learner.text).toContain('learner');
  });

  it('lets only the learner site use the microphone', async () => {
    const http = await start('admin.example.com');
    const learner = await http.get('/practice/speaking').expect(200);
    expect(learner.headers['permissions-policy']).toContain('microphone=(self)');
    const admin = await http.get('/').set('Host', 'admin.example.com').expect(200);
    expect(admin.headers['permissions-policy']).toContain('microphone=()');
    const api = await http.get('/api/ping').expect(200);
    expect(api.headers['permissions-policy']).toContain('microphone=()');
  });

  it('gives the superadmin site its own host name', async () => {
    const http = await start('admin.example.com', 'super.example.com');
    const superadmin = await http.get('/settings').set('Host', 'super.example.com').expect(200);
    expect(superadmin.text).toContain('<title>superadmin</title>');
    expect(superadmin.headers['x-robots-tag']).toContain('noindex');
    const admin = await http.get('/').set('Host', 'admin.example.com').expect(200);
    expect(admin.text).toContain('<title>admin</title>');
  });

  it('does not put the admin site online when it has no host name', async () => {
    const http = await start();
    const page = await http.get('/').set('Host', 'admin.example.com').expect(200);
    expect(page.text).toContain('learner');
  });

  it('refuses to start without a built website', () => {
    expect(() => siteHandler(join(folder, 'nothing'))).toThrow('not built');
  });
});
