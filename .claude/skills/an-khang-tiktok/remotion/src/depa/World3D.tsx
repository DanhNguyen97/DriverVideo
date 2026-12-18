// Low-poly 3D world behind the whole video (style ref: warm sunset, flat-shaded trees, yellow learner car).
// One continuous camera flies between zones, so scene changes are camera moves, not cuts.
//   Zone A  road (hook)        x = 0
//   Zone B  slope / đề-pa      x = 40
//   Zone C  parallel parking   x = -40
//   Zone D  aerial orbit (bridge, promo, CTA)
import { useEffect, useMemo, useState } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useDelayRender } from "remotion";

const W = 1080;
const H = 1920;
const COL = {
  grass: "#8FC36A", grass2: "#7DB45C", road: "#4A4F59", roadSide: "#C8B596", line: "#F5F5F0", yellow: "#F2C230",
  car: "#F5B82E", carDark: "#2B3340", trunk: "#7A5233", leaf1: "#4F9A4A", leaf2: "#3E8743", leaf3: "#6DB052",
  house: "#F3E6D2", roof: "#C75B3B", mountain: "#7E9C8C", fog: "#EED7B4", blue: "#1D4ED8",
};

// ---------- deterministic random ----------
const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const ease = Easing.bezier(0.65, 0, 0.35, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ---------- Zone B: slope profile (u = distance along the course, toward -z) ----------
const B_X = 40;
const hB = (u: number) =>
  u < 10 ? 0 : u < 26 ? ((u - 10) / 16) * 3.4 : u < 36 ? 3.4 : u < 52 ? 3.4 * (1 - (u - 36) / 16) : 0;
const SLOPE = Math.atan(3.4 / 16);
const STOP_U = 20;
export const carB = (lf: number) => {
  const climb = interpolate(lf, [12, 70], [2, 17.5], { ...clamp, easing: Easing.out(Easing.cubic) });
  const go = interpolate(lf, [212, 262], [0, 13.5], { ...clamp, easing: Easing.in(Easing.quad) });
  const u = climb + go;
  return { u, y: hB(u), pitch: Math.atan((hB(u + 2.2) - hB(u - 2.2)) / 4.4) };
};

// ---------- Zone C: parking poses (from the 2D diagram, 0.02 m per px) ----------
const C_X = -40;
const POSES = [
  { f: 0, x: 300, y: 760, a: 0 }, { f: 50, x: 300, y: 205, a: 0 }, { f: 70, x: 300, y: 205, a: 0 },
  { f: 120, x: 380, y: 330, a: -38 }, { f: 150, x: 430, y: 400, a: -38 }, { f: 200, x: 488, y: 440, a: 0 },
];
const toC = (x: number, y: number) => ({ x: C_X + (x - 300) * 0.02, z: (y - 440) * 0.02 });
export const carC = (lf: number) => {
  let p = POSES[POSES.length - 1];
  let q = p;
  let k = 0;
  if (lf <= 0) { p = q = POSES[0]; }
  else for (let i = 1; i < POSES.length; i++) {
    if (lf <= POSES[i].f) { p = POSES[i - 1]; q = POSES[i]; k = ease((lf - p.f) / (q.f - p.f)); break; }
  }
  const w = toC(lerp(p.x, q.x, k), lerp(p.y, q.y, k));
  return { ...w, rot: (-lerp(p.a, q.a, k) * Math.PI) / 180, reversing: lf >= 70 && lf < 200 };
};

// ---------- camera poses ----------
type Pose = { p: [number, number, number]; t: [number, number, number]; off: number };
const carAz = (f: number) => -f * 0.17;
const poseA = (f: number): Pose => {
  const z = carAz(f);
  return { p: [3.6 - f * 0.006, 3.4, z + 12.5], t: [1.6, 0.9, z - 4], off: -300 };
};
const poseB = (lf: number): Pose => {
  const c = carB(lf);
  const zc = -Math.min(Math.max(c.u, 12), 26); // camera rides along the ramp, keeps the line in view
  return { p: [B_X + 26, 7.5 + hB(-zc) * 0.6, zc + 3], t: [B_X, 1.6 + hB(-zc) * 0.6, zc - 2], off: 230 };
};
const poseC = (lf: number): Pose => {
  const drift = lf * 0.004;
  return { p: [C_X + 3 + drift, 24, 15 - drift], t: [C_X + 1.4, 0, 0.4], off: 230 };
};
const poseD = (lf: number): Pose => {
  const a = 0.9 + lf * 0.0035;
  return { p: [6 + Math.sin(a) * 58, 30, -14 + Math.cos(a) * 58], t: [0, 0, -14], off: 0 };
};
const blend = (A: Pose, B: Pose, k: number): Pose => ({
  p: [lerp(A.p[0], B.p[0], k), lerp(A.p[1], B.p[1], k) + Math.sin(Math.PI * k) * 14, lerp(A.p[2], B.p[2], k)],
  t: [lerp(A.t[0], B.t[0], k), lerp(A.t[1], B.t[1], k), lerp(A.t[2], B.t[2], k)],
  off: lerp(A.off, B.off, k),
});
const FLY = 34; // frames the camera spends flying between zones
const cameraAt = (f: number, s: number[]): Pose => {
  const zones = [
    (g: number) => poseA(g),
    (g: number) => poseB(g - s[1]),
    (g: number) => poseC(g - s[2]),
    (g: number) => poseD(g - s[3]),
  ];
  for (let i = 1; i < zones.length; i++) {
    const b = s[i] - 6;
    if (f < b) return zones[i - 1](f);
    if (f < b + FLY) return blend(zones[i - 1](f), zones[i](f), ease((f - b) / FLY));
  }
  return zones[zones.length - 1](f);
};

const CameraRig = ({ pose }: { pose: Pose }) => {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 42;
  cam.near = 0.3;
  cam.far = 600;
  cam.position.set(...pose.p);
  cam.lookAt(...pose.t);
  cam.setViewOffset(W, H, 0, pose.off, W, H);
  cam.updateProjectionMatrix();
  return null;
};

// ---------- props ----------
const M = ({ c }: { c: string }) => <meshLambertMaterial color={c} flatShading />;

const Tree = ({ x, z, s, kind, c }: { x: number; z: number; s: number; kind: number; c: string }) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.18, 0.25, 1.4, 5]} /><M c={COL.trunk} /></mesh>
    {kind === 0 ? (
      <>
        <mesh position={[0, 2.4, 0]}><coneGeometry args={[1.5, 2.6, 6]} /><M c={c} /></mesh>
        <mesh position={[0, 3.6, 0]}><coneGeometry args={[1.1, 2.0, 6]} /><M c={c} /></mesh>
      </>
    ) : (
      <mesh position={[0, 2.5, 0]}><icosahedronGeometry args={[1.5, 0]} /><M c={c} /></mesh>
    )}
  </group>
);

