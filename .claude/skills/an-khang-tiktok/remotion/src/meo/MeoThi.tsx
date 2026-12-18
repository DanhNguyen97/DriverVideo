import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/be-vietnam-pro/900.css";
import { mt, clamp } from "./theme";
import { Background, BookIcon, ChatIcon, ClockIcon, ConeIcon2, Finish, IdIcon, LogoBadge, MoonIcon, Progress, Sticker } from "./parts";

// ---- Content: edit here to make a new video ----
export const ITEMS = [
  { Icon: IdIcon, title: "MANG CCCD\nBẢN GỐC", sub: "Để đối chiếu khi vào phòng thi" },
  { Icon: ClockIcon, title: "ĐẾN SỚM\n30 PHÚT", sub: "Kịp điểm danh, không bị cuống" },
  { Icon: MoonIcon, title: "NGỦ ĐỦ,\nĂN SÁNG NHẸ", sub: "Đầu óc tỉnh táo khi làm bài" },
  { Icon: BookIcon, title: "ÔN LẠI\nCÂU ĐIỂM LIỆT", sub: "Sai 1 câu điểm liệt là trượt" },
  { Icon: ConeIcon2, title: "ĐI THỬ\nSA HÌNH TRƯỚC", sub: "Quen vòng số 8, đường hẹp" },
];

// Scene exit: fast slide-out to the left (10 frames)
const Exit: React.FC<{ duration: number; children: React.ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const t = [duration - 10, duration];
  const x = interpolate(frame, t, [0, -1200], { easing: mt.ease.in, ...clamp });
  const r = interpolate(frame, t, [0, -6], { easing: mt.ease.in, ...clamp });
  return <AbsoluteFill style={{ transform: `translateX(${x}px) rotate(${r}deg)` }}>{children}</AbsoluteFill>;
};

const Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const shake = frame > 14 && frame < 22 ? Math.sin(frame * 3) * 8 : 0;
  const breathe = 1 + Math.sin(frame / 20) * 0.012;
  return (
    <Exit duration={duration}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34, paddingBottom: 120,
        transform: `translateX(${shake}px) scale(${breathe})` }}>
        <Sticker delay={0} bg={mt.colors.paper} color={mt.colors.ink} size={112} tilt={-2}>{"SẮP THI\nSÁT HẠCH?"}</Sticker>
        <Sticker delay={10} bg={mt.colors.hot} color={mt.colors.paper} size={100} tilt={1.5} from="right">
          {"ĐỪNG QUÊN\n5 ĐIỀU NÀY"}
        </Sticker>
        <Sticker delay={26} bg={mt.colors.blue} color={mt.colors.paper} size={50} tilt={-1}>Lưu lại kẻo quên nha cả nhà</Sticker>
      </AbsoluteFill>
    </Exit>
  );
};

