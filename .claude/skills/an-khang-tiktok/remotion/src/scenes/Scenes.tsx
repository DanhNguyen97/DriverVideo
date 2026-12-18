import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme, clamp } from "../theme";
import { Entrance, Road, SceneExit, WordReveal } from "../components/layers";
import { Car, CarIcon, Check, ConeIcon, SteeringWheel, TeacherIcon } from "../components/icons";

const hero: React.CSSProperties = {
  fontFamily: theme.fonts.display, fontWeight: 900, letterSpacing: "-0.03em",
  lineHeight: 1.05, color: theme.colors.text, textAlign: "center",
};
const body: React.CSSProperties = {
  fontFamily: theme.fonts.body, fontWeight: 500, color: theme.colors.textDim, textAlign: "center",
};

// ---------------- 1. HOOK ----------------
export const Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pill = spring({ frame: frame - 16, fps, config: theme.spring.bouncy });
  const breathe = 1 + Math.sin(frame / 22) * 0.012;
  return (
    <SceneExit duration={duration}>
      <Road speed={26} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: 380 }}>
        <div style={{ transform: `scale(${breathe})`, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <WordReveal text="SỢ TRƯỢT" delay={2} per={4} style={{ ...hero, fontSize: 150 }} />
          <div style={{ position: "relative", padding: "8px 52px" }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: 28, background: theme.colors.primary,
              transform: `scaleX(${pill}) rotate(-2deg)`, boxShadow: `0 0 60px ${theme.colors.glow}` }} />
            <WordReveal text="SA HÌNH?" delay={10} per={4}
              style={{ ...hero, fontSize: 150, color: theme.colors.primaryInk, position: "relative" }} />
          </div>
          <Entrance delay={38} rise={30}>
            <div style={{ ...body, fontSize: 44, marginTop: 30 }}>Xem hết 20 giây này nhé</div>
          </Entrance>
        </div>
      </AbsoluteFill>
    </SceneExit>
  );
};

// ---------------- 2. CONTEXT ----------------
export const Context: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drive = spring({ frame: frame - 4, fps, config: { damping: 18, stiffness: 70, mass: 1.1 } });
  const carX = interpolate(drive, [0, 1], [-1100, 0]);
  const speed = Math.max(0, 1 - drive); // blur while moving
  const bob = Math.sin(frame / 5) * 2 * (0.4 + speed);
  return (
    <SceneExit duration={duration}>
      <Road speed={8} opacity={0.55} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 470 }}>
        <Entrance delay={14} rise={30}>
          <div style={{ fontFamily: theme.fonts.body, fontWeight: 800, fontSize: 40, letterSpacing: "0.3em",
            color: theme.colors.accent, textAlign: "center" }}>KHÓA HỌC</div>
        </Entrance>
        <WordReveal text="Lái xe ô tô" delay={18} per={3} style={{ ...hero, fontSize: 124, marginTop: 20 }} />
        <WordReveal text="hạng B" delay={28} per={4} style={{ ...hero, fontSize: 170, color: theme.colors.primary,
          textShadow: `0 0 60px ${theme.colors.glow}` }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 520 }}>
        <div style={{ transform: `translateX(${carX}px) translateY(${bob}px) skewX(${-speed * 10}deg)`,
          filter: `blur(${speed * 6}px)` }}>
          <Car width={760} wheelRot={frame * 14 * (0.15 + speed)} />
        </div>
      </AbsoluteFill>
    </SceneExit>
  );
};

// ---------------- 3. BODY: 3 reasons ----------------
const reasons = [
  { Icon: CarIcon, title: "Xe tập đời mới", sub: "Êm, dễ làm quen tay lái" },
  { Icon: ConeIcon, title: "Sân sa hình chuẩn", sub: "Tập đúng bài thi sát hạch" },
  { Icon: TeacherIcon, title: "Thầy kèm 1 – 1", sub: "Sửa lỗi ngay khi tập" },
];
export const REASON_DELAYS = [16, 86, 156];

