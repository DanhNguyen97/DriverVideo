import type React from "react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, Track, interpolate, spring, staticFile, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";
import { mt } from "../meo/theme";
import { Finish } from "../meo/parts";
import { World3D } from "./World3D";
import { Car } from "../components/icons";
import { TopCar } from "../meo/XeTapLai";
import { Card, Gift, LogoBadge, Pulse, Step, Sticker, Teacher, Trap } from "./ui";

// ---------- Editable parameters (Studio sidebar / --props) ----------
export const meoSchema = z.object({
  soZalo: z.string(),
  tenTruong: z.string(),
  ngayKhaiGiang: z.string(),
  tienDongTruoc: z.string(),
  qua1: z.string(),
  qua2: z.string(),
  apDung: z.string(),
  nhacNen: z.boolean(),
  nenCpp: z.boolean(),
});
type Props = z.infer<typeof meoSchema>;

// ---------- Fonts: one merged Be Vietnam Pro file per weight (Latin + Vietnamese) ----------
const useVietnameseFonts = () => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading Be Vietnam Pro"));
  useEffect(() => {
    Promise.all(
      (["700", "800", "900"] as const).map((weight) =>
        loadFont({ family: "Be Vietnam Pro", url: staticFile(`fonts/BeVietnamPro-${weight}.woff2`), weight }),
      ),
    )
      .then(() => continueRender(handle))
      .catch((err) => cancelRender(err));
  }, [handle, continueRender, cancelRender]);
};

// =====================================================================
// Scene 1 — Hook
// =====================================================================
const Hook = () => (
  <AbsoluteFill>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", gap: 26, paddingTop: 330 }}>
      <Sticker name="Hook dòng 1" delay={0} tilt={-2} style={{ backgroundColor: "#FFFFFF", color: "#111111", fontSize: 80 }}>
        {"2 BÀI HAY RỚT NHẤT\nSA HÌNH HẠNG B"}
      </Sticker>
      <Sticker name="Hook dòng 2" delay={10} tilt={1.5} enterFrom="right" style={{ backgroundColor: "#E11D2E", color: "#FFFFFF", fontSize: 96 }}>
        {"ĐỀ-PA &\nGHÉP NGANG"}
      </Sticker>
      <Sticker name="Hook dòng 3" delay={24} tilt={-1} style={{ backgroundColor: "#1D4ED8", color: "#FFFFFF", fontSize: 46 }}>
        Thầy chỉ mẹo qua bài không mất điểm
      </Sticker>
    </AbsoluteFill>
    <div style={{ position: "absolute", right: 30, bottom: 300 }}><Teacher size={200} /></div>
  </AbsoluteFill>
);

// =====================================================================
// Scene 2 — Bài 3: dừng & khởi hành ngang dốc (diagram is computed per frame)
// =====================================================================
const SLOPE = { x0: 40, y0: 560, x1: 920, y1: 210 };
const SLOPE_ANG = (Math.atan2(SLOPE.y1 - SLOPE.y0, SLOPE.x1 - SLOPE.x0) * 180) / Math.PI;
const SLOPE_LEN = Math.hypot(SLOPE.x1 - SLOPE.x0, SLOPE.y1 - SLOPE.y0);
const onSlope = (s: number) => ({ x: SLOPE.x0 + (SLOPE.x1 - SLOPE.x0) * s, y: SLOPE.y0 + (SLOPE.y1 - SLOPE.y0) * s });
const STOP_S = 0.64;

