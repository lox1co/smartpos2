// Dev: reconstruye con esbuild --watch y reinicia node al cambiar dist/main.js.
import { spawn } from 'node:child_process';

const build = spawn(process.execPath, ['scripts/build.mjs', '--watch'], { stdio: 'inherit' });
const app = spawn(process.execPath, ['--watch', '--enable-source-maps', 'dist/main.js'], {
  stdio: 'inherit',
});
const stop = () => {
  build.kill();
  app.kill();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
build.on('exit', stop);
