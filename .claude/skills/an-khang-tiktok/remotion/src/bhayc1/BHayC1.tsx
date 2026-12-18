// Video 2 — "Học B hay C1?" rebuilt over the C++ 3D plate (public/plate/plate2.mp4).
// The original voice/music track of the school's video is kept as is (public/vo2-goc.m4a).
// Scene cuts follow the original: 0 3 9 14 18 28 34 41 → 49 s.
import React from "react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";
import { Teacher } from "../depa/ui";

export const bc1Schema = z.object({
  hotline: z.string(),
  khaiGiang: z.string(),
  traTruoc: z.string(),
  uuDai: z.string(),
});
type Props = z.infer<typeof bc1Schema>;

export const CUT = [0, 90, 270, 420, 540, 840, 1020, 1230, 1470];
export const BC1_TOTAL = CUT[CUT.length - 1];

export const C = { green: "#1B7A3A", deep: "#0F4D25", lime: "#A3E635", ink: "#0F3D21", paper: "#FFFFFF", shadow: "0 14px 34px rgba(0,0,0,0.28)" };
export const FONT = "Be Vietnam Pro";
const pop = Easing.bezier(0.16, 1, 0.3, 1);

export const useFonts = () => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all((["700", "800", "900"] as const).map((w) => loadFont({ family: FONT, url: staticFile(`fonts/BeVietnamPro-${w}.woff2`), weight: w })))
      .then(() => continueRender(h)).catch((e) => cancelRender(e));
  }, [h, continueRender, cancelRender]);
};

// entrance (spring: scale + rise + fade) and a fast exit before the scene's cut
export const useIn = (delay: number, dur: number) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - delay, fps, config: { damping: 14, stiffness: 160, mass: 0.7 } });
  const out = interpolate(f, [dur - 9, dur - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) });
  return { opacity: Math.min(1, p * 1.4) * out, transform: `translateY(${(1 - p) * 40}px) scale(${0.85 + 0.15 * p})` };
};

export const Title: React.FC<{ delay?: number; dur: number; children: React.ReactNode; size?: number }> = ({ delay = 0, dur, children, size = 74 }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, background: C.green, borderRadius: 34, padding: "26px 40px", maxWidth: 940, boxShadow: C.shadow, border: "5px solid rgba(255,255,255,0.9)",
      fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.16, color: C.paper, textAlign: "center", whiteSpace: "pre-line" }}>
      {children}
    </div>
  );
};
export const Hi: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: C.lime }}>{children}</span>;

export const Pill: React.FC<{ delay: number; dur: number; children: React.ReactNode; size?: number }> = ({ delay, dur, children, size = 64 }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, background: C.lime, color: C.deep, fontFamily: FONT, fontWeight: 900, fontSize: size, padding: "14px 46px", borderRadius: 999,
      border: `5px solid ${C.deep}`, boxShadow: `0 8px 0 ${C.deep}, ${C.shadow}` }}>{children}</div>
  );
};
export const Sub: React.FC<{ delay: number; dur: number; children: React.ReactNode }> = ({ delay, dur, children }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, background: "rgba(255,255,255,0.94)", color: C.ink, fontFamily: FONT, fontWeight: 800, fontSize: 40, padding: "14px 30px", borderRadius: 20, boxShadow: C.shadow }}>
      {children}
    </div>
  );
};
export const Row: React.FC<{ delay: number; dur: number; children: React.ReactNode }> = ({ delay, dur, children }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, width: 900, display: "flex", alignItems: "center", gap: 22, background: C.paper, borderRadius: 24, padding: "22px 30px",
      borderBottom: `8px solid ${C.green}`, boxShadow: C.shadow, fontFamily: FONT, fontWeight: 800, fontSize: 44, color: C.ink }}>
      <Tick />{children}
    </div>
  );
};
const Tick = () => (
  <svg width={52} height={52} viewBox="0 0 52 52" style={{ flexShrink: 0 }}>
    <circle cx={26} cy={26} r={24} fill={C.green} />
    <path d="M15 27 L23 35 L38 18" stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// gift tiles: simple drawn glyphs in brand colours (no emoji)
const glyph: Record<string, React.ReactNode> = {
  kham: <><circle cx={30} cy={34} r={12} fill="none" stroke={C.green} strokeWidth={6} /><path d="M18 10 V24 a12 12 0 0 0 24 0 V10" fill="none" stroke={C.green} strokeWidth={6} /><circle cx={46} cy={46} r={6} fill={C.lime} /></>,
  hoso: <><path d="M8 16 H26 L32 22 H52 V50 H8 Z" fill={C.lime} stroke={C.green} strokeWidth={4} /></>,
  hinh: <><rect x={6} y={16} width={48} height={34} rx={6} fill={C.green} /><circle cx={30} cy={33} r={10} fill="#fff" /><rect x={20} y={10} width={16} height={8} rx={2} fill={C.green} /></>,
  cccd: <><rect x={4} y={12} width={52} height={36} rx={6} fill="#fff" stroke={C.green} strokeWidth={4} /><circle cx={18} cy={28} r={6} fill={C.green} /><path d="M30 24 H48 M30 32 H44" stroke={C.green} strokeWidth={4} /></>,
  xe: <><path d="M8 38 L14 24 H44 L52 38 V46 H8 Z" fill="#E11D2E" /><circle cx={18} cy={46} r={6} fill="#222" /><circle cx={42} cy={46} r={6} fill="#222" /></>,
  non: <><path d="M8 40 a22 22 0 0 1 44 0 Z" fill="#E11D2E" /><rect x={6} y={38} width={48} height={8} rx={4} fill="#B91C1C" /><path d="M26 22 H34 M30 18 V26" stroke="#fff" strokeWidth={4} /></>,
};
const Gift: React.FC<{ delay: number; dur: number; g: keyof typeof glyph; label: string }> = ({ delay, dur, g, label }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, width: 430, height: 168, background: C.paper, borderRadius: 26, borderBottom: `8px solid ${C.green}`, boxShadow: C.shadow,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
      <svg width={64} height={60} viewBox="0 0 60 56">{glyph[g]}</svg>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 38, color: C.ink, textAlign: "center", lineHeight: 1.1 }}>{label}</div>
    </div>
  );
};

