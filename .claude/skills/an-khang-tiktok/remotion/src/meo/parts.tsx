import React from "react";
import { AbsoluteFill, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mt, clamp } from "./theme";

// ---------- Layer 1: brand background (or real clip when provided) ----------
export const Background: React.FC<{ clip?: string }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const drift = Math.sin(frame / 60) * 40;
  if (clip) {
    const scale = interpolate(frame, [0, durationInFrames], [1, 1.08], { easing: mt.ease.inOut, ...clamp });
    return (
      <AbsoluteFill>
        <OffthreadVideo src={staticFile(clip)} muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0.05) 35%, rgba(0,0,0,0.05) 60%, rgba(0,0,0,0.5))" }} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${mt.colors.brandLight} 0%, ${mt.colors.brand} 45%, ${mt.colors.brandDark} 100%)` }}>
      {/* soft light blobs */}
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", top: -420 + drift, left: -360,
        background: "radial-gradient(circle, rgba(255,255,255,0.22), transparent 62%)", filter: "blur(40px)" }} />
      <div style={{ position: "absolute", width: 900, height: 900, borderRadius: "50%", bottom: -380, right: -300 - drift,
        background: `radial-gradient(circle, ${mt.colors.yellow}33, transparent 65%)`, filter: "blur(50px)" }} />
      {/* moving lane-dash pattern */}
      <AbsoluteFill style={{ opacity: 0.1, transform: "rotate(-18deg) scale(1.6)",
        backgroundImage: "repeating-linear-gradient(90deg, #fff 0 18px, transparent 18px 260px), repeating-linear-gradient(180deg, transparent 0 70px, rgba(0,0,0,1) 70px 140px)",
        backgroundBlendMode: "multiply", backgroundPosition: `0 ${frame * 6}px` }} />
    </AbsoluteFill>
  );
};

// ---------- Layer 4/5: light grade + grain + vignette ----------
export const Finish: React.FC = () => {
  const frame = useCurrentFrame();
  const noise = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ backgroundColor: mt.colors.yellow, mixBlendMode: "soft-light", opacity: 0.12 }} />
      <AbsoluteFill style={{ backgroundImage: noise, backgroundSize: "220px", opacity: 0.06, mixBlendMode: "overlay",
        backgroundPosition: `${(frame * 7) % 220}px ${(frame * 13) % 220}px` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.35) 100%)" }} />
    </AbsoluteFill>
  );
};

// ---------- Sticker: boxed caption that pops in with overshoot + tilt ----------
export const Sticker: React.FC<{
  children: React.ReactNode; delay?: number; bg: string; color: string; size: number;
  tilt?: number; from?: "left" | "right" | "up"; style?: React.CSSProperties;
}> = ({ children, delay = 0, bg, color, size, tilt = 0, from = "up", style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: mt.spring.bouncy });
  const off = interpolate(p, [0, 1], [1, 0]);
  const tx = from === "left" ? -400 * off : from === "right" ? 400 * off : 0;
  const ty = from === "up" ? 80 * off : 0;
  return (
    <div style={{
      opacity: interpolate(p, [0, 0.4], [0, 1], clamp),
      transform: `translate(${tx}px, ${ty}px) scale(${interpolate(p, [0, 1], [0.6, 1])}) rotate(${tilt + off * -8}deg)`,
      background: bg, color, fontFamily: mt.fonts.display, fontWeight: 900, fontSize: size,
      letterSpacing: "-0.02em", lineHeight: 1.12, padding: `${size * 0.16}px ${size * 0.34}px`, borderRadius: 18,
      textAlign: "center", whiteSpace: "pre-line", maxWidth: 960, boxShadow: `0 14px 0 ${mt.colors.shadow}`, ...style,
    }}>{children}</div>
  );
};

