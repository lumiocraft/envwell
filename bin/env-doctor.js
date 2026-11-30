#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from '../src/parse.js';
import { lintEnvFile, compareWithExample, compareWithCode, summarize } from '../src/rules.js';
import { scanDirectory } from '../src/scan.js';

const HELP = `env-doctor - check .env files, the template and the code that reads them

Usage
  env-doctor [directory] [options]

With no arguments it looks in the current directory for .env and .env.example.

Options
  --env <path>          the file to check (default: .env)
  --example <path>      the template to compare against (default: .env.example)
  --no-code             skip scanning the source for the variables it reads
  --no-secrets          do not warn about values that look like real secrets
  --no-order            do not care about alphabetical order
  --json                print every finding as JSON
  --fail-on <level>     error (default), warning, note or never
  --quiet               only print the summary
  --version             print the version
  --help                print this text

Checks duplicate keys, lowercase keys, unquoted values with spaces, empty
values, secrets that look real, missing trailing newline, unordered keys,
keys in the template that are missing here, keys here that are not in the
template, variables the code reads that nothing defines, and variables that
nothing reads.

Exit codes
  0 nothing at or above the fail level
  1 findings at that level
  2 a file could not be read
`;

function main(argv) {
  const options = { json: false, failOn: 'error', quiet: false, code: true, checkSecrets: true, checkOrder: true };
  let dir = '.';
  let envPath = null;
  let examplePath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined) fail(`missing value for ${arg}`);
      return next;
    };
    switch (arg) {
      case '-h':
      case '--help':
        process.stdout.write(HELP);
        return 0;
      case '-v':
      case '--version': {
        const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
        process.stdout.write(`${pkg.version}\n`);
        return 0;
      }
      case '--env':
        envPath = value();
        break;
      case '--example':
        examplePath = value();
        break;
      case '--no-code':
        options.code = false;
        break;
      case '--no-secrets':
        options.checkSecrets = false;
        break;
      case '--no-order':
        options.checkOrder = false;
        break;
      case '--json':
        options.json = true;
        break;
      case '--no-color':
        // Output is plain text; accepted so scripts can pass it everywhere.
        break;
      case '--quiet':
        options.quiet = true;
        break;
      case '--fail-on': {
        const level = value();
        if (!['error', 'warning', 'note', 'never'].includes(level)) fail(`--fail-on needs error, warning, note or never, got "${level}"`);
        options.failOn = level;
        break;
      }
      default:
        if (arg.startsWith('-')) fail(`unknown option ${arg}`);
        dir = arg;
    }
  }

  const envFile = envPath ?? `${dir}/.env`;
  const exampleFile = examplePath ?? `${dir}/.env.example`;

  let envText;
  try {
    envText = readFileSync(envFile, 'utf8');
  } catch (error) {
    process.stderr.write(`env-doctor: cannot read ${envFile}: ${error.message}\n`);
    return 2;
  }

  const env = parseEnv(envText, envFile);
  const findings = lintEnvFile(env, options);

  if (existsSync(exampleFile)) {
    const example = parseEnv(readFileSync(exampleFile, 'utf8'), exampleFile);
    findings.push(...compareWithExample(example.entries, env.entries));
  } else {
    findings.push({ level: 'note', rule: 'no-template', line: null, message: `no ${exampleFile} to compare against` });
  }

  let scanned = 0;
  if (options.code) {
    const result = scanDirectory(dir);
    scanned = result.filesScanned;
    findings.push(...compareWithCode(result.used, env.entries));
  }

  const counts = summarize(findings);
  const exitCode =
    options.failOn === 'never'
      ? 0
      : counts.error > 0
        ? 1
        : options.failOn === 'warning' && counts.warning > 0
          ? 1
          : options.failOn === 'note' && (counts.warning > 0 || counts.note > 0)
            ? 1
            : 0;

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ envFile, exampleFile: existsSync(exampleFile) ? exampleFile : null, filesScanned: scanned, counts, exitCode, findings }, null, 2)}\n`);
    return exitCode;
  }

  const order = { error: 0, warning: 1, note: 2 };
  const sorted = [...findings].sort((a, b) => order[a.level] - order[b.level] || (a.line ?? Infinity) - (b.line ?? Infinity));
  const lines = ['env-doctor 0.1.0', '', `env      ${envFile}`];
  if (existsSync(exampleFile)) lines.push(`template ${exampleFile}`);
  if (options.code) lines.push(`code     ${scanned} source file${scanned === 1 ? '' : 's'} scanned`);

  if (sorted.length > 0 && !options.quiet) {
    lines.push('');
    for (const finding of sorted) {
      const where = finding.line ? `line ${String(finding.line).padStart(3)}` : '         ';
      lines.push(`  ${finding.level.padEnd(7)} ${where}  ${finding.rule}`);
      lines.push(`  ${' '.repeat(7)} ${' '.repeat(8)}  ${finding.message}`);
    }
  }

  lines.push('');
  const parts = [];
  if (counts.error) parts.push(`${counts.error} error${counts.error === 1 ? '' : 's'}`);
  if (counts.warning) parts.push(`${counts.warning} warning${counts.warning === 1 ? '' : 's'}`);
  if (counts.note) parts.push(`${counts.note} note${counts.note === 1 ? '' : 's'}`);
  lines.push(parts.length === 0 ? 'no findings' : parts.join(', '));

  process.stdout.write(`${lines.join('\n')}\n`);
  return exitCode;
}

function fail(message) {
  process.stderr.write(`env-doctor: ${message}\n\n${HELP}`);
  process.exit(64);
}

process.exitCode = main(process.argv.slice(2));
