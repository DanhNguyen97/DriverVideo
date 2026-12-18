import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/be-vietnam-pro/900.css";
import { mt, clamp } from "./theme";
import { Background, Finish, LogoBadge, Sticker } from "./parts";
import { Car } from "../components/icons";
import { TopCar } from "./XeTapLai";

// ---------- shared bits ----------
const SlideExit: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const t = [duration - 10, duration];
  const x = interpolate(frame, t, [0, -1200], { easing: mt.ease.in, ...clamp });
  const r = interpolate(frame, t, [0, -5], { easing: mt.ease.in, ...clamp });
  return <AbsoluteFill style={{ transform: `translateX(${x}px) rotate(${r}deg)` }}>{children}</AbsoluteFill>;
};

// Stick-figure driving instructor with a pointer (drawn, no real person)
const Teacher: React.FC<{ size?: number; point?: number }> = ({ size = 230, point = 0 }) => {
  const frame = useCurrentFrame();
  const wave = Math.sin(frame / 7) * 6 + point;
  const bob = Math.sin(frame / 12) * 3;
  const ink = "#111";
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 200 250" style={{ overflow: "visible" }}>
      <g transform={`translate(0 ${bob})`} stroke={ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <circle cx={100} cy={52} r={30} fill="#fff" />
        {/* cap */}
        <path d="M68 44 Q100 10 132 44 Z" fill={mt.colors.brand} />
        <path d="M128 42 L156 46" />
        {/* face */}
        <circle cx={90} cy={56} r={3} fill={ink} stroke="none" />
        <circle cx={112} cy={56} r={3} fill={ink} stroke="none" />
        <path d="M90 70 Q101 78 112 70" />
        {/* body + shirt */}
        <path d="M100 82 L100 160" />
        <path d="M84 92 L116 92 L112 150 L88 150 Z" fill={mt.colors.brand} stroke={ink} />
        <path d="M100 160 L78 228 M100 160 L122 228" />
        {/* left arm on hip, right arm pointing */}
        <path d="M86 100 L66 128 L88 140" />
        <g transform={`rotate(${-wave} 114 100)`}>
          <path d="M114 100 L156 78" />
          <path d="M156 78 L196 52" stroke="#8B5A2B" strokeWidth={6} />
        </g>
        {/* whistle */}
        <path d="M100 86 L108 104" strokeWidth={3} />
        <rect x={104} y={102} width={12} height={8} rx={3} fill="#C0C0C0" strokeWidth={3} />
      </g>
    </svg>
  );
};

// A "TRƯỢT" / "-5" trap row
const Trap: React.FC<{ text: string; tag: string; delay: number; fail?: boolean }> = ({ text, tag, delay, fail }) => (
  <Sticker delay={delay} bg={mt.colors.paper} color={mt.colors.ink} size={38} tilt={0}
    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, width: 860, maxWidth: 860, textAlign: "left" }}>
    <span>{text}</span>
    <span style={{ background: fail ? mt.colors.hot : mt.colors.yellow, color: fail ? mt.colors.paper : mt.colors.ink,
      borderRadius: 12, padding: "4px 16px", fontSize: 34, flexShrink: 0 }}>{tag}</span>
  </Sticker>
);

const Step: React.FC<{ n: number; text: string; delay: number }> = ({ n, text, delay }) => (
  <Sticker delay={delay} bg={mt.colors.blue} color={mt.colors.paper} size={40} tilt={n % 2 ? -0.8 : 0.8} from={n % 2 ? "left" : "right"}
    style={{ display: "flex", alignItems: "center", gap: 20, width: 860, maxWidth: 860, textAlign: "left" }}>
    <span style={{ display: "inline-flex", width: 58, height: 58, borderRadius: 29, background: mt.colors.yellow, color: mt.colors.ink,
      alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</span>
    <span>{text}</span>
  </Sticker>
);

const Card: React.FC<{ children: React.ReactNode; height: number }> = ({ children, height }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame, fps, config: mt.spring.smooth });
  return (
    <div style={{ position: "relative", width: 960, height, borderRadius: 36, overflow: "hidden", border: "8px solid #fff",
      boxShadow: `0 18px 0 ${mt.colors.shadow}`, opacity: p, transform: `scale(${interpolate(p, [0, 1], [0.9, 1])})` }}>
      {children}
    </div>
  );
};

