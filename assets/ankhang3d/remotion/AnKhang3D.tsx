// An Khang 3D — generic text layer over a per-video C++ plate (DriverVideo harness).
// Look and components follow the school's videos (an-khang-tiktok skill: BHayC1.tsx, depa/ui.tsx):
// logo header, green title box with white border, tick rows, penalty rows, lime pills, Zalo CTA.
import React, { useEffect, useState } from "react";
import { z } from "zod";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";

const item = z.object({
  type: z.enum(["title", "row", "penalty", "pill", "sub", "cta", "step", "sticker", "gift"]),
  text: z.string(),
  n: z.number().optional(),         // step: 1, 2, 3
  tone: z.enum(["white", "red", "blue"]).optional(), // sticker colour (hook)
  sub: z.string().optional(),       // gift: "nhận ngay", "miễn phí"
  tag: z.string().optional(),       // penalty: "TRƯỢT", "−5 ĐIỂM"
  fail: z.boolean().optional(),     // penalty: red tag
  delay: z.number(),                // frames after the scene start
});
const scene = z.object({ from: z.number(), dur: z.number(), voice: z.string().optional(), items: z.array(item) });
export const ak3dSchema = z.object({
  total: z.number(),
  plate: z.string(),
  school: z.string(),
  hotline: z.string(),
  music: z.string().optional(),
  sfx: z.boolean().optional(),      // public/sfx/{pop,whoosh,hit,horn}.wav exist
  scenes: z.array(scene),
  still: z.string().optional(),     // preview: a still plate image instead of the plate video
  stills: z.array(z.string()).optional(), // AnKhang3DSheet: one plate image per scene
  at: z.array(z.number()).optional(),     // AnKhang3DSheet: the frame shown for each scene
});
type Props = z.infer<typeof ak3dSchema>;
type Item = z.infer<typeof item>;

export const DEMO: Props = {
  total: 150, plate: "", school: "TRƯỜNG LÁI AN KHANG", hotline: "0888 212 488",
  scenes: [{ from: 0, dur: 150, items: [{ type: "title", text: "Mẹo đề-pa\nkhông tụt dốc", delay: 6 }, { type: "row", text: "Kéo phanh tay", delay: 30 }] }],
};

const C = { blue: "#1D4ED8", green: "#1B7A3A", deep: "#0F4D25", lime: "#A3E635", ink: "#0F3D21", paper: "#FFFFFF", hot: "#E11D2E", yellow: "#FACC15", shadow: "0 14px 34px rgba(0,0,0,0.28)" };
const FONT = "Be Vietnam Pro";

const useFonts = () => {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all((["700", "800", "900"] as const).map((w) => loadFont({ family: FONT, url: staticFile(`fonts/BeVietnamPro-${w}.woff2`), weight: w })))
      .then(() => continueRender(h)).catch((e) => cancelRender(e));
  }, [h, continueRender, cancelRender]);
};

// spring entrance + fast exit before the cut
const useIn = (delay: number, dur: number) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - delay, fps, config: { damping: 14, stiffness: 160, mass: 0.7 } });
  const out = interpolate(f, [dur - 9, dur - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) });
  return { opacity: Math.min(1, p * 1.4) * out, transform: `translateY(${(1 - p) * 40}px) scale(${0.85 + 0.15 * p})` };
};

// pop-in with overshoot from a side + tilt (depa/ui.tsx useEnter), fast exit before the cut
const useEnter = (delay: number, dur: number, from: "up" | "left" | "right", tilt: number) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - delay, fps, config: { damping: 10, stiffness: 190, mass: 0.7 } });
  const off = 1 - p;
  const out = interpolate(f, [dur - 9, dur - 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) });
  const x = from === "left" ? -400 * off : from === "right" ? 400 * off : 0;
  return { opacity: interpolate(p, [0, 0.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) * out,
    translate: `${x}px ${from === "up" ? 80 * off : 0}px`, scale: String(interpolate(p, [0, 1], [0.6, 1])), rotate: `${tilt - off * 8}deg` };
};
const stickerBase: React.CSSProperties = { fontFamily: FONT, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.12, padding: "0.16em 0.34em",
  borderRadius: 18, textAlign: "center", whiteSpace: "pre-line", maxWidth: 960, boxShadow: "0 14px 0 rgba(0,0,0,0.35)", textWrap: "balance" as never };

// "học B hay *C1*?" -> lime highlight between asterisks
const rich = (t: string, hi: string = C.lime) => t.split(/(\*[^*]+\*)/g).map((s, i) => s.startsWith("*") && s.endsWith("*") && s.length > 2
  ? <span key={i} style={{ color: hi }}>{s.slice(1, -1)}</span> : <React.Fragment key={i}>{s}</React.Fragment>);

