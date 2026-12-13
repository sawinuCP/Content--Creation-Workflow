import React from "react";
import type { FixtureChartPoint, FixtureScene } from "./fixture.js";
import { barGrow, enterMotion, pushIn, seedFrom, type EnterMotion } from "./motion.js";
import { characterParts, type Pose } from "./rig.js";
import { DECLARED_OVERLAPS, slotBoxes, type SceneKind, type SlotBox } from "./slots.js";
import { color, type KitTheme } from "./theme.js";

const FONT = 'Inter, "Helvetica Neue", Arial, sans-serif';

function Slot(props: {
  box: SlotBox;
  motion: EnterMotion;
  children: React.ReactNode;
}) {
  const { box, motion } = props;
  return (
    <div
      data-slot={box.id}
      style={{
        position: "absolute",
        left: box.left,
        top: box.top,
        width: box.right - box.left,
        height: box.bottom - box.top,
        opacity: motion.opacity,
        transform: `translateY(${motion.translateY}px) scale(${motion.scale})`,
        transformOrigin: "center center",
      }}
    >
      {props.children}
    </div>
  );
}

export function Character(props: { theme: KitTheme; pose: Pose; height: number; seed: number; drift?: number }) {
  const { theme } = props;
  const parts = characterParts({
    pose: props.pose,
    height: props.height,
    skin: color(theme, "highlight"),
    hair: color(theme, "ink"),
    shirt: color(theme, "card"),
    jacket: color(theme, "muted"),
    accent: color(theme, "accent"),
    trousers: color(theme, "ink"),
  });
  return (
    <svg
      viewBox="0 0 200 400"
      width={props.height * 0.5}
      height={props.height}
      style={{ transform: `translateX(${props.drift ?? 0}px)` }}
      aria-hidden
    >
      {parts.map((part) =>
        part.kind === "circle" ? (
          <circle key={part.id} cx={part.cx} cy={part.cy} r={part.r} fill={part.fill} transform={part.transform} />
        ) : part.kind === "rect" ? (
          <rect
            key={part.id}
            x={part.x}
            y={part.y}
            width={part.width}
            height={part.height}
            rx={part.rx}
            fill={part.fill}
            transform={part.transform}
          />
        ) : (
          <path key={part.id} d={part.d} fill={part.fill} transform={part.transform} />
        ),
      )}
    </svg>
  );
}

function Lines(props: { theme: KitTheme; count: number; width?: string }) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {Array.from({ length: props.count }, (_, index) => (
        <div
          key={index}
          style={{
            height: 10,
            width: index === props.count - 1 ? "62%" : (props.width ?? "100%"),
            borderRadius: 5,
            backgroundColor: color(props.theme, "line"),
          }}
        />
      ))}
    </div>
  );
}

export function DocumentProp(props: { theme: KitTheme; title: string; body: string }) {
  const { theme } = props;
  return (
    <div
      data-prop="document"
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: color(theme, "card"),
        border: `4px solid ${color(theme, "line")}`,
        borderRadius: 18,
        padding: 28,
        boxSizing: "border-box",
        boxShadow: "0 24px 60px rgba(0,0,0,0.18)",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <div style={{ fontSize: 26, letterSpacing: 2, fontWeight: 700, color: color(theme, "accent") }}>SEPARATION NOTICE</div>
      <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1, color: color(theme, "ink") }}>{props.title}</div>
      <div style={{ fontSize: 24, lineHeight: 1.3, color: color(theme, "muted") }}>{props.body}</div>
      <Lines theme={theme} count={4} />
    </div>
  );
}

export function ReceiptProp(props: { theme: KitTheme; rows: string[] }) {
  const { theme } = props;
  return (
    <div
      data-prop="receipt"
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: color(theme, "card"),
        border: `3px dashed ${color(theme, "line")}`,
        padding: 26,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div style={{ fontSize: 24, fontWeight: 800, color: color(theme, "ink") }}>HEADCOUNT CHANGE</div>
      {props.rows.map((row) => (
        <div key={row} style={{ fontSize: 22, color: color(theme, "muted"), borderBottom: `2px dotted ${color(theme, "line")}` }}>
          {row}
        </div>
      ))}
    </div>
  );
}