const SlopeDiagram = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const climb = interpolate(frame, [12, 70], [0.1, STOP_S - 0.035], { easing: mt.ease.out, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const go = interpolate(frame, [212, 262], [0, 0.4], { easing: mt.ease.in, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const s = climb + go;
  const carW = 230;
  const front = onSlope(s);
  const stopped = frame >= 70 && frame < 212;
  const gapP = spring({ frame: frame - 74, fps, config: mt.spring.bouncy });
  const timer = Math.max(0, Math.ceil(30 - interpolate(frame, [76, 212], [0, 6], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const line = onSlope(STOP_S);
  return (
    <svg width={960} height={600} viewBox="0 0 960 600">
      <rect width={960} height={600} fill="#BFE3F5" />
      <circle cx={820} cy={90} r={46} fill="#FDE68A" />
      <polygon points={`${SLOPE.x0},${SLOPE.y0} ${SLOPE.x1},${SLOPE.y1} 960,${SLOPE.y1} 960,600 0,600 0,${SLOPE.y0}`} fill="#8CCB6A" />
      <polygon points={`${SLOPE.x0},${SLOPE.y0} ${SLOPE.x1},${SLOPE.y1} ${SLOPE.x1},${SLOPE.y1 + 36} ${SLOPE.x0},${SLOPE.y0 + 36}`} fill="#3C434D" />
      <g transform={`translate(${line.x} ${line.y}) rotate(${SLOPE_ANG})`}>
        <rect x={-6} y={0} width={12} height={36} fill="#fff" />
      </g>
      <rect x={line.x - 2} y={line.y - 120} width={4} height={120} fill="#666" />
      <g transform={`translate(${line.x - 14} ${line.y - 130})`}>
        <rect x={-44} y={-30} width={88} height={44} rx={8} fill={mt.colors.hot} />
        <text x={0} y={2} textAnchor="middle" fontFamily="Be Vietnam Pro" fontWeight={900} fontSize={24} fill="#fff">VẠCH</text>
      </g>
      <g transform={`translate(${front.x} ${front.y}) rotate(${SLOPE_ANG})`}>
        <g transform={`translate(${-carW} ${-carW * (260 / 640) + 8})`}>
          <Car width={carW} wheelRot={frame * (stopped ? 0 : 10)} />
        </g>
      </g>
      {stopped && (
        <g opacity={gapP}>
          <g transform={`translate(${front.x} ${front.y + 60}) rotate(${SLOPE_ANG})`}>
            <path d={`M0 0 L${(STOP_S - s) * SLOPE_LEN} 0`} stroke={mt.colors.hot} strokeWidth={5} />
            <path d="M0 -12 L0 12" stroke={mt.colors.hot} strokeWidth={5} />
          </g>
          <g transform={`translate(${front.x + 10} ${front.y + 118}) scale(${gapP})`}>
            <rect x={-90} y={-30} width={190} height={50} rx={12} fill={mt.colors.paper} stroke={mt.colors.hot} strokeWidth={4} />
            <text x={5} y={6} textAnchor="middle" fontFamily="Be Vietnam Pro" fontWeight={900} fontSize={28} fill={mt.colors.hot}>≤ 50 cm</text>
          </g>
          <g transform="translate(120 110)">
            <circle r={56} fill={mt.colors.paper} stroke={mt.colors.ink} strokeWidth={5} />
            <text y={6} textAnchor="middle" fontFamily="Be Vietnam Pro" fontWeight={900} fontSize={40} fill={mt.colors.ink}>{timer}s</text>
            <text y={86} textAnchor="middle" fontFamily="Be Vietnam Pro" fontWeight={800} fontSize={22} fill={mt.colors.ink}>phải qua vạch</text>
          </g>
        </g>
      )}
    </svg>
  );
};

const DePa = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 330, gap: 22 }}>
      <div style={{ display: "flex", gap: 16 }}>
        <Sticker name="Tên bài 3" delay={0} tilt={-1.5} style={{ backgroundColor: "#FFFFFF", color: "#111111", fontSize: 52 }}>BÀI 3: ĐỀ-PA</Sticker>
        <Sticker name="Mô tả bài 3" delay={5} tilt={1.5} enterFrom="right" style={{ backgroundColor: "#FFD84D", color: "#111111", fontSize: 36 }}>
          Dừng & khởi hành ngang dốc
        </Sticker>
      </div>
      <div style={{ height: 600 }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 14, alignItems: "center", minHeight: 360 }}>
        <Sequence name="Lỗi bài 3" from={10} durationInFrames={V.v3 - 10} layout="none">
          <Trap name="Lỗi: dừng quá vạch" delay={0} text="Dừng quá vạch" tag="TRƯỢT" fail />
          <Trap name="Lỗi: tụt dốc" delay={22} text="Tụt dốc quá 50 cm" tag="TRƯỢT" fail />
          <Trap name="Lỗi: quá 30 giây" delay={44} text="Quá 30 giây chưa qua vạch" tag="TRƯỢT" fail />
          <Trap name="Lỗi: dừng chưa tới vạch" delay={66} text="Dừng cách vạch quá 50 cm" tag="−5 ĐIỂM" fail={false} />
        </Sequence>
        <Sequence name="Cách làm bài 3" from={V.v3} layout="none">
          <Step name="Bước 1 đề-pa" delay={0} n={1} text="Dừng sát vạch, kéo phanh tay" />
          <Step name="Bước 2 đề-pa" delay={16} n={2} text="Nhả côn tới điểm bám, giữ ga đều" />
          <Step name="Bước 3 đề-pa" delay={32} n={3} text="Hạ phanh tay, lên dốc nhẹ nhàng" />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

// =====================================================================
// Scene 3 — Bài 8: ghép xe ngang (diagram is computed per frame)
// =====================================================================
type Pose = { x: number; y: number; a: number };
const POSES: { f: number; p: Pose }[] = [
  { f: 0, p: { x: 300, y: 760, a: 0 } },
  { f: 50, p: { x: 300, y: 205, a: 0 } },
  { f: 70, p: { x: 300, y: 205, a: 0 } },
  { f: 120, p: { x: 380, y: 330, a: -38 } },
  { f: 150, p: { x: 430, y: 400, a: -38 } },
  { f: 200, p: { x: 488, y: 440, a: 0 } },
];
const poseAt = (frame: number): Pose => {
  if (frame <= POSES[0].f) return POSES[0].p;
  for (let i = 1; i < POSES.length; i++) {
    const A = POSES[i - 1], B = POSES[i];
    if (frame <= B.f) {
      const k = interpolate(frame, [A.f, B.f], [0, 1], { easing: mt.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      return { x: A.p.x + (B.p.x - A.p.x) * k, y: A.p.y + (B.p.y - A.p.y) * k, a: A.p.a + (B.p.a - A.p.a) * k };
    }
  }
  return POSES[POSES.length - 1].p;
};

const ParkingDiagram = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = poseAt(frame);
  const BAY = { x: 425, y: 290, w: 130, h: 300 };
  const reversing = frame >= 70 && frame < 200;
  const done = spring({ frame: frame - 200, fps, config: mt.spring.bouncy });
  const crumbs: Pose[] = [];
  for (let f = 74; f <= Math.min(frame, 200); f += 8) crumbs.push(poseAt(f));
  const labels = [
    { from: 50, to: 72, text: "① Dừng đúng mốc" },
    { from: 72, to: 150, text: "② Lùi, đánh lái phải" },
    { from: 150, to: 205, text: "③ Đánh ngược, kéo đầu vào" },
  ];
  const cur = labels.find((l) => frame >= l.from && frame < l.to);
  const labelP = cur ? spring({ frame: frame - cur.from, fps, config: mt.spring.snappy }) : 0;
  return (
    <>
      <svg width={960} height={600} viewBox="0 120 960 600">
        <rect y={120} width={960} height={600} fill="#8CCB6A" />
        <rect x={170} y={120} width={250} height={600} fill="#3C434D" />
        <rect x={178} y={120} width={6} height={600} fill="#fff" />
        {[140, 260, 380, 500, 620].map((y) => <rect key={y} x={292} y={y} width={6} height={60} fill="#fff" opacity={0.6} />)}
        <rect x={BAY.x} y={BAY.y} width={BAY.w} height={BAY.h} fill="#4B5563" stroke="#FACC15" strokeWidth={7} />
        <text x={BAY.x + BAY.w / 2} y={BAY.y + BAY.h + 40} textAnchor="middle" fontFamily="Be Vietnam Pro" fontWeight={900} fontSize={24} fill="#fff">NƠI ĐỖ</text>
        <g transform={`translate(420 ${BAY.y - 70})`}>
          <rect x={-4} y={-40} width={8} height={60} fill="#fff" />
          <circle cx={0} cy={-46} r={14} fill={mt.colors.hot} />
        </g>
        {crumbs.map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={6} fill={mt.colors.yellow} opacity={0.8} />)}
        <TopCar x={p.x} y={p.y} angle={p.a} body="#F8FAFC" learner />
        {reversing && (
          <text x={p.x} y={p.y - 80} textAnchor="middle" fontFamily="Be Vietnam Pro" fontWeight={900} fontSize={26} fill="#fff" stroke="#111" strokeWidth={6} paintOrder="stroke">R ← lùi</text>
        )}
        {frame > 200 && (
          <g transform={`translate(${BAY.x + BAY.w / 2} ${BAY.y - 30}) scale(${done})`}>
            <circle r={32} fill={mt.colors.brandLight} stroke="#fff" strokeWidth={5} />
            <path d="M-14 0 L-4 10 L15 -10" stroke="#fff" strokeWidth={7} fill="none" strokeLinecap="round" />
          </g>
        )}
      </svg>
      {cur && (
        <div style={{ position: "absolute", left: 24, top: 24, backgroundColor: mt.colors.blue, color: "#fff", fontFamily: "Be Vietnam Pro",
          fontWeight: 900, fontSize: 34, padding: "10px 22px", borderRadius: 14, boxShadow: "0 8px 0 rgba(0,0,0,0.35)",
          opacity: labelP, translate: `${interpolate(labelP, [0, 1], [-40, 0])}px 0px` }}>{cur.text}</div>
      )}
    </>
  );
};

const GhepNgang = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 330, gap: 22 }}>
      <div style={{ display: "flex", gap: 16 }}>
        <Sticker name="Tên bài 8" delay={0} tilt={-1.5} style={{ backgroundColor: "#FFFFFF", color: "#111111", fontSize: 52 }}>BÀI 8: GHÉP NGANG</Sticker>
        <Sticker name="Mô tả bài 8" delay={5} tilt={1.5} enterFrom="right" style={{ backgroundColor: "#FFD84D", color: "#111111", fontSize: 36 }}>
          Ghép xe ngang vào nơi đỗ
        </Sticker>
      </div>
      <div style={{ height: 600 }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 14, alignItems: "center", minHeight: 360 }}>
        <Sequence name="Lỗi bài 8" from={10} durationInFrames={V.v5 - 10} layout="none">
          <Trap name="Lỗi: đè vạch" delay={0} text="Bánh xe đè vạch" tag="−5 / LẦN" fail={false} />
          <Trap name="Lỗi: đè vạch lâu" delay={22} text="Đè vạch thêm mỗi 5 giây" tag="−5 ĐIỂM" fail={false} />
          <Trap name="Lỗi: quá 2 phút" delay={44} text="Quá 2 phút" tag="−5 ĐIỂM" fail={false} />
          <Trap name="Lỗi: xe ngoài ô" delay={66} text="Kết thúc còn thân xe ngoài ô" tag="TRƯỢT" fail />
        </Sequence>
        <Sequence name="Cách làm bài 8" from={V.v5} layout="none">
          <Step name="Bước 1 ghép ngang" delay={0} n={1} text="Chỉnh gương chúc xuống thấy vạch" />
          <Step name="Bước 2 ghép ngang" delay={16} n={2} text="Lùi thật chậm, nhìn đủ 2 gương" />
          <Step name="Bước 3 ghép ngang" delay={32} n={3} text="Sắp đè vạch: dừng, tiến lên nắn lại" />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

