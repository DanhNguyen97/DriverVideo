import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/be-vietnam-pro/900.css";
import { mt, clamp } from "./theme";
import { Background, Finish, LogoBadge, Sticker } from "./parts";

// ---------------- Road geometry (map card coordinates, 960 x 860) ----------------
const P = [
  { x: 330, y: 960 },
  { x: 330, y: 560 },
  { x: 650, y: 470 },
  { x: 650, y: -100 },
];
const bez = (t: number) => {
  const u = 1 - t;
  const x = u * u * u * P[0].x + 3 * u * u * t * P[1].x + 3 * u * t * t * P[2].x + t * t * t * P[3].x;
  const y = u * u * u * P[0].y + 3 * u * u * t * P[1].y + 3 * u * t * t * P[2].y + t * t * t * P[3].y;
  return { x, y };
};
const tangent = (t: number) => {
  const a = bez(Math.max(0, t - 0.002)), b = bez(Math.min(1, t + 0.002));
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l };
};
// right-hand normal for a car heading toward increasing t (northbound)
const normal = (t: number) => { const T = tangent(t); return { x: -T.y, y: T.x }; };
const LANE = 52;
const ROAD_W = 210;
const roadPath = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 80; i++) { const p = bez(i / 80); pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); }
  return "M" + pts.join(" L");
})();
const offsetPath = (off: number, t0 = 0, t1 = 1) => {
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = t0 + ((t1 - t0) * i) / 60; const p = bez(t); const n = normal(t);
    pts.push(`${(p.x + n.x * off).toFixed(1)},${(p.y + n.y * off).toFixed(1)}`);
  }
  return "M" + pts.join(" L");
};

// ---------------- Top-down car ----------------
export const TopCar: React.FC<{ x: number; y: number; angle: number; body: string; learner?: boolean }> = ({ x, y, angle, body, learner }) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <rect x={-33} y={-60} width={66} height={120} rx={18} fill="rgba(0,0,0,0.25)" transform="translate(5 7)" />
    <rect x={-33} y={-60} width={66} height={120} rx={18} fill={body} stroke="#1f2937" strokeWidth={3} />
    <rect x={-25} y={-38} width={50} height={22} rx={6} fill="#1E293B" />
    <rect x={-25} y={28} width={50} height={16} rx={5} fill="#1E293B" />
    <rect x={-27} y={-58} width={12} height={7} rx={3} fill="#FEF3C7" />
    <rect x={15} y={-58} width={12} height={7} rx={3} fill="#FEF3C7" />
    {learner && (
      <>
        <rect x={-6} y={-60} width={12} height={120} fill={mt.colors.brand} opacity={0.9} />
        <rect x={-30} y={-10} width={60} height={30} rx={5} fill="#1D4ED8" stroke="#fff" strokeWidth={2.5} />
        <text x={0} y={11} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={15} fill="#fff">TẬP LÁI</text>
      </>
    )}
  </g>
);

const carAt = (t: number, off: number, northbound: boolean) => {
  const p = bez(t); const n = normal(t); const T = tangent(t);
  const heading = northbound ? T : { x: -T.x, y: -T.y };
  return { x: p.x + n.x * off, y: p.y + n.y * off, angle: (Math.atan2(heading.y, heading.x) * 180) / Math.PI + 90 };
};

// timeline inside the map scene
const CRASH = 150;
const MAP_LEN = 330;

const MapScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const card = spring({ frame, fps, config: mt.spring.smooth });

  // approach (eased toward the crash, then a short push-back)
  const a = interpolate(frame, [10, CRASH], [0, 1], { easing: mt.ease.inOut, ...clamp });
  const push = frame > CRASH ? spring({ frame: frame - CRASH, fps, config: { damping: 12, stiffness: 120, mass: 0.8 } }) : 0;
  const tL = interpolate(a, [0, 1], [0.14, 0.43]) - push * 0.02;          // learner, northbound
  const tO = interpolate(a, [0, 1], [1.0, 0.535]) + push * 0.012;          // other car, southbound
  // other car: starts in its own lane (-LANE), wobbles, drifts into ours (+LANE) on the curve
  const drift = interpolate(a, [0.35, 0.85], [-LANE, LANE * 0.95], { easing: mt.ease.inOut, ...clamp });
  const wobble = frame < CRASH ? Math.sin(frame / 3.2) * 9 * interpolate(a, [0.2, 0.5], [0, 1], clamp) : 0;
  const L = carAt(tL, LANE, true);
  const O = carAt(tO, drift, false);
  const otherAngle = O.angle + (frame < CRASH ? Math.sin(frame / 3.2 + 1) * 10 : 14 * push);

  // camera shake at crash
  const shake = frame >= CRASH && frame < CRASH + 12 ? Math.sin(frame * 2.7) * (12 - (frame - CRASH)) * 1.6 : 0;
  const flash = frame >= CRASH ? interpolate(frame, [CRASH, CRASH + 6], [0.9, 0], clamp) : 0;
  const boom = spring({ frame: frame - CRASH, fps, config: mt.spring.bouncy });
  const ANALYSIS = CRASH + 60;
  const trail = interpolate(frame, [ANALYSIS, ANALYSIS + 40], [0, 1], { easing: mt.ease.out, ...clamp });

  const crashPt = { x: (L.x + O.x) / 2, y: (L.y + O.y) / 2 - 10 };
  const exitO = interpolate(frame, [MAP_LEN - 10, MAP_LEN], [1, 0], { easing: mt.ease.in, ...clamp });
  const exitX = interpolate(frame, [MAP_LEN - 10, MAP_LEN], [0, -1200], { easing: mt.ease.in, ...clamp });

  return (
    <AbsoluteFill style={{ opacity: exitO, transform: `translateX(${exitX}px)` }}>
      {/* title */}
      <div style={{ position: "absolute", top: 360, width: "100%", display: "flex", justifyContent: "center", gap: 18 }}>
        <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={46} tilt={-1.5}>DỰNG LẠI VỤ VIỆC</Sticker>
        <Sticker delay={5} bg={mt.colors.yellow} color={mt.colors.ink} size={34} tilt={1.5} from="right">Thái Nguyên · 14/12</Sticker>
      </div>
      {/* map card */}
      <div style={{ position: "absolute", left: 60, top: 470, width: 960, height: 860, borderRadius: 36, overflow: "hidden",
        boxShadow: `0 18px 0 ${mt.colors.shadow}`, border: "8px solid #fff",
        transform: `translate(${shake}px, ${shake * 0.4}px) scale(${interpolate(card, [0, 1], [0.9, 1])})`, opacity: card }}>
        <svg width={960} height={860} viewBox="0 0 960 860">
          <defs>
            <pattern id="grass" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="40" height="40" fill="#8CCB6A" />
              <circle cx="10" cy="12" r="2.2" fill="#76B856" /><circle cx="30" cy="30" r="2.2" fill="#76B856" />
            </pattern>
          </defs>
          <rect width={960} height={860} fill="url(#grass)" />
          {/* trees */}
          {[[120, 200], [180, 330], [840, 640], [780, 760], [100, 700], [880, 160]].map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r={34} fill="#3F8F3A" /><circle cx={x - 10} cy={y - 10} r={14} fill="#5BAA4F" /></g>
          ))}
          {/* road */}
          <path d={roadPath} stroke="#5B6470" strokeWidth={ROAD_W + 16} fill="none" strokeLinecap="butt" />
          <path d={roadPath} stroke="#3C434D" strokeWidth={ROAD_W} fill="none" />
          <path d={offsetPath(ROAD_W / 2 - 10)} stroke="#fff" strokeWidth={5} fill="none" />
          <path d={offsetPath(-ROAD_W / 2 + 10)} stroke="#fff" strokeWidth={5} fill="none" />
          {/* double solid yellow centre line: no crossing on the bend */}
          <path d={offsetPath(5)} stroke="#FACC15" strokeWidth={5} fill="none" />
          <path d={offsetPath(-5)} stroke="#FACC15" strokeWidth={5} fill="none" />
          {/* lane direction arrows */}
          {[0.15, 0.8].map((t) => { const c = carAt(t, LANE, true); return (
            <g key={t} transform={`translate(${c.x} ${c.y}) rotate(${c.angle})`} opacity={0.5}>
              <path d="M0 -22 L14 0 L5 0 L5 20 L-5 20 L-5 0 L-14 0 Z" fill="#fff" /></g>); })}
          {[0.15, 0.8].map((t) => { const c = carAt(t, -LANE, false); return (
            <g key={`s${t}`} transform={`translate(${c.x} ${c.y}) rotate(${c.angle})`} opacity={0.5}>
              <path d="M0 -22 L14 0 L5 0 L5 20 L-5 20 L-5 0 L-14 0 Z" fill="#fff" /></g>); })}
          {/* analysis: red trail of the wrong-way car */}
          {trail > 0 && (
            <path d={(() => {
              const pts: string[] = [];
              for (let i = 0; i <= 40; i++) {
                const k = i / 40; const tt = interpolate(k, [0, 1], [1.0, 0.535]);
                const off = interpolate(k, [0.35, 0.85], [-LANE, LANE * 0.95], { easing: mt.ease.inOut, ...clamp });
                const c = carAt(tt, off, false); pts.push(`${c.x.toFixed(1)},${c.y.toFixed(1)}`);
              }
              return "M" + pts.join(" L");
            })()} stroke={mt.colors.hot} strokeWidth={10} strokeDasharray="22 14" fill="none" strokeLinecap="round"
              pathLength={1} strokeDashoffset={0} opacity={trail} style={{ strokeDasharray: `${trail} 1` }} />
          )}
          <TopCar {...L} body="#F8FAFC" learner />
          <TopCar x={O.x + wobble * 0.3} y={O.y} angle={otherAngle} body="#F97316" />
          {/* crash burst */}
          {frame >= CRASH && (
            <g transform={`translate(${crashPt.x} ${crashPt.y}) scale(${boom})`} opacity={interpolate(frame, [CRASH + 40, CRASH + 60], [1, 0], clamp)}>
              <path d="M0 -70 L16 -26 L62 -40 L30 -4 L70 26 L22 22 L12 70 L-8 28 L-56 50 L-28 6 L-70 -22 L-22 -24 Z" fill={mt.colors.yellow} stroke={mt.colors.hot} strokeWidth={6} />
              <text x={0} y={14} textAnchor="middle" fontFamily={mt.fonts.display} fontWeight={900} fontSize={34} fill={mt.colors.hot}>BỤP!</text>
            </g>
          )}
        </svg>
        <AbsoluteFill style={{ background: "#fff", opacity: flash, pointerEvents: "none" }} />
      </div>
      {/* captions under the map: one at a time */}
      <div style={{ position: "absolute", top: 1370, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Sequence from={14} durationInFrames={56} layout="none">
          <Sticker bg={mt.colors.blue} color={mt.colors.paper} size={50} tilt={-1}>Xe tập lái đi đúng làn của mình</Sticker>
        </Sequence>
        <Sequence from={70} durationInFrames={CRASH - 70} layout="none">
          <Sticker bg={mt.colors.paper} color={mt.colors.ink} size={50} tilt={1}>{"Xe kia vào cua lắc lư,\nkhông giảm tốc…"}</Sticker>
        </Sequence>
        <Sequence from={CRASH} durationInFrames={ANALYSIS - CRASH} layout="none">
          <Sticker bg={mt.colors.paper} color={mt.colors.ink} size={50} tilt={-1}>{"Đâm trực diện.\nCả hai xe hỏng phần đầu"}</Sticker>
        </Sequence>
        <Sequence from={ANALYSIS} layout="none">
          <Sticker bg={mt.colors.hot} color={mt.colors.paper} size={60} tilt={1.5} from="left">{"LỖI: LẤN SANG\nLÀN NGƯỢC CHIỀU"}</Sticker>
          <div style={{ height: 22 }} />
          <Sticker delay={10} bg={mt.colors.paper} color={mt.colors.ink} size={34} tilt={-1}>{"Vạch vàng liền ở khúc cua:\nkhông được đè, không được lấn"}</Sticker>
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

// ---------------- Hook ----------------
const Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [duration - 10, duration], [0, -1200], { easing: mt.ease.in, ...clamp });
  const breathe = 1 + Math.sin(frame / 20) * 0.012;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34, paddingBottom: 120, transform: `translateX(${x}px) scale(${breathe})` }}>
      <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={92} tilt={-2}>{"XE TẬP LÁI\nĐI ĐÚNG LÀN…"}</Sticker>
      <Sticker delay={12} bg={mt.colors.hot} color={mt.colors.paper} size={92} tilt={1.5} from="right">{"VẪN BỊ ĐÂM\nTRỰC DIỆN!"}</Sticker>
      <Sticker delay={28} bg={mt.colors.blue} color={mt.colors.paper} size={46} tilt={-1}>Xem lại để biết cách phòng tránh</Sticker>
    </AbsoluteFill>
  );
};