// ---------- 1. Hook ----------
const Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const breathe = 1 + Math.sin(frame / 20) * 0.012;
  return (
    <SlideExit duration={duration}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 30, paddingBottom: 160, transform: `scale(${breathe})` }}>
        <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={80} tilt={-2}>{"2 BÀI HAY RỚT NHẤT\nSA HÌNH HẠNG B"}</Sticker>
        <Sticker delay={10} bg={mt.colors.hot} color={mt.colors.paper} size={96} tilt={1.5} from="right">{"ĐỀ-PA &\nGHÉP NGANG"}</Sticker>
        <Sticker delay={24} bg={mt.colors.blue} color={mt.colors.paper} size={46} tilt={-1}>Thầy chỉ mẹo qua bài không mất điểm</Sticker>
      </AbsoluteFill>
      <div style={{ position: "absolute", right: 40, bottom: 330 }}><Teacher size={220} /></div>
    </SlideExit>
  );
};

// ---------- 2. Đề-pa ----------
const SLOPE = { x0: 40, y0: 560, x1: 920, y1: 210 };
const SLOPE_ANG = (Math.atan2(SLOPE.y1 - SLOPE.y0, SLOPE.x1 - SLOPE.x0) * 180) / Math.PI;
const onSlope = (s: number) => ({ x: SLOPE.x0 + (SLOPE.x1 - SLOPE.x0) * s, y: SLOPE.y0 + (SLOPE.y1 - SLOPE.y0) * s });
const STOP_S = 0.64;
export const DEPA_LEN = 330;
const DePa: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // car front bumper param: climb, stop just before the line, hold, then pull away
  const climb = interpolate(frame, [12, 70], [0.1, STOP_S - 0.035], { easing: mt.ease.out, ...clamp });
  const go = interpolate(frame, [150, 200], [0, 0.4], { easing: mt.ease.in, ...clamp });
  const s = climb + go;
  const carW = 230; // drawn width of the side-view car
  const front = onSlope(s);
  const stopped = frame >= 70 && frame < 150;
  const gapP = spring({ frame: frame - 74, fps, config: mt.spring.bouncy });
  const timer = Math.max(0, Math.ceil(30 - interpolate(frame, [76, 150], [0, 4], clamp)));
  const line = onSlope(STOP_S);
  return (
    <SlideExit duration={duration}>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 330, gap: 22 }}>
        <div style={{ display: "flex", gap: 16 }}>
          <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={52} tilt={-1.5}>BÀI 3: ĐỀ-PA</Sticker>
          <Sticker delay={5} bg={mt.colors.yellow} color={mt.colors.ink} size={36} tilt={1.5} from="right">Dừng & khởi hành ngang dốc</Sticker>
        </div>
        <Card height={600}>
          <svg width={960} height={600} viewBox="0 0 960 600">
            <rect width={960} height={600} fill="#BFE3F5" />
            <circle cx={820} cy={90} r={46} fill="#FDE68A" />
            <polygon points={`${SLOPE.x0},${SLOPE.y0} ${SLOPE.x1},${SLOPE.y1} 960,${SLOPE.y1} 960,600 0,600 0,${SLOPE.y0}`} fill="#8CCB6A" />
            <polygon points={`${SLOPE.x0},${SLOPE.y0} ${SLOPE.x1},${SLOPE.y1} ${SLOPE.x1},${SLOPE.y1 + 36} ${SLOPE.x0},${SLOPE.y0 + 36}`} fill="#3C434D" />
            {/* stop line */}
            <g transform={`translate(${line.x} ${line.y}) rotate(${SLOPE_ANG})`}>
              <rect x={-6} y={0} width={12} height={36} fill="#fff" />
              <rect x={-2} y={-120} width={4} height={120} fill="#666" transform={`rotate(${-SLOPE_ANG})`} />
            </g>
            <g transform={`translate(${line.x - 14} ${line.y - 130})`}>
              <rect x={-44} y={-30} width={88} height={44} rx={8} fill={mt.colors.hot} />
              <text x={0} y={2} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={24} fill="#fff">VẠCH</text>
            </g>
            {/* car: rotate on slope, front bumper at `front` */}
            <g transform={`translate(${front.x} ${front.y}) rotate(${SLOPE_ANG})`}>
              <g transform={`translate(${-carW} ${-carW * (260 / 640) + 8})`}>
                <Car width={carW} wheelRot={frame * (stopped ? 0 : 10)} />
              </g>
            </g>
            {/* gap marker */}
            {stopped && (
              <g opacity={gapP}>
                <g transform={`translate(${front.x} ${front.y + 60}) rotate(${SLOPE_ANG})`}>
                  <path d={`M0 0 L${(STOP_S - s) * 952} 0`} stroke={mt.colors.hot} strokeWidth={5} />
                  <path d="M0 -12 L0 12" stroke={mt.colors.hot} strokeWidth={5} />
                </g>
                <g transform={`translate(${front.x + 10} ${front.y + 118}) scale(${gapP})`}>
                  <rect x={-90} y={-30} width={190} height={50} rx={12} fill={mt.colors.paper} stroke={mt.colors.hot} strokeWidth={4} />
                  <text x={5} y={6} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={28} fill={mt.colors.hot}>≤ 50 cm</text>
                </g>
                {/* countdown */}
                <g transform={`translate(120 110)`}>
                  <circle r={56} fill={mt.colors.paper} stroke={mt.colors.ink} strokeWidth={5} />
                  <text y={6} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={40} fill={mt.colors.ink}>{timer}s</text>
                  <text y={86} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={800} fontSize={22} fill={mt.colors.ink}>phải qua vạch</text>
                </g>
              </g>
            )}
          </svg>
        </Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 14, alignItems: "center", minHeight: 360 }}>
          <Sequence from={10} durationInFrames={150} layout="none">
            <Trap delay={0} text="Dừng quá vạch" tag="TRƯỢT" fail />
            <Trap delay={22} text="Tụt dốc quá 50 cm" tag="TRƯỢT" fail />
            <Trap delay={44} text="Quá 30 giây chưa qua vạch" tag="TRƯỢT" fail />
            <Trap delay={66} text="Dừng cách vạch quá 50 cm" tag="−5 ĐIỂM" />
          </Sequence>
          <Sequence from={160} layout="none">
            <Step n={1} delay={0} text="Dừng sát vạch, kéo phanh tay" />
            <Step n={2} delay={16} text="Nhả côn tới điểm bám, giữ ga đều" />
            <Step n={3} delay={32} text="Hạ phanh tay, lên dốc nhẹ nhàng" />
          </Sequence>
        </div>
      </AbsoluteFill>
    </SlideExit>
  );
};

