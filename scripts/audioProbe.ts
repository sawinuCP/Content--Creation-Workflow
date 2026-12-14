/** Parse ffmpeg volumedetect stderr. */
export function parseVolumeDetect(stderr: string): { meanDb: number; maxDb: number } | null {
  const mean = /mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/.exec(stderr);
  const max = /max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/.exec(stderr);
  if (!mean || !max) return null;
  return { meanDb: Number(mean[1]), maxDb: Number(max[1]) };
}

/** A final video must carry audible sound: mean louder than -35 dB and a peak above -12 dB. */
export function audioIsAudible(v: { meanDb: number; maxDb: number } | null): boolean {
  return !!v && v.meanDb > -35 && v.maxDb > -12;
}