const Item: React.FC<{ i: number; duration: number }> = ({ i, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { Icon, title, sub } = ITEMS[i];
  const pop = spring({ frame, fps, config: mt.spring.bouncy });
  const num = spring({ frame: frame - 6, fps, config: mt.spring.bouncy });
  const bob = Math.sin(frame / 16) * 8;
  return (
    <Exit duration={duration}>
      <Progress index={i} total={ITEMS.length} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 500 }}>
        <div style={{ position: "relative", transform: `translateY(${bob}px)` }}>
          <div style={{ width: 420, height: 420, borderRadius: "50%", background: mt.colors.paper,
            display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 18px 0 ${mt.colors.shadow}`,
            transform: `scale(${pop}) rotate(${(1 - pop) * 25}deg)` }}>
            <Icon size={250} />
          </div>
          <div style={{ position: "absolute", top: -20, left: -40, width: 150, height: 150, borderRadius: "50%",
            background: mt.colors.yellow, border: `8px solid ${mt.colors.paper}`, display: "flex", alignItems: "center",
            justifyContent: "center", fontFamily: mt.fonts.display, fontWeight: 900, fontSize: 96, color: mt.colors.ink,
            transform: `scale(${num}) rotate(${(1 - num) * -60 - 8}deg)`, boxShadow: `0 10px 0 ${mt.colors.shadow}` }}>
            {i + 1}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30, marginTop: 90 }}>
          <Sticker delay={10} bg={mt.colors.paper} color={mt.colors.hot} size={92} tilt={i % 2 ? 1.5 : -1.5}
            from={i % 2 ? "right" : "left"} style={{ maxWidth: 960 }}>{title}</Sticker>
          <Sticker delay={18} bg={mt.colors.blue} color={mt.colors.paper} size={50} tilt={i % 2 ? -1 : 1}>{sub}</Sticker>
        </div>
      </AbsoluteFill>
    </Exit>
  );
};

export const CTA_AT = 14;
const CTA: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const icon = spring({ frame, fps, config: mt.spring.bouncy });
  const pulse = 1 + Math.max(0, Math.sin((frame - 40) / 7)) * 0.04 * (frame > 40 ? 1 : 0);
  const fade = interpolate(frame, [duration - 12, duration], [1, 0], { easing: mt.ease.in, ...clamp });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 36, paddingBottom: 80, opacity: fade }}>
      <div style={{ transform: `scale(${icon}) translateY(${Math.sin(frame / 14) * 6}px)`, width: 260, height: 260,
        borderRadius: "50%", background: mt.colors.paper, display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: `0 16px 0 ${mt.colors.shadow}` }}>
        <ChatIcon size={160} />
      </div>
      <Sticker delay={6} bg={mt.colors.paper} color={mt.colors.ink} size={76} tilt={-1.5}>{"Cần tư vấn\nthi bằng lái?"}</Sticker>
      <div style={{ transform: `scale(${pulse})` }}>
        <Sticker delay={CTA_AT} bg={mt.colors.hot} color={mt.colors.paper} size={84} tilt={1} from="right">
          {`NHẮN ZALO\n${mt.phone}`}
        </Sticker>
      </div>
      <Sticker delay={28} bg={mt.colors.yellow} color={mt.colors.ink} size={46} tilt={-1}>{mt.school} · Bình Dương</Sticker>
    </AbsoluteFill>
  );
};

export const MeoThi: React.FC<{ bgClip?: string }> = ({ bgClip }) => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all(["800", "900"].map((w) => document.fonts.load(`${w} 100px 'Be Vietnam Pro'`, "ĐỪNG QUÊN ạ ố ừ")))
      .then(() => continueRender(handle));
  }, [handle]);
  const { fps } = useVideoConfig();
  const beat = (fps * 60) / mt.bpm; // 15
  const plan = [
    { key: "hook", len: beat * 5, el: (d: number) => <Hook duration={d} /> },
    ...ITEMS.map((_, i) => ({ key: `item${i}`, len: beat * 6, el: (d: number) => <Item i={i} duration={d} /> })),
    { key: "cta", len: beat * 7, el: (d: number) => <CTA duration={d} /> },
  ];
  let t = 0;
  const starts = plan.map((p) => { const s = t; t += p.len; return s; });
  const sfx = (name: string, at: number, volume: number) => (
    <Sequence key={`${name}-${at}`} from={Math.max(0, at)}><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>
  );
  return (
    <AbsoluteFill>
      <Background clip={bgClip} />
      {plan.map((p, i) => (
        <Sequence key={p.key} from={starts[i]} durationInFrames={p.len}>{p.el(p.len)}</Sequence>
      ))}
      <LogoBadge />
      <Finish />
      <Audio src={staticFile("sfx/music.wav")} volume={0.35} />
      {sfx("hit", 8, 0.8)}
      {starts.slice(1).map((s) => sfx("whoosh", s - 6, 0.55))}
      {starts.slice(1, 1 + ITEMS.length).map((s) => sfx("pop", s + 8, 0.7))}
      {sfx("horn", starts[starts.length - 1] + CTA_AT - 2, 0.45)}
    </AbsoluteFill>
  );
};
