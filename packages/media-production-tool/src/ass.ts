import type { CaptionTrack } from "@content-workflow/domain-schemas";
import { captionFontSize, captionMarginV, SAFE_AREA } from "@content-workflow/composition-templates";

function assTime(ms: number): string {
  const clamped = Math.max(0, ms);
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const cs = Math.floor((clamped % 1000) / 10);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

export function captionsToAss(
  track: CaptionTrack,
  size: { width: number; height: number },
  styleId: string,
): string {
  const font = captionFontSize(size.height, styleId);
  const marginV = captionMarginV(size.height);
  const marginL = Math.round(size.width * SAFE_AREA.sidePct);
  const alignment = styleId === "lower-third-safe" ? 2 : 2;
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${size.width}
PlayResY: ${size.height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,${font},&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,0,${alignment},${marginL},${marginL},${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const events = track.pages.map((page) => {
    const text = page.lines.map(escapeAss).join("\\N");
    return `Dialogue: 0,${assTime(page.startMs)},${assTime(page.endMs)},Default,,0,0,0,,${text}`;
  });
  return `${header}${events.join("\n")}\n`;
}

function escapeAss(text: string): string {
  return text.replaceAll("\\", "\\\\").replaceAll("{", "(").replaceAll("}", ")");
}

export function assertCaptionsInSafeArea(size: { width: number; height: number }): string[] {
  const findings: string[] = [];
  const marginV = captionMarginV(size.height);
  const topLimit = size.height * SAFE_AREA.topPct;
  const captionTop = size.height - marginV - captionFontSize(size.height, "bold-centered-safe") * 2.2;
  if (captionTop < topLimit) findings.push("caption-block-exceeds-top-safe-area");
  const side = size.width * SAFE_AREA.sidePct;
  if (side < 8) findings.push("caption-side-margin-too-small");
  return findings;
}
