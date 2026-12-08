import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  AppLoggerModule,
  AuthModule,
  createValidationPipe,
  GlobalExceptionFilter,
  HealthModule,
  JwtAuthGuard,
  RateLimitModule,
  ResponseEnvelopeInterceptor,
  RolesGuard,
  TimeoutInterceptor,
} from '@netverse/nest-kit';
import { ConfigModule } from './config/config.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';

@Module({
  imports: [ConfigModule, PrismaModule, AppLoggerModule, AuthModule, RateLimitModule, HealthModule],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_GUARD, useExisting: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_PIPE, useFactory: createValidationPipe },
  ],
})
export class AppModule {}
