import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const EXEMPT_HEX = new Set([
  // Non-tokenised neutral/special hexes not in the primary token set
]);

function collectInternalFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'landing') continue;
      collectInternalFiles(full, out);
    } else if (/\.jsx?$/.test(entry.name) && entry.name !== 'LandingView.jsx') {
      out.push(full);
    }
  }
  return out;
}

describe('Internal theme token hygiene', () => {
  it('uses CSS variables instead of raw core palette hex in Tailwind arbitrary classes', () => {
    const coreHexes = new Set([
      '#1D4E63', '#153B4B', '#EFF6F9', '#D8E8EF', '#0E2732',
      '#F6F7F8', '#FFFFFF', '#FAFCFD', '#E3E6EA', '#EEF0F3',
      '#12161C', '#5B6472', '#965700', '#FEF8EC', '#F5DDA9',
      '#255B40', '#F0F7F3', '#BCDBC9', '#922D27', '#FDF2F1', '#F4C4C1',
    ]);
    const files = collectInternalFiles(path.resolve('frontend'));
    const violations = [];

    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const matches = text.match(/\[#[0-9a-fA-F]{6}\]/g) || [];
      for (const m of matches) {
        const hex = m.slice(1, -1).toUpperCase();
        if (coreHexes.has(hex) && !EXEMPT_HEX.has(hex)) {
          violations.push(`${path.relative(process.cwd(), file)}: ${m}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