// =====================================================================
// Scene 4 — Bridge, Scene 5 — Promo, Scene 6 — CTA
// =====================================================================
const Bridge = () => (
  <AbsoluteFill>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 30, paddingBottom: 160 }}>
      <Sticker name="Mốc căn" delay={0} tilt={-1.5} style={{ backgroundColor: "#FFFFFF", color: "#111111", fontSize: 64 }}>
        {"MỐC CĂN MỖI XE\nMỖI KHÁC"}
      </Sticker>
      <Sticker name="Tập xe chip" delay={10} tilt={1.5} enterFrom="right" style={{ backgroundColor: "#E11D2E", color: "#FFFFFF", fontSize: 56 }}>
        {"Phải tập trên XE CHIP\ntrước ngày thi!"}
      </Sticker>
    </AbsoluteFill>
    <div style={{ position: "absolute", right: 50, bottom: 360 }}><Teacher size={200} point={10} /></div>
  </AbsoluteFill>
);

const Promo = ({ ngayKhaiGiang, tienDongTruoc, qua1, qua2, apDung }: Props) => (
  <AbsoluteFill style={{ alignItems: "center", paddingTop: 380, gap: 30 }}>
    <Sticker name="Khóa khai giảng" delay={0} tilt={-1.5} style={{ backgroundColor: "#FFFFFF", color: "#111111", fontSize: 60 }}>
      {`KHÓA KHAI GIẢNG ${ngayKhaiGiang}`}
    </Sticker>
    <Sticker name="Đóng trước" delay={8} tilt={1.5} enterFrom="right" style={{ backgroundColor: "#E11D2E", color: "#FFFFFF", fontSize: 76 }}>
      {`ĐÓNG TRƯỚC ${tienDongTruoc}`}
    </Sticker>
    <div style={{ display: "flex", gap: 30, marginTop: 20 }}>
      <Gift name="Quà 1" delay={20} tilt={-2} title={qua1} sub="nhận ngay" />
      <Gift name="Quà 2" delay={30} tilt={2} title={qua2} sub="miễn phí" />
    </div>
    <Sticker name="Điều kiện" delay={46} tilt={-1} style={{ backgroundColor: "#1D4ED8", color: "#FFFFFF", fontSize: 42 }}>{apDung}</Sticker>
  </AbsoluteFill>
);

