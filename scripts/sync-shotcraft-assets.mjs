#!/usr/bin/env node
/**
 * Sync Apache-2.0 textures, verified Mixkit Free License BGM/SFX, and dynamic
 * motion clips from a local video-shotcraft repository into gitignored public/.
 *
 * Usage:
 *   node scripts/sync-shotcraft-assets.mjs [--source /path/to/video-shotcraft] [--skip-clips]
 */
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

function parseArgs(argv) {
  let source = process.env.VIDEO_SHOTCRAFT_DIR || '/Volumes/Data/Github/video-shotcraft';
  let skipClips = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--source' && argv[i + 1]) source = argv[++i];
    else if (argv[i] === '--skip-clips') skipClips = true;
  }
  return { source: resolve(source), skipClips };
}

function sha256(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function ensureDir(dir) {
  mkdirSync(dir, { recursive: true });
}

function copyTracked(src, dst, license, category, manifest) {
  if (!existsSync(src)) {
    throw new Error(`Missing source asset: ${src}`);
  }
  ensureDir(dirname(dst));
  copyFileSync(src, dst);
  manifest.push({
    target: dst.slice(root.length + 1),
    source: src,
    category,
    license,
    bytes: statSync(dst).size,
    sha256: sha256(dst),
  });
}

function runFfmpeg(args) {
  const res = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${res.status}): ${args.join(' ')}`);
  }
}

function convertAnimatedWebpToMp4(srcWebp, dstMp4, fps = 18) {
  ensureDir(dirname(dstMp4));
  // Decode animated WebP reliably via Python PIL and pipe raw RGB frames to ffmpeg.
  const pyCode = `
import sys, subprocess
from PIL import Image, ImageSequence

src, dst, fps = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src)
w, h = im.size
# Ensure even dimensions for yuv420p H.264
ew = w + (w % 2)
eh = h + (h % 2)
proc = subprocess.Popen([
    'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{ew}x{eh}', '-r', str(fps), '-i', '-',
    '-vf', 'fps=30,scale=960:540:flags=lanczos:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2:color=#101015',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', '-an', dst
], stdin=subprocess.PIPE)
try:
    for frame in ImageSequence.Iterator(im):
        rgb = frame.convert('RGB')
        if (ew, eh) != (w, h):
            padded = Image.new('RGB', (ew, eh), (16, 16, 21))
            padded.paste(rgb, (0, 0))
            rgb = padded
        proc.stdin.write(rgb.tobytes())
finally:
    if proc.stdin:
        proc.stdin.close()
code = proc.wait()
if code != 0:
    sys.exit(code)
