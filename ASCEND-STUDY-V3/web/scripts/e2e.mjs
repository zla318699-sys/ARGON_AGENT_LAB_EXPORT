/**
 * `npm run e2e -- [playwright args]`: runs ../scripts/e2e_stack.py with the project's virtualenv.
 * That script creates a throwaway test database, starts the API and the built app, then runs Playwright.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const python = resolve(root, '.venv', 'bin', 'python');
if (!existsSync(python)) {
  console.error('[e2e] .venv is missing. Create it as docs/TESTING.md describes, then run again.');
  process.exit(2);
}
const result = spawnSync(python, [resolve(root, 'scripts', 'e2e_stack.py'), ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
