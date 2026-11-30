import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv } from '../src/parse.js';
import { lintEnvFile, compareWithExample, compareWithCode, summarize } from '../src/rules.js';

const rulesOf = (text, options = {}) => lintEnvFile(parseEnv(text), options).map((finding) => finding.rule);

test('duplicate keys are an error', () => {
  assert.ok(rulesOf('A=1\nA=2\n').includes('duplicate-key'));
});

test('a lowercase key is a warning', () => {
  assert.ok(rulesOf('api_key=x\n').includes('lowercase-key'));
  assert.ok(!rulesOf('API_KEY=x\n').includes('lowercase-key'));
});

test('an unquoted value with spaces is a warning', () => {
  assert.ok(rulesOf('MAIL=two words\n').includes('unquoted-value-with-spaces'));
  assert.ok(!rulesOf('MAIL="two words"\n').includes('unquoted-value-with-spaces'));
});

test('a value that looks like a real secret is a warning, a placeholder is not', () => {
  assert.ok(rulesOf('STRIPE_SECRET=sk_live_1234567890\n').includes('possible-secret'));
  assert.ok(!rulesOf('STRIPE_SECRET=changeme\n').includes('possible-secret'));
  assert.ok(!rulesOf('STRIPE_SECRET=sk_live_1234567890\n', { checkSecrets: false }).includes('possible-secret'));
});

test('empty values, missing trailing newline and unordered keys are notes', () => {
  const rules = rulesOf('B=1\nA=');
  assert.ok(rules.includes('empty-value'));
  assert.ok(rules.includes('no-trailing-newline'));
  assert.ok(rules.includes('unordered-keys'));
});

test('the template comparison finds missing and extra keys', () => {
  const example = parseEnv('A=1\nB=2\n').entries;
  const env = parseEnv('A=1\nC=3\n').entries;
  const findings = compareWithExample(example, env);
  assert.ok(findings.some((f) => f.rule === 'missing-from-env' && f.message.startsWith('B')));
  assert.ok(findings.some((f) => f.rule === 'not-in-template' && f.message.startsWith('C')));
});

test('the code comparison finds undefined and unused variables', () => {
  const used = new Map([['A', new Set(['src/a.js'])], ['MISSING', new Set(['src/b.js'])]]);
  const defined = parseEnv('A=1\nUNUSED=2\n').entries;
  const findings = compareWithCode(used, defined);
  assert.ok(findings.some((f) => f.rule === 'used-but-never-defined' && f.message.startsWith('MISSING')));
  assert.ok(findings.some((f) => f.rule === 'defined-but-never-used' && f.message.startsWith('UNUSED')));
});

test('summarize counts by level', () => {
  const counts = summarize([{ level: 'error' }, { level: 'warning' }, { level: 'warning' }, { level: 'note' }]);
  assert.deepEqual(counts, { error: 1, warning: 2, note: 1 });
});