// ---------- 3. Ghép xe ngang ----------
type Pose = { x: number; y: number; a: number };
const POSES: { f: number; p: Pose }[] = [
  { f: 0, p: { x: 300, y: 760, a: 0 } },
  { f: 50, p: { x: 300, y: 205, a: 0 } },     // drive up past the bay, stop at the prep mark
  { f: 70, p: { x: 300, y: 205, a: 0 } },     // stop
  { f: 120, p: { x: 380, y: 330, a: -38 } },  // reverse, steer right: rear swings into the bay
  { f: 150, p: { x: 430, y: 400, a: -38 } },  // straighten, back up
  { f: 200, p: { x: 488, y: 440, a: 0 } },    // counter-steer, nose comes in
];
const poseAt = (frame: number): Pose => {
  if (frame <= POSES[0].f) return POSES[0].p;
  for (let i = 1; i < POSES.length; i++) {
    const A = POSES[i - 1], B = POSES[i];
    if (frame <= B.f) {
      const k = interpolate(frame, [A.f, B.f], [0, 1], { easing: mt.ease.inOut, ...clamp });
      return { x: A.p.x + (B.p.x - A.p.x) * k, y: A.p.y + (B.p.y - A.p.y) * k, a: A.p.a + (B.p.a - A.p.a) * k };
    }
  }
  return POSES[POSES.length - 1].p;
};
export const GHEP_LEN = 360;
const GhepNgang: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = poseAt(frame);
  const BAY = { x: 425, y: 290, w: 130, h: 300 };
  const reversing = frame >= 70 && frame < 200;
  const done = spring({ frame: frame - 200, fps, config: mt.spring.bouncy });
  // breadcrumb of the rear while reversing
  const crumbs = [];
  for (let f = 74; f <= Math.min(frame, 200); f += 8) crumbs.push(poseAt(f));
  const labels: { from: number; to: number; text: string }[] = [
    { from: 50, to: 72, text: "① Dừng đúng mốc" },
    { from: 72, to: 150, text: "② Lùi, đánh lái phải" },
    { from: 150, to: 205, text: "③ Đánh ngược, kéo đầu vào" },
  ];
  const cur = labels.find((l) => frame >= l.from && frame < l.to);
  return (
    <SlideExit duration={duration}>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 330, gap: 22 }}>
        <div style={{ display: "flex", gap: 16 }}>
          <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={52} tilt={-1.5}>BÀI 8: GHÉP NGANG</Sticker>
          <Sticker delay={5} bg={mt.colors.yellow} color={mt.colors.ink} size={36} tilt={1.5} from="right">Ghép xe ngang vào nơi đỗ</Sticker>
        </div>
        <Card height={600}>
          <svg width={960} height={600} viewBox="0 120 960 600">
            <rect y={120} width={960} height={600} fill="#8CCB6A" />
            <rect x={170} y={120} width={250} height={600} fill="#3C434D" />
            <rect x={178} y={120} width={6} height={600} fill="#fff" />
            {[140, 260, 380, 500, 620].map((y) => <rect key={y} x={292} y={y} width={6} height={60} fill="#fff" opacity={0.6} />)}
            {/* bay */}
            <rect x={BAY.x} y={BAY.y} width={BAY.w} height={BAY.h} fill="#4B5563" />
            <rect x={BAY.x} y={BAY.y} width={BAY.w} height={BAY.h} fill="none" stroke="#FACC15" strokeWidth={7} strokeDasharray={frame > 200 ? "0" : "0"} />
            <text x={BAY.x + BAY.w / 2} y={BAY.y + BAY.h + 40} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={24} fill="#fff">NƠI ĐỖ</text>
            {/* prep mark */}
            <g transform={`translate(420 ${BAY.y - 70})`}>
              <rect x={-4} y={-40} width={8} height={60} fill="#fff" />
              <circle cx={0} cy={-46} r={14} fill={mt.colors.hot} />
            </g>
            {crumbs.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={6} fill={mt.colors.yellow} opacity={0.8} />)}
            <TopCar x={p.x} y={p.y} angle={p.a} body="#F8FAFC" learner />
            {reversing && (
              <g transform={`translate(${p.x} ${p.y})`}>
                <text y={-80} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={26} fill="#fff" stroke="#111" strokeWidth={6} paintOrder="stroke">R ← lùi</text>
              </g>
            )}
            {frame > 200 && (
              <g transform={`translate(${BAY.x + BAY.w / 2} ${BAY.y - 30}) scale(${done})`}>
                <circle r={32} fill={mt.colors.brandLight} stroke="#fff" strokeWidth={5} />
                <path d="M-14 0 L-4 10 L15 -10" stroke="#fff" strokeWidth={7} fill="none" strokeLinecap="round" />
              </g>
            )}
          </svg>
          {cur && (
            <div style={{ position: "absolute", left: 24, top: 24 }}>
              <Sequence from={cur.from} layout="none">
                <div style={{ background: mt.colors.blue, color: "#fff", fontFamily: mt.fonts.display, fontWeight: 900, fontSize: 34,
                  padding: "10px 22px", borderRadius: 14, boxShadow: `0 8px 0 ${mt.colors.shadow}` }}>{cur.text}</div>
              </Sequence>
            </div>
          )}
        </Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 14, alignItems: "center", minHeight: 360 }}>
          <Sequence from={10} durationInFrames={200} layout="none">
            <Trap delay={0} text="Bánh xe đè vạch" tag="−5 / LẦN" />
            <Trap delay={22} text="Đè vạch thêm mỗi 5 giây" tag="−5 ĐIỂM" />
            <Trap delay={44} text="Quá 2 phút" tag="−5 ĐIỂM" />
            <Trap delay={66} text="Kết thúc còn thân xe ngoài ô" tag="TRƯỢT" fail />
          </Sequence>
          <Sequence from={210} layout="none">
            <Step n={1} delay={0} text="Chỉnh gương chúc xuống thấy vạch" />
            <Step n={2} delay={16} text="Lùi thật chậm, nhìn đủ 2 gương" />
            <Step n={3} delay={32} text="Sắp đè vạch: dừng, tiến lên nắn lại" />
          </Sequence>
        </div>
      </AbsoluteFill>
    </SlideExit>
  );
};

// ---------- 4. Bridge ----------
const Bridge: React.FC<{ duration: number }> = ({ duration }) => (
  <SlideExit duration={duration}>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 30, paddingBottom: 160 }}>
      <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={64} tilt={-1.5}>{"MỐC CĂN MỖI XE\nMỖI KHÁC"}</Sticker>
      <Sticker delay={10} bg={mt.colors.hot} color={mt.colors.paper} size={56} tilt={1.5} from="right">{"Phải tập trên XE CHIP\ntrước ngày thi!"}</Sticker>
    </AbsoluteFill>
    <div style={{ position: "absolute", right: 50, bottom: 360 }}><Teacher size={200} point={10} /></div>
  </SlideExit>
);

// ---------- 5. Promo ----------
const Gift: React.FC<{ title: string; sub: string; delay: number; tilt: number }> = ({ title, sub, delay, tilt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: mt.spring.bouncy });
  const bob = Math.sin((frame + delay) / 14) * 5;
  return (
    <div style={{ width: 420, background: mt.colors.paper, borderRadius: 26, padding: "26px 22px", textAlign: "center",
      boxShadow: `0 14px 0 ${mt.colors.shadow}`, border: `6px solid ${mt.colors.yellow}`, opacity: p,
      transform: `translateY(${interpolate(p, [0, 1], [80, 0]) + bob}px) scale(${interpolate(p, [0, 1], [0.6, 1])}) rotate(${tilt}deg)` }}>
      <div style={{ fontFamily: mt.fonts.display, fontWeight: 900, fontSize: 30, color: mt.colors.hot }}>TẶNG</div>
      <div style={{ fontFamily: mt.fonts.display, fontWeight: 900, fontSize: 50, color: mt.colors.ink, lineHeight: 1.1, whiteSpace: "pre-line" }}>{title}</div>
      <div style={{ fontFamily: mt.fonts.display, fontWeight: 700, fontSize: 30, color: "#444", marginTop: 8 }}>{sub}</div>
    </div>
  );
};
const Promo: React.FC<{ duration: number }> = ({ duration }) => (
  <SlideExit duration={duration}>
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 380, gap: 30 }}>
      <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={60} tilt={-1.5}>{"KHÓA KHAI GIẢNG 20/12"}</Sticker>
      <Sticker delay={8} bg={mt.colors.hot} color={mt.colors.paper} size={76} tilt={1.5} from="right">{"ĐÓNG TRƯỚC 2 TRIỆU"}</Sticker>
      <div style={{ display: "flex", gap: 30, marginTop: 20 }}>
        <Gift delay={20} title={"1 GIỜ\nTẬP XE CHIP"} sub="nhận ngay" tilt={-2} />
        <Gift delay={30} title={"KHÁM\nSỨC KHỎE"} sub="miễn phí" tilt={2} />
      </div>
      <Sticker delay={46} bg={mt.colors.blue} color={mt.colors.paper} size={42} tilt={-1}>Áp dụng riêng hạng B, C1 · đến hết 28/12</Sticker>
    </AbsoluteFill>
  </SlideExit>
);

// ---------- 6. CTA ----------
const CTA: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const fade = interpolate(frame, [duration - 12, duration], [1, 0], { easing: mt.ease.in, ...clamp });
  const pulse = 1 + Math.max(0, Math.sin((frame - 30) / 7)) * 0.04 * (frame > 30 ? 1 : 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34, paddingBottom: 200, opacity: fade }}>
      <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={66} tilt={-1.5}>{"Muốn thầy kèm\n2 bài này?"}</Sticker>
      <div style={{ transform: `scale(${pulse})` }}>
        <Sticker delay={10} bg={mt.colors.hot} color={mt.colors.paper} size={74} tilt={1} from="right">{`NHẮN ZALO\n${mt.phone}`}</Sticker>
      </div>
      <Sticker delay={22} bg={mt.colors.yellow} color={mt.colors.ink} size={40} tilt={-1}>Lưu video lại để tập theo nha!</Sticker>
    </AbsoluteFill>
  );
};

// ---------- composition ----------
const PLAN = [
  { len: 90, el: (d: number) => <Hook duration={d} /> },
  { len: DEPA_LEN, el: (d: number) => <DePa duration={d} /> },
  { len: GHEP_LEN, el: (d: number) => <GhepNgang duration={d} /> },
  { len: 75, el: (d: number) => <Bridge duration={d} /> },
  { len: 165, el: (d: number) => <Promo duration={d} /> },
  { len: 90, el: (d: number) => <CTA duration={d} /> },
];
export const DG_DURATION = PLAN.reduce((a, p) => a + p.len, 0);

