import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme, clamp } from "../theme";

// ---------- Layer 1: background mesh ----------
export const BgMesh: React.FC = () => {
  const frame = useCurrentFrame();
  const d1 = Math.sin(frame / 55) * 50;
  const d2 = Math.cos(frame / 70) * 40;
  return (
    <AbsoluteFill style={{ background: theme.colors.bg }}>
      <div style={{ position: "absolute", width: 1300, height: 1300, borderRadius: "50%",
        top: -520, left: -380 + d1, filter: "blur(60px)",
        background: `radial-gradient(circle, ${theme.colors.primary}26, transparent 62%)` }} />
      <div style={{ position: "absolute", width: 1000, height: 1000, borderRadius: "50%",
        bottom: -420, right: -300 - d2, filter: "blur(70px)",
        background: `radial-gradient(circle, ${theme.colors.accent}1f, transparent 65%)` }} />
    </AbsoluteFill>
  );
};

// ---------- Perspective road with moving lane dashes ----------
export const Road: React.FC<{ speed?: number; opacity?: number }> = ({ speed = 18, opacity = 1 }) => {
  const frame = useCurrentFrame();
  const offset = frame * speed;
  return (
    <AbsoluteFill style={{ perspective: 700, perspectiveOrigin: "50% 30%", opacity, overflow: "hidden" }}>
      <div style={{
        position: "absolute", left: "50%", bottom: -200, width: 900, height: 2600,
        marginLeft: -450, transformOrigin: "50% 100%", transform: "rotateX(72deg)",
        background: `linear-gradient(90deg, transparent 0, ${theme.colors.road} 6%, ${theme.colors.road} 94%, transparent 100%)`,
      }}>
        {/* edge lines */}
        <div style={{ position: "absolute", left: 70, top: 0, bottom: 0, width: 14, background: "rgba(255,255,255,0.55)" }} />
        <div style={{ position: "absolute", right: 70, top: 0, bottom: 0, width: 14, background: "rgba(255,255,255,0.55)" }} />
        {/* center dashes */}
        <div style={{
          position: "absolute", left: "50%", marginLeft: -10, top: 0, bottom: 0, width: 20,
          backgroundImage: "repeating-linear-gradient(180deg, rgba(255,255,255,0.85) 0 120px, transparent 120px 240px)",
          backgroundPositionY: `${offset}px`,
        }} />
      </div>
      {/* horizon fade */}
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${theme.colors.bg} 22%, transparent 48%)` }} />
    </AbsoluteFill>
  );
};

// ---------- Layer 4: grade ----------
export const Grade: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <AbsoluteFill style={{ backgroundColor: theme.colors.primary, mixBlendMode: "soft-light", opacity: 0.16 }} />
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.25), transparent 25%, transparent 75%, rgba(0,0,0,0.35))" }} />
  </AbsoluteFill>
);

// ---------- Layer 5: grain + vignette ----------
export const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const noise = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`;
  return <AbsoluteFill style={{ pointerEvents: "none", backgroundImage: noise, backgroundSize: "220px",
    backgroundPosition: `${(frame * 7) % 220}px ${(frame * 13) % 220}px`, opacity: 0.07, mixBlendMode: "overlay" }} />;
};

export const Vignette: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none",
    background: "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.5) 100%)" }} />
);

// ---------- Motion helpers ----------
export const Entrance: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties; rise?: number }> =
  ({ delay = 0, children, style, rise = 50 }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const p = spring({ frame: frame - delay, fps, config: theme.spring.smooth });
    return (
      <div style={{ opacity: p,
        transform: `translateY(${interpolate(p, [0, 1], [rise, 0])}px) scale(${interpolate(p, [0, 1], [0.92, 1])})`,
        ...style }}>{children}</div>
    );
  };

export const WordReveal: React.FC<{ text: string; delay?: number; per?: number; style?: React.CSSProperties;
  wordStyle?: (i: number) => React.CSSProperties | undefined }> = ({ text, delay = 0, per = 3, style, wordStyle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 26, ...style }}>
      {text.split(" ").map((word, i) => {
        const p = spring({ frame: frame - delay - i * per, fps, config: theme.spring.snappy });
        return (
          <span key={i} style={{ display: "inline-block", opacity: p,
            transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px) scale(${interpolate(p, [0, 1], [0.85, 1])})`,
            ...(wordStyle ? wordStyle(i) : {}) }}>{word}</span>
        );
      })}
    </div>
  );
};

// Scene wrapper: fast exit (12 frames) at the end of each scene
export const SceneExit: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const t = [duration - 12, duration - 2];
  const y = interpolate(frame, t, [0, -60], { easing: theme.ease.in, ...clamp });
  const o = interpolate(frame, t, [1, 0], { easing: theme.ease.in, ...clamp });
  const s = interpolate(frame, t, [1, 1.06], { easing: theme.ease.in, ...clamp });
  const b = interpolate(frame, t, [0, 10], { easing: theme.ease.in, ...clamp });
  return <AbsoluteFill style={{ opacity: o, transform: `translateY(${y}px) scale(${s})`, filter: `blur(${b}px)` }}>{children}</AbsoluteFill>;
};