export const Reasons: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const active = REASON_DELAYS.filter((d) => frame >= d).length - 1;
  return (
    <SceneExit duration={duration}>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 400, gap: 40 }}>
        <WordReveal text="Vì sao học viên chọn trường mình?" delay={0} per={3}
          style={{ ...hero, fontWeight: 800, fontSize: 76, width: 880, marginBottom: 30 }} />
        {reasons.map(({ Icon, title, sub }, i) => {
          const d = REASON_DELAYS[i];
          const p = spring({ frame: frame - d, fps, config: theme.spring.smooth });
          const isActive = i === active;
          const hl = spring({ frame: frame - (isActive ? d + 6 : REASON_DELAYS[i + 1] ?? 9999), fps, config: theme.spring.snappy });
          const on = isActive ? hl : 1 - hl;
          const float = Math.sin((frame + i * 20) / 30) * 3;
          return (
            <div key={i} style={{
              opacity: p,
              transform: `translateX(${interpolate(p, [0, 1], [i % 2 ? 160 : -160, 0])}px) translateY(${float}px) scale(${interpolate(p, [0, 1], [0.9, 1]) * (1 + on * 0.03)})`,
              width: 880, display: "flex", alignItems: "center", gap: 36, padding: "34px 40px", borderRadius: 32,
              background: theme.colors.surface, backdropFilter: "blur(8px)",
              border: `3px solid ${on > 0.5 ? theme.colors.primary : theme.colors.border}`,
              boxShadow: on > 0.5 ? `0 0 50px ${theme.colors.glow}` : "0 30px 60px -20px rgba(0,0,0,0.6)",
            }}>
              <div style={{ width: 120, height: 120, borderRadius: 28, background: "rgba(52,211,153,0.12)",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Icon size={76} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ ...hero, textAlign: "left", fontWeight: 800, fontSize: 58 }}>{title}</div>
                <div style={{ ...body, textAlign: "left", fontSize: 36, marginTop: 10 }}>{sub}</div>
              </div>
              <div style={{ transform: `scale(${spring({ frame: frame - d - 10, fps, config: theme.spring.bouncy })})` }}>
                <Check size={56} />
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    </SceneExit>
  );
};

// ---------------- 4. PAYOFF ----------------
export const WHEEL_SETTLE = 22;
export const Payoff: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame, fps, config: theme.spring.bouncy });
  const rot = interpolate(frame, [0, WHEEL_SETTLE], [-540, 0], { easing: theme.ease.out, ...clamp });
  const blur = interpolate(frame, [0, WHEEL_SETTLE - 6], [8, 0], clamp);
  const sway = frame > WHEEL_SETTLE ? Math.sin((frame - WHEEL_SETTLE) / 14) * 6 : 0;
  const ring = interpolate(frame, [WHEEL_SETTLE, WHEEL_SETTLE + 24], [0.6, 1.8], { easing: theme.ease.out, ...clamp });
  const ringO = interpolate(frame, [WHEEL_SETTLE, WHEEL_SETTLE + 24], [0.7, 0], clamp);
  return (
    <SceneExit duration={duration}>
      <Road speed={30} opacity={0.35} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 420 }}>
        <div style={{ position: "relative", width: 460, height: 460, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "absolute", width: 460, height: 460, borderRadius: "50%",
            border: `6px solid ${theme.colors.accent}`, transform: `scale(${ring})`, opacity: ringO }} />
          <div style={{ transform: `scale(${p}) rotate(${rot + sway}deg)`, filter: `blur(${blur}px)` }}>
            <SteeringWheel size={420} />
          </div>
        </div>
        <div style={{ marginTop: 70 }}>
          <WordReveal text="Tự tin" delay={WHEEL_SETTLE} per={4}
            style={{ ...hero, fontSize: 160, color: theme.colors.primary, textShadow: `0 0 60px ${theme.colors.glow}` }} />
          <WordReveal text="cầm lái" delay={WHEEL_SETTLE + 6} per={4} style={{ ...hero, fontSize: 140 }} />
        </div>
      </AbsoluteFill>
    </SceneExit>
  );
};

// ---------------- 5. CTA ----------------
export const CTA_BUTTON = 18;
export const CTA: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const btn = spring({ frame: frame - CTA_BUTTON, fps, config: theme.spring.bouncy });
  const pulse = 1 + Math.max(0, Math.sin((frame - CTA_BUTTON - 20) / 8)) * 0.035 * (frame > CTA_BUTTON + 20 ? 1 : 0);
  const glow = 40 + Math.sin(frame / 10) * 20;
  const fadeOut = interpolate(frame, [duration - 14, duration], [1, 0], { easing: theme.ease.in, ...clamp });
  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      <Road speed={6} opacity={0.3} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: 200 }}>
        <WordReveal text="Đăng ký học" delay={0} per={3} style={{ ...hero, fontSize: 120 }} />
        <WordReveal text="ngay hôm nay" delay={9} per={3} style={{ ...hero, fontSize: 120 }} />
        <Entrance delay={16} rise={30}>
          <div style={{ ...body, fontSize: 44, marginTop: 26 }}>Nhận lịch khai giảng & học phí</div>
        </Entrance>
        <div style={{ marginTop: 80, opacity: btn,
          transform: `translateY(${interpolate(btn, [0, 1], [60, 0])}px) scale(${interpolate(btn, [0, 1], [0.7, 1]) * pulse})`,
          background: theme.colors.primary, color: theme.colors.primaryInk, borderRadius: 999,
          padding: "38px 90px", fontFamily: theme.fonts.display, fontWeight: 900, fontSize: 76, letterSpacing: "-0.02em",
          boxShadow: `0 0 ${glow}px ${theme.colors.glow}, 0 0 ${glow * 2}px rgba(255,199,39,0.2)` }}>
          NHẮN TIN NGAY
        </div>
        <Entrance delay={34} rise={20}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 90 }}>
            <div style={{ width: 16, height: 16, borderRadius: 8, background: theme.colors.accent,
              opacity: 0.6 + Math.sin(frame / 6) * 0.4 }} />
            <div style={{ fontFamily: theme.fonts.body, fontWeight: 800, fontSize: 36, letterSpacing: "0.22em",
              color: theme.colors.text }}>TRƯỜNG DẠY LÁI XE</div>
          </div>
        </Entrance>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
