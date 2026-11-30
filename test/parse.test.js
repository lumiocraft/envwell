import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv, keyMap } from '../src/parse.js';

test('parses keys, values and comments', () => {
  const parsed = parseEnv('# comment\nA=1\nB = two\n\nexport C=3\n');
  assert.deepEqual(parsed.entries.map((entry) => [entry.key, entry.value]), [['A', '1'], ['B', 'two'], ['C', '3']]);
  assert.equal(parsed.entries[1].line, 3);
});

test('strips paired quotes and keeps the value intact', () => {
  const parsed = parseEnv('A="hello world"\nB=\'single\'\n');
  assert.equal(parsed.entries[0].value, 'hello world');
  assert.equal(parsed.entries[0].quoted, true);
  assert.equal(parsed.entries[1].value, 'single');
});

test('keeps an unquoted value with spaces as-is but marks it unquoted', () => {
  const parsed = parseEnv('MAIL=Lumio Support <s@example.com>\n');
  assert.equal(parsed.entries[0].value, 'Lumio Support <s@example.com>');
  assert.equal(parsed.entries[0].quoted, false);
});

test('reports a line that is not a pair', () => {
  const parsed = parseEnv('JUSTAWORD\nA=1\n');
  assert.equal(parsed.problems.length, 1);
  assert.equal(parsed.problems[0].rule, 'not-a-pair');
  assert.equal(parsed.problems[0].line, 1);
});

test('reports an unclosed quote', () => {
  const parsed = parseEnv('A="unclosed\n');
  assert.equal(parsed.problems[0].rule, 'unclosed-quote');
});

test('records the trailing newline and blank lines', () => {
  assert.equal(parseEnv('A=1\n').trailingNewline, true);
  assert.equal(parseEnv('A=1').trailingNewline, false);
  assert.equal(parseEnv('A=1\n\nB=2\n').blankLines, 1);
});

test('keyMap groups duplicates in order', () => {
  const map = keyMap(parseEnv('A=1\nB=2\nA=3\n').entries);
  assert.equal(map.get('A').length, 2);
  assert.equal(map.get('A')[1].line, 3);
});
