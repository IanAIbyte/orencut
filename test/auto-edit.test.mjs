import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildAutoEditPlan,
  computePlanLayout,
  exportOpenFilmProject,
  parseSrt,
  PRESET_CONFIGS,
  synthesizeBeatData,
} from '../scripts/auto-edit-planner.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

test('parseSrt extracts timed CJK and English subtitle cues cleanly', () => {
  const sample = `1
00:00:00,500 --> 00:00:02,250
第一句测试字幕，支持 <b>AutoEdit</b>。

2
00:00:02,500 --> 00:00:05,100
Second cue with beat sync
`;
  const cues = parseSrt(sample);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 0.5);
  assert.equal(cues[0].endSec, 2.25);
  assert.equal(cues[0].text, '第一句测试字幕，支持 AutoEdit。');
  assert.equal(cues[1].startSec, 2.5);
  assert.equal(cues[1].endSec, 5.1);
});

test('computePlanLayout clamps excessive transitions and preserves monotonic timing', () => {
  const layout = computePlanLayout([
    { id: 'a', durationFrames: 60 },
    { id: 'b', durationFrames: 40, transitionIn: { type: 'whip-pan', durationFrames: 30 } },
    { id: 'c', durationFrames: 50, transitionIn: { type: 'none', durationFrames: 12 } },
  ]);
  // 45% of min(60, 40) = 18
  assert.equal(layout.segments[1].transitionInFrames, 18);
  assert.equal(layout.segments[1].from, 42);
  assert.equal(layout.segments[2].transitionInFrames, 0);
  assert.equal(layout.segments[2].from, 82);
  assert.equal(layout.totalDurationInFrames, 132);
});

test('buildAutoEditPlan generates valid plans across all 5 style presets and 3 aspect ratios', () => {
  const beatData = synthesizeBeatData(128, 25);
  const aspects = ['16:9', '9:16', '1:1'];
  for (const [idx, presetName] of Object.keys(PRESET_CONFIGS).entries()) {
    const aspect = aspects[idx % aspects.length];
    const plan = buildAutoEditPlan({
      title: `Test ${presetName}`,
      presetName,
      aspect,
      beatData,
      mediaItems: [
        { id: 'vid1', label: 'Clip 1', type: 'video', publicSrc: 'auto-edit/shotcraft-clips/workflow-hd.mp4', durationSec: 4 },
        { id: 'img1', label: 'Shot 2', type: 'image', publicSrc: 'shotcraft-40/projects-full.png', durationSec: 3 },
      ],
      orencutComponents: [{ componentId: '35', label: 'Chart Cards' }],
      sfxEnabled: true,
    });
    assert.equal(plan.schemaVersion, 1);
    assert.equal(plan.preset, presetName);
    assert.equal(plan.clips.length, 5); // intro + 3 body + outro
    assert.ok(plan.audio.sfxCues.length >= 4);
    assert.ok(plan.captions.cues.length >= 3);
  }
});

test('analyze-beats.py computes real BPM, beat grid, drum hits, and top slams on synced BGM', () => {
  const bgm = join(root, 'public', 'auto-edit', 'audio', 'bgm', 'cat-walk.mp3');
  if (!existsSync(bgm)) return; // skip cleanly if assets were not synced
  const tmp = mkdtempSync(join(tmpdir(), 'orencut-beats-'));
  try {
    const out = join(tmp, 'beat_data.json');
    execFileSync('python3', [join(root, 'scripts', 'analyze-beats.py'), bgm, '-o', out], { stdio: 'pipe' });
    const data = JSON.parse(readFileSync(out, 'utf8'));
    assert.ok(data.bpm >= 70 && data.bpm <= 175, `Expected valid BPM, got ${data.bpm}`);
    assert.ok(data.beats.length > 20, 'Expected detected beat grid');
    assert.ok(data.hits.length > 20, 'Expected multi-band drum hits');
    assert.ok(data.topSlams.length >= 2, 'Expected top slam beats');
    assert.ok(data.rms.length > 10, 'Expected RMS curve');
    assert.ok(data.sections.length >= 3, 'Expected musical sections');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('auto-edit CLI generates demo edit plan and exports OpenFilm project cleanly', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'orencut-autoedit-'));
  try {
    const outMp4 = join(tmp, 'demo.mp4');
    const openfilmDir = join(tmp, 'openfilm-project');
    execFileSync(
      'node',
      [
        join(root, 'scripts', 'auto-edit.mjs'),
        '--demo',
        '--preset',
        'cyber-hype',
        '--aspect',
        '9:16',
        '--plan-only',
        '--output',
        outMp4,
        '--export-openfilm',
        openfilmDir,
      ],
      { cwd: root, stdio: 'pipe' },
    );
    const planFile = join(tmp, 'edit-plan.json');
    assert.ok(existsSync(planFile), 'edit-plan.json must be generated');
    const plan = JSON.parse(readFileSync(planFile, 'utf8'));
    assert.equal(plan.width, 1080);
    assert.equal(plan.height, 1920);
    assert.equal(plan.preset, 'cyber-hype');
    assert.ok(plan.clips.length >= 6);
    assert.ok(existsSync(join(openfilmDir, 'film.html')), 'OpenFilm film.html must be exported');
    const html = readFileSync(join(openfilmDir, 'film.html'), 'utf8');
    assert.match(html, /width=1080,height=1920/);
    assert.match(html, /<section>/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('exportOpenFilmProject packages rendered master video when supplied', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'orencut-of-'));
  try {
    const plan = buildAutoEditPlan({
      title: 'Export Test',
      presetName: 'cinematic',
      aspect: '16:9',
      mediaItems: [],
      orencutComponents: [{ componentId: '38' }],
    });
    const fakeMaster = join(root, 'previews', '38.mp4');
    const proj = join(tmp, 'proj');
    const filmHtml = exportOpenFilmProject(plan, {
      projectDir: proj,
      publicRoot: join(root, 'public'),
      renderedMp4Path: fakeMaster,
    });
    assert.ok(existsSync(filmHtml));
    assert.ok(existsSync(join(proj, 'assets', '38.mp4')));
    assert.match(readFileSync(filmHtml, 'utf8'), /autoedit-master/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
