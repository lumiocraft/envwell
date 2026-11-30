// Rules for .env files, plus the two checks that need the source code:
// variables read but never defined, and variables defined but never read.

import { keyMap } from './parse.js';

const SECRET_HINTS = /(SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY|CLIENT_SECRET|CREDENTIAL)/i;
const PLACEHOLDER = /^(|changeme|change_me|xxx+|todo|your[-_ ].*|placeholder|<.*>|\.\.\.)$/i;

export function lintEnvFile(parsed, options = {}) {
  const findings = [];
  const add = (level, rule, line, message) => findings.push({ level, rule, line, message });

  for (const problem of parsed.problems) add('error', problem.rule, problem.line, problem.message);

  const map = keyMap(parsed.entries);
  for (const [key, entries] of map) {
    if (entries.length > 1) {
      add('error', 'duplicate-key', entries[1].line, `${key} is defined ${entries.length} times; dotenv keeps the last one, the others are dead weight`);
    }
  }

  for (const entry of parsed.entries) {
    const { key, value, line } = entry;

    if (key === key.toLowerCase() && /[a-z]/.test(key)) {
      add('warning', 'lowercase-key', line, `${key} is lowercase; environment variables are case-sensitive and uppercase is the convention that avoids surprises`);
    }
    if (/\s/.test(key)) add('error', 'space-in-key', line, `the key "${key}" contains a space`);
    if (!entry.quoted && /\s/.test(value)) {
      add('warning', 'unquoted-value-with-spaces', line, `${key} has a value with spaces and no quotes; some loaders stop at the first space`);
    }
    if (value === '') add('note', 'empty-value', line, `${key} is defined but empty; anything reading it gets an empty string, not a default`);

    if (options.checkSecrets !== false && SECRET_HINTS.test(key) && !PLACEHOLDER.test(value) && value.length >= 8) {
      add('warning', 'possible-secret', line, `${key} looks like a real secret and this file is not a template; keep secrets out of the repo`);
    }
  }

  if (!parsed.trailingNewline) add('note', 'no-trailing-newline', null, 'the file does not end with a newline; some tools drop the last line');
  if (parsed.blankLines > 0) add('note', 'blank-lines', null, `${parsed.blankLines} blank line${parsed.blankLines === 1 ? '' : 's'} inside the file`);

  const keys = [...map.keys()];
  const sorted = [...keys].sort((a, b) => a.localeCompare(b));
  if (options.checkOrder !== false && keys.join('\n') !== sorted.join('\n')) {
    add('note', 'unordered-keys', null, 'keys are not in alphabetical order, which makes two .env files hard to compare by eye');
  }

  return findings;
}

export function compareWithExample(exampleEntries, envEntries) {
  const findings = [];
  const exampleKeys = new Set(exampleEntries.map((entry) => entry.key));
  const envKeys = new Set(envEntries.map((entry) => entry.key));

  for (const key of exampleKeys) {
    if (!envKeys.has(key)) {
      findings.push({
        level: 'error',
        rule: 'missing-from-env',
        line: null,
        message: `${key} is in the template but not in this .env, so the app will read undefined for it`,
      });
    }
  }
  for (const key of envKeys) {
    if (!exampleKeys.has(key)) {
      findings.push({
        level: 'note',
        rule: 'not-in-template',
        line: null,
        message: `${key} is set here but not in the template, so a fresh checkout will not know it exists`,
      });
    }
  }
  return findings;
}

export function compareWithCode(used, defined) {
  const findings = [];
  const definedKeys = new Set(defined.map((entry) => entry.key));

  for (const [name, files] of used) {
    if (definedKeys.has(name)) continue;
    const where = [...files].slice(0, 2).join(', ');
    findings.push({
      level: 'error',
      rule: 'used-but-never-defined',
      line: null,
      message: `${name} is read in ${where}${files.size > 2 ? ` and ${files.size - 2} more` : ''} but is not defined in any env file, so it is always undefined`,
    });
  }

  const usedNames = new Set(used.keys());
  for (const entry of defined) {
    if (usedNames.has(entry.key)) continue;
    findings.push({
      level: 'note',
      rule: 'defined-but-never-used',
      line: entry.line,
      message: `${entry.key} is defined but no source file reads it`,
    });
  }

  return findings;
}

export function summarize(findings) {
  const counts = { error: 0, warning: 0, note: 0 };
  for (const finding of findings) counts[finding.level] += 1;
  return counts;
}
