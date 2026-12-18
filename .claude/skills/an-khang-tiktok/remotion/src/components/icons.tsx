import React from "react";
import { theme } from "../theme";

// Side-view hatchback. body color configurable; wheels spin via `wheelRot`.
export const Car: React.FC<{ width?: number; body?: string; wheelRot?: number }> =
  ({ width = 640, body = theme.colors.text, wheelRot = 0 }) => {
    const Wheel: React.FC<{ cx: number }> = ({ cx }) => (
      <g transform={`rotate(${wheelRot} ${cx} 205)`}>
        <circle cx={cx} cy={205} r={44} fill="#0B0D11" />
        <circle cx={cx} cy={205} r={24} fill="#3A414D" />
        {[0, 72, 144, 216, 288].map((a) => (
          <rect key={a} x={cx - 3} y={185} width={6} height={20} rx={3} fill="#8B95A5"
            transform={`rotate(${a} ${cx} 205)`} />
        ))}
        <circle cx={cx} cy={205} r={6} fill="#C9CFD8" />
      </g>
    );
    return (
      <svg width={width} height={(width * 260) / 640} viewBox="0 0 640 260">
        <ellipse cx={320} cy={250} rx={280} ry={10} fill="rgba(0,0,0,0.45)" />
        {/* body */}
        <path d="M40 200 Q36 150 80 140 L170 128 Q220 70 300 62 L420 62 Q480 66 520 125 L580 138 Q612 146 606 200 Z"
          fill={body} />
        {/* windows */}
        <path d="M200 128 Q238 84 300 80 L352 80 L352 128 Z" fill="#1E2530" />
        <path d="M368 80 L418 80 Q462 84 494 128 L368 128 Z" fill="#1E2530" />
        {/* stripe */}
        <rect x={60} y={158} width={530} height={10} rx={5} fill={theme.colors.accent} />
        {/* lights */}
        <rect x={586} y={150} width={18} height={14} rx={4} fill="#FFF7D6" />
        <rect x={40} y={150} width={14} height={14} rx={4} fill="#F87171" />
        {/* L plate (learner) */}
        <rect x={296} y={168} width={40} height={40} rx={6} fill="#FFFFFF" stroke="#DC2626" strokeWidth={4} />
        <text x={316} y={199} textAnchor="middle" fontFamily={theme.fonts.display} fontWeight={900} fontSize={30} fill="#DC2626">L</text>
        <Wheel cx={150} />
        <Wheel cx={490} />
      </svg>
    );
  };

export const CarIcon: React.FC<{ size?: number; color?: string }> = ({ size = 72, color = theme.colors.accent }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 38 L14 24 Q16 18 22 18 H42 Q48 18 50 24 L54 38" />
    <rect x={7} y={36} width={50} height={14} rx={5} />
    <circle cx={18} cy={50} r={4} fill={color} /><circle cx={46} cy={50} r={4} fill={color} />
  </svg>
);

export const ConeIcon: React.FC<{ size?: number; color?: string }> = ({ size = 72, color = theme.colors.accent }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M26 10 H38 L50 52 H14 Z" />
    <path d="M22 30 H42" /><path d="M8 54 H56" />
  </svg>
);

export const TeacherIcon: React.FC<{ size?: number; color?: string }> = ({ size = 72, color = theme.colors.accent }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round">
    <circle cx={24} cy={20} r={8} /><path d="M10 54 V46 Q10 34 24 34 Q38 34 38 46 V54" />
    <circle cx={46} cy={24} r={6} /><path d="M42 36 Q54 34 56 46 V54" />
  </svg>
);

export const SteeringWheel: React.FC<{ size?: number; color?: string }> = ({ size = 420, color = theme.colors.text }) => (
  <svg width={size} height={size} viewBox="0 0 200 200" fill="none">
    <circle cx={100} cy={100} r={86} stroke={color} strokeWidth={18} />
    <circle cx={100} cy={100} r={22} fill={color} />
    <path d="M20 96 Q60 88 80 100" stroke={color} strokeWidth={16} strokeLinecap="round" />
    <path d="M180 96 Q140 88 120 100" stroke={color} strokeWidth={16} strokeLinecap="round" />
    <path d="M100 122 V180" stroke={color} strokeWidth={16} strokeLinecap="round" />
  </svg>
);

export const Check: React.FC<{ size?: number; color?: string }> = ({ size = 40, color = theme.colors.accent }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    <circle cx={20} cy={20} r={20} fill={color} />
    <path d="M11 21 L17.5 27 L29 14" stroke={theme.colors.bg} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