// ---------------- Question ----------------
const OPTIONS = [
  { k: "A", text: "Bấm còi, giữ nguyên làn" },
  { k: "B", text: "Giảm tốc, nép phải, sẵn sàng dừng" },
  { k: "C", text: "Đánh lái sang làn bên trái để né" },
];
export const QUESTION_LEN = 150;
const Question: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const x = interpolate(frame, [duration - 10, duration], [0, -1200], { easing: mt.ease.in, ...clamp });
  const left = Math.max(0, 3 - Math.floor(interpolate(frame, [60, 60 + fps * 3], [0, 3], clamp)));
  const tickPop = spring({ frame: (frame - 60) % fps, fps, config: mt.spring.snappy });
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 400, gap: 30, transform: `translateX(${x}px)` }}>
      <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={70} tilt={-1.5}>{"NẾU BẠN NGỒI\nXE TẬP LÁI?"}</Sticker>
      <Sticker delay={8} bg={mt.colors.hot} color={mt.colors.paper} size={52} tilt={1}>Thấy xe lấn làn lao tới, xử lý sao?</Sticker>
      <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 30, width: 900 }}>
        {OPTIONS.map((o, i) => (
          <Sticker key={o.k} delay={18 + i * 6} bg={mt.colors.paper} color={mt.colors.ink} size={44} tilt={i % 2 ? 0.8 : -0.8}
            from={i % 2 ? "right" : "left"} style={{ textAlign: "left", display: "flex", alignItems: "center", gap: 24, maxWidth: 900 }}>
            <span style={{ display: "inline-flex", width: 70, height: 70, borderRadius: 35, background: mt.colors.yellow,
              alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{o.k}</span>
            <span>{o.text}</span>
          </Sticker>
        ))}
      </div>
      <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 20 }}>
        <Sticker delay={48} bg={mt.colors.blue} color={mt.colors.paper} size={44} tilt={-1}>Comment A, B hay C nhé!</Sticker>
        {frame >= 60 && left > 0 && (
          <div style={{ width: 96, height: 96, borderRadius: 48, background: mt.colors.yellow, display: "flex", alignItems: "center",
            justifyContent: "center", fontFamily: mt.fonts.display, fontWeight: 900, fontSize: 60, color: mt.colors.ink,
            transform: `scale(${0.7 + 0.3 * tickPop})`, boxShadow: `0 10px 0 ${mt.colors.shadow}` }}>{left}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};

// ---------------- Lesson + CTA ----------------
const Lesson: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const fade = interpolate(frame, [duration - 12, duration], [1, 0], { easing: mt.ease.in, ...clamp });
  const pulse = 1 + Math.max(0, Math.sin((frame - 50) / 7)) * 0.035 * (frame > 50 ? 1 : 0);
  const steps = ["GIẢM TỐC", "ĐI SÁT PHẢI", "NHÌN XA"];
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 420, gap: 30, opacity: fade }}>
      <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={66} tilt={-1.5}>VÀO CUA NHỚ 3 ĐIỀU</Sticker>
      <div style={{ display: "flex", gap: 18 }}>
        {steps.map((s, i) => (
          <Sticker key={s} delay={10 + i * 6} bg={mt.colors.yellow} color={mt.colors.ink} size={44} tilt={i % 2 ? 2 : -2}>{`${i + 1}. ${s}`}</Sticker>
        ))}
      </div>
      <Sticker delay={30} bg={mt.colors.blue} color={mt.colors.paper} size={40} tilt={1}>{"Đi đúng làn vẫn phải lái phòng thủ:\nluôn có sẵn đường thoát"}</Sticker>
      <div style={{ transform: `scale(${pulse})`, marginTop: 40 }}>
        <Sticker delay={44} bg={mt.colors.hot} color={mt.colors.paper} size={64} tilt={-1} from="right">{`HỌC LÁI AN TOÀN\nNHẮN ZALO: ${mt.phone}`}</Sticker>
      </div>
      <Sticker delay={56} bg="rgba(0,0,0,0.45)" color={mt.colors.paper} size={28} style={{ boxShadow: "none", fontWeight: 700 }}>
        Dựng lại theo clip do Báo Tiền Phong đăng ngày 14/12/2026
      </Sticker>
    </AbsoluteFill>
  );
};