const titleSize = (t: string) => { const n = Math.max(...t.split("\n").map((l) => l.length)); return n > 26 ? 58 : n > 20 ? 64 : 74; };

const Title: React.FC<{ it: Item; dur: number }> = ({ it, dur }) => (
  <div style={{ ...useIn(it.delay, dur), background: C.green, borderRadius: 34, padding: "26px 40px", maxWidth: 940, boxShadow: C.shadow,
    border: "5px solid rgba(255,255,255,0.9)", fontFamily: FONT, fontWeight: 900, fontSize: titleSize(it.text), lineHeight: 1.16,
    color: C.paper, textAlign: "center", whiteSpace: "pre-line", textWrap: "balance" as never }}>{rich(it.text)}</div>
);
const Tick = () => (
  <svg width={52} height={52} viewBox="0 0 52 52" style={{ flexShrink: 0 }}>
    <circle cx={26} cy={26} r={24} fill={C.green} />
    <path d="M15 27 L23 35 L38 18" stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Row: React.FC<{ it: Item; dur: number }> = ({ it, dur }) => (
  <div style={{ ...useIn(it.delay, dur), width: 900, display: "flex", alignItems: "center", gap: 22, background: C.paper, borderRadius: 24,
    padding: "22px 30px", borderBottom: `8px solid ${C.green}`, boxShadow: C.shadow, fontFamily: FONT, fontWeight: 800,
    fontSize: it.text.length > 34 ? 38 : 44, color: C.ink, lineHeight: 1.2 }}><Tick /><span>{rich(it.text, C.green)}</span></div>
);
const Penalty: React.FC<{ it: Item; dur: number }> = ({ it, dur }) => {
  const fail = it.fail ?? /TRƯỢT|LOẠI/i.test(it.tag ?? "");
  return (
    <div style={{ ...useIn(it.delay, dur), width: 900, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20,
      background: C.paper, borderRadius: 20, padding: "18px 26px", boxShadow: C.shadow, fontFamily: FONT, fontWeight: 800, fontSize: 38, color: C.ink }}>
      <span>{it.text}</span>
      <span style={{ background: fail ? C.hot : C.yellow, color: fail ? C.paper : C.ink, borderRadius: 12, padding: "4px 16px", fontSize: 34, flexShrink: 0 }}>{it.tag ?? "TRƯỢT"}</span>
    </div>
  );
};
const Pill: React.FC<{ it: Item; dur: number; size?: number }> = ({ it, dur, size }) => (
  <div style={{ ...useIn(it.delay, dur), background: C.lime, color: C.deep, fontFamily: FONT, fontWeight: 900,
    fontSize: size ?? (it.text.length > 18 ? 52 : 68), padding: "14px 46px", borderRadius: 999, border: `5px solid ${C.deep}`,
    boxShadow: `0 8px 0 ${C.deep}, ${C.shadow}`, textAlign: "center", maxWidth: 960 }}>{rich(it.text, C.hot)}</div>
);
const Sub: React.FC<{ it: Item; dur: number }> = ({ it, dur }) => (
  <div style={{ ...useIn(it.delay, dur), background: "rgba(255,255,255,0.94)", color: C.ink, fontFamily: FONT, fontWeight: 800, fontSize: 40,
    padding: "14px 30px", borderRadius: 20, boxShadow: C.shadow, maxWidth: 940, textAlign: "center" }}>{rich(it.text, C.green)}</div>
);
// call to action: red Zalo box like the school's videos
const Cta: React.FC<{ it: Item; dur: number; hotline: string }> = ({ it, dur, hotline }) => (
  <div style={{ ...useIn(it.delay, dur), background: C.hot, color: C.paper, borderRadius: 30, padding: "24px 54px", border: "6px solid #fff",
    boxShadow: C.shadow, fontFamily: FONT, fontWeight: 900, textAlign: "center", lineHeight: 1.15 }}>
    <div style={{ fontSize: 64 }}>{it.text || "NHẮN ZALO"}</div>
    <div style={{ fontSize: 72, letterSpacing: 2 }}>{hotline}</div>
  </div>
);

// hook sticker: white heading / red pill / blue line, tilted alternately (MeoDePaGhepNgang scene 1)
const TONES = { white: { bg: C.paper, fg: "#111111" }, red: { bg: C.hot, fg: C.paper }, blue: { bg: C.blue, fg: C.paper } };
const Sticker: React.FC<{ it: Item; dur: number; k: number }> = ({ it, dur, k }) => {
  const tone = it.tone ?? "white";
  const n = it.text.length;
  const size = tone === "white" ? (n > 30 ? 74 : 80) : tone === "red" ? (n > 16 ? 86 : 96) : (n > 40 ? 40 : 46);
  const tilt = [-2, 1.5, -1][k % 3];
  return <div style={{ ...stickerBase, ...useEnter(it.delay, dur, k % 2 ? "right" : "up", tilt), backgroundColor: TONES[tone].bg,
    color: TONES[tone].fg, fontSize: size }}>{rich(it.text, tone === "white" ? C.hot : C.yellow)}</div>;
};
// numbered how-to card: blue with a yellow number (depa/ui.tsx Step)
const Step: React.FC<{ it: Item; dur: number }> = ({ it, dur }) => {
  const n = it.n ?? 1;
  return (
    <div style={{ ...stickerBase, ...useEnter(it.delay, dur, n % 2 ? "left" : "right", n % 2 ? -0.8 : 0.8), fontSize: it.text.length > 32 ? 38 : 42,
      backgroundColor: C.blue, color: C.paper, display: "flex", alignItems: "center", gap: 20, width: 900, textAlign: "left", padding: "18px 26px" }}>
      <span style={{ display: "inline-flex", width: 62, height: 62, borderRadius: 31, backgroundColor: C.yellow, color: C.ink,
        alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 40 }}>{n}</span>
      <span>{rich(it.text)}</span>
    </div>
  );
};
// drawn gift box (no emoji)
const GiftBox = () => (
  <svg width={96} height={96} viewBox="0 0 96 96" style={{ display: "block", margin: "0 auto 6px" }}>
    <rect x={12} y={40} width={72} height={48} rx={6} fill={C.hot} stroke={C.ink} strokeWidth={4} />
    <rect x={6} y={26} width={84} height={18} rx={5} fill="#F43F4E" stroke={C.ink} strokeWidth={4} />
    <rect x={41} y={26} width={14} height={62} fill={C.yellow} stroke={C.ink} strokeWidth={4} />
    <path d="M48 26 C34 6 14 12 24 22 C30 28 44 26 48 26 Z" fill={C.yellow} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
    <path d="M48 26 C62 6 82 12 72 22 C66 28 52 26 48 26 Z" fill={C.yellow} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
  </svg>
);
const Gift: React.FC<{ it: Item; dur: number; k: number }> = ({ it, dur, k }) => {
  const f = useCurrentFrame();
  const e = useEnter(it.delay, dur, "up", k % 2 ? 2 : -2);
  return (
    <div style={{ ...e, width: 420, backgroundColor: C.paper, borderRadius: 26, padding: "22px 22px 26px", textAlign: "center",
      boxShadow: "0 14px 0 rgba(0,0,0,0.35)", border: `6px solid ${C.yellow}`, fontFamily: FONT,
      translate: `${e.translate.split(" ")[0]} ${parseFloat(e.translate.split(" ")[1]) + Math.sin((f + it.delay) / 14) * 5}px` }}>
      <GiftBox />
      <div style={{ fontWeight: 900, fontSize: 30, color: C.hot }}>TẶNG</div>
      <div style={{ fontWeight: 900, fontSize: it.text.length > 16 ? 42 : 50, color: C.ink, lineHeight: 1.1, textWrap: "balance" as never }}>{it.text}</div>
      {it.sub && <div style={{ fontWeight: 700, fontSize: 30, color: "#444", marginTop: 8 }}>{it.sub}</div>}
    </div>
  );
};

// pop for each card, whoosh on the cut, hit on the hook, horn on the Zalo box
const Sfx: React.FC<{ s: z.infer<typeof scene>; first: boolean }> = ({ s, first }) => {
  const cues: { at: number; src: string; len: number; vol: number }[] = [];
  if (!first) cues.push({ at: 0, src: "whoosh", len: 14, vol: 0.5 });
  s.items.forEach((it, k) => {
    if (k === 0 && first) cues.push({ at: Math.max(0, it.delay + 2), src: "hit", len: 21, vol: 0.8 });
    else if (it.type === "cta") cues.push({ at: it.delay + 2, src: "horn", len: 18, vol: 0.45 });
    else if (it.type !== "title") cues.push({ at: it.delay + 2, src: "pop", len: 6, vol: 0.55 });
  });
  return <>{cues.filter((c) => c.at < s.dur - 4).map((c, k) => (
    <Sequence key={k} name={`SFX ${c.src}`} from={c.at} durationInFrames={c.len} layout="none">
      <Audio name={c.src} src={staticFile(`sfx/${c.src}.wav`)} volume={c.vol} />
    </Sequence>))}</>;
};

const Header: React.FC<{ school: string }> = ({ school }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f, fps, config: { damping: 13 } });
  return (
    <div style={{ position: "absolute", top: 120, left: 50, display: "flex", alignItems: "center", gap: 22, opacity: p, transform: `translateX(${(1 - p) * -60}px)` }}>
      <div style={{ width: 150, height: 150, borderRadius: "50%", background: "#fff", boxShadow: C.shadow, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Img src={staticFile("logo-ankhang.png")} style={{ width: 142, height: 142 }} />
      </div>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 44, color: "#fff", textShadow: "0 3px 10px rgba(0,0,0,0.55)", letterSpacing: 1 }}>{school}</div>
    </div>
  );
};