// ---------- Logo badge (placeholder: replace with the school's real logo file) ----------
export const LogoBadge: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame, fps, config: mt.spring.bouncy });
  return (
    <div style={{ position: "absolute", top: 150, left: 70, transform: `scale(${p}) rotate(${(1 - p) * -90}deg)`,
      width: 170, height: 170, borderRadius: "50%", background: mt.colors.paper, border: `8px solid ${mt.colors.brand}`,
      boxShadow: "0 10px 30px rgba(0,0,0,0.3)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
      <svg width={70} height={70} viewBox="0 0 200 200" fill="none">
        <circle cx={100} cy={100} r={82} stroke={mt.colors.brand} strokeWidth={22} />
        <circle cx={100} cy={100} r={22} fill={mt.colors.brand} />
        <path d="M24 96 Q60 88 80 100 M176 96 Q140 88 120 100 M100 122 V178" stroke={mt.colors.brand} strokeWidth={18} strokeLinecap="round" />
      </svg>
      <div style={{ fontFamily: mt.fonts.display, fontWeight: 900, fontSize: 22, color: mt.colors.brand, marginTop: 4, letterSpacing: "0.04em" }}>LOGO</div>
    </div>
  );
};

// ---------- Progress pill "2/5" ----------
export const Progress: React.FC<{ index: number; total: number }> = ({ index, total }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ position: "absolute", top: 190, right: 70, display: "flex", gap: 12 }}>
      {Array.from({ length: total }).map((_, i) => {
        const on = i <= index;
        const p = i === index ? spring({ frame: frame - 4, fps, config: mt.spring.snappy }) : 1;
        return <div key={i} style={{ width: i === index ? 26 + 34 * p : 26, height: 26, borderRadius: 13,
          background: on ? mt.colors.yellow : "rgba(255,255,255,0.35)" }} />;
      })}
    </div>
  );
};

// ---------- Icons (thick line style, drawn in SVG) ----------
type IconP = { size?: number; color?: string };
const S = (size: number, color: string, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
export const IdIcon: React.FC<IconP> = ({ size = 200, color = mt.colors.brand }) => S(size, color, <>
  <rect x={6} y={14} width={52} height={36} rx={5} /><circle cx={21} cy={30} r={6} /><path d="M12 43 Q21 34 30 43" />
  <path d="M36 26 H51 M36 33 H51 M36 40 H46" /></>);
export const ClockIcon: React.FC<IconP> = ({ size = 200, color = mt.colors.brand }) => S(size, color, <>
  <circle cx={32} cy={34} r={22} /><path d="M32 22 V34 L40 40" /><path d="M24 6 H40 M32 6 V12" /></>);
export const MoonIcon: React.FC<IconP> = ({ size = 200, color = mt.colors.brand }) => S(size, color, <>
  <path d="M42 10 A22 22 0 1 0 54 40 A17 17 0 0 1 42 10 Z" /><path d="M46 18 h6 l-6 7 h6" /></>);
export const BookIcon: React.FC<IconP> = ({ size = 200, color = mt.colors.brand }) => S(size, color, <>
  <path d="M8 14 Q20 10 32 16 Q44 10 56 14 V52 Q44 48 32 54 Q20 48 8 52 Z" /><path d="M32 16 V54" />
  <path d="M44 24 V34" stroke={mt.colors.hot} /><circle cx={44} cy={40} r={1.5} fill={mt.colors.hot} stroke={mt.colors.hot} /></>);
export const ConeIcon2: React.FC<IconP> = ({ size = 200, color = mt.colors.brand }) => S(size, color, <>
  <path d="M27 8 H37 L50 52 H14 Z" /><path d="M21 32 H43" /><path d="M8 54 H56" /></>);
export const ChatIcon: React.FC<IconP> = ({ size = 200, color = mt.colors.brand }) => S(size, color, <>
  <path d="M10 14 H54 V42 H30 L18 52 V42 H10 Z" /><path d="M20 26 H44 M20 33 H36" /></>);