export const DePaGhepNgang: React.FC = () => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all(["700", "800", "900"].map((w) => document.fonts.load(`${w} 100px 'Be Vietnam Pro'`, "ĐỀ-PA GHÉP TRƯỢT ạ ố ừ")))
      .then(() => continueRender(handle));
  }, [handle]);
  let t = 0;
  const starts = PLAN.map((p) => { const s = t; t += p.len; return s; });
  const sfx = (name: string, at: number, volume: number) => (
    <Sequence key={`${name}-${at}`} from={Math.max(0, at)}><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>
  );
  return (
    <AbsoluteFill>
      <Background />
      {PLAN.map((p, i) => <Sequence key={i} from={starts[i]} durationInFrames={p.len}>{p.el(p.len)}</Sequence>)}
      <LogoBadge />
      <Finish />
      <Audio src={staticFile("sfx/music.wav")} volume={0.3} />
      {sfx("hit", 8, 0.8)}
      {starts.slice(1).map((s) => sfx("whoosh", s - 6, 0.5))}
      {[10, 32, 54, 76].map((d) => sfx("pop", starts[1] + d, 0.55))}
      {[10, 32, 54, 76].map((d) => sfx("pop", starts[2] + d, 0.55))}
      {sfx("pop", starts[2] + 200, 0.8)}
      {sfx("hit", starts[4] + 8, 0.7)}
      {sfx("horn", starts[5] + 8, 0.45)}
    </AbsoluteFill>
  );
};
