/* global console, process, setTimeout, window, document, requestAnimationFrame */
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FPS = 30;
const DURATION_S = 24; // 720 frames @ 30fps (3s per scene, cleanly under 12MB with GOP=6)
const TOTAL_FRAMES = FPS * DURATION_S;
const OUT_DIR = path.resolve('public/landing');
const TMP_ROOT = path.join(os.tmpdir(), 'clientdesk-story-render');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_ROOT, { recursive: true });

function findFfmpeg() {
  const candidates = [
    'ffmpeg',
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Links/ffmpeg.exe'),
  ];
  for (const c of candidates) {
    try {
      execFileSync(c, ['-version'], { stdio: 'ignore' });
      return c;
    } catch {
      // try next
    }
  }
  const wingetPkgs = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages');
  if (fs.existsSync(wingetPkgs)) {
    for (const dir of fs.readdirSync(wingetPkgs)) {
      if (dir.startsWith('Gyan.FFmpeg')) {
        const found = [];
        const walk = (d) => {
          for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const full = path.join(d, e.name);
            if (e.isDirectory()) walk(full);
            else if (e.name.toLowerCase() === 'ffmpeg.exe') found.push(full);
          }
        };
        walk(path.join(wingetPkgs, dir));
        if (found[0]) return found[0];
      }
    }
  }
  throw new Error('ffmpeg not found in PATH or WinGet packages');
}

const ffmpeg = findFfmpeg();
console.log('Using ffmpeg:', ffmpeg);

// Start Vite preview on port 4175
const server = spawn('npx', ['vite', 'preview', '--port', '4175'], {
  stdio: 'ignore',
  shell: true,
});

await new Promise((r) => setTimeout(r, 2500));

const browser = await chromium.launch({ headless: true });

try {
  for (const theme of ['light', 'dark']) {
    const frameDir = path.join(TMP_ROOT, theme);
    fs.rmSync(frameDir, { recursive: true, force: true });
    fs.mkdirSync(frameDir, { recursive: true });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.route('**/api/**', (r) =>
      r.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
    );

    await page.goto(`http://localhost:4175/?render=1&theme=${theme}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForFunction(() => typeof window.__setStoryP === 'function');
    await page.evaluate(() => document.fonts.ready);

    console.log(`Rendering ${TOTAL_FRAMES} frames for theme=${theme}...`);
    for (let i = 0; i < TOTAL_FRAMES; i += 1) {
      const p = i / (TOTAL_FRAMES - 1);
      await page.evaluate(
        (val) =>
          new Promise((resolve) => {
            window.__setStoryP(val);
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          }),
        p
      );
      const framePath = path.join(frameDir, `f_${String(i).padStart(4, '0')}.png`);
      await page.screenshot({ path: framePath });
    }

    // Export 1 WebP poster per scene (8 scenes) from the rendered frames
    for (let s = 0; s < 8; s += 1) {
      const frameIdx = Math.min(
        TOTAL_FRAMES - 1,
        Math.round(((s + (s === 0 ? 0 : 0.8)) / 8) * (TOTAL_FRAMES - 1))
      );
      const srcPng = path.join(frameDir, `f_${String(frameIdx).padStart(4, '0')}.png`);
      const outWebp = path.join(OUT_DIR, `poster-${theme}-${s}.webp`);
      execFileSync(ffmpeg, [
        '-y',
        '-i',
        srcPng,
        '-vf',
        'scale=1280:-2:flags=lanczos',
        '-quality',
        '82',
        outWebp,
      ], { stdio: 'ignore' });
    }

    // Encode H.264 MP4 (small GOP=6 for instant backward scrubbing)
    const mp4Path = path.join(OUT_DIR, `story-${theme}.mp4`);
    execFileSync(
      ffmpeg,
      [
        '-y',
        '-framerate',
        String(FPS),
        '-i',
        path.join(frameDir, 'f_%04d.png'),
        '-vf',
        'scale=1920:-2:flags=lanczos',
        '-c:v',
        'libx264',
        '-profile:v',
        'high',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '22',
        '-tune',
        'animation',
        '-g',
        '6',
        '-keyint_min',
        '6',
        '-sc_threshold',
        '0',
        '-movflags',
        '+faststart',
        '-an',
        mp4Path,
      ],
      { stdio: 'ignore' }
    );

    // Encode VP9 WebM with GOP=6
    const webmPath = path.join(OUT_DIR, `story-${theme}.webm`);
    execFileSync(
      ffmpeg,
      [
        '-y',
        '-framerate',
        String(FPS),
        '-i',
        path.join(frameDir, 'f_%04d.png'),
        '-vf',
        'scale=1280:-2:flags=lanczos',
        '-c:v',
        'libvpx-vp9',
        '-crf',
        '32',
        '-b:v',
        '0',
        '-g',
        '6',
        '-an',
        webmPath,
      ],
      { stdio: 'ignore' }
    );

    const mp4Size = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(2);
    const webmSize = (fs.statSync(webmPath).size / (1024 * 1024)).toFixed(2);
    console.log(`Encoded ${theme}: MP4=${mp4Size} MB, WebM=${webmSize} MB`);

    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
