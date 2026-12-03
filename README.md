# envwell

Check a `.env` file against its template and against the code that actually reads it.

Every project has three sources of truth about configuration and they drift apart: the `.env` on your machine, the `.env.example` in the repo, and the `process.env.X` calls scattered through the source. `envwell` reads all three and tells you where they disagree, before a deploy does.

![envwell checking a small app: two template keys missing, two variables read but never defined, secrets and quoting problems](docs/terminal.png)

That is a real run over `examples/app/` in this repo, a small app with a `.env`, a `.env.example` and two source files.

## Start here

1. Install it:

   ```sh
   npm install -g github:lumiocraft/envwell
   ```

2. Run it in a project that has a `.env` and a `.env.example`:

   ```sh
   envwell
   ```

3. It reports the keys that disagree across the file, the template and the code that reads them. Pass a path to check another directory.

## How it works, step by step

**1. The problem.** Three files that should agree and do not: the `.env` has a lowercase `api_key` and a real-looking Stripe key, the template promises `REDIS_URL` and `FEATURE_FLAGS` that the `.env` never sets, and the code reads `STRIPE_WEBHOOK_SECRET` that is defined nowhere.

![The .env, the template and the code that reads them](docs/1-problem.png)

**2. Run it as a CI gate.** `envwell . --fail-on error` finds the 4 errors and exits with code 1, so the pipeline stops before a deploy does.

![envwell as a CI gate, exit code 1](docs/2-ci-gate.png)

**3. The result.** After the keys are added, quoted and sorted, the same command reports no errors and exits 0. What is left are advisory warnings and notes.

![After the fix: 0 errors, exit code 0](docs/3-result.png)

## What it finds

**Between `.env` and `.env.example`**

- `missing-from-env`: a key the template promises that this file does not set, so the app reads `undefined`
- `not-in-template`: a key set locally that a fresh checkout will never know about

**Between `.env` and the code**

- `used-but-never-defined`: `process.env.STRIPE_WEBHOOK_SECRET` read in the source and defined in no env file, so it is always undefined. It also understands `process.env['X']`, `import.meta.env.X`, and Python's `os.environ` / `os.getenv`
- `defined-but-never-used`: a key nothing reads, which is usually a leftover or a typo

**Inside the `.env` itself**

- `duplicate-key`: defined twice; the last one silently wins
- `lowercase-key`: `api_key` instead of `API_KEY`
- `unquoted-value-with-spaces`: `SMTP_FROM=Acme Support <s@example.com>` loses everything after the first space in some loaders
- `possible-secret`: a value that looks like a real key, token or password sitting in a file that is not a template
- `empty-value`, `unclosed-quote`, `not-a-pair`, `no-trailing-newline`, `blank-lines`, `unordered-keys`

## Install

```sh
npm install -g github:lumiocraft/envwell
npx github:lumiocraft/envwell .
```

Node 18 or newer. No dependencies.

## Use

```sh
envwell                          # .env and .env.example in the current directory
envwell path/to/app              # a project
envwell --env .env.local         # another file
envwell --no-code                # skip the source scan
envwell --fail-on warning        # CI gate
envwell --json
```

| Option | Meaning |
| --- | --- |
| `--env <path>` | the file to check (default `.env`) |
| `--example <path>` | the template to compare against (default `.env.example`) |
| `--no-code` | skip scanning source files |
| `--no-secrets` | do not warn about values that look like real secrets |
| `--no-order` | do not care about alphabetical order |
| `--fail-on <level>` | `error` (default), `warning`, `note` or `never` |
| `--json` | every finding as JSON |
| `--quiet` | only the summary line |

Exit codes: `0` nothing at or above the fail level, `1` findings at that level, `2` the env file could not be read, `64` bad usage.

## In CI

```yaml
- run: npx github:lumiocraft/envwell . --fail-on error
```

The source scan reads `.js`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.jsx` and `.py`, skipping `node_modules`, `.git`, `dist`, `build`, `venv` and similar directories.

## What it does not do

- It does not load your `.env` into the process or validate values (types, URLs, ports). It checks structure and agreement, not content.
- The source scan is a pattern match, not a parser: a variable name built at runtime (`process.env[prefix + name]`) cannot be seen.
- `possible-secret` is a heuristic on the key name and value shape. It will miss a real secret under a dull name, and it is not a substitute for secret scanning in git history.

Compared with [dotenv-linter](https://github.com/dotenv-linter/dotenv-linter) (2,118 stars), which lints one `.env` file well, this adds the two comparisons that catch the failures people actually hit: a template key that never made it into the deployed env, and a variable the code reads that nothing defines.

## Development

```sh
git clone https://github.com/lumiocraft/envwell
cd envwell
npm test
```

20 tests: the parser (quotes, exports, comments, line numbers, problems), every rule, both comparisons, and the CLI (exit codes, `--json`, `--no-code`, missing files).

MIT licensed.

---

Made by Lumiocraft - https://github.com/lumiocraft
