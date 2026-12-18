// Theme for the "sticker text" style (bright brand green + bold boxed captions).
import { Easing } from "remotion";

export const mt = {
  colors: {
    brand: "#0E8A3E",       // school green (swap for the real brand color)
    brandDark: "#075A28",
    brandLight: "#2FBF63",
    paper: "#FFFFFF",
    hot: "#E11D2E",          // HERO red — alarm words only, one element per frame
    blue: "#1D4ED8",
    yellow: "#FFD84D",
    ink: "#111111",
    shadow: "rgba(0,0,0,0.35)",
  },
  fonts: { display: "'Be Vietnam Pro', sans-serif" },
  ease: {
    out: Easing.bezier(0.16, 1, 0.3, 1),
    inOut: Easing.bezier(0.83, 0, 0.17, 1),
    in: Easing.bezier(0.7, 0, 0.84, 0),
  },
  spring: {
    snappy: { damping: 14, stiffness: 180, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 10, stiffness: 190, mass: 0.7 },
  },
  bpm: 120,
  // Placeholders the user replaces:
  school: "TRƯỜNG LÁI XE",
  phone: "09xx xxx xxx",
} as const;

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
