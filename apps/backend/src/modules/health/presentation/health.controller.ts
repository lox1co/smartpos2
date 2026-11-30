import { Controller, Get, Inject } from '@nestjs/common';
import type { Health } from '@smartpos/contracts';
import { GetHealth } from '../application/get-health';

@Controller('health')
export class HealthController {
  constructor(@Inject(GetHealth) private readonly getHealth: GetHealth) {}

  @Get()
  check(): Health {
    return this.getHealth.execute();
  }
}
