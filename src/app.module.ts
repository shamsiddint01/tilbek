import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import typeormConfig from './core/configs/typeorm.config';
import { AuthModule } from './features/auth/auth.module';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { DatabaseErrorFilter } from './core/database/database-error';
import { AuthorizationGuard } from './core/guards/authorization.guard';
import { JwtModule } from '@nestjs/jwt';
import { jwtConfig } from './core/configs/jwt.config';
import { AuthenticationGuard } from './core/guards/authentication.guard';
import { RequestLimitGuard } from './core/guards/request-limit.guard';
import { CacheModule } from '@nestjs/cache-manager';
import { LanguageModule } from './features/language/language.module';
import { DictionaryModule } from './features/dictionary/dictionary.module';
import { LearningModule } from './features/learning/learning.module';
import { GameModule } from './features/game/game.module';
import { AdminModule } from './features/admin/admin.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { HealthController } from './core/online/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: typeormConfig,
    }),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: jwtConfig,
    }),
    CacheModule.register({
      isGlobal: true,
      // Access rights are cached; a change made outside the server counts within this time.
      ttl: 60_000,
    }),
    // Its guard is used only for sign-in and sign-up; RequestLimitGuard covers every route.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
    AdminModule,
    AuthModule,
    LanguageModule,
    DictionaryModule,
    LearningModule,
    GameModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: DatabaseErrorFilter },
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    // After the sign-in check, so people behind one address are counted apart.
    { provide: APP_GUARD, useClass: RequestLimitGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
  ],
})
export class AppModule {}