const Col: React.FC<{ top: number; gap?: number; children: React.ReactNode }> = ({ top, gap = 24, children }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: top, gap }}>{children}</AbsoluteFill>
);

// Layout of the school's videos: title band at the top (y≈330), the 3D subject in the middle,
// cards from y≈1150 down. A scene with only a CTA puts it in the middle.
const SceneLayer: React.FC<{ s: z.infer<typeof scene>; hotline: string }> = ({ s, hotline }) => {
  const head = (i: Item) => i.type === "title" || i.type === "sticker";
  const top = s.items.filter(head);
  const bottom = s.items.filter((i) => !head(i));
  const many = bottom.length > 3;
  // consecutive gifts sit side by side
  const groups: (Item | Item[])[] = [];
  bottom.forEach((it) => {
    const last = groups[groups.length - 1];
    if (it.type === "gift" && Array.isArray(last)) last.push(it);
    else groups.push(it.type === "gift" ? [it] : it);
  });
  const stickers = top.some((i) => i.type === "sticker");
  return (
    <>
      {top.length > 0 && <Col top={330} gap={stickers ? 26 : 24}>{top.map((it, k) => it.type === "sticker"
        ? <Sticker key={k} it={it} dur={s.dur} k={k} /> : <Title key={k} it={it} dur={s.dur} />)}</Col>}
      {bottom.length > 0 && (
        <Col top={many ? 1060 : 1150} gap={many ? 16 : 24}>
          {groups.map((it, k) => Array.isArray(it)
            ? <div key={k} style={{ display: "flex", gap: 30 }}>{it.map((g, j) => <Gift key={j} it={g} dur={s.dur} k={j} />)}</div>
            : it.type === "row" ? <Row key={k} it={it} dur={s.dur} />
            : it.type === "step" ? <Step key={k} it={it} dur={s.dur} />
            : it.type === "penalty" ? <Penalty key={k} it={it} dur={s.dur} />
            : it.type === "pill" ? <Pill key={k} it={it} dur={s.dur} />
            : it.type === "cta" ? <Cta key={k} it={it} dur={s.dur} hotline={hotline} />
            : <Sub key={k} it={it} dur={s.dur} />)}
        </Col>
      )}
    </>
  );
};

