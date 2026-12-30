import express, { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';

const contentSecurityPolicy = [
  "default-src 'self'",
  // Profile pictures may be links to other websites; cards are saved as blobs.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const learnerPermissions = 'camera=(), microphone=(self), geolocation=()';

/**
 * Headers that are safe on every response, the API included. They do not depend
 * on serving the sites, so they stay on however the server is started.
 */
export function baselineSecurityHeaders(_: Request, response: Response, next: NextFunction) {
  response.set({
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=15552000',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  });
  next();
}

/** The baseline headers plus the page policy; used when the HTML sites are served. */
export function securityHeaders(request: Request, response: Response, next: NextFunction) {
  response.set('Content-Security-Policy', contentSecurityPolicy);
  baselineSecurityHeaders(request, response, next);
}

/** Serves one built website; every page address gets index.html. */
export function siteHandler(root: string) {
  const indexFile = join(root, 'index.html');
  if (!existsSync(indexFile)) {
    throw new Error(`The website is not built: ${indexFile} is missing.`);
  }
  const router = express.Router();
  router.use(
    '/assets',
    // Vite puts a hash in these names, so a new version gets a new address.
    express.static(join(root, 'assets'), {
      immutable: true,
      maxAge: '1y',
      index: false,
      fallthrough: false,
    }),
  );
  router.use(express.static(root, { index: false, maxAge: '1h' }));
  router.use((request, response, next) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return next();
    response.set('Cache-Control', 'no-cache');
    response.sendFile(indexFile);
  });
  return router;
}

export interface SiteOptions {
  learnerRoot: string;
  /** Sites for staff. Each answers only on its own host name; without one it is not online. */
  staffSites: { root: string; host?: string }[];
}

export function serveSites(app: NestExpressApplication, options: SiteOptions) {
  const learner = siteHandler(resolve(options.learnerRoot));
  const staff = new Map<string, express.Router>();
  for (const { root, host } of options.staffSites) {
    const name = host?.trim().toLowerCase();
    if (!name) continue;
    if (staff.has(name)) throw new Error(`Two sites use the same host name: ${name}`);
    staff.set(name, siteHandler(resolve(root)));
  }

  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.path === '/api' || request.path.startsWith('/api/')) return next();
    const staffSite = staff.get(request.hostname?.toLowerCase());
    if (staffSite) {
      response.set('X-Robots-Tag', 'noindex, nofollow');
      return staffSite(request, response, next);
    }
    // The speaking practice needs the microphone. The staff sites do not.
    response.set('Permissions-Policy', learnerPermissions);
    return learner(request, response, next);
  });
}
