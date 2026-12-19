/* global console, process */
import fs from 'node:fs';

const css = fs.readFileSync('frontend/index.css', 'utf8');

function extractTokens(block) {
  const tokens = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens[`--${m[1]}`] = m[2].toUpperCase();
  }
  return tokens;
}

const rootMatch = css.match(/:root\s*\{([\s\S]*?)\n\}/);
const darkMatch = css.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);
if (!rootMatch || !darkMatch) {
  console.error('Could not parse :root or :root[data-theme="dark"] in frontend/index.css');
  process.exit(1);
}

const lightTokens = extractTokens(rootMatch[1]);
const darkTokens = { ...lightTokens, ...extractTokens(darkMatch[1]) };

function relLuminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relLuminance(fgHex);
  const l2 = relLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const PAIRS = [
  { label: 'Body ink on canvas', fg: '--ink', bg: '--canvas', min: 4.5 },
  { label: 'Body ink on surface', fg: '--ink', bg: '--surface', min: 4.5 },
  { label: 'Muted ink on canvas', fg: '--ink-muted', bg: '--canvas', min: 4.5 },
  { label: 'Muted ink on surface', fg: '--ink-muted', bg: '--surface', min: 4.5 },
  { label: 'Chrome ink on chrome', fg: '--chrome-ink', bg: '--chrome', min: 4.5 },
  { label: 'Chrome muted on chrome', fg: '--chrome-muted', bg: '--chrome', min: 4.5 },
  { label: 'White on primary CTA', fg: '#FFFFFF', bg: '--primary', min: 4.5 },
  { label: 'Active nav ink on chrome-active', fg: '--chrome-active-ink', bg: '--chrome-active', min: 4.5 },
  { label: 'Info text on primary-subtle', fg: '--info-text', bg: '--primary-subtle', min: 4.5 },
  { label: 'Warning on warning-bg', fg: '--warning', bg: '--warning-bg', min: 4.5 },
  { label: 'Success on success-bg', fg: '--success', bg: '--success-bg', min: 4.5 },
  { label: 'Danger on danger-bg', fg: '--danger', bg: '--danger-bg', min: 4.5 },
];

let failed = 0;
for (const [name, tokens] of [['LIGHT (Beige)', lightTokens], ['DARK (Charcoal)', darkTokens]]) {
  console.log(`\n=== ${name} ===`);
  for (const p of PAIRS) {
    const fg = p.fg.startsWith('#') ? p.fg : tokens[p.fg];
    const bg = p.bg.startsWith('#') ? p.bg : tokens[p.bg];
    const ratio = contrastRatio(fg, bg);
    const pass = ratio >= p.min;
    if (!pass) failed += 1;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${p.label}: ${ratio.toFixed(2)}:1 (${fg} on ${bg}, min ${p.min}:1)`);
  }
}

if (failed > 0) {
  process.exit(1);
}
