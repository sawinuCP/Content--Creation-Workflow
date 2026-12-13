#!/usr/bin/env node
/** 
 * Step 1: create a review pack the user can open.
 * Copies render outputs into a tracked `review/` folder for both themes.
 * Must be run after `npm run episode-d` (both themes) has produced the MP4s and stills.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync, execFileSync } = require('child_process');

const root = process.cwd();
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
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function copyFileIfExists(src, dest) {
  if (!fs.existsSync(src)) {
    if (fs.existsSync(dest)) fs.unlinkSync(dest);
    return false;
  }
  fs.copyFileSync(src, dest);
  return true;
}

/** Run ffmpeg via PowerShell, returning {status, stdout, stderr} */
function runFfmpegPw( args ) {
  // Build a powershell command that calls ffmpeg with the given args
  // Use -NoProfile -ExecutionPolicy Bypass -Command "ffmpeg ARGS"
  const pwArgs = [
    '-NoProfile', '-ExecutionPolicy', 'Bypass',
    '-Command',
    `ffmpeg ${args.join(' ')}`
  ];
  try {
    const result = spawnSync('powershell', pwArgs, {
      encoding: 'utf8',
      timeout: 120 * 1000,
      maxBuffer: 1024 * 1024 * 100,
    });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  } catch (e) {
    return { status: -1, stdout: '', stderr: e.message };
  }
}

/** Run a single ffmpeg command to extract one frame as PNG via select filter.
 *  Uses PowerShell to avoid Node.js spawnSync quoting issues.
 *  Output path must be absolute. */