`;
  execFileSync('python3', ['-c', pyCode, srcWebp, dstMp4, String(fps)], { stdio: 'inherit' });
}

function convertGifToHdMp4(srcGif, dstMp4) {
  ensureDir(dirname(dstMp4));
  runFfmpeg([
    '-i', srcGif,
    '-vf', 'fps=30,scale=1920:1080:flags=lanczos:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=#0b0c10',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', '-an',
    dstMp4,
  ]);
}

function buildScaledImage(srcImg, dstImg, width, height, padColor = '#121218') {
  ensureDir(dirname(dstImg));
  runFfmpeg([
    '-i', srcImg,
    '-vf', `scale=${width}:${height}:flags=lanczos:force_original_aspect_ratio=increase,crop=${width}:${height}`,
    '-frames:v', '1',
    dstImg,
  ]);
}

function main() {
  const { source, skipClips } = parseArgs(process.argv.slice(2));
  if (!existsSync(source)) {
    throw new Error(`video-shotcraft directory not found: ${source}`);
  }
  const texturesDir = join(source, 'demos', '_textures');
  const manifest = [];

  // 1. Restore exact missing Apache-2.0 textures for OrenCut Shotcraft scenes 39, 40, 43, 44, 48
  const cardFiles = Array.from({ length: 10 }, (_, i) => `card${i + 1}.png`);
  for (const file of ['projects-empty.png', ...cardFiles]) {
    copyTracked(
      join(texturesDir, file),
      join(root, 'public', 'shotcraft-39', file),
      'Apache-2.0 (video-shotcraft)',
      'scene-39-texture',
      manifest,
    );
  }
  for (const file of ['projects-full.png', 'card4-hires.png', ...cardFiles]) {
    copyTracked(
      join(texturesDir, file),
      join(root, 'public', 'shotcraft-40', file),
      'Apache-2.0 (video-shotcraft)',
      'scene-40-texture',
      manifest,
    );
  }
  copyTracked(
    join(source, 'assets', 'brand', 'logo-mark.svg'),
    join(root, 'public', 'shotcraft-43', 'logo-mark.svg'),
    'Apache-2.0 (video-shotcraft)',
    'scene-43-brand',
    manifest,
  );
  copyTracked(
    join(texturesDir, 'detail-full.png'),
    join(root, 'public', 'shotcraft-44', 'detail-full.png'),
    'Apache-2.0 (video-shotcraft)',
    'scene-44-texture',
    manifest,
  );
  for (const file of ['projects-full.png', 'card4.png', 'card4-hires.png']) {
    copyTracked(
      join(texturesDir, file),
      join(root, 'public', 'shotcraft-48', file),
      'Apache-2.0 (video-shotcraft)',
      'scene-48-texture',
      manifest,
    );
  }

  // 2. Restore clean local demo fallbacks for scenes 42 (example-props), 50 (Motion50Editable), 51 (default photo)
  const fromPng = join(root, 'public', 'from.png');
  const toPng = join(root, 'public', 'to.png');
  buildScaledImage(join(texturesDir, 'projects-empty.png'), fromPng, 1920, 1080);
  buildScaledImage(join(texturesDir, 'projects-full.png'), toPng, 1920, 1080);
  manifest.push(
    { target: 'public/from.png', source: join(texturesDir, 'projects-empty.png'), category: 'scene-42-demo', license: 'Apache-2.0 (video-shotcraft)', bytes: statSync(fromPng).size, sha256: sha256(fromPng) },
    { target: 'public/to.png', source: join(texturesDir, 'projects-full.png'), category: 'scene-42-demo', license: 'Apache-2.0 (video-shotcraft)', bytes: statSync(toPng).size, sha256: sha256(toPng) },
  );

  const hostStage = join(root, 'public', 'data-wall-50', 'host-stage.png');
  if (!existsSync(hostStage)) {
    buildScaledImage(join(texturesDir, 'wbr-full.png'), hostStage, 1920, 1080);
    manifest.push({ target: 'public/data-wall-50/host-stage.png', source: join(texturesDir, 'wbr-full.png'), category: 'scene-50-fallback', license: 'Apache-2.0 (video-shotcraft)', bytes: statSync(hostStage).size, sha256: sha256(hostStage) });
  }

  const compareDemo = join(root, 'public', 'talkcraft-51', 'p-1043.jpg');
  if (!existsSync(compareDemo)) {
    const ogImg = join(source, 'gallery', 'og-image.jpg');
    buildScaledImage(existsSync(ogImg) ? ogImg : join(texturesDir, 'projects-full.png'), compareDemo, 1920, 1080);
    manifest.push({ target: 'public/talkcraft-51/p-1043.jpg', source: existsSync(ogImg) ? ogImg : join(texturesDir, 'projects-full.png'), category: 'scene-51-fallback', license: 'Apache-2.0 (video-shotcraft)', bytes: statSync(compareDemo).size, sha256: sha256(compareDemo) });
  }

  // 3. Copy ONLY verified Mixkit Free License BGM and SFX tracks
  const verifiedBgm = [
    ['cat-walk.mp3', 'Mixkit Stock Music Free License · Cat Walk by Arulo (~129 BPM)'],
    ['house-vibez.mp3', 'Mixkit Stock Music Free License · House Vibez by Lily J (~123 BPM)'],
    ['tonight-hiphop.mp3', 'Mixkit Stock Music Free License · Tonight by Michael Ramir C. (~103 BPM)'],
    ['g-eazy-nba-type.mp3', 'Mixkit Stock Music Free License · G Eazy NBA type by Arulo (~86 BPM)'],
  ];
  for (const [file, license] of verifiedBgm) {
    copyTracked(
      join(source, 'assets', 'audio', 'bgm', file),
      join(root, 'public', 'auto-edit', 'audio', 'bgm', file),
      license,
      'auto-edit-bgm',
      manifest,
    );
  }

  const verifiedSfx = [
    ['click-camera.mp3', 'Mixkit SFX Free License · Camera shutter click'],
    ['transition-soft.mp3', 'Mixkit SFX Free License · Air zoom vacuum'],
    ['transition-snap.mp3', 'Mixkit SFX Free License · Fast transitions swoosh'],
    ['swoosh-quick.mp3', 'Mixkit SFX Free License · Fast small sweep transition'],
    ['whoosh-fast.mp3', 'Mixkit SFX Free License · Fast whoosh transition'],
    ['impact-cine.mp3', 'Mixkit SFX Free License · Cinematic whoosh deep impact'],
  ];
  for (const [file, license] of verifiedSfx) {
    copyTracked(
      join(source, 'template', 'public', 'audio', file),
      join(root, 'public', 'auto-edit', 'audio', 'sfx', file),
      license,
      'auto-edit-sfx',
      manifest,
    );
  }

  // 4. Convert dynamic motion clips from video-shotcraft into clean 30fps H.264 MP4s
  if (!skipClips) {
    const workflowGif = join(source, 'assets', 'readme', 'workflow.gif');
    if (existsSync(workflowGif)) {
      const workflowMp4 = join(root, 'public', 'auto-edit', 'shotcraft-clips', 'workflow-hd.mp4');
      convertGifToHdMp4(workflowGif, workflowMp4);
      manifest.push({
        target: 'public/auto-edit/shotcraft-clips/workflow-hd.mp4',
        source: workflowGif,
        category: 'shotcraft-motion-hd',
        license: 'Apache-2.0 (video-shotcraft)',
        bytes: statSync(workflowMp4).size,
        sha256: sha256(workflowMp4),
      });

      // Also populate local fallback clips for scene 34 if not present
      for (const name of ['presenter.mp4', 'presenter-wall-tail.mp4', 'presenter-return.mp4']) {
        const dst = join(root, 'public', 'chart-wall-34', name);
        if (!existsSync(dst)) {
          ensureDir(dirname(dst));
          copyFileSync(workflowMp4, dst);
          manifest.push({
            target: `public/chart-wall-34/${name}`,
            source: workflowGif,
            category: 'scene-34-fallback',
            license: 'Apache-2.0 (video-shotcraft)',
            bytes: statSync(dst).size,
            sha256: sha256(dst),
          });
        }
      }
    }

    const exampleNames = [
      'opening', 'camera', 'transition', 'rhythm', 'typography',
      'effects', 'data', 'ui-entrance', 'interaction', 'outro',
    ];
    for (const name of exampleNames) {
      const srcWebp = join(source, 'assets', 'readme', 'examples', `${name}.webp`);
      if (!existsSync(srcWebp)) continue;
      const dstMp4 = join(root, 'public', 'auto-edit', 'shotcraft-clips', `example-${name}.mp4`);
      convertAnimatedWebpToMp4(srcWebp, dstMp4);
      manifest.push({
        target: `public/auto-edit/shotcraft-clips/example-${name}.mp4`,
        source: srcWebp,
        category: 'shotcraft-motion-broll',
        license: 'Apache-2.0 (video-shotcraft)',
        bytes: statSync(dstMp4).size,
        sha256: sha256(dstMp4),
      });
    }
  }

  const outManifest = join(root, 'public', 'auto-edit', 'ATTRIBUTION.json');
  ensureDir(dirname(outManifest));
  writeFileSync(
    outManifest,
    JSON.stringify(
      {
        syncedAt: new Date().toISOString(),
        sourceRepo: source,
        count: manifest.length,
        assets: manifest,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`Synced ${manifest.length} assets from ${source} -> public/ (manifest: public/auto-edit/ATTRIBUTION.json)`);
}

main();
