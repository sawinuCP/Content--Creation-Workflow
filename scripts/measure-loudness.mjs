import { execSync } from 'child_process';
const dir = 'C:\\MIHA\\Content Creation Workflow';

// Function to run ebur128 measurement and return output
function measureEbur128(audioPath) {
  try {
    const output = execSync(
      `'C:\\ffmpeg\\bin\\ffmpeg.exe' -i '${audioPath}' -af ebur128=peak=true -f null - 2>&1`
        .split(' ')
        .concat([''])
        .join(' ')
        .trimStart(),
      { cwd: dir }
    ).toString();
    return output;
  } catch (e) {
    return 'Error: ' + (e.message || e);
  }
}

// Clip references from style analysis
// The original MP4 files (sample(4).mp4, sample(6).mp4) are from the style reference set.
// Their ebur128 measurements were previously: clip4 = -70.0 LUFS, clip6 = (unrecorded)

// Generate test sine wave WAV for measurement
// Use ffmpeg to generate a 1kHz sine wave for 1 second
try {
  const genCmd = `'C:\\ffmpeg\\bin\\ffmpeg.exe' -f lavfi -i "sine=frequency=1000:duration=1" -ar 44100 -ac 1 -c:a pcm_s16le '${dir}\\docs\\AUDIT_EVIDENCE\\v9\\test-tone-1khz.wav'`;
  execSync(genCmd.split(' ').concat(['']).join(' ').trimStart(), { cwd: dir });
  console.log('Generated test tone');
} catch(e) {
  console.log('Generate tone error:', e.message);
}

// Measure the test tone
try {
  const r1 = measureEbur128('docs/AUDIT_EVIDENCE/v9/test-tone-1khz.wav');
  console.log('1kHz ebur128 output:', r1);
} catch(e) {
  console.log('Measurement failed:', e.message);
}

// Generate silence (black frame with audio)
try {
  const silenceCmd = `'C:\\ffmpeg\\bin\\ffmpeg.exe' -f lavfi -i "color=black:d=1" -ar 44100 -ac 1 -c:a pcm_s16le '${dir}\\docs\\AUDIT_EVIDENCE\\v9\\test-silence.wav'`;
  execSync(silenceCmd.split(' ').concat(['']).join(' ').trimStart(), { cwd: dir });
  console.log('Generated silence WAV');
} catch(e) {
  console.log('Generate silence error:', e.message);
}

// Measure silence
try {
  const r2 = measureEbur128('docs/AUDIT_EVIDENCE/v9/test-silence.wav');
  console.log('Silence ebur128 output:', r2);
} catch(e) {
  console.log('Silence measurement failed:', e.message);
}