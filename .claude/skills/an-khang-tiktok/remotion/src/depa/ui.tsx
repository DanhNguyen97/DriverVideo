import type React from "react";
import { Easing, Img, Interactive, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mt } from "../meo/theme";

// Shared look for every boxed caption. Instances pass colors / size inline in `style`.
const stickerBase: React.CSSProperties = {
  fontFamily: "Be Vietnam Pro, sans-serif",
  fontWeight: 900,
  letterSpacing: "-0.02em",
  lineHeight: 1.12,
  padding: "0.16em 0.34em",
  borderRadius: 18,
  textAlign: "center",
  whiteSpace: "pre-line",
  maxWidth: 960,
  boxShadow: "0 14px 0 rgba(0,0,0,0.35)",
};

type EnterProps = {
  readonly delay?: number;
  readonly enterFrom?: "up" | "left" | "right";
  readonly tilt?: number;
};

// Pop-in with overshoot: opacity + translate + scale + rotate together, never a lone fade.
const useEnter = ({ delay = 0, enterFrom = "up", tilt = 0 }: EnterProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: mt.spring.bouncy });
  const off = 1 - p;
  const x = enterFrom === "left" ? -400 * off : enterFrom === "right" ? 400 * off : 0;
  const y = enterFrom === "up" ? 80 * off : 0;
  return {
    opacity: interpolate(p, [0, 0.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    translate: `${x}px ${y}px`,
    scale: String(interpolate(p, [0, 1], [0.6, 1])),
    rotate: `${tilt - off * 8}deg`,
  } satisfies React.CSSProperties;
};

// ---------- Sticker: editable boxed caption ----------
const StickerInner = ({
  children,
  style,
  delay,
  enterFrom,
  tilt,
}: EnterProps & { readonly children?: React.ReactNode; readonly style?: React.CSSProperties }) => {
  const enter = useEnter({ delay, enterFrom, tilt });
  return <div style={{ ...stickerBase, ...enter, ...style }}>{children}</div>;
};
export const Sticker = Interactive.create({
  Component: StickerInner,
  layout: "none",
  schema: {
    ...Interactive.childrenSchema,
    ...Interactive.textSchema,
    ...Interactive.backgroundSchema,
  },
});

// ---------- Trap: one scoring rule row ("Dừng quá vạch — TRƯỢT") ----------
const TrapInner = ({
  text,
  tag,
  fail,
  style,
  delay,
}: { readonly text: string; readonly tag: string; readonly fail: boolean; readonly style?: React.CSSProperties; readonly delay?: number }) => {
  const enter = useEnter({ delay, enterFrom: "up", tilt: 0 });
  return (
    <div style={{ ...stickerBase, fontSize: 38, backgroundColor: mt.colors.paper, color: mt.colors.ink, display: "flex",
      alignItems: "center", justifyContent: "space-between", gap: 20, width: 860, textAlign: "left", ...enter, ...style }}>
      <span>{text}</span>
      <span style={{ backgroundColor: fail ? mt.colors.hot : mt.colors.yellow, color: fail ? mt.colors.paper : mt.colors.ink,
        borderRadius: 12, padding: "4px 16px", fontSize: 34, flexShrink: 0 }}>{tag}</span>
    </div>
  );
};
export const Trap = Interactive.create({
  Component: TrapInner,
  layout: "none",
  schema: {
    text: { type: "string", default: "", description: "Lỗi" },
    tag: { type: "string", default: "TRƯỢT", description: "Mức xử lý" },
    fail: { type: "boolean", default: false, description: "Bị đình chỉ (tô đỏ)" },
  },
});

// ---------- Step: numbered how-to row ----------
const StepInner = ({
  n,
  text,
  style,
  delay,
}: { readonly n: number; readonly text: string; readonly style?: React.CSSProperties; readonly delay?: number }) => {
  const enter = useEnter({ delay, enterFrom: n % 2 ? "left" : "right", tilt: n % 2 ? -0.8 : 0.8 });
  return (
    <div style={{ ...stickerBase, fontSize: 40, backgroundColor: mt.colors.blue, color: mt.colors.paper, display: "flex",
      alignItems: "center", gap: 20, width: 860, textAlign: "left", ...enter, ...style }}>
      <span style={{ display: "inline-flex", width: 58, height: 58, borderRadius: 29, backgroundColor: mt.colors.yellow,
        color: mt.colors.ink, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</span>
      <span>{text}</span>
    </div>
  );
};
export const Step = Interactive.create({
  Component: StepInner,
  layout: "none",
  schema: {
    n: { type: "number", default: 1, integer: true, min: 1, max: 9, description: "Số thứ tự", hiddenFromList: false },
    text: { type: "string", default: "", description: "Bước" },
  },
});

// ---------- Gift card ----------
const GiftInner = ({
  title,
  sub,
  style,
  delay = 0,
  tilt = 0,
}: { readonly title: string; readonly sub: string; readonly style?: React.CSSProperties; readonly delay?: number; readonly tilt?: number }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: mt.spring.bouncy });
  return (
    <div style={{ width: 420, backgroundColor: mt.colors.paper, borderRadius: 26, padding: "26px 22px", textAlign: "center",
      boxShadow: "0 14px 0 rgba(0,0,0,0.35)", border: `6px solid ${mt.colors.yellow}`, opacity: p,
      translate: `0px ${interpolate(p, [0, 1], [80, 0]) + Math.sin((frame + delay) / 14) * 5}px`,
      scale: String(interpolate(p, [0, 1], [0.6, 1])), rotate: `${tilt}deg`, ...style }}>
      <div style={{ fontFamily: "Be Vietnam Pro", fontWeight: 900, fontSize: 30, color: mt.colors.hot }}>TẶNG</div>
      <div style={{ fontFamily: "Be Vietnam Pro", fontWeight: 900, fontSize: 50, color: mt.colors.ink, lineHeight: 1.1, whiteSpace: "pre-line" }}>{title}</div>
      <div style={{ fontFamily: "Be Vietnam Pro", fontWeight: 700, fontSize: 30, color: "#444", marginTop: 8 }}>{sub}</div>
    </div>
  );
};
export const Gift = Interactive.create({
  Component: GiftInner,
  layout: "none",
  schema: {
    title: { type: "string", default: "", description: "Quà tặng" },
    sub: { type: "string", default: "", description: "Ghi chú" },
  },
});

// ---------- Diagram card (white frame that springs in) ----------
export const Card = ({ children, height }: { readonly children: React.ReactNode; readonly height: number }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame, fps, config: mt.spring.smooth });
  return (
    <div style={{ position: "relative", width: 960, height, borderRadius: 36, overflow: "hidden", border: "8px solid #fff",
      boxShadow: "0 18px 0 rgba(0,0,0,0.35)", opacity: p, scale: String(interpolate(p, [0, 1], [0.9, 1])) }}>
      {children}
    </div>
  );
};

// ---------- Pulse wrapper for CTA buttons ----------
export const Pulse = ({ children, start }: { readonly children: React.ReactNode; readonly start: number }) => {
  const frame = useCurrentFrame();
  const k = frame > start ? Math.max(0, Math.sin((frame - start) / 7)) * 0.04 : 0;
  return <div style={{ scale: String(1 + k) }}>{children}</div>;
};

// ---------- Logo placeholder (replace with the school's logo file) ----------
export const LogoBadge = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame, fps, config: mt.spring.bouncy });
  return (
    <div style={{ position: "absolute", top: 150, left: 70, scale: String(p), rotate: `${(1 - p) * -90}deg`, width: 170, height: 170,
      borderRadius: "50%", backgroundColor: mt.colors.paper, border: `4px solid #FFFFFF`, boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
      display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
      <Img src={staticFile("logo-ankhang.png")} style={{ width: 162, height: 162 }} />
    </div>
  );
};

// ---------- Stick-figure instructor (drawn; no real person) ----------
export const Teacher = ({ size = 230, point = 0 }: { readonly size?: number; readonly point?: number }) => {
  const frame = useCurrentFrame();
  const wave = Math.sin(frame / 7) * 6 + point;
  const bob = Math.sin(frame / 12) * 3;
  const ink = "#111";
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 200 250" style={{ overflow: "visible" }}>
      <g transform={`translate(0 ${bob})`} stroke={ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <circle cx={100} cy={52} r={30} fill="#fff" />
        <path d="M68 44 Q100 10 132 44 Z" fill={mt.colors.brand} />
        <path d="M128 42 L156 46" />
        <circle cx={90} cy={56} r={3} fill={ink} stroke="none" />
        <circle cx={112} cy={56} r={3} fill={ink} stroke="none" />
        <path d="M90 70 Q101 78 112 70" />
        <path d="M100 82 L100 160" />
        <path d="M84 92 L116 92 L112 150 L88 150 Z" fill={mt.colors.brand} />
        <path d="M100 160 L78 228 M100 160 L122 228" />
        <path d="M86 100 L66 128 L88 140" />
        <g transform={`rotate(${-wave} 114 100)`}>
          <path d="M114 100 L156 78" />
          <path d="M156 78 L196 52" stroke="#8B5A2B" strokeWidth={6} />
        </g>
        <path d="M100 86 L108 104" strokeWidth={3} />
        <rect x={104} y={102} width={12} height={8} rx={3} fill="#C0C0C0" strokeWidth={3} />
      </g>
    </svg>
  );
};

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
