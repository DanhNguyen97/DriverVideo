import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, staticFile, useVideoConfig } from "remotion";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/800.css";
import "@fontsource/be-vietnam-pro/900.css";
import { BgMesh, Grade, Grain, Vignette } from "./components/layers";
import { CTA, CTA_BUTTON, Context, Hook, Payoff, REASON_DELAYS, Reasons, WHEEL_SETTLE } from "./scenes/Scenes";
import { theme } from "./theme";

const useFonts = () => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const sample = "SỢ TRƯỢT SA HÌNH ạ ố ừ";
    Promise.all(["500", "800", "900"].map((w) => document.fonts.load(`${w} 100px 'Be Vietnam Pro'`, sample)))
      .then(() => continueRender(handle));
  }, [handle]);
};

export const Main: React.FC = () => {
  useFonts();
  const { fps } = useVideoConfig();
  const beat = (fps * 60) / theme.bpm; // 15 frames
  const bar = beat * 4; // 60 frames
  // scene plan on bar lines: hook 1.5 bars, context 1.5, reasons 4, payoff 1.5, CTA 2
  const plan = [
    { C: Hook, len: bar * 1.5 },
    { C: Context, len: bar * 1.5 },
    { C: Reasons, len: bar * 4 },
    { C: Payoff, len: bar * 1.5 },
    { C: CTA, len: bar * 2 },
  ];
  const starts = plan.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + plan[i - 1].len], []);
  const sfx = (name: string, at: number, volume: number) => (
    <Sequence key={`${name}${at}`} from={Math.max(0, at)}>
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
  return (
    <AbsoluteFill style={{ background: theme.colors.bg }}>
      <BgMesh />
      {plan.map(({ C, len }, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={len}>
          <C duration={len} />
        </Sequence>
      ))}
      <Grade />
      <Grain />
      <Vignette />
      {/* audio */}
      <Audio src={staticFile("sfx/music.wav")} volume={0.35} />
      {sfx("hit", 0, 0.7)}
      {starts.slice(1).map((s) => sfx("whoosh", s - 6, 0.6))}
      {REASON_DELAYS.map((d) => sfx("pop", starts[2] + d - 2, 0.7))}
      {sfx("hit", starts[3] + WHEEL_SETTLE - 2, 0.8)}
      {sfx("horn", starts[4] + CTA_BUTTON - 2, 0.5)}
    </AbsoluteFill>
  );
};