const House = ({ x, z, r }: { x: number; z: number; r: number }) => (
  <group position={[x, 0, z]} rotation={[0, r, 0]}>
    <mesh position={[0, 1.6, 0]}><boxGeometry args={[5, 3.2, 6]} /><M c={COL.house} /></mesh>
    <mesh position={[0, 3.9, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 0.55, 1]}><coneGeometry args={[4.6, 3, 4]} /><M c={COL.roof} /></mesh>
    <mesh position={[2.52, 1.2, 0]}><boxGeometry args={[0.05, 1.4, 1.6]} /><M c="#5C7C99" /></mesh>
  </group>
);

const inZone = (x: number, z: number) =>
  (Math.abs(x) < 6.5) || (x > B_X - 9 && x < B_X + 34 && z > -50 && z < 14) || (x > C_X - 9 && x < C_X + 9 && z > -16 && z < 14);

const Scenery = () => {
  const items = useMemo(() => {
    const r = rng(7);
    const trees: { x: number; z: number; s: number; kind: number; c: string }[] = [];
    const leaves = [COL.leaf1, COL.leaf2, COL.leaf3];
    // dense rows along the main road
    for (let z = 20; z > -220; z -= 5.5) {
      for (const side of [-1, 1]) {
        const x = side * (8 + r() * 5);
        if (r() < 0.8 && !inZone(x, z)) trees.push({ x, z: z + r() * 3, s: 0.8 + r() * 0.7, kind: r() < 0.55 ? 0 : 1, c: leaves[Math.floor(r() * 3)] });
      }
    }
    // scattered everywhere else
    for (let i = 0; i < 260; i++) {
      const x = -110 + r() * 220;
      const z = 40 - r() * 260;
      if (!inZone(x, z)) trees.push({ x, z, s: 0.8 + r() * 1.1, kind: r() < 0.5 ? 0 : 1, c: leaves[Math.floor(r() * 3)] });
    }
    const houses = [-30, -62, -95, -128].map((z, i) => ({ x: 17 + (i % 2) * 2, z, r: -Math.PI / 2 }));
    const hills = Array.from({ length: 9 }, (_, i) => ({ x: -160 + i * 40 + r() * 20, z: -260 - r() * 40, s: 40 + r() * 35 }));
    return { trees, houses, hills };
  }, []);
  return (
    <>
      {items.trees.map((t, i) => <Tree key={i} {...t} />)}
      {items.houses.map((h, i) => <House key={i} {...h} />)}
      {items.hills.map((h, i) => (
        <mesh key={i} position={[h.x, h.s * 0.35, h.z]}><coneGeometry args={[h.s, h.s * 0.9, 5]} /><M c={COL.mountain} /></mesh>
      ))}
    </>
  );
};

