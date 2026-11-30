// Parse a .env file the way dotenv does, keeping line numbers and raw text.

export function parseEnv(text, file = '.env') {
  const entries = [];
  const problems = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed.startsWith('#')) return;

    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const match = withoutExport.match(/^([^=]+?)\s*=\s*(.*)$/);
    if (!match) {
      problems.push({ line, rule: 'not-a-pair', message: `"${trimmed}" is not a KEY=value pair` });
      return;
    }

    const key = match[1].trim();
    let value = match[2];
    let quoted = false;
    if ((value.startsWith('"') && value.endsWith('"') && value.length > 1) || (value.startsWith("'") && value.endsWith("'") && value.length > 1)) {
      quoted = true;
      value = value.slice(1, -1);
    } else if (value.startsWith('"') || value.startsWith("'")) {
      problems.push({ line, rule: 'unclosed-quote', message: `${key} starts with a quote but does not end with one` });
    }

    entries.push({ key, value, quoted, line, file, raw: trimmed });
  });

  // split() leaves an empty final element when the file ends with a newline;
  // that is the trailing newline, not a blank line inside the file.
  const counted = text.endsWith('\n') ? lines.slice(0, -1) : lines;
  return { entries, problems, trailingNewline: text.endsWith('\n'), blankLines: counted.filter((line) => line.trim() === '').length };
}

export function keyMap(entries) {
  const map = new Map();
  for (const entry of entries) {
    if (!map.has(entry.key)) map.set(entry.key, []);
    map.get(entry.key).push(entry);
  }
  return map;
}
