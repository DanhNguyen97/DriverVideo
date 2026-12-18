// theme.ts — single source of truth. Never inline colors/easings in components.
import { Easing } from "remotion";

export const theme = {
  colors: {
    bg: "#0D1015",
    bgAlt: "#161B22",
    surface: "rgba(255,255,255,0.06)",
    border: "rgba(255,255,255,0.12)",
    primary: "#FFC727", // HERO: road-sign yellow — max one element per frame
    primaryInk: "#14110A",
    accent: "#34D399",
    text: "#F5F5F4",
    textDim: "#A8A29E",
    glow: "rgba(255, 199, 39, 0.45)",
    road: "#1C2129",
  },
  fonts: {
    display: "'Be Vietnam Pro', sans-serif",
    body: "'Be Vietnam Pro', sans-serif",
  },
  ease: {
    out: Easing.bezier(0.16, 1, 0.3, 1),
    inOut: Easing.bezier(0.83, 0, 0.17, 1),
    in: Easing.bezier(0.7, 0, 0.84, 0),
  },
  spring: {
    snappy: { damping: 14, stiffness: 160, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 11, stiffness: 170, mass: 0.7 },
  },
  bpm: 120,
} as const;

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
