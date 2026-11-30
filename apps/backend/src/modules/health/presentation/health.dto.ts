import { HealthSchema } from '@smartpos/contracts';
import { createZodDto } from 'nestjs-zod';

export class HealthDto extends createZodDto(HealthSchema) {}
