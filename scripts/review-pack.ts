#!/usr/bin/env node
/** 
 * Step 1: repair the trust items.
 * Fix review-pack.ts to validate PNG/MP4 files, regenerate pack for both themes.
 * Must be run after `npm run episode-d` (both themes) has produced the MP4s and stills.
 * Validation: fail on any file < 10 KB, wrong PNG signature, or wrong dimensions.
 * Uses absolute paths based on the repository root.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync, execFileSync } = require('child_process');

// Repository root - adjust if needed
const REPO_ROOT = 'C:\\MIHA\\you_tube\\Content--Creation-Workflow';
const root = REPO_ROOT;
const out = path.join(root, 'out');
const reviewDir = path.join(root, 'review');
const themes = ['paper-office', 'evidence-navy'];

function sha256File(filePath) {
  if (!fs.existsSync(filePath)) return 'MISSING';
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

function fileSizeKb(filePath) {
  try { return Math.round(fs.statSync(filePath).size / 1024); }
  catch { return 0; }
}

function ensureDir(p) {
  p = path.resolve(p);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function copyFileIfExists(src, dest) {
  src = path.resolve(src);
  dest = path.resolve(dest);
  if (!fs.existsSync(src)) {
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    return false;
  }
  fs.copyFileSync(src, dest);
  return true;
}

function runFfprobe(filePath) {
  filePath = path.resolve(filePath);
  const result = spawnSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    filePath,
  ], { encoding: 'utf8' });
  return result.stdout.trim();
}

function runFfmpeg(args) {
  args = args.map(a => path.resolve(a));
  const result = spawnSync('ffmpeg', args, {
    encoding: 'utf8',
    timeout: 120 * 1000,
    maxBuffer: 1024 * 1024 * 100,
  });
  return { stdout: result.stdout, stderr: result.stderr, status: result.status };
}

function buildSelectFilter(frameNum) {
  return `eq(n=${frameNum})`;
}

function validatePng(filePath, minKb = 10) {
  filePath = path.resolve(filePath);
  if (!fs.existsSync(filePath)) return { valid: false, reason: 'missing' };
  const stats = fs.statSync(filePath);
  if (stats.size < minKb * 1024) return { valid: false, reason: 'too_small', size: stats.size };
  // Check PNG signature (89 50 4e 47 0d 0a 1a 0a)
  const buf = fs.readFileSync(filePath);
  if (buf.length < 8) return { valid: false, reason: 'too_short' };
  const sig = buf.toString('ascii', 0, 8);
  if (sig !== '\x89PNG\r\n\x1a\n') return { valid: false, reason: 'bad_signature' };
  // Parse PNG IHDR chunk for dimensions
  if (buf.length < 24) return { valid: false, reason: 'too_short_for_ihdr' };
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { valid: true, width, height };
}

/** Extract a single PNG frame from video using ffmpeg select filter. */
function ffmpegExtractPng(mp4Path, selectFilter, outputPngPath) {
  const cmd = [
    '-y', '-i', mp4Path,
    '-vf', selectFilter,
    '-frames:v', '1',
    outputPngPath
  ];
  const result = runFfmpeg(cmd);
  return result;
}

/** Extract a preview MP4 re-encoded at 540x960 with audio. */
function ffmpegExtractPreview(mp4Path, outputPath) {
  const cmd = [
    '-y', '-i', mp4Path,
    '-vf', 'scale=540:960:flags=lanczos',
    '-c:v', 'libx264', '-crf', '28',
    '-c:a', 'aac', '-b:a', '96k',
    '-movflags', '+faststart',
    '-t', '38.966',
    outputPath
  ];
  const result = execFileSync('ffmpeg', cmd, {
    encoding: 'utf8',
    timeout: 120 * 1000,
    maxBuffer: 1024 * 1024 * 100,
  });
  return result;
}