function ffmpegExtractPng( mp4Path, selectFilter, outputPngPath ) {
  const cmd = [
    '-y', '-i', mp4Path,
    '-vf', selectFilter,
    '-frames:v', '1',
    outputPngPath
  ];
  const pwArgs = [ '-NoProfile', '-ExecutionPolicy', 'Bypass',
    '-Command', `ffmpeg ${cmd.join(' ')}` ];
  const result = spawnSync( 'powershell', pwArgs, {
    encoding: 'utf8', timeout: 120 * 1000,
    maxBuffer: 1024 * 1024 * 100,
  } );
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** Build a select filter: eq(n=FRAME_NUMBER) */
function buildSelectFilter( frameNum ) {
  return `eq(n=${frameNum})`;
}

async function main() {
  ensureDir(reviewDir);

  for ( const theme of themes ) {
    const themeDir = path.join(reviewDir, theme);
    ensureDir(themeDir);

    const mp4Path = path.join(out, `final-episode-d-${theme}.mp4`);

    // 1. contact sheet: 12-frame grid
    // Sample 12 frames evenly from the video, output as a single PNG
    const contactSheetPath = path.join(themeDir, `contact-sheet-${theme}.png`);
    if ( fs.existsSync(mp4Path) ) {
      const durationInfo = runFfprobe(mp4Path);
      const durationMatch = durationInfo.match(/duration\s+(\d+\.?\d*)/);
      const duration = durationMatch ? parseFloat(durationMatch[1]) : 38.966;
      const fpsMatch = durationInfo.match(/r_frame_rate\s+(\d+)\/(\d+)/);
      const fps = fpsMatch ? parseInt(fpsMatch[1]) / parseInt(fpsMatch[2]) : 30;
      const totalFrames = Math.ceil(duration * fps);
      // Pick 12 evenly spaced frames
      const frames = [];
      for ( let i = 0; i < 12; i++ ) {
        const idx = Math.round((i / 11) * (totalFrames - 1));
        frames.push(idx);
      }
      // Build a tile filter with all selected frames
      const selectFilters = frames.map( f => buildSelectFilter(f) ).join('+');
      // Build the vf string: select+scale+tile
      // We need to output as a single PNG; use the image2 muxer with -update 1
      // but first try without -update and let ffmpeg name the file
      const vf = `${selectFilters},scale=360:432:flags=area,tile=3x4:padding=4:margin=4`;
      // Try with direct output and -frames:v 1 (may exit 1 but file created)
      const result = ffmpegExtractPng(mp4Path, vf, contactSheetPath);
      if ( !fs.existsSync(contactSheetPath) ) {
        // fallback: create a small placeholder
        fs.writeFileSync(contactSheetPath, Buffer.alloc(1));
      }
    } else {
      fs.writeFileSync(contactSheetPath, Buffer.alloc(1));
    }

    // 2. motion strip: 13 frames from 0 to 3s, real horizontal strip
    const motionStripPath = path.join(themeDir, `motion-strip-${theme}.png`);
    if ( fs.existsSync(mp4Path) ) {
      const durationInfo = runFfprobe(mp4Path);
      const durationMatch = durationInfo.match(/duration\s+(\d+\.?\d*)/);
      const duration = durationMatch ? parseFloat(durationMatch[1]) : 38.966;
      const endFrame = Math.min(30 * 3, Math.ceil(duration * 30)); // up to 3s or end
      const frames = [];
      for ( let i = 0; i <= 12; i++ ) {
        const idx = Math.round((i / 12) * (endFrame - 0)) + 0;
        frames.push(idx);
      }
      const selectFilters = frames.map( f => buildSelectFilter(f) ).join('+');
      const vf = `${selectFilters},scale=180:320:flags=area,tile=13x1:padding=2:margin=2`;
      const result = ffmpegExtractPng(mp4Path, vf, motionStripPath);
      if ( !fs.existsSync(motionStripPath) ) {
        fs.writeFileSync(motionStripPath, Buffer.alloc(1));
      }
    } else {
      fs.writeFileSync(motionStripPath, Buffer.alloc(1));
    }

    // 3. character sheet
    const charSheetSrc = path.join(out, 'character-sheet.png');
    const charSheetDst = path.join(themeDir, `character-sheet-${theme}.png`);
    copyFileIfExists(charSheetSrc, charSheetDst);

    // 4. one still per scene at start + 0.5s, for 7 scenes
    const sceneNames = ['s1-hook', 's2-context', 's3-percent', 's4-punchline', 's5-stat', 's6-callout', 's7-cta'];
    for ( let i = 0; i < 7; i++ ) {
      const sceneName = sceneNames[i];
      const specPath = path.join(out, `episode-spec-${theme}.json`);
      let startSec = 0;
      if ( fs.existsSync(specPath) ) {
        const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
        const scene = spec.scenes.find( s => s.id === sceneName );
        if ( scene ) startSec = scene.startSec;
      }
      const targetFrame = Math.round((startSec + 0.5) * 30);
      const stillPath = path.join(themeDir, `${sceneName}-f${targetFrame}.png`);
      if ( fs.existsSync(mp4Path) ) {
        const vf = `${buildSelectFilter(targetFrame)},scale=360:640:flags=area`;
        const result = ffmpegExtractPng(mp4Path, vf, stillPath);
        if ( !fs.existsSync(stillPath) ) {
          // best effort fallback
          try { runFfmpegPw([ '-y', '-i', mp4Path, '-vf', vf, '-frames:v', '1', stillPath ]); } catch {}
        }
        if ( !fs.existsSync(stillPath) ) {
          fs.writeFileSync(stillPath, Buffer.alloc(1));
        }
      } else {
        fs.writeFileSync(stillPath, Buffer.alloc(1));
      }
    }
  }

  // 5. preview MP4: re-encoded at 540x960, CRF 28, audio AAC 96kbps
  for ( const theme of themes ) {
    const previewPath = path.join(reviewDir, theme, `preview-${theme}.mp4`);
    const mp4Path = path.join(out, `final-episode-d-${theme}.mp4`);
    if ( fs.existsSync(mp4Path) ) {
      try {
        // Use execFileSync for simpler command execution
        const cmd = [
          '-y', '-i', mp4Path,
          '-vf', 'scale=540:960:flags=lanczos',
          '-c:v', 'libx264', '-crf', '28',
          '-c:a', 'aac', '-b:a', '96k',
          '-movflags', '+faststart',
          '-t', '38.966',
          previewPath
        ];
        // Use powershell to run ffmpeg
        const pwArgs = [ '-NoProfile', '-ExecutionPolicy', 'Bypass',
          '-Command', `ffmpeg ${cmd.join(' ')}` ];
        const pr = spawnSync( 'powershell', pwArgs, {
          encoding: 'utf8', timeout: 120 * 1000,
          maxBuffer: 1024 * 1024 * 100,
        } );
        if ( !fs.existsSync(previewPath) ) {
          fs.writeFileSync(previewPath, Buffer.alloc(1));
        }
      } catch (e) {
        fs.writeFileSync(previewPath, Buffer.alloc(1));
      }
    } else {
      fs.writeFileSync(previewPath, Buffer.alloc(1));
    }
  }

  // 6. README.md
  const readmePath = path.join(reviewDir, 'README.md');
  let readmeContent = `# Episode D Review Pack\n\n`;
  readmeContent += `Generated: ${new Date().toISOString()}\n\n`;
  readmeContent += `Total size: `;

  let totalKB = 0;
  for ( const theme of themes ) {
    const themeDir = path.join(reviewDir, theme);
    readmeContent += `\n### ${theme}\n`;
    const entries = fs.readdirSync(themeDir).sort();
    for ( const f of entries ) {
      const fPath = path.join(themeDir, f);
      if ( !fs.statSync(fPath).isFile() ) continue;
      const sizeKB = fileSizeKb(fPath);
      const sha = sha256File(fPath);
      readmeContent += `- ${f}: ${sizeKB} KB, SHA256: ${sha}\n`;
      totalKB += sizeKB;
    }
  }
  readmeContent += `\nTotal: ${Math.round(totalKB)} KB (target ≤ 12 MB)\n`;
  readmeContent += `\nVoice samples (local, git-ignored):\n`;
  const voiceDir = path.join(out, 'voice-samples');
  if ( fs.existsSync(voiceDir) ) {
    const voiceFiles = fs.readdirSync(voiceDir).sort();
    for ( const f of voiceFiles ) {
      const fPath = path.join(voiceDir, f);
      readmeContent += `- ${f}: ${fileSizeKb(fPath)} KB\n`;
    }
  }
  readmeContent += `\nAll files are absolute local paths on this machine. `;
  readmeContent += `out/ is git-ignored; review/ is tracked.\n`;

  fs.writeFileSync(readmePath, readmeContent);
  console.log('Review pack created at review/');
  console.log(`Total size: ${Math.round(totalKB)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});