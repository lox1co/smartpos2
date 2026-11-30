import { Module } from '@nestjs/common';
import { GetHealth } from './application/get-health';
import { HealthController } from './presentation/health.controller';

// Composición del módulo: aquí (y solo aquí) se enlazan puertos con adaptadores.
@Module({
  controllers: [HealthController],
  providers: [{ provide: GetHealth, useFactory: () => new GetHealth() }],
})
export class HealthModule {}