export const AnKhang3D: React.FC<Props> = (p) => {
  useFonts();
  return (
    <AbsoluteFill style={{ background: "#7fa955" }}>
      {p.still ? <Img name="Nền 3D (ảnh)" src={staticFile(p.still)} style={{ width: "100%", height: "100%" }} />
        : p.plate && <OffthreadVideo name="Nền 3D C++" src={staticFile(p.plate)} muted style={{ width: "100%", height: "100%" }} />}
      {p.music && <Audio name="Nhạc nền" src={staticFile(p.music)} volume={0.08} loop />}
      <Header school={p.school} />
      {p.scenes.map((s, i) => (
        <Sequence key={i} name={`Cảnh ${i + 1}`} from={s.from} durationInFrames={s.dur} layout="none">
          {s.voice && <Audio name={`Giọng ${i + 1}`} src={staticFile(s.voice)} />}
          {p.sfx && <Sfx s={s} first={i === 0} />}
          <SceneLayer s={s} hotline={p.hotline} />
        </Sequence>
      ))}
      <AbsoluteFill style={{ pointerEvents: "none", boxShadow: "inset 0 0 220px rgba(0,0,0,0.25)" }} />
    </AbsoluteFill>
  );
};

// Review sheet: output frame k shows the video at frame at[k] (scene k, every item in), over scene k's
// still plate. Rendered with --sequence (muted). The Sequence shifts time: inside it, frame = k - (k - at[k]).
export const AnKhang3DSheet: React.FC<Props> = (p) => {
  const n = (p.at ?? []).length;
  const k = Math.max(0, Math.min(useCurrentFrame(), n - 1));
  const at = p.at?.[k] ?? 0;
  return (
    <Sequence from={k - at} name={`Cảnh ${k + 1} @${at}`}>
      <AnKhang3D {...p} plate="" music={undefined} sfx={false} still={p.stills?.[k]}
        scenes={p.scenes.map((s) => ({ ...s, voice: undefined }))} />
    </Sequence>
  );
};
