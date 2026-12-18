// Video 3 — "POV thi sa hình A1": first-person ride (figure 8, straight line), two common errors,
// health-check offer, Zalo CTA. Background: C++ plate (public/plate/plate3.mp4, scene cuts in engine/cuts3.txt).
// Voice: HoaiMy public/vo3/1..7.mp3, each line starts VO_IN frames after its scene cut.
// Legal sources shown on screen: TT 12/2025/TT-BCA (current scoring), TT 108/2026/TT-BCA (signals from 1/3/2027).
import React from "react";
import { z } from "zod";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Bubble, C, Col, FONT, Header, Hi, Pill, Row, Sub, Title, useFonts, useIn } from "../bhayc1/BHayC1";

export const a1Schema = z.object({ hotline: z.string(), giaKham: z.string() });
type Props = z.infer<typeof a1Schema>;

// voice lengths (frames @30) → scene lengths; keep in sync with engine/cuts3.txt
export const VO_IN = 8;
export const VO_LEN = [165, 185, 155, 306, 257, 228, 85];
const PAD = [14, 14, 14, 16, 16, 16, 60];
export const SCENE = VO_LEN.map((v, i) => VO_IN + v + PAD[i]);
export const CUT3 = SCENE.reduce<number[]>((a, d) => [...a, a[a.length - 1] + d], [0]);
export const A1_TOTAL = CUT3[CUT3.length - 1];

const RED = "#E11D2E";
const ErrorTag: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => {
  const s = useIn(0, dur);
  return (
    <div style={{ ...s, background: RED, color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 72, padding: "18px 44px", borderRadius: 26,
      border: "6px solid #fff", boxShadow: "0 14px 34px rgba(0,0,0,0.3)", letterSpacing: 1 }}>{children}</div>
  );
};
const Source: React.FC<{ delay: number; dur: number; children: React.ReactNode }> = ({ delay, dur, children }) => {
  const s = useIn(delay, dur);
  return <div style={{ ...s, fontFamily: FONT, fontWeight: 700, fontSize: 30, color: "#fff", background: "rgba(15,61,33,0.78)", padding: "8px 20px", borderRadius: 12 }}>{children}</div>;
};
// blinking turn-signal arrow (on 15 frames / off 15 frames, like the dash lamp)
const Blinker: React.FC<{ dir: "trai" | "phai"; dur: number }> = ({ dir, dur }) => {
  const f = useCurrentFrame();
  const s = useIn(0, dur);
  const on = f % 30 < 15;
  return (
    <div style={{ ...s, width: 150, height: 150, borderRadius: 34, background: "#1d2026", border: "6px solid #fff", display: "flex", alignItems: "center", justifyContent: "center",
      boxShadow: on ? "0 0 46px rgba(92,255,106,0.85)" : "0 10px 24px rgba(0,0,0,0.3)" }}>
      <svg width={100} height={90} viewBox="0 0 100 90" style={{ transform: dir === "trai" ? "scaleX(-1)" : undefined }}>
        <path d="M10 30 H55 V8 L92 45 L55 82 V60 H10 Z" fill={on ? "#5CFF6A" : "#29452c"} />
      </svg>
    </div>
  );
};
const Minus5: React.FC<{ delay: number; dur: number }> = ({ delay, dur }) => {
  const f = useCurrentFrame();
  const s = useIn(delay, dur);
  const pulse = 1 + 0.06 * Math.sin(Math.max(0, f - delay) * 0.35);
  return (
    <div style={{ ...s, transform: `${s.transform} scale(${pulse})`, width: 190, height: 190, borderRadius: "50%", background: RED, border: "8px solid #fff",
      display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 900, fontSize: 76, color: "#fff", boxShadow: "0 14px 34px rgba(0,0,0,0.3)" }}>−5</div>
  );
};

