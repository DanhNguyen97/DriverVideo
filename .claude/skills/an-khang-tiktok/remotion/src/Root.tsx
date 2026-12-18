import { A1_TOTAL, A1Pov, a1Schema } from "./a1pov/A1Pov";
import { BC1_TOTAL, BHayC1, bc1Schema } from "./bhayc1/BHayC1";
import React from "react";
import { Composition, Folder } from "remotion";
import { Main } from "./Main";
import { MeoThi } from "./meo/MeoThi";
import { XeTapLai } from "./meo/XeTapLai";
import { DePaGhepNgang } from "./meo/DePaGhepNgang";
import { MEO_TOTAL, MeoDePaGhepNgang, meoSchema } from "./depa/MeoDePaGhepNgang";

// 1080×1920 vertical, 30 fps. Metadata stays inline so Studio can edit and save it.
export const Root: React.FC = () => (
  <>
    <Folder name="TikTok">
        <Composition
          id="A1Pov"
          component={A1Pov}
          schema={a1Schema}
          durationInFrames={A1_TOTAL}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ hotline: "0888 212 488", giaKham: "chỉ 250K" }}
        />
        <Composition
          id="BHayC1"
          component={BHayC1}
          schema={bc1Schema}
          durationInFrames={BC1_TOTAL}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ hotline: "0888 212 488", khaiGiang: "20/12", traTruoc: "2 triệu", uuDai: "Ưu đãi 28/11 đến 28/12." }}
        />
      <Composition
        id="MeoDePaGhepNgang"
        component={MeoDePaGhepNgang}
        schema={meoSchema}
        durationInFrames={MEO_TOTAL}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          soZalo: "0888 212 488",
          tenTruong: "TRƯỜNG LÁI AN KHANG",
          ngayKhaiGiang: "20/12",
          tienDongTruoc: "2 TRIỆU",
          qua1: "1 GIỜ\nTẬP XE CHIP",
          qua2: "KHÁM\nSỨC KHỎE",
          apDung: "Áp dụng riêng hạng B, C1 · đến hết 28/12",
          nhacNen: true,
          nenCpp: true,
        }}
      />
      <Composition id="XeTapLai" component={XeTapLai} durationInFrames={690} fps={30} width={1080} height={1920} />
      <Composition id="MeoThi" component={MeoThi} durationInFrames={630} fps={30} width={1080} height={1920} defaultProps={{}} />
    </Folder>
    <Folder name="Ban-cu">
      <Composition id="TruongLai" component={Main} durationInFrames={630} fps={30} width={1080} height={1920} />
      <Composition id="DePaGhepNgang" component={DePaGhepNgang} durationInFrames={1110} fps={30} width={1080} height={1920} />
    </Folder>
  </>
);