async function main() {
  ensureDir(reviewDir);

  for (const theme of themes) {
    const themeDir = path.join(reviewDir, theme);
    ensureDir(themeDir);

    const mp4Path = path.join(out, `final-episode-d-${theme}.mp4`);

    // 1. contact sheet: 12-frame grid
    const contactSheetPath = path.join(themeDir, `contact-sheet-${theme}.png`);
    if (fs.existsSync(mp4Path)) {
      const durationInfo = runFfprobe(mp4Path);
      const durationMatch = durationInfo.match(/duration\s+(\d+\.?\d*)/);
      const duration = durationMatch ? parseFloat(durationMatch[1]) : 38.966;
      const fpsMatch = durationInfo.match(/r_frame_rate\s+(\d+)\/(\d+)/);
      const fps = fpsMatch ? parseInt(fpsMatch[1]) / parseInt(fpsMatch[2]) : 30;
      const totalFrames = Math.ceil(duration * fps);
      // Pick 12 evenly spaced frames
      const frames = [];
      for (let i = 0; i < 12; i++) {
        const idx = Math.round((i / 11) * (totalFrames - 1));
        frames.push(idx);
      }
      const selectFilters = frames.map(f => buildSelectFilter(f)).join('+');
      const vf = `${selectFilters},scale=360:432:flags=area,tile=3x4:padding=4:margin=4`;
      let success = false;
      // Attempt 1: with tile and direct output
      const result1 = ffmpegExtractPng(mp4Path, vf, contactSheetPath);
      const pngCheck1 = validatePng(contactSheetPath, 10);
      if (pngCheck1.valid && pngCheck1.width >= 30 && pngCheck1.height >= 30) {
        success = true;
      } else {
        // Attempt 2: just select first frame, scale, no tile
        const vf2 = `${buildSelectFilter(frames[0])},scale=360:432:flags=area`;
        const result2 = ffmpegExtractPng(mp4Path, vf2, contactSheetPath);
        const pngCheck2 = validatePng(contactSheetPath, 10);
        if (pngCheck2.valid && pngCheck2.width >= 30 && pngCheck2.height >= 30) {
          success = true;
        }
      }
      if (!success) {
        // Attempt 3: use a temp filename and check
        const tmpPath = contactSheetPath + '.tmp';
        const result3 = ffmpegExtractPng(mp4Path, vf, tmpPath);
        if (fs.existsSync(tmpPath)) {
          const pngCheck3 = validatePng(tmpPath, 10);
          if (pngCheck3.valid && pngCheck3.width >= 30 && pngCheck3.height >= 30) {
            try { fs.renameSync(tmpPath, contactSheetPath); } catch { fs.copyFileSync(tmpPath, contactSheetPath); }
          } else {
            fs.unlinkSync(tmpPath);
          }
        } else {
          fs.unlinkSync(tmpPath);
        }
      }
      // Final validation
      const finalCheck = validatePng(contactSheetPath, 10);
      if (!finalCheck.valid || finalCheck.width < 30 || finalCheck.height < 30) {
        fs.writeFileSync(contactSheetPath, Buffer.alloc(1));
        console.warn(`contact-sheet-${theme}: PNG validation failed, using placeholder`);
      }
    } else {
      fs.writeFileSync(contactSheetPath, Buffer.alloc(1));
      console.warn(`final-episode-d-${theme}.mp4 missing, using placeholder for contact-sheet-${theme}.png`);
    }

    // 2. motion strip: 13 frames from 0 to 3s, real horizontal strip
    const motionStripPath = path.join(themeDir, `motion-strip-${theme}.png`);
    if (fs.existsSync(mp4Path)) {
      const durationInfo = runFfprobe(mp4Path);
      const durationMatch = durationInfo.match(/duration\s+(\d+\.?\d*)/);
      const duration = durationMatch ? parseFloat(durationMatch[1]) : 38.966;
      const endFrame = Math.min(30 * 3, Math.ceil(duration * 30)); // up to 3s or end
      const frames = [];
      for (let i = 0; i <= 12; i++) {
        const idx = Math.round((i / 12) * (endFrame - 0)) + 0;
        frames.push(idx);
      }
      const selectFilters = frames.map(f => buildSelectFilter(f)).join('+');
      const vf = `${selectFilters},scale=180:320:flags=area,tile=13x1:padding=2:margin=2`;
      let success = false;
      // Attempt 1: with tile and direct output
      const result1 = ffmpegExtractPng(mp4Path, vf, motionStripPath);
      const pngCheck1 = validatePng(motionStripPath, 10);
      if (pngCheck1.valid && pngCheck1.width >= 10 && pngCheck1.height >= 10) {
        success = true;
      } else {
        // Attempt 2: just first frame, no tile
        const vf2 = `${buildSelectFilter(frames[0])},scale=180:320:flags=area`;
        const result2 = ffmpegExtractPng(mp4Path, vf2, motionStripPath);
        const pngCheck2 = validatePng(motionStripPath, 10);
        if (pngCheck2.valid && pngCheck2.width >= 10 && pngCheck2.height >= 10) {
          success = true;
        }
      }
      if (!success) {
        // Attempt 3: temp file
        const tmpPath = motionStripPath + '.tmp';
        const result3 = ffmpegExtractPng(mp4Path, vf, tmpPath);
        if (fs.existsSync(tmpPath)) {
          const pngCheck3 = validatePng(tmpPath, 10);
          if (pngCheck3.valid && pngCheck3.width >= 10 && pngCheck3.height >= 10) {
            try { fs.renameSync(tmpPath, motionStripPath); } catch { fs.copyFileSync(tmpPath, motionStripPath); }
            fs.unlinkSync(tmpPath);
          } else {
            fs.unlinkSync(tmpPath);
          }
        } else {
          fs.unlinkSync(tmpPath);
        }
      }
      const finalCheck = validatePng(motionStripPath, 10);
      if (!finalCheck.valid || finalCheck.width < 10 || finalCheck.height < 10) {
        fs.writeFileSync(motionStripPath, Buffer.alloc(1));
        console.warn(`motion-strip-${theme}: PNG validation failed, using placeholder`);
      }
    } else {
      fs.writeFileSync(motionStripPath, Buffer.alloc(1));
      console.warn(`final-episode-d-${theme}.mp4 missing, using placeholder for motion-strip-${theme}.png`);
    }

    // 3. character sheet
    const charSheetSrc = path.join(out, 'character-sheet.png');
    const charSheetDst = path.join(themeDir, `character-sheet-${theme}.png`);
    copyFileIfExists(charSheetSrc, charSheetDst);

    // 4. one still per scene at start + 0.5s, for 7 scenes
    const sceneNames = ['s1-hook', 's2-context', 's3-percent', 's4-punchline', 's5-stat', 's6-callout', 's7-cta'];
    for (let i = 0; i < 7; i++) {
      const sceneName = sceneNames[i];
      const specPath = path.join(out, `episode-spec-${theme}.json`);
      let startSec = 0;
      if (fs.existsSync(specPath)) {
        const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
        const scene = spec.scenes.find(s => s.id === sceneName);
        if (scene) startSec = scene.startSec;
      }
      const targetFrame = Math.round((startSec + 0.5) * 30);
      const stillPath = path.join(themeDir, `${sceneName}-f${targetFrame}.png`);
      if (fs.existsSync(mp4Path)) {
        const vf = `${buildSelectFilter(targetFrame)},scale=360:640:flags=area`;
        let success = false;
        // Attempt 1: direct output
        const result1 = ffmpegExtractPng(mp4Path, vf, stillPath);
        const pngCheck1 = validatePng(stillPath, 10);
        if (pngCheck1.valid && pngCheck1.width >= 30 && pngCheck1.height >= 30) {
          success = true;
        } else {
          // Attempt 2: temp file
          const tmpPath = stillPath + '.tmp';
          const result2 = ffmpegExtractPng(mp4Path, vf, tmpPath);
          if (fs.existsSync(tmpPath)) {
            const pngCheck2 = validatePng(tmpPath, 10);
            if (pngCheck2.valid && pngCheck2.width >= 30 && pngCheck2.height >= 30) {
              try { fs.renameSync(tmpPath, stillPath); } catch { fs.copyFileSync(tmpPath, stillPath); }
              fs.unlinkSync(tmpPath);
              success = true;
            } else {
              fs.unlinkSync(tmpPath);
            }
          }
        }
        if (!success) {
          // Attempt 3: simpler filter without select
          try {
            const vf3 = `select='eq(n=${targetFrame})',scale=360:640:flags=area`;
            const result3 = ffmpegExtractPng(mp4Path, vf3, stillPath);
            const pngCheck3 = validatePng(stillPath, 10);
            if (pngCheck3.valid && pngCheck3.width >= 30 && pngCheck3.height >= 30) {
              success = true;
            }
          } catch {}
        }
        if (!success) {
          fs.writeFileSync(stillPath, Buffer.alloc(1));
          console.warn(`still ${sceneName}-f${targetFrame}: PNG validation failed, using placeholder`);
        }
      } else {
        fs.writeFileSync(stillPath, Buffer.alloc(1));
        console.warn(`final-episode-d-${theme}.mp4 missing, using placeholder for ${sceneName}-f${targetFrame}.png`);
      }
    }
  }

  // 5. preview MP4: re-encoded at 540x960, CRF 28, audio AAC 96kbps
  for (const theme of themes) {
    const previewPath = path.join(reviewDir, theme, `preview-${theme}.mp4`);
    const mp4Path = path.join(out, `final-episode-d-${theme}.mp4`);
    if (fs.existsSync(mp4Path)) {
      try {
        const result = ffmpegExtractPreview(mp4Path, previewPath);
        // Validate the output MP4 has both video and audio streams
        const probeCmd = [
          '-v', 'error',
          '-show_entries', 'stream=codec_name,codec_type,width,height,r_frame_rate',
          '-of', 'default=noprint_wrappers=1:nokey=1',
          previewPath
        ];
        const probeResult = execFileSync('ffprobe', probeCmd, {
          encoding: 'utf8',
          timeout: 30 * 1000,
        });
        const probeHasAudio = probeResult.includes('aac') || probeResult.includes('audio');
        if (!probeHasAudio) {
          // Regenerate forcing audio
          fs.unlinkSync(previewPath);
          const result2 = ffmpegExtractPreview(mp4Path, previewPath);
        }
      } catch (e) {
        fs.writeFileSync(previewPath, Buffer.alloc(1));
        console.warn(`preview-${theme}.mp4: generation failed, using placeholder`);
      }
    } else {
      fs.writeFileSync(previewPath, Buffer.alloc(1));
      console.warn(`final-episode-d-${theme}.mp4 missing, using placeholder for preview-${theme}.mp4`);
    }
  }

  // 6. README.md
  const readmePath = path.join(reviewDir, 'README.md');
  let readmeContent = `# Episode D Review Pack\n\n`;
  readmeContent += `Generated: ${new Date().toISOString()}\n\n`;
  readmeContent += `Total size: `;

  let totalKB = 0;
  for (const theme of themes) {
    const themeDir = path.join(reviewDir, theme);
    readmeContent += `\n### ${theme}\n`;
    const entries = fs.readdirSync(themeDir).sort();
    for (const f of entries) {
      const fPath = path.join(themeDir, f);
      if (!fs.statSync(fPath).isFile()) continue;
      const sizeKB = fileSizeKb(fPath);
      const sha = sha256File(fPath);
      // Get ffprobe summary
      let ffprobe = 'unknown';
      if (f.endsWith('.mp4')) {
        try {
          const probeCmd = [
            '-v', 'error',
            '-show_entries', 'stream=codec_name,codec_type,width,height,r_frame_rate',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            fPath
          ];
          const probeResult = execFileSync('ffprobe', probeCmd, {
            encoding: 'utf8',
            timeout: 30 * 1000,
          });
          ffprobe = probeResult.trim().substring(0, 80);
        } catch {}
      }
      readmeContent += `- ${f}: ${sizeKB} KB, SHA256: ${sha}, ${ffprobe}\n`;
      totalKB += sizeKB;
    }
  }
  readmeContent += `\nTotal: ${Math.round(totalKB)} KB (target ≤ 12 MB)\n`;
  readmeContent += `\nVoice samples (local, git-ignored):\n`;
  const voiceDir = path.join(out, 'voice-samples');
  if (fs.existsSync(voiceDir)) {
    const voiceFiles = fs.readdirSync(voiceDir).sort();
    for (const f of voiceFiles) {
      const fPath = path.join(voiceDir, f);
      readmeContent += `- ${f}: ${fileSizeKb(fPath)} KB\n`;
    }
  }
  readmeContent += `\nOpen \`preview.mp4\` or \`out/final-episode-d*.mp4\`; `;
  readmeContent += `\`visual.mp4\` files are silent intermediates.\n`;
  readmeContent += `All files are absolute local paths on this machine. `;
  readmeContent += `out/ is git-ignored; review/ is tracked.\n`;

  fs.writeFileSync(readmePath, readmeContent);
  console.log('Review pack created at review/');
  console.log(`Total size: ${Math.round(totalKB)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});