#!/usr/bin/env node
/**
 * OrenCut AutoEdit CLI — end-to-end automated video editing pipeline:
 *   1. Ingests local videos, images, audio, SRT subtitles, and OrenCut motion components
 *   2. Analyzes BGM beat grid, multi-band drum hits & RMS energy via analyze-beats.py
 *   3. Builds a beat-locked, preset-styled EditPlan JSON (10 transitions, 8 camera rigs,
 *      8 color grades, 6 caption styles, beat-sync HUD/impulses, auto SFX cues)
 *   4. Renders final H.264 MP4 via Remotion + optional FFmpeg -14 LUFS loudness mastering
 *   5. Optionally exports QA stills and an OpenFilm 0.5.2 workbench project
 *
 * Examples:
 *   npm run auto-edit:demo
 *   npm run auto-edit -- --input ./my-clips --bgm ./music.mp3 --preset cinematic --output out/my-film.mp4
 *   npm run auto-edit -- --plan out/auto-edit-demo/edit-plan.json --output out/custom.mp4
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ASPECT_DIMS,
  buildAutoEditPlan,
  computePlanLayout,
  exportOpenFilmProject,
  parseSrt,
  PRESET_CONFIGS,
  synthesizeBeatData,
} from './auto-edit-planner.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const VIDEO_EXT = new Set(['.mp4', '.mov', '.webm', '.m4v', '.mkv']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac']);

function usage() {
  console.log(`OrenCut AutoEdit — 从素材输入到成片输出的全自动剪辑流水线

用法:
  node scripts/auto-edit.mjs [选项]

主要选项:
  --demo                       运行内置端到端示范（融合 video-shotcraft BGM/SFX/动态视频 + OrenCut 实时动效）
  --input <路径>               输入素材文件或目录（可多次传入，自动识别视频/图片/音频/SRT）
  --bgm <音频路径>             指定背景音乐（自动进行 BPM 节拍网格与三频段鼓点分析）
  --voiceover <配音路径>       指定配音/旁白音频（自动触发 BGM 闪避压低）
  --srt <字幕.srt>             输入 SRT 字幕文件（自动拆词支持卡拉 OK 高亮）
  --orencut <35,38,46,49>      穿插嵌入的 OrenCut 参数化动效编号（逗号分隔）
  --preset <风格>              预设风格: cinematic | tech-promo | cyber-hype | editorial-doc | vlog-fresh
  --aspect <比例>              画幅比例: 16:9 | 9:16 | 1:1（默认 16:9）
  --title <主标题>             开场标题
  --subtitle <副标题>          开场副标题
  --outro <结尾标题>           片尾标题
  --caption-style <样式>       覆盖字幕样式: none | karaoke-pop | kinetic-word | editorial-bar | glass-pill | typewriter-mono | cinematic-sub
  --color-grade <调色>         覆盖调色风格: neutral | cinematic-teal-orange | film-kodak | cyberpunk-neon | noir-mono | editorial-warm | nordic-cool | fuji-vibrant
  --transition <转场>          覆盖转场类型: cross-dissolve | whip-pan | flash-cut | glitch-displace | light-leak | iris-wipe | blinds-slice | zoom-punch | ink-wipe | barndoor-split
  --camera <运镜>              覆盖运镜类型: static | ken-burns | push-in | pull-out | pan-glide | handheld | crash-zoom | dutch-drift | beat-breathe
  --bpm <数值>                 手动指定 BPM 或无 BGM 时的虚拟节拍
  --duration <秒>              目标成片大致时长（秒）
  --output <路径.mp4>          成片输出路径（默认 out/auto-edit/final.mp4）
  --plan <edit-plan.json>      直接读取并渲染已有剪辑方案 JSON
  --plan-only                  仅生成 beat_data.json 与 edit-plan.json，不执行渲染
  --preview                    快速预览模式（缩放到 720p 宽度渲染）
  --loudnorm                   使用 FFmpeg EBU R128 (-14 LUFS) 做成片响度标准化（视频无损直拷）
  --stills <0,90,180>          额外导出指定帧号 PNG 质检图
  --export-openfilm <目录>     导出 OpenFilm 0.5.2 工作台工程（film.html + assets/）
  --no-title-cards             不自动生成开场/片尾字卡
  --no-sfx                     禁用自动转场音效
`);
}

function parseArgs(argv) {
  const opts = {
    inputs: [],
    orencut: [],
    preset: 'tech-promo',
    aspect: '16:9',
    fps: 30,
    demo: false,
    planOnly: false,
    preview: false,
    loudnorm: false,
    includeTitleCards: true,
    sfxEnabled: true,
    stills: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      usage();
      process.exit(0);
    } else if (arg === '--demo') opts.demo = true;
    else if (arg === '--plan-only') opts.planOnly = true;
    else if (arg === '--preview') opts.preview = true;
    else if (arg === '--loudnorm') opts.loudnorm = true;
    else if (arg === '--no-title-cards') opts.includeTitleCards = false;
    else if (arg === '--no-sfx') opts.sfxEnabled = false;
    else if (arg === '--input' && argv[i + 1]) opts.inputs.push(argv[++i]);
    else if (arg === '--bgm' && argv[i + 1]) opts.bgm = argv[++i];
    else if (arg === '--voiceover' && argv[i + 1]) opts.voiceover = argv[++i];
    else if (arg === '--srt' && argv[i + 1]) opts.srt = argv[++i];
    else if (arg === '--orencut' && argv[i + 1]) {
      opts.orencut.push(...argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--preset' && argv[i + 1]) opts.preset = argv[++i];
    else if (arg === '--aspect' && argv[i + 1]) opts.aspect = argv[++i];
    else if (arg === '--title' && argv[i + 1]) opts.title = argv[++i];
    else if (arg === '--subtitle' && argv[i + 1]) opts.subtitle = argv[++i];
    else if (arg === '--outro' && argv[i + 1]) opts.outro = argv[++i];
    else if (arg === '--caption-style' && argv[i + 1]) opts.captionStyle = argv[++i];
    else if (arg === '--color-grade' && argv[i + 1]) opts.colorGrade = argv[++i];
    else if (arg === '--transition' && argv[i + 1]) opts.transition = argv[++i];
    else if (arg === '--camera' && argv[i + 1]) opts.camera = argv[++i];
    else if (arg === '--bpm' && argv[i + 1]) opts.bpm = Number(argv[++i]);
    else if (arg === '--duration' && argv[i + 1]) opts.duration = Number(argv[++i]);
    else if (arg === '--output' && argv[i + 1]) opts.output = argv[++i];
    else if (arg === '--plan' && argv[i + 1]) opts.planPath = argv[++i];
    else if (arg === '--export-openfilm' && argv[i + 1]) opts.exportOpenFilm = argv[++i];
    else if (arg === '--stills' && argv[i + 1]) {
      opts.stills = argv[++i].split(',').map((n) => Number(n.trim())).filter(Number.isFinite);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  if (!PRESET_CONFIGS[opts.preset]) {
    throw new Error(`Unsupported preset "${opts.preset}". Valid: ${Object.keys(PRESET_CONFIGS).join(', ')}`);
  }
  if (!ASPECT_DIMS[opts.aspect]) {
    throw new Error(`Unsupported aspect "${opts.aspect}". Valid: ${Object.keys(ASPECT_DIMS).join(', ')}`);
  }
  return opts;
}

function probeMedia(filePath) {
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', filePath],
    { encoding: 'utf8' },
  );
  const info = JSON.parse(raw);
  const vStream = (info.streams || []).find((s) => s.codec_type === 'video');
  const aStream = (info.streams || []).find((s) => s.codec_type === 'audio');
  return {
    width: Number(vStream?.width || 0),
    height: Number(vStream?.height || 0),
    durationSec: Number(info.format?.duration || vStream?.duration || 0),
    hasAudio: Boolean(aStream),
  };
}

function collectInputFiles(paths) {
  const found = [];
  for (const raw of paths) {
    const abs = resolve(raw);
    if (!existsSync(abs)) throw new Error(`Input not found: ${abs}`);
    const st = statSync(abs);
    if (st.isDirectory()) {
      for (const name of readdirSync(abs).sort()) {
        if (name.startsWith('.')) continue;
        const child = join(abs, name);
        if (statSync(child).isFile()) found.push(child);
      }
    } else if (st.isFile()) {
      found.push(abs);
    }
  }
  return found;
}

function stageAsset(absPath, stageDir, publicPrefix) {
  mkdirSync(stageDir, { recursive: true });
  const safeName = basename(absPath).replace(/[^A-Za-z0-9._-]/g, '_');
  const dst = join(stageDir, safeName);
  if (resolve(absPath) !== resolve(dst)) {
    copyFileSync(absPath, dst);
  }
  return `${publicPrefix}/${safeName}`;
}

function runBeatAnalysis(audioPath, outJsonPath, bpmHint) {
  const args = [join(root, 'scripts', 'analyze-beats.py'), audioPath, '-o', outJsonPath];
  if (bpmHint && Number.isFinite(bpmHint)) {
    args.push('--bpm-hint', String(bpmHint));
  }
  execFileSync('python3', args, { stdio: 'inherit' });
  return JSON.parse(readFileSync(outJsonPath, 'utf8'));
}

function applyLoudnorm(inputMp4) {
  const tmpOut = inputMp4.replace(/\.mp4$/i, '.loudnorm.mp4');
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      inputMp4,
      '-c:v',
      'copy',
      '-af',
      'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-ar',
      '48000',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      tmpOut,
    ],
    { stdio: 'inherit' },
  );
  if (res.status !== 0) {
    throw new Error('FFmpeg loudnorm post-processing failed');
  }
  copyFileSync(tmpOut, inputMp4);
  spawnSync('rm', ['-f', tmpOut]);
  console.log(`Loudness normalized (-14 LUFS): ${inputMp4}`);
}

function ensureSyncedShotcraftAssets() {
  const checkFile = join(root, 'public', 'auto-edit', 'ATTRIBUTION.json');
  if (!existsSync(checkFile)) {
    console.log('Syncing supplemental assets from video-shotcraft...');
    execFileSync('node', [join(root, 'scripts', 'sync-shotcraft-assets.mjs')], { stdio: 'inherit' });
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const outMp4 = resolve(opts.output ?? (opts.demo ? 'out/auto-edit-demo/final.mp4' : 'out/auto-edit/final.mp4'));
  const workDir = resolve(outMp4, '..');
  mkdirSync(workDir, { recursive: true });

  const jobSlug = basename(workDir).replace(/[^A-Za-z0-9_-]/g, '_') || 'job';
  const publicPrefix = `auto-edit/jobs/${jobSlug}`;
  const stageDir = join(root, 'public', publicPrefix);

  let plan;
  let planFile;

  if (opts.planPath) {
    planFile = resolve(opts.planPath);
    plan = JSON.parse(readFileSync(planFile, 'utf8'));
    console.log(`Loaded existing edit plan: ${planFile}`);
  } else {
    let mediaItems = [];
    let orencutComponents = [];
    for (const rawId of opts.orencut) {
      const id = rawId.padStart(2, '0');
      if (Number(id) >= 1 && Number(id) <= 33) {
        const prevPath = join(root, 'previews', `${id}.mp4`);
        if (existsSync(prevPath)) {
          const meta = probeMedia(prevPath);
          const publicSrc = stageAsset(prevPath, stageDir, publicPrefix);
          mediaItems.push({
            id: `preview-${id}`,
            label: `OrenCut #${id}`,
            type: 'video',
            publicSrc,
            durationSec: meta.durationSec || 3.5,
            badge: `ORENCUT #${id}`,
            muted: true,
          });
          continue;
        }
      }
      orencutComponents.push({ componentId: id });
    }
    let pipClips = [];
    let bgmAbs = opts.bgm ? resolve(opts.bgm) : null;
    let voiceoverAbs = opts.voiceover ? resolve(opts.voiceover) : null;
    let captionCues = [];

    if (opts.srt) {
      captionCues = parseSrt(readFileSync(resolve(opts.srt), 'utf8'));
    }

    if (opts.demo) {
      ensureSyncedShotcraftAssets();
      const presetCfg = PRESET_CONFIGS[opts.preset];
      if (!bgmAbs) {
        const candidate = join(root, 'public', presetCfg.defaultBgm);
        if (existsSync(candidate)) bgmAbs = candidate;
      }

      // Showcase mixing: video-shotcraft HD workflow video + OrenCut live parameterized components
      // + video-shotcraft animated motion PiP overlays + real audio beat analysis!
      const wfRel = 'auto-edit/shotcraft-clips/workflow-hd.mp4';
      const wfAbs = join(root, 'public', wfRel);
      if (existsSync(wfAbs)) {
        const meta = probeMedia(wfAbs);
        mediaItems.push({
          id: 'shotcraft-workflow',
          label: 'Shotcraft 动态流水线演示',
          type: 'video',
          publicSrc: wfRel,
          durationSec: meta.durationSec || 4,
          badge: 'SHOTCRAFT · WORKFLOW',
          objectFit: 'cover',
        });
      }

      const heroImgRel = 'shotcraft-40/projects-full.png';
      if (existsSync(join(root, 'public', heroImgRel))) {
        mediaItems.push({
          id: 'projects-overview',
          label: '高清产品界面推镜与景深调色',
          type: 'image',
          publicSrc: heroImgRel,
          durationSec: 3.4,
          badge: 'CAMERA · COLOR GRADE',
          objectFit: 'cover',
        });
      }

      // Add supplemental dynamic video-shotcraft PiP clips
      for (const [name, label] of [
        ['transition', 'Shotcraft · Transition'],
        ['rhythm', 'Shotcraft · Rhythm'],
      ]) {
        const rel = `auto-edit/shotcraft-clips/example-${name}.mp4`;
        if (existsSync(join(root, 'public', rel))) {
          pipClips.push({ src: rel, label, corner: 'bottom-right', widthPct: 26 });
        }
      }

      if (orencutComponents.length === 0) {
        orencutComponents = [
          {
            componentId: '35',
            label: 'OrenCut #35 · 20 张图表 3D 翻牌分组',
            badge: 'ORENCUT #35 · CHARTS',
            props: { showGrid: true },
          },
          {
            componentId: '38',
            label: 'OrenCut #38 · 3D 环形画廊',
            props: { brandLabel: 'OrenCut AutoEdit', frameLabel: 'BEAT-SYNCED VFX' },
          },
          {
            componentId: '45',
            label: 'OrenCut #45 · 玻璃胶囊实时听写',
            badge: 'ORENCUT #45 · GLASS PILL',
            props: {
              text: '素材入库、节拍卡点、参数化特效，一键自动成片。',
              brandLabel: 'OrenCut AutoEdit',
              promptLabel: 'AUTO-EDIT · PRESETS · EXPORT',
            },
          },
          {
            componentId: '49',
            label: 'OrenCut #49 · 12 叶百叶窗翻页',
            badge: 'ORENCUT #49 · BLINDS SLICE',
            props: { beforeWord: 'Raw.', afterWord: 'Craft.' },
          },
        ];
      }

      if (captionCues.length === 0) {
        captionCues = [
          { id: 'd1', startSec: 0.3, endSec: 2.5, text: '输入原始素材与音频，自动解析节拍网格', kicker: '01 · BEAT SYNC' },
          { id: 'd2', startSec: 2.8, endSec: 5.8, text: '接入 video-shotcraft 动态素材与镜头运动', kicker: '02 · B-ROLL & CAM' },
          { id: 'd3', startSec: 6.1, endSec: 9.2, text: '无缝融合 OrenCut 参数化 3D 图表与画廊动效', kicker: '03 · MOTION GRAPHICS' },
          { id: 'd4', startSec: 9.5, endSec: 12.6, text: '10 种高质感转场与 8 套电影级调色实时生效', kicker: '04 · TRANSITIONS & GRADE' },
          { id: 'd5', startSec: 12.9, endSec: 16.0, text: '多风格卡拉 OK 字幕、节拍律动与自动音效对齐', kicker: '05 · CAPTIONS & SFX' },
          { id: 'd6', startSec: 16.3, endSec: 21.5, text: '支持 16:9 / 9:16 渲染、响度标准化及 OpenFilm 导出', kicker: '06 · DELIVER' },
        ];
      }
    } else {
      const files = collectInputFiles(opts.inputs);
      if (files.length === 0 && orencutComponents.length === 0) {
        throw new Error('No input media or --orencut components provided. Try --demo or pass --input <dir>.');
      }
      for (const abs of files) {
        const ext = extname(abs).toLowerCase();
        if (ext === '.srt' && captionCues.length === 0) {
          captionCues = parseSrt(readFileSync(abs, 'utf8'));
        } else if (AUDIO_EXT.has(ext) && !bgmAbs) {
          bgmAbs = abs;
        } else if (VIDEO_EXT.has(ext)) {
          const meta = probeMedia(abs);
          const publicSrc = stageAsset(abs, stageDir, publicPrefix);
          mediaItems.push({
            id: basename(abs, ext),
            label: basename(abs, ext),
            type: 'video',
            publicSrc,
            durationSec: meta.durationSec || 4,
            muted: true,
          });
        } else if (IMAGE_EXT.has(ext)) {
          const publicSrc = stageAsset(abs, stageDir, publicPrefix);
          mediaItems.push({
            id: basename(abs, ext),
            label: basename(abs, ext),
            type: 'image',
            publicSrc,
            durationSec: 3.5,
          });
        }
      }
      // Fall back to synced preset BGM if user didn't pass one and synced audio exists
      if (!bgmAbs) {
        const defaultBgmAbs = join(root, 'public', PRESET_CONFIGS[opts.preset].defaultBgm);
        if (existsSync(defaultBgmAbs)) bgmAbs = defaultBgmAbs;
      }
    }

    // Stage external BGM & voiceover into public/ so Remotion staticFile() can read them
    let bgmPublicSrc;
    let beatData;
    if (bgmAbs) {
      const pubRoot = join(root, 'public');
      bgmPublicSrc = bgmAbs.startsWith(pubRoot + '/')
        ? bgmAbs.slice(pubRoot.length + 1)
        : stageAsset(bgmAbs, stageDir, publicPrefix);
      const beatFile = join(workDir, 'beat_data.json');
      beatData = runBeatAnalysis(bgmAbs, beatFile, opts.bpm);
    } else {
      beatData = synthesizeBeatData(opts.bpm || 120, opts.duration || 24);
    }

    let voPublicSrc;
    if (voiceoverAbs) {
      const pubRoot = join(root, 'public');
      voPublicSrc = voiceoverAbs.startsWith(pubRoot + '/')
        ? voiceoverAbs.slice(pubRoot.length + 1)
        : stageAsset(voiceoverAbs, stageDir, publicPrefix);
    }

    // Ensure SFX files exist before enabling auto SFX cues
    const sfxAvailable = existsSync(join(root, 'public', 'auto-edit', 'audio', 'sfx', 'whoosh-fast.mp3'));

    plan = buildAutoEditPlan({
      title: opts.title ?? (opts.demo ? 'OrenCut 全自动剪辑引擎' : 'OrenCut AutoEdit'),
      subtitle: opts.subtitle ?? '从原始素材到电影级成片 · 节拍分析 · 参数化特效流水线',
      outroTitle: opts.outro ?? 'OrenCut Studio · AutoEdit',
      outroSubtitle: '全流程可编程 · 可在 Remotion Studio 与 OpenFilm 工作台继续精修',
      presetName: opts.preset,
      aspect: opts.aspect,
      fps: opts.fps,
      mediaItems,
      orencutComponents,
      pipClips,
      beatData,
      bgmSrc: bgmPublicSrc,
      voiceoverSrc: voPublicSrc,
      captionCues,
      captionStyleOverride: opts.captionStyle,
      colorGradeOverride: opts.colorGrade,
      transitionOverride: opts.transition,
      cameraOverride: opts.camera,
      includeTitleCards: opts.includeTitleCards,
      sfxEnabled: opts.sfxEnabled && sfxAvailable,
      targetDurationSec: opts.duration,
    });

    planFile = join(workDir, 'edit-plan.json');
    writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n', 'utf8');
    const layout = computePlanLayout(plan.clips);
    console.log(
      `Generated edit plan (${plan.clips.length} clips, ${layout.totalDurationInFrames}f @ ${plan.fps}fps = ${(
        layout.totalDurationInFrames / plan.fps
      ).toFixed(2)}s, BPM=${plan.beatData?.bpm ?? 'n/a'}) -> ${planFile}`,
    );
  }

  if (opts.planOnly) {
    if (opts.exportOpenFilm) {
      const filmHtml = exportOpenFilmProject(plan, {
        projectDir: resolve(opts.exportOpenFilm),
        publicRoot: join(root, 'public'),
      });
      console.log(`Exported OpenFilm project -> ${filmHtml}`);
    }
    return;
  }

  // Render final video via Remotion CLI
  const remotionArgs = [
    'remotion',
    'render',
    'src/auto-edit/index.tsx',
    'AutoEditFilm',
    outMp4,
    `--props=${planFile}`,
  ];
  if (opts.preview) {
    remotionArgs.push('--scale=0.6667');
  }
  console.log(`Rendering final video -> ${outMp4}`);
  const renderRes = spawnSync('npx', remotionArgs, { cwd: root, stdio: 'inherit' });
  if (renderRes.status !== 0) {
    throw new Error(`Remotion render failed with exit code ${renderRes.status}`);
  }

  if (opts.loudnorm && (plan.audio?.bgmSrc || plan.audio?.voiceoverSrc || (plan.audio?.sfxCues?.length ?? 0) > 0)) {
    applyLoudnorm(outMp4);
  }

  // Optional QA still exports
  for (const frameNum of opts.stills) {
    const stillOut = join(workDir, `still-f${String(frameNum).padStart(4, '0')}.png`);
    const stillRes = spawnSync(
      'npx',
      [
        'remotion',
        'still',
        'src/auto-edit/index.tsx',
        'AutoEditFilm',
        stillOut,
        `--frame=${frameNum}`,
        `--props=${planFile}`,
      ],
      { cwd: root, stdio: 'inherit' },
    );
    if (stillRes.status !== 0) {
      throw new Error(`Remotion still failed at frame ${frameNum}`);
    }
  }

  if (opts.exportOpenFilm) {
    const filmHtml = exportOpenFilmProject(plan, {
      projectDir: resolve(opts.exportOpenFilm),
      publicRoot: join(root, 'public'),
      renderedMp4Path: outMp4,
    });
    console.log(`Exported OpenFilm workbench project -> ${filmHtml}`);
  }

  console.log(`Done! Output video: ${outMp4}`);
}

try {
  main();
} catch (err) {
  console.error(`AutoEdit error: ${err.message}`);
  process.exit(1);
}
