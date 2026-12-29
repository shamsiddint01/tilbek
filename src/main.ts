import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import configureSwagger from './core/configs/swagger.config';
import { baselineSecurityHeaders, securityHeaders, serveSites } from './core/online/sites';

async function bootstrap() {
  const isProduction = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  app.disable('x-powered-by');

  // How many proxies stand in front of the server. Without it, every visitor
  // seems to have the proxy's address and they share one sign-in limit.
  const proxies = Number(process.env.TRUST_PROXY || 0);
  if (!Number.isInteger(proxies) || proxies < 0) {
    throw new Error('TRUST_PROXY must be a whole number, for example 1.');
  }
  app.set('trust proxy', proxies);

  // Online, the sites and the API share one address, so no other site needs access.
  const origins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (origins.length > 0) {
    app.enableCors({ origin: origins });
  } else if (!isProduction) {
    app.enableCors({ origin: '*' });
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Safe on every response, whether or not the sites are served from here.
  app.use(baselineSecurityHeaders);

  if (process.env.SERVE_SITES === 'true') {
    app.use(securityHeaders);
    serveSites(app, {
      learnerRoot: 'frontend/dist',
      staffSites: [
        { root: 'admin-frontend/dist', host: process.env.ADMIN_HOST },
        { root: 'superadmin-frontend/dist', host: process.env.SUPERADMIN_HOST },
      ],
    });
  }

  if (!isProduction) await configureSwagger(app);
  // This computer only, unless HOST says otherwise (for example 0.0.0.0 on a server).
  await app.listen(Number(process.env.PORT) || 8888, process.env.HOST || '127.0.0.1');
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
