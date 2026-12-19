/* global console */
import fs from 'node:fs';
import path from 'node:path';

const HEX_TO_VAR = {
  '#1D4E63': 'var(--primary)',
  '#153B4B': 'var(--primary-hover)',
  '#EFF6F9': 'var(--primary-subtle)',
  '#D8E8EF': 'var(--primary-border)',
  '#AFD3E1': 'var(--primary-200)',
  '#7CB8CF': 'var(--primary-300)',
  '#479AB9': 'var(--primary-400)',
  '#2E7593': 'var(--primary-500)',
  '#225F78': 'var(--primary-600)',
  '#0E2732': 'var(--primary-900)',
  '#F6F7F8': 'var(--canvas)',
  '#FFFFFF': 'var(--surface)',
  '#FAFCFD': 'var(--surface-tint)',
  '#E3E6EA': 'var(--border)',
  '#EEF0F3': 'var(--border-subtle)',
  '#12161C': 'var(--ink)',
  '#5B6472': 'var(--ink-muted)',
  '#965700': 'var(--warning)',
  '#FEF8EC': 'var(--warning-bg)',
  '#F5DDA9': 'var(--warning-border)',
  '#255B40': 'var(--success)',
  '#F0F7F3': 'var(--success-bg)',
  '#BCDBC9': 'var(--success-border)',
  '#922D27': 'var(--danger)',
  '#FDF2F1': 'var(--danger-bg)',
  '#F4C4C1': 'var(--danger-border)',
};

const ROOT = path.resolve('frontend');
const SKIP_FILES = new Set(['LandingView.jsx']);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'landing') continue;
      walk(full, out);
    } else if (/\.(jsx?|css)$/.test(entry.name) && !SKIP_FILES.has(entry.name)) {
      if (entry.name === 'index.css') continue;
      out.push(full);
    }
  }
  return out;
}

const files = walk(ROOT);
let totalReplacements = 0;
let touchedFiles = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let fileReplacements = 0;

  // Replace Tailwind arbitrary hex values: [#1D4E63] -> [var(--primary)]
  content = content.replace(/\[(#[0-9a-fA-F]{6})\]/g, (match, hex) => {
    const varName = HEX_TO_VAR[hex.toUpperCase()];
    if (!varName) return match;
    fileReplacements += 1;
    return `[${varName}]`;
  });

  // Replace CSS/SVG attribute hex values: stroke="#1D4E63" / fill="#FFFFFF"
  content = content.replace(/(stroke|fill)="(#[0-9a-fA-F]{6})"/g, (match, attr, hex) => {
    const varName = HEX_TO_VAR[hex.toUpperCase()];
    if (!varName) return match;
    fileReplacements += 1;
    return `${attr}="${varName}"`;
  });

  if (fileReplacements > 0) {
    fs.writeFileSync(file, content, 'utf8');
    totalReplacements += fileReplacements;
    touchedFiles += 1;
  }
}

console.log(`Tokenised ${totalReplacements} occurrences across ${touchedFiles} files.`);