const CTA = ({ soZalo, tenTruong }: Props) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34, paddingBottom: 200,
      opacity: interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], { easing: Easing.bezier(0.7, 0, 0.84, 0), extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
      <Sticker name="CTA câu hỏi" delay={0} tilt={-1.5} style={{ backgroundColor: "#FFFFFF", color: "#111111", fontSize: 66 }}>
        {"Muốn thầy kèm\n2 bài này?"}
      </Sticker>
      <Pulse start={30}>
        <Sticker name="CTA Zalo" delay={10} tilt={1} enterFrom="right" style={{ backgroundColor: "#E11D2E", color: "#FFFFFF", fontSize: 74 }}>
          {`NHẮN ZALO\n${soZalo}`}
        </Sticker>
      </Pulse>
      <Sticker name="CTA tên trường" delay={22} tilt={-1} style={{ backgroundColor: "#FFD84D", color: "#111111", fontSize: 40 }}>
        {"Lưu video để tập theo nha!"}
      </Sticker>
    </AbsoluteFill>
  );
};

// =====================================================================
// Composition — scene lengths follow the HoaiMy voiceover (public/vo/1..8.mp3, 30 fps)
// voice lengths (frames): 1:128 2:185 3:200 4:224 5:196 6:111 7:158 8:112
// =====================================================================
const T = 20; // overlay cross-fade while the 3D camera flies to the next zone
const V = { v1: 8, v2: 10, v3: 204, v4: 10, v5: 242, v6: 10, v7: 10, v8: 10 }; // voice start inside its scene
const seg = [156, 426, 461, 141, 191, 160];
const starts = seg.map((_, i) => seg.slice(0, i).reduce((a, b) => a + b, 0) - i * T);
export const MEO_TOTAL = seg.reduce((a, b) => a + b, 0) - (seg.length - 1) * T;
const VO: { f: number; n: number }[] = [
  { f: starts[0] + V.v1, n: 1 }, { f: starts[1] + V.v2, n: 2 }, { f: starts[1] + V.v3, n: 3 },
  { f: starts[2] + V.v4, n: 4 }, { f: starts[2] + V.v5, n: 5 }, { f: starts[3] + V.v6, n: 6 },
  { f: starts[4] + V.v7, n: 7 }, { f: starts[5] + V.v8, n: 8 },
];