export const A1Pov: React.FC<Props> = (p) => {
  useFonts();
  const d = (i: number) => SCENE[i];
  const f = useCurrentFrame();
  const flash = interpolate(f, [CUT3[3], CUT3[3] + 6, CUT3[3] + 18], [0, 0.35, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.quad) })
    + interpolate(f, [CUT3[4] + 50, CUT3[4] + 56, CUT3[4] + 70], [0, 0.35, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#7fa955" }}>
      <OffthreadVideo name="Nền 3D C++" src={staticFile("plate/plate3.mp4")} muted style={{ width: "100%", height: "100%" }} />
      {VO_LEN.map((_, i) => (
        <Sequence key={i} name={`Giọng ${i + 1}`} from={CUT3[i] + VO_IN} layout="none">
          <Audio name={`Câu ${i + 1}`} src={staticFile(`vo3/${i + 1}.mp3`)} />
        </Sequence>
      ))}
      <Header />

      <Sequence name="1 · Góc nhìn thí sinh" from={CUT3[0]} durationInFrames={d(0)} layout="none">
        <Col top={330} gap={22}>
          <Pill delay={4} dur={d(0)} size={46}>GÓC NHÌN THÍ SINH</Pill>
          <Title delay={10} dur={d(0)} size={80}>Thi sa hình <Hi>A1</Hi></Title>
        </Col>
        <Col top={860} gap={18}><Blinker dir="trai" dur={d(0)} /><Sub delay={20} dur={d(0)}>Xuất phát: bật xi‑nhan trái chờ hiệu lệnh</Sub></Col>
      </Sequence>

      <Sequence name="2 · Vòng số 8" from={CUT3[1]} durationInFrames={d(1)} layout="none">
        <Col top={330} gap={20}>
          <Title dur={d(1)} size={76}>Vòng số <Hi>8</Hi></Title>
          <Row delay={30} dur={d(1)}>Nhìn xa theo hướng sắp đi</Row>
          <Row delay={70} dur={d(1)}>Ga đều, ôm cua nhẹ</Row>
          <Row delay={110} dur={d(1)}>Bánh xe không đè vạch</Row>
        </Col>
      </Sequence>

      <Sequence name="3 · Đường thẳng" from={CUT3[2]} durationInFrames={d(2)} layout="none">
        <Col top={330} gap={20}>
          <Title dur={d(2)} size={76}>Đường thẳng</Title>
          <Row delay={24} dur={d(2)}>Mắt nhìn tới cuối vạch</Row>
          <Row delay={80} dur={d(2)}>Tay lái giữ thật nhẹ</Row>
        </Col>
      </Sequence>

      <Sequence name="4 · Lỗi 1: quên xi‑nhan" from={CUT3[3]} durationInFrames={d(3)} layout="none">
        <Col top={320} gap={22}>
          <ErrorTag dur={d(3)}>LỖI 1: QUÊN XI‑NHAN</ErrorTag>
          <Title delay={40} dur={d(3)} size={54}>{"Từ 1/3/2027:\nbật, tắt xi‑nhan đúng lúc\nở từng hình"}</Title>
          <Sub delay={170} dur={d(3)}>Tập luôn từ bây giờ cho quen tay!</Sub>
        </Col>
        <Col top={930} gap={16}><Blinker dir="phai" dur={d(3)} /><Source delay={60} dur={d(3)}>Theo Thông tư 108/2026/TT-BCA</Source></Col>
      </Sequence>

      <Sequence name="5 · Lỗi 2: chống chân" from={CUT3[4]} durationInFrames={d(4)} layout="none">
        <Col top={320} gap={22}><ErrorTag dur={d(4)}>LỖI 2: CHỐNG CHÂN</ErrorTag></Col>
        <AbsoluteFill style={{ top: 560, left: 760, width: 220 }}><Minus5 delay={52} dur={d(4)} /></AbsoluteFill>
        <Col top={1240} gap={20}>
          <Row delay={60} dur={d(4)}>Chân chạm đất: trừ 5 điểm mỗi lần</Row>
          <Row delay={140} dur={d(4)}>Bánh xe ra ngoài hình: đình chỉ thi</Row>
          <Source delay={150} dur={d(4)}>Theo Thông tư 12/2025/TT-BCA</Source>
        </Col>
      </Sequence>

      <Sequence name="6 · Khám sức khỏe" from={CUT3[5]} durationInFrames={d(5)} layout="none">
        <Col top={300} gap={20}>
          <Title dur={d(5)} size={64}>Khóa cuối sắp thi?</Title>
          <Pill delay={30} dur={d(5)} size={44}>{`Khám sức khỏe tập trung ${p.giaKham}`}</Pill>
        </Col>
        <Col top={1120} gap={20}>
          <Row delay={90} dur={d(5)}>Không phải tự xếp hàng bệnh viện</Row>
          <Row delay={130} dur={d(5)}>Dành cho thí sinh khóa cuối</Row>
        </Col>
      </Sequence>

      <Sequence name="7 · Nhắn Zalo" from={CUT3[6]} durationInFrames={d(6) + 20} layout="none">
        <Col top={330} gap={24}>
          <Title dur={d(6) + 20} size={64}>Đăng ký khám & ôn thi A1</Title>
        </Col>
        <Col top={1100} gap={24}>
          <Bubble delay={10} dur={d(6) + 20} />
          <Pill delay={22} dur={d(6) + 20} size={54}>Nhắn Zalo An Khang ngay!</Pill>
          <Sub delay={32} dur={d(6) + 20}>{`Hotline: ${p.hotline}`}</Sub>
        </Col>
      </Sequence>

      <AbsoluteFill style={{ pointerEvents: "none", background: RED, opacity: flash }} />
      <AbsoluteFill style={{ pointerEvents: "none", boxShadow: "inset 0 0 220px rgba(0,0,0,0.25)" }} />
    </AbsoluteFill>
  );
};
