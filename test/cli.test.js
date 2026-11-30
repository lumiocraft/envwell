import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BIN = new URL('../bin/env-doctor.js', import.meta.url).pathname;
const run = (args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });

function project() {
  const dir = mkdtempSync(join(tmpdir(), 'envdoctor-'));
  mkdirSync(join(dir, 'src'));
  return dir;
}

test('a clean project exits 0', () => {
  const dir = project();
  writeFileSync(join(dir, '.env'), 'DATABASE_URL=postgres://localhost/app\nPORT=3000\n');
  writeFileSync(join(dir, '.env.example'), 'DATABASE_URL=\nPORT=\n');
  writeFileSync(join(dir, 'src', 'app.js'), 'const p = process.env.PORT; const d = process.env.DATABASE_URL;\n');
  const result = run([dir, '--no-color']);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /no findings/);
  rmSync(dir, { recursive: true, force: true });
});

test('a missing template key and an undefined variable both fail the run', () => {
  const dir = project();
  writeFileSync(join(dir, '.env'), 'PORT=3000\n');
  writeFileSync(join(dir, '.env.example'), 'PORT=\nREDIS_URL=\n');
  writeFileSync(join(dir, 'src', 'app.js'), 'const r = process.env.SECRET_THING;\n');
  const result = run([dir, '--no-color']);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /missing-from-env/);
  assert.match(result.stdout, /used-but-never-defined/);
  rmSync(dir, { recursive: true, force: true });
});

test('--json carries the counts and findings', () => {
  const dir = project();
  writeFileSync(join(dir, '.env'), 'api_key=abcdef123456\n');
  writeFileSync(join(dir, '.env.example'), '');
  const result = run([dir, '--json']);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.counts.warning >= 1, true);
  assert.ok(payload.findings.some((finding) => finding.rule === 'lowercase-key'));
  rmSync(dir, { recursive: true, force: true });
});

test('--no-code skips the source scan', () => {
  const dir = project();
  writeFileSync(join(dir, '.env'), 'PORT=3000\n');
  writeFileSync(join(dir, '.env.example'), 'PORT=\n');
  writeFileSync(join(dir, 'src', 'app.js'), 'const x = process.env.NEVER_DEFINED;\n');
  assert.equal(run([dir, '--no-color']).status, 1);
  const skipped = run([dir, '--no-color', '--no-code']);
  assert.equal(skipped.status, 0);
  assert.ok(!skipped.stdout.includes('used-but-never-defined'));
  rmSync(dir, { recursive: true, force: true });
});

test('a missing env file exits 2, bad usage exits 64', () => {
  assert.equal(run(['/nope/missing-dir', '--no-color']).status, 2);
  assert.equal(run(['--fail-on', 'sometimes']).status, 64);
  assert.equal(run(['--help']).status, 0);
});
