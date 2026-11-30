import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  HOST: z.string().min(1).default('0.0.0.0'),
  DATABASE_URL: z.string().min(1).optional(),
});
export type Env = z.infer<typeof EnvSchema>;

/** Valida las variables de entorno al arrancar; falla rápido con un mensaje claro. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Configuración de entorno inválida: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