// ---------- ground and courses ----------
const Ground = () => (
  <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -100]}><planeGeometry args={[700, 700]} /><M c={COL.grass} /></mesh>
    {/* main road */}
    <mesh position={[0, 0.01, -90]}><boxGeometry args={[9, 0.02, 260]} /><M c={COL.road} /></mesh>
    {[-4.2, 4.2].map((x) => <mesh key={x} position={[x, 0.025, -90]}><boxGeometry args={[0.18, 0.02, 260]} /><M c={COL.yellow} /></mesh>)}
    {Array.from({ length: 52 }, (_, i) => (
      <mesh key={i} position={[0, 0.025, 30 - i * 5]}><boxGeometry args={[0.16, 0.02, 2.4]} /><M c={COL.line} /></mesh>
    ))}
    {[-5.2, 5.2].map((x) => <mesh key={x} position={[x, 0.06, -90]}><boxGeometry args={[1.6, 0.12, 260]} /><M c={COL.roadSide} /></mesh>)}
  </>
);

const SlopeCourse = () => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const pts: [number, number][] = [[-8, 0], [10, 0], [26, 3.4], [36, 3.4], [52, 0], [64, 0], [64, -0.3], [-8, -0.3]];
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => s.lineTo(...p));
    return new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false });
  }, []);
  const lineY = hB(STOP_U);
  return (
    <group>
      <mesh geometry={geo} rotation={[0, Math.PI / 2, 0]} position={[B_X - 2.5, 0.02, 0]}>
        <meshLambertMaterial attach="material-0" color={COL.roadSide} flatShading />
        <meshLambertMaterial attach="material-1" color={COL.road} flatShading />
      </mesh>
      {/* stop line across the ramp */}
      <mesh position={[B_X, lineY + 0.05, -STOP_U]} rotation={[SLOPE, 0, 0]}><boxGeometry args={[5, 0.04, 0.5]} /><M c={COL.line} /></mesh>
      {/* sign pole with red board next to the line */}
      <mesh position={[B_X + 3.2, lineY + 1.3, -STOP_U]}><cylinderGeometry args={[0.07, 0.07, 2.6, 6]} /><M c="#888" /></mesh>
      <mesh position={[B_X + 3.2, lineY + 2.7, -STOP_U]}><boxGeometry args={[0.1, 0.7, 1.5]} /><M c="#E11D2E" /></mesh>
      {/* edge lines */}
      {[-2.4, 2.4].map((dx) => (
        <mesh key={dx} position={[B_X + dx, hB(18) + 0.05, -18]} rotation={[SLOPE, 0, 0]}><boxGeometry args={[0.12, 0.03, 16.4]} /><M c={COL.yellow} /></mesh>
      ))}
    </group>
  );
};