export function ChartProp(props: {
  theme: KitTheme;
  points: FixtureChartPoint[];
  frame: number;
  fps: number;
}) {
  const { theme, points } = props;
  const max = Math.max(...points.map((point) => point.value), 1);
  return (
    <div
      data-prop="chart"
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: color(theme, "card"),
        border: `3px solid ${color(theme, "line")}`,
        borderRadius: 20,
        padding: 32,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "flex-end",
        gap: 32,
      }}
    >
      {points.map((point, index) => {
        const grow = barGrow(props.frame, props.fps, index);
        const height = Math.max(6, (point.value / max) * 320) * grow;
        return (
          <div key={point.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: color(theme, "ink") }}>{point.value}</div>
            <div
              style={{
                width: "100%",
                height,
                minHeight: 6,
                borderRadius: 10,
                backgroundColor: index === 0 ? color(theme, "accent") : color(theme, "muted"),
              }}
            />
            <div style={{ fontSize: 22, color: color(theme, "muted"), textAlign: "center" }}>{point.label}</div>
          </div>
        );
      })}
    </div>
  );
}

export function SourceCard(props: { theme: KitTheme; publisher: string; title: string }) {
  const { theme } = props;
  return (
    <div
      data-prop="source-card"
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: color(theme, "card"),
        border: `4px solid ${color(theme, "line")}`,
        borderRadius: 16,
        padding: 26,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 10,
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, color: color(theme, "accent") }}>SOURCE</div>
      <div style={{ fontSize: 32, fontWeight: 700, color: color(theme, "ink") }}>{props.publisher}</div>
      <div style={{ fontSize: 24, color: color(theme, "muted") }}>{props.title}</div>
    </div>
  );
}

export function QuoteMark(props: { theme: KitTheme }) {
  return (
    <div
      aria-hidden
      style={{
        fontSize: 220,
        lineHeight: 0.8,
        fontWeight: 800,
        color: color(props.theme, "highlight"),
        fontFamily: "Georgia, serif",
      }}
    >
      &ldquo;
    </div>
  );
}

export function CaptionBar(props: { theme: KitTheme; text: string }) {
  const { theme } = props;
  return (
    <div
      data-slot="caption"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          backgroundColor: color(theme, "highlight"),
          color: color(theme, "ink"),
          fontFamily: FONT,
          fontSize: 40,
          fontWeight: 700,
          padding: "16px 28px",
          borderRadius: 10,
          maxWidth: "92%",
          textAlign: "center",
        }}
      >
        {props.text}
      </div>
    </div>
  );
}

export function InfoPanel(props: {
  theme: KitTheme;
  kicker: string;
  title: string;
  body?: string;
  size?: "hook" | "body";
  accentWord?: string;
}) {
  const { theme } = props;
  const hook = props.size === "hook";
  const title = props.accentWord
    ? props.title.split(props.accentWord).flatMap((part, index, all) =>
        index === all.length - 1
          ? [<span key={index}>{part}</span>]
          : [
              <span key={`part-${index}`}>{part}</span>,
              <span key={`accent-${index}`} style={{ color: color(theme, "accent") }}>
                {props.accentWord}
              </span>,
            ],
      )
    : props.title;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: FONT }}>
      <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 3, color: color(theme, "accent") }}>{props.kicker}</div>
      <div style={{ fontSize: hook ? 92 : 60, fontWeight: 800, lineHeight: 1.05, color: color(theme, "ink") }}>{title}</div>
      {props.body ? (
        <div style={{ fontSize: hook ? 42 : 40, fontWeight: 600, lineHeight: 1.25, color: color(theme, "muted") }}>{props.body}</div>
      ) : null}
    </div>
  );
}

export function DebugLabel(props: { debug: boolean; theme: KitTheme; label: string }) {
  if (!props.debug) return null;
  return (
    <div
      data-debug="true"
      style={{
        position: "absolute",
        left: 12,
        top: 12,
        padding: "6px 12px",
        backgroundColor: color(props.theme, "accent"),
        color: color(props.theme, "white"),
        fontFamily: "monospace",
        fontSize: 22,
        fontWeight: 700,
      }}
    >
      {props.label}
    </div>
  );
}

function slotMotion(scene: FixtureScene, id: string, frame: number, fps: number): EnterMotion {
  return enterMotion(frame, fps, seedFrom(`${scene.id}:${id}`));
}