export const Header = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f, fps, config: { damping: 13 } });
  return (
    <div style={{ position: "absolute", top: 120, left: 50, display: "flex", alignItems: "center", gap: 22, opacity: p, transform: `translateX(${(1 - p) * -60}px)` }}>
      <div style={{ width: 150, height: 150, borderRadius: "50%", background: "#fff", boxShadow: C.shadow, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Img src={staticFile("logo-ankhang.png")} style={{ width: 142, height: 142 }} />
      </div>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 44, color: "#fff", textShadow: "0 3px 10px rgba(0,0,0,0.55)", letterSpacing: 1 }}>TRƯỜNG LÁI AN KHANG</div>
    </div>
  );
};

export const Col: React.FC<{ top: number; gap?: number; children: React.ReactNode }> = ({ top, gap = 26, children }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: top, gap }}>{children}</AbsoluteFill>
);

// H-pattern gear lever (manual gearbox)
const GearH: React.FC<{ delay: number; dur: number }> = ({ delay, dur }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, width: 200, height: 200, background: "#fff", borderRadius: 40, border: `8px solid ${C.deep}`, boxShadow: C.shadow, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={130} height={140} viewBox="0 0 130 140">
        <path d="M30 30 V110 M100 30 V110 M30 70 H100" stroke={C.deep} strokeWidth={16} strokeLinecap="round" fill="none" />
        <circle cx={30} cy={26} r={16} fill={C.lime} stroke={C.deep} strokeWidth={6} />
      </svg>
    </div>
  );
};

const Badge2027: React.FC<{ dur: number }> = ({ dur }) => {
  const s = useIn(0, dur);
  return (
    <div style={{ ...s, width: 190, height: 190, borderRadius: "50%", background: C.green, border: "10px solid #fff", boxShadow: C.shadow,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT, color: "#fff" }}>
      <div style={{ fontWeight: 900, fontSize: 62, lineHeight: 1 }}>2027</div>
    </div>
  );
};

export const Bubble: React.FC<{ delay: number; dur: number }> = ({ delay, dur }) => {
  const s = useIn(delay, dur);
  return (
    <div style={{ ...s, display: "flex", alignItems: "center", gap: 10 }}>
      <Teacher size={170} />
      <div style={{ background: "#fff", borderRadius: 30, padding: "26px 36px", boxShadow: C.shadow, fontFamily: FONT, fontWeight: 900, fontSize: 50, color: C.ink }}>
        “Từ từ, thầy ở đây.”
      </div>
    </div>
  );
};

