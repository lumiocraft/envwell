# Changelog

## 0.1.0

First release.

- Lint a `.env` file: duplicate keys, lowercase keys, unquoted values with spaces, empty values, possible secrets, quoting and pairing mistakes, trailing newline, blank lines, key order.
- Compare against `.env.example`: keys the template has that this file lacks, and keys here that the template does not know.
- Scan the source for the variables it reads (`process.env`, `import.meta.env`, `os.environ`, `os.getenv`) and report variables read but never defined and variables defined but never read.
- `--json`, `--fail-on error|warning|note|never`, `--no-code`, `--no-secrets`, `--no-order`, `--quiet`.
