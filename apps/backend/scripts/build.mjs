// Empaqueta apps/backend en dist/main.js (CJS) con esbuild.
// - @smartpos/core y @smartpos/contracts (TS directo) se incluyen en el bundle.
// - El resto de dependencias queda externo (node_modules viaja en la imagen).
// - Los .ts pasan por swc para emitir decorator metadata (esbuild no lo soporta).
import { readFile } from 'node:fs/promises';
import { transform } from '@swc/core';
import { build, context } from 'esbuild';

const watch = process.argv.includes('--watch');

const swcPlugin = {
  name: 'swc-decorators',
  setup(b) {
    b.onLoad({ filter: /\.ts$/ }, async (args) => {
      const source = await readFile(args.path, 'utf8');
      const { code } = await transform(source, {
        filename: args.path,
        sourceMaps: 'inline',
        jsc: {
          target: 'es2023',
          parser: { syntax: 'typescript', decorators: true },
          transform: { legacyDecorator: true, decoratorMetadata: true },
          keepClassNames: true,
        },
      });
      return { contents: code, loader: 'js' };
    });
  },
};

const externalizeDeps = {
  name: 'externalize-deps',
  setup(b) {
    b.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.path.startsWith('@smartpos/') || /^[a-zA-Z]:|^\//.test(args.path)) return undefined;
      return { path: args.path, external: true };
    });
  },
};

const options = {
  entryPoints: ['src/main.ts'],
  outfile: 'dist/main.js',
  bundle: true,
  platform: 'node',
  target: 'node26',
  format: 'cjs',
  sourcemap: true,
  logLevel: 'info',
  plugins: [externalizeDeps, swcPlugin],
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