export const MeoDePaGhepNgang = (props: Props) => {
  useVietnameseFonts();
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.83, 0, 0.17, 1);
  return (
    <AbsoluteFill>
      {props.nenCpp ? (
        <OffthreadVideo name="Nền 3D C++" src={staticFile("plate/plate.mp4")} muted style={{ width: "100%", height: "100%" }} />
      ) : (
        <World3D starts={starts} />
      )}
      <TransitionSeries name="Các cảnh">
        <TransitionSeries.Sequence name="Mở đầu" durationInFrames={seg[0]}><Hook /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T, easing: ease })} />
        <TransitionSeries.Sequence name="Bài 3 đề-pa" durationInFrames={seg[1]}><DePa /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T, easing: ease })} />
        <TransitionSeries.Sequence name="Bài 8 ghép ngang" durationInFrames={seg[2]}><GhepNgang /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T, easing: ease })} />
        <TransitionSeries.Sequence name="Cảnh chuyển" durationInFrames={seg[3]}><Bridge /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T, easing: ease })} />
        <TransitionSeries.Sequence name="Ưu đãi" durationInFrames={seg[4]}><Promo {...props} /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: T, easing: ease })} />
        <TransitionSeries.Sequence name="Kêu gọi" durationInFrames={seg[5]}><CTA {...props} /></TransitionSeries.Sequence>
      </TransitionSeries>
      <LogoBadge />
      <Finish />
      {props.nhacNen ? (
        <Track name="Nhạc nền">
          <Audio name="Nhạc nền" src={staticFile("sfx/music.wav")} volume={0.1} loop />
        </Track>
      ) : null}
      <Track name="Giọng đọc HoaiMy">
        {VO.map((v) => (
          <Sequence key={v.n} name={`Giọng ${v.n}`} from={v.f} layout="none">
            <Audio name={`Câu ${v.n}`} src={staticFile(`vo/${v.n}.mp3`)} volume={1} />
          </Sequence>
        ))}
      </Track>
      <Track name="Chuyển cảnh">
        <Audio name="Whoosh 1" src={staticFile("sfx/whoosh.wav")} from={starts[1]} durationInFrames={14} volume={0.5} />
        <Audio name="Whoosh 2" src={staticFile("sfx/whoosh.wav")} from={starts[2]} durationInFrames={14} volume={0.5} />
        <Audio name="Whoosh 3" src={staticFile("sfx/whoosh.wav")} from={starts[3]} durationInFrames={14} volume={0.5} />
        <Audio name="Whoosh 4" src={staticFile("sfx/whoosh.wav")} from={starts[4]} durationInFrames={14} volume={0.5} />
        <Audio name="Whoosh 5" src={staticFile("sfx/whoosh.wav")} from={starts[5]} durationInFrames={14} volume={0.5} />
      </Track>
      <Track name="Pop lỗi">
        <Audio name="Pop lỗi 3.1" src={staticFile("sfx/pop.wav")} from={starts[1] + 10} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 3.2" src={staticFile("sfx/pop.wav")} from={starts[1] + 32} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 3.3" src={staticFile("sfx/pop.wav")} from={starts[1] + 54} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 3.4" src={staticFile("sfx/pop.wav")} from={starts[1] + 76} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 8.1" src={staticFile("sfx/pop.wav")} from={starts[2] + 10} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 8.2" src={staticFile("sfx/pop.wav")} from={starts[2] + 32} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 8.3" src={staticFile("sfx/pop.wav")} from={starts[2] + 54} durationInFrames={6} volume={0.55} />
        <Audio name="Pop lỗi 8.4" src={staticFile("sfx/pop.wav")} from={starts[2] + 76} durationInFrames={6} volume={0.55} />
        <Audio name="Pop xe vào ô" src={staticFile("sfx/pop.wav")} from={starts[2] + 200} durationInFrames={6} volume={0.8} />
      </Track>
      <Track name="Nhấn">
        <Audio name="Hit mở đầu" src={staticFile("sfx/hit.wav")} from={8} durationInFrames={21} volume={0.8} />
        <Audio name="Hit ưu đãi" src={staticFile("sfx/hit.wav")} from={starts[4] + 8} durationInFrames={21} volume={0.7} />
        <Audio name="Còi kêu gọi" src={staticFile("sfx/horn.wav")} from={starts[5] + 8} durationInFrames={18} volume={0.45} />
      </Track>
    </AbsoluteFill>
  );
};