const ParkingCourse = () => {
  const bay = { x0: C_X + 2.5, x1: C_X + 5.1, z0: -3, z1: 3 };
  const bx = (bay.x0 + bay.x1) / 2;
  return (
    <group>
      <mesh position={[C_X, 0.012, -1]}><boxGeometry args={[5, 0.02, 24]} /><M c={COL.road} /></mesh>
      <mesh position={[bx, 0.012, 0]}><boxGeometry args={[bay.x1 - bay.x0, 0.02, 6]} /><M c="#5A606B" /></mesh>
      {/* bay outline */}
      <mesh position={[bay.x1, 0.03, 0]}><boxGeometry args={[0.14, 0.02, 6]} /><M c={COL.yellow} /></mesh>
      <mesh position={[bx, 0.03, bay.z0]}><boxGeometry args={[2.74, 0.02, 0.14]} /><M c={COL.yellow} /></mesh>
      <mesh position={[bx, 0.03, bay.z1]}><boxGeometry args={[2.74, 0.02, 0.14]} /><M c={COL.yellow} /></mesh>
      {/* lane edge lines */}
      <mesh position={[C_X - 2.4, 0.03, -1]}><boxGeometry args={[0.12, 0.02, 24]} /><M c={COL.line} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[C_X + 2.4, 0.03, 10 - i * 3]}><boxGeometry args={[0.12, 0.02, 1.4]} /><M c={COL.line} /></mesh>
      ))}
      {/* marker pole at the bay corner */}
      <mesh position={[C_X + 2.6, 0.9, bay.z0 - 1.2]}><cylinderGeometry args={[0.07, 0.07, 1.8, 6]} /><M c="#ffffff" /></mesh>
      <mesh position={[C_X + 2.6, 1.9, bay.z0 - 1.2]}><sphereGeometry args={[0.22, 8, 6]} /><M c="#E11D2E" /></mesh>
    </group>
  );
};

// ---------- the learner car ----------
const useSignTexture = () => {
  const { delayRender, continueRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Car sign texture"));
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 192;
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => {
    const draw = () => {
      const c = tex.image as HTMLCanvasElement;
      const g = c.getContext("2d")!;
      g.fillStyle = COL.blue;
      g.fillRect(0, 0, 512, 192);
      g.strokeStyle = "#fff";
      g.lineWidth = 12;
      g.strokeRect(10, 10, 492, 172);
      g.fillStyle = "#fff";
      g.font = "900 104px 'Be Vietnam Pro', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("TẬP LÁI", 256, 104);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      continueRender(handle);
    };
    document.fonts.load("900 104px 'Be Vietnam Pro'").then(draw, draw);
  }, [tex, handle, continueRender]);
  return tex;
};

const Wheel = ({ x, z, spin }: { x: number; z: number; spin: number }) => (
  <group position={[x, 0.36, z]} rotation={[spin, 0, 0]}>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.36, 0.36, 0.3, 10]} /><M c="#1F2329" /></mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} position={[x > 0 ? 0.16 : -0.16, 0, 0]}><cylinderGeometry args={[0.18, 0.18, 0.02, 8]} /><M c="#C9CED6" /></mesh>
  </group>
);

