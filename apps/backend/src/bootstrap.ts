import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

/** Configuración común a producción y a los tests e2e. */
export function configureApp(app: INestApplication): void {
  app.use(helmet());
  app.enableShutdownHooks();
}
