/* global console */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('frontend');
const SKIP_FILES = new Set(['LandingView.jsx']);
const OVERLAY_FILE_RE = /(Modal|Drawer|Dialog)\.jsx$/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'landing') continue;
      walk(full, out);
    } else if (/\.jsx?$/.test(entry.name) && !SKIP_FILES.has(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

let radiusCount = 0;
let transitionCount = 0;

for (const file of walk(ROOT)) {
  let content = fs.readFileSync(file, 'utf8');
  const next1 = content.replace(/\btransition-all\b/g, () => {
    transitionCount += 1;
    return 'transition-[transform,opacity]';
  });
  let next2 = next1;
  if (!OVERLAY_FILE_RE.test(file)) {
    next2 = next1.replace(/\brounded-2xl\b/g, () => {
      radiusCount += 1;
      return 'rounded-xl';
    });
  }
  if (next2 !== content) {
    fs.writeFileSync(file, next2, 'utf8');
  }
}

console.log(`Replaced ${transitionCount} transition-all and ${radiusCount} non-overlay rounded-2xl.`);
