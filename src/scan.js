// Find the environment variable names the code actually reads.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'venv', '.venv', '__pycache__', 'coverage']);

const PATTERNS = [
  /process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g,
  /process\.env\[['"]([A-Za-z_][A-Za-z0-9_]*)['"]\]/g,
  /import\.meta\.env\.([A-Za-z_][A-Za-z0-9_]*)/g,
  /os\.environ\.get\(\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g,
  /os\.environ\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\]/g,
  /os\.getenv\(\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g,
];

export function scanDirectory(root, options = {}) {
  const found = new Map();
  const limit = options.limit ?? 5000;
  let scanned = 0;

  function visit(path) {
    if (scanned >= limit) return;
    let stats;
    try {
      stats = statSync(path);
    } catch {
      return;
    }
    if (stats.isDirectory()) {
      const name = path.split('/').pop();
      if (SKIP_DIRS.has(name)) return;
      for (const child of readdirSync(path)) visit(join(path, child));
      return;
    }
    if (!CODE_EXTENSIONS.has(extname(path))) return;
    scanned += 1;
    let text;
    try {
      text = readFileSync(path, 'utf8');
    } catch {
      return;
    }
    for (const pattern of PATTERNS) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const name = match[1];
        if (!found.has(name)) found.set(name, new Set());
        found.get(name).add(path);
      }
    }
  }

  visit(root);
  return { used: found, filesScanned: scanned };
}
