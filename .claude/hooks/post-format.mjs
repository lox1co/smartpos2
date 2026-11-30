// PostToolUse(Edit|Write|MultiEdit): formatea el archivo editado con Biome. Nunca bloquea.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const file = input.tool_input?.file_path;
  if (file && /\.(ts|tsx|js|jsx|mjs|cjs|json|jsonc)$/.test(file) && !file.includes('node_modules')) {
    execSync(`pnpm exec biome format --write "${file}"`, { cwd: input.cwd || process.cwd(), stdio: 'ignore', timeout: 20000 });
  }
} catch { /* sin Biome instalado todavía o archivo no formateable: ignorar */ }
process.exit(0);
