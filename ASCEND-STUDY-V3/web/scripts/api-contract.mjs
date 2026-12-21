// Regenerates the API contract from the backend and the typed client schema from it.
//   npm run api:contract            -> writes src/api/openapi.json and src/api/schema.d.ts
//   npm run api:contract -- --check -> fails if either file is stale (used by CI)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const api = join(web, '..', 'api');
const venv = join(web, '..', '.venv');
const python =
  [join(venv, 'bin', 'python'), join(venv, 'Scripts', 'python.exe')].find(existsSync) ?? 'python';
const check = process.argv.includes('--check');

function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(python, ['-m', 'ascend_api.contract', ...(check ? ['--check'] : [])], api);
const schema = join(web, 'src', 'api', 'schema.d.ts');
const before = existsSync(schema) ? readFileSync(schema, 'utf8') : '';
run('npx', ['openapi-typescript', 'src/api/openapi.json', '-o', 'src/api/schema.d.ts'], web);
if (check && readFileSync(schema, 'utf8') !== before) {
  console.error('src/api/schema.d.ts was stale: commit the regenerated file');
  process.exit(1);
}