export const BHayC1: React.FC<Props> = (p) => {
  useFonts();
  const d = (i: number) => CUT[i + 1] - CUT[i];
  return (
    <AbsoluteFill style={{ background: "#7fa955" }}>
      <OffthreadVideo name="Nền 3D C++" src={staticFile("plate/plate2.mp4")} muted style={{ width: "100%", height: "100%" }} />
      <Audio name="Âm thanh gốc video 2" src={staticFile("vo2-goc.m4a")} />
      <Header />

      <Sequence name="1 · B hay C1?" from={CUT[0]} durationInFrames={d(0)} layout="none">
        <Col top={330}><Title delay={8} dur={d(0)} size={70}>{"Tân Uyên, Khánh Bình,\nTân Hiệp:\nhọc "}<Hi>B</Hi>{" hay "}<Hi>C1</Hi>?</Title></Col>
      </Sequence>

      <Sequence name="2 · B số tự động" from={CUT[1]} durationInFrames={d(1)} layout="none">
        <Col top={330}><Title dur={d(1)}>{"Xe gia đình, đi làm,\nxe điện"}</Title></Col>
        <Col top={1190}><Pill delay={22} dur={d(1)}>B số tự động</Pill><Sub delay={52} dur={d(1)}>Bằng này chỉ lái xe số tự động.</Sub></Col>
      </Sequence>

      <Sequence name="3 · B số sàn" from={CUT[2]} durationInFrames={d(2)} layout="none">
        <Col top={330}><Title dur={d(2)}>Cần lái cả xe số sàn?</Title></Col>
        <Col top={1150} gap={30}><GearH delay={10} dur={d(2)} /><Pill delay={22} dur={d(2)}>B số sàn</Pill><Sub delay={40} dur={d(2)}>Lái được cả số sàn lẫn số tự động.</Sub></Col>
      </Sequence>

      <Sequence name="4 · C1" from={CUT[3]} durationInFrames={d(3)} layout="none">
        <Col top={330}><Title dur={d(3)} size={64}>{"Có nhu cầu kinh doanh\nvận tải, tăng cơ hội\nviệc làm"}</Title></Col>
        <Col top={1250}><Pill delay={28} dur={d(3)} size={84}>C1</Pill></Col>
      </Sequence>

      <Sequence name="5 · Từ 2027" from={CUT[4]} durationInFrames={d(4)} layout="none">
        <Col top={300} gap={22}><Badge2027 dur={d(4)} /><Title delay={8} dur={d(4)} size={64}>{"Từ 2027, thi ô tô khó hơn.\n"}<Hi>Học kỹ</Hi>{" ngay từ bây giờ!"}</Title></Col>
        <Col top={1150} gap={22}>
          <Row delay={40} dur={d(4)}>Lý thuyết: nhiều câu hơn, mở rộng nội dung</Row>
          <Row delay={95} dur={d(4)}>Sa hình siết chặt hơn</Row>
          <Row delay={130} dur={d(4)}>Tăng độ khó đường trường</Row>
        </Col>
      </Sequence>

      <Sequence name="6 · Học ở An Khang" from={CUT[5]} durationInFrames={d(5)} layout="none">
        <Col top={330}><Title dur={d(5)}>Học ở An Khang</Title></Col>
        <Col top={1150} gap={22}>
          <Row delay={10} dur={d(5)}>Tập xe thoải mái</Row>
          <Row delay={40} dur={d(5)}>Ôn tập linh động</Row>
          <Row delay={70} dur={d(5)}>Thầy cô tận tâm</Row>
        </Col>
      </Sequence>

      <Sequence name="7 · Quà đăng ký" from={CUT[6]} durationInFrames={d(6)} layout="none">
        <Col top={330}><Title dur={d(6)} size={64}>Đăng ký ngay, nhận quà</Title></Col>
        <AbsoluteFill style={{ top: 1040, left: 90, width: 900, height: 600, display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 24, alignContent: "flex-start" }}>
          <Gift delay={8} dur={d(6)} g="kham" label="Khám sức khỏe" />
          <Gift delay={26} dur={d(6)} g="hoso" label="Hồ sơ" />
          <Gift delay={44} dur={d(6)} g="hinh" label="Hình thẻ" />
          <Gift delay={62} dur={d(6)} g="cccd" label="Photo CCCD" />
          <Gift delay={80} dur={d(6)} g="xe" label="Tập xe thiết bị" />
          <Gift delay={98} dur={d(6)} g="non" label={"Nón bảo hiểm An Khang"} />
        </AbsoluteFill>
      </Sequence>

      <Sequence name="8 · Khai giảng + Zalo" from={CUT[7]} durationInFrames={d(7)} layout="none">
        <Col top={290} gap={22}>
          <Title dur={d(7) + 20} size={64}>{`${p.khaiGiang} khai giảng B và C1`}</Title>
          <Pill delay={18} dur={d(7) + 20} size={48}>{`Chỉ cần trả trước ${p.traTruoc}`}</Pill>
        </Col>
        <Col top={1070} gap={22}>
          <Sub delay={30} dur={d(7) + 20}>{p.uuDai}</Sub>
          <Bubble delay={40} dur={d(7) + 20} />
          <Pill delay={62} dur={d(7) + 20} size={52}>Nhắn Zalo An Khang ngay!</Pill>
          <Sub delay={74} dur={d(7) + 20}>{`Hotline: ${p.hotline}`}</Sub>
        </Col>
      </Sequence>

      <AbsoluteFill style={{ pointerEvents: "none", boxShadow: "inset 0 0 220px rgba(0,0,0,0.25)" }} />
    </AbsoluteFill>
  );
};
