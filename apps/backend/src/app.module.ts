import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ZodValidationPipe } from 'nestjs-zod';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [HealthModule],
  // Validación Zod global (DTOs de nestjs-zod). Auth/guards globales llegan en la Fase 2.
  providers: [{ provide: APP_PIPE, useClass: ZodValidationPipe }],
})
export class AppModule {}
