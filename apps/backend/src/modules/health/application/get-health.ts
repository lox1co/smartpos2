import type { Health } from '@smartpos/contracts';

export class GetHealth {
  execute(): Health {
    return { status: 'ok' };
  }
}