// ---------------- Composition ----------------
export const XT_DURATION = 75 + MAP_LEN + QUESTION_LEN + 135;
export const XeTapLai: React.FC = () => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all(["700", "800", "900"].map((w) => document.fonts.load(`${w} 100px 'Be Vietnam Pro'`, "TẬP LÁI ĐÂM ạ ố ừ")))
      .then(() => continueRender(handle));
  }, [handle]);
  const plan = [
    { len: 75, el: (d: number) => <Hook duration={d} /> },
    { len: MAP_LEN, el: () => <MapScene /> },
    { len: QUESTION_LEN, el: (d: number) => <Question duration={d} /> },
    { len: 135, el: (d: number) => <Lesson duration={d} /> },
  ];
  let t = 0;
  const starts = plan.map((p) => { const s = t; t += p.len; return s; });
  const sfx = (name: string, at: number, volume: number) => (
    <Sequence key={`${name}-${at}`} from={Math.max(0, at)}><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>
  );
  return (
    <AbsoluteFill>
      <Background />
      {plan.map((p, i) => <Sequence key={i} from={starts[i]} durationInFrames={p.len}>{p.el(p.len)}</Sequence>)}
      <LogoBadge />
      <Finish />
      <Audio src={staticFile("sfx/music.wav")} volume={(f) => (f >= starts[1] + CRASH - 4 && f < starts[1] + CRASH + 40 ? 0.08 : 0.3)} />
      {sfx("hit", 10, 0.8)}
      {starts.slice(1).map((s) => sfx("whoosh", s - 6, 0.5))}
      {sfx("horn", starts[1] + CRASH - 28, 0.4)}
      {sfx("crash", starts[1] + CRASH - 2, 0.95)}
      {sfx("pop", starts[1] + CRASH + 58, 0.7)}
      {[0, 1, 2].map((i) => sfx("tick", starts[2] + 60 + i * 30, 0.6))}
      {sfx("pop", starts[3] + 42, 0.7)}
    </AbsoluteFill>
  );
};