export function SceneView(props: {
  scene: FixtureScene;
  frame: number;
  fps: number;
  theme: KitTheme;
  debug?: boolean;
}) {
  const { scene, frame, fps, theme } = props;
  const boxes = new Map(slotBoxes(scene.kind, theme.safeZones).map((box) => [box.id, box]));
  const box = (id: string): SlotBox => {
    const found = boxes.get(id);
    if (!found) throw new Error(`Scene ${scene.id} has no slot ${id}`);
    return found;
  };
  const hasCharacter = boxes.has("character");
  const characterBox = hasCharacter ? box("character") : undefined;
  const characterHeight = characterBox
    ? Math.round(Math.min((characterBox.bottom - characterBox.top) * 0.92, (characterBox.right - characterBox.left) * 2))
    : 0;
  const drift = Math.sin((frame / fps) * 1.2) * 4;
  const push = pushIn(frame, 120, 0.02);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        backgroundColor: color(theme, "paper"),
        fontFamily: FONT,
      }}
    >
      {scene.kind === "hook" ? (
        <Slot box={box("title")} motion={slotMotion(scene, "title", frame, fps)}>
          <InfoPanel theme={theme} kicker={scene.kicker} title={scene.title} body={scene.body} size="hook" accentWord={scene.accentWord} />
        </Slot>
      ) : null}

      {scene.kind === "payoff" ? (
        <Slot box={box("title")} motion={slotMotion(scene, "title", frame, fps)}>
          <InfoPanel theme={theme} kicker={scene.kicker} title={scene.title} body={scene.body} size="body" accentWord={scene.accentWord} />
        </Slot>
      ) : null}

      {scene.kind === "context" || scene.kind === "artifact" ? (
        <>
          <Slot box={box("title")} motion={slotMotion(scene, "title", frame, fps)}>
            <InfoPanel theme={theme} kicker={scene.kicker} title={scene.title} accentWord={scene.accentWord} />
          </Slot>
          <Slot box={box("body")} motion={slotMotion(scene, "body", frame, fps)}>
            <div style={{ fontSize: 40, lineHeight: 1.3, color: color(theme, "muted") }}>{scene.body}</div>
          </Slot>
        </>
      ) : null}

      {scene.kind === "chart" ? (
        <>
          <Slot box={box("title")} motion={slotMotion(scene, "title", frame, fps)}>
            <InfoPanel theme={theme} kicker={scene.kicker} title={scene.title} size="body" />
          </Slot>
          <Slot box={box("chart")} motion={slotMotion(scene, "chart", frame, fps)}>
            <ChartProp theme={theme} points={scene.chart ?? []} frame={frame} fps={fps} />
          </Slot>
          <Slot box={box("note")} motion={slotMotion(scene, "note", frame, fps)}>
            <div style={{ fontSize: 32, color: color(theme, "muted") }}>{scene.body}</div>
          </Slot>
        </>
      ) : null}

      {scene.kind === "quote" ? (
        <>
          <Slot box={box("mark")} motion={slotMotion(scene, "mark", frame, fps)}>
            <QuoteMark theme={theme} />
          </Slot>
          <Slot box={box("quote")} motion={slotMotion(scene, "quote", frame, fps)}>
            <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.12, color: color(theme, "ink") }}>{scene.title}</div>
          </Slot>
          <Slot box={box("attribution")} motion={slotMotion(scene, "attribution", frame, fps)}>
            <div style={{ fontSize: 36, color: color(theme, "muted") }}>{scene.body}</div>
          </Slot>
        </>
      ) : null}

      {scene.kind === "source-card" ? (
        <>
          <Slot box={box("title")} motion={slotMotion(scene, "title", frame, fps)}>
            <InfoPanel theme={theme} kicker={scene.kicker} title={scene.title} size="body" />
          </Slot>
          <Slot box={box("body")} motion={slotMotion(scene, "body", frame, fps)}>
            <div style={{ fontSize: 40, color: color(theme, "muted") }}>{scene.body}</div>
          </Slot>
          <Slot box={box("source")} motion={slotMotion(scene, "source", frame, fps)}>
            <SourceCard theme={theme} publisher={scene.source?.publisher ?? ""} title={scene.source?.title ?? ""} />
          </Slot>
        </>
      ) : null}

      {hasCharacter ? (
        <Slot box={box("character")} motion={slotMotion(scene, "character", frame, fps)}>
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", transform: `scale(${push})` }}>
            <Character theme={theme} pose={scene.pose} height={characterHeight} seed={seedFrom(scene.id)} drift={drift} />
          </div>
        </Slot>
      ) : null}

      {scene.kind === "artifact" ? (
        <Slot box={box("prop")} motion={slotMotion(scene, "prop", frame, fps)}>
          <DocumentProp theme={theme} title={scene.title} body="The reason code says automation." />
        </Slot>
      ) : null}

      <Slot box={box("caption")} motion={slotMotion(scene, "caption", frame, fps)}>
        <CaptionBar theme={theme} text={scene.caption} />
      </Slot>

      <DebugLabel debug={props.debug === true} theme={theme} label={`${scene.kind} f${frame}`} />
    </div>
  );
}

export { DECLARED_OVERLAPS };
export type { SceneKind };