const Car = ({ x, y, z, rot = 0, pitch = 0, spin = 0, sign }: { x: number; y: number; z: number; rot?: number; pitch?: number; spin?: number; sign: THREE.Texture }) => (
  <group position={[x, y, z]} rotation={[pitch, rot, 0]} rotation-order="YXZ">
    {/* soft blob shadow */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><circleGeometry args={[2.5, 20]} /><meshBasicMaterial color="#000" transparent opacity={0.22} /></mesh>
    <mesh position={[0, 0.62, 0]}><boxGeometry args={[1.86, 0.62, 4.5]} /><M c={COL.car} /></mesh>
    <mesh position={[0, 0.5, -2.2]}><boxGeometry args={[1.7, 0.34, 0.2]} /><M c={COL.carDark} /></mesh>
    <mesh position={[0, 1.16, 0.25]} scale={[1, 1, 1]}><boxGeometry args={[1.58, 0.52, 2.3]} /><M c={COL.carDark} /></mesh>
    <mesh position={[0, 1.45, 0.25]}><boxGeometry args={[1.6, 0.08, 2.1]} /><M c={COL.car} /></mesh>
    <mesh position={[0, 1.18, -0.9]} rotation={[-0.5, 0, 0]}><boxGeometry args={[1.5, 0.05, 0.7]} /><M c="#8FB8D8" /></mesh>
    <mesh position={[0, 1.18, 1.4]} rotation={[0.5, 0, 0]}><boxGeometry args={[1.5, 0.05, 0.7]} /><M c="#8FB8D8" /></mesh>
    <mesh position={[0, 0.98, 1.9]}><boxGeometry args={[1.84, 0.3, 0.9]} /><M c={COL.car} /></mesh>
    <mesh position={[0, 0.98, -1.75]}><boxGeometry args={[1.84, 0.3, 1.0]} /><M c={COL.car} /></mesh>
    {[-0.62, 0.62].map((dx) => (
      <mesh key={dx} position={[dx, 0.72, -2.26]}><boxGeometry args={[0.4, 0.14, 0.06]} /><meshBasicMaterial color="#FFF8DC" /></mesh>
    ))}
    {[-0.62, 0.62].map((dx) => (
      <mesh key={`r${dx}`} position={[dx, 0.74, 2.26]}><boxGeometry args={[0.42, 0.14, 0.06]} /><meshBasicMaterial color="#D9342B" /></mesh>
    ))}
    {/* roof sign "TẬP LÁI" */}
    <mesh position={[0, 1.78, 0.35]}>
      <boxGeometry args={[1.25, 0.46, 0.1]} />
      <meshBasicMaterial attach="material-0" color={COL.blue} />
      <meshBasicMaterial attach="material-1" color={COL.blue} />
      <meshBasicMaterial attach="material-2" color={COL.blue} />
      <meshBasicMaterial attach="material-3" color={COL.blue} />
      <meshBasicMaterial attach="material-4" map={sign} />
      <meshBasicMaterial attach="material-5" map={sign} />
    </mesh>
    {[-1, 1].flatMap((sx) => [-1.45, 1.45].map((dz) => <Wheel key={`${sx}${dz}`} x={sx * 0.9} z={dz} spin={spin} />))}
  </group>
);

// ---------- the world ----------
export const World3D = ({ starts }: { starts: number[] }) => {
  const frame = useCurrentFrame();
  const sign = useSignTexture();
  const pose = cameraAt(frame, starts);
  const zA = carAz(frame);
  const b = carB(frame - starts[1]);
  const c = carC(frame - starts[2]);
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #8EC3E6 0%, #C9DDE6 38%, #F4D6A8 62%, #F4D6A8 100%)" }}>
      <ThreeCanvas width={W} height={H} gl={{ antialias: true, alpha: true }} linear={false}>
        <CameraRig pose={pose} />
        <fog attach="fog" args={[COL.fog, 70, 260]} />
        <hemisphereLight args={["#FFF1D6", "#5F8A48", 1.35]} />
        <directionalLight position={[-40, 60, 30]} intensity={1.7} color="#FFE2B0" />
        <ambientLight intensity={0.25} />
        <Ground />
        <SlopeCourse />
        <ParkingCourse />
        <Scenery />
        <Car x={1.9} y={0} z={zA} spin={zA / 0.36} sign={sign} />
        <Car x={B_X} y={b.y} z={-b.u} pitch={b.pitch} spin={b.u / 0.36} sign={sign} />
        <Car x={c.x} y={0} z={c.z} rot={c.rot} spin={0} sign={sign} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
