// The 3D world: scenes are stations stacked up a vertical shaft, and the camera rides between them.
import * as THREE from "three";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { TAU, clamp, lerp, sst, hash, rng, mix, sup, HOSTC, GUESTC, WHITE, SOFT, GOLD, HOSTN, GUESTN, envAt, isHost, floorAt, starLevel, F } from "./data.js";
import { now } from "./clock.js";
import { label3, drawHud } from "./hud.js";
import { PX, lin, setLin, glowTex, galaxyTex, NOISE, pointsMaterial, makePoints, makeLines, RING_GEO, SPHERE_GEO } from "./kit.js";

export const SP = 30; // distance between stations
const ST = { voices: 0, scale: 1, window: 2, solar: 3, dark: 4, burn: 5, spiral: 6, galaxy: 7, proton: 8, thought: 9, hawking: 10, mist: 11 };
// which station the camera is at, over time (it revisits some, as the conversation does)
const CAMK = [[0, 0], [49, 0], [53, 1], [74, 1], [79, 3], [130, 3], [135, 4], [185, 4], [191, 6], [221, 6], [226, 7], [282, 7], [288, 5], [302, 5],
  [307, 7], [313, 7], [318, 8], [368, 8], [373, 9], [445, 9], [450, 10], [492, 10], [497, 11], [566, 11], [577, 2], [664, 2], [669, 0], [99999, 0]];
function camY(t) { for (let i = 1; i < CAMK.length; i++) if (t < CAMK[i][0]) return lerp(CAMK[i - 1][1], CAMK[i][1], sst(CAMK[i - 1][0], CAMK[i][0], t)) * SP; return 0; }
const near = i => 1 - sst(3, 9, Math.abs(F.camY - i * SP)); // how close the camera is to a station, for label fading

function Glow({ ref, color = "#fff", scale = 1, opacity = 1, ...p }) {
  return <sprite ref={ref} scale={[scale, scale, 1]} {...p}><spriteMaterial map={glowTex} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>;
}
function FaceCam({ children, ...p }) { const r = useRef(); useFrame(({ camera }) => r.current.quaternion.copy(camera.quaternion)); return <group ref={r} {...p}>{children}</group>; }
function Station({ i, from = -1, children }) {
  const r = useRef(); useFrame(() => { r.current.visible = F.t >= from && Math.abs(F.camY - i * SP) < SP * 1.3; });
  return <group ref={r} position={[0, i * SP, 0]}>{children}</group>;
}
const wy = (i, y = 0) => i * SP + y;

/* ---------- per-frame clock, camera and overlay ---------- */
export function Tick() {
  useFrame(({ camera, size, gl }) => {
    const t = now(); F.t = t; F.e = envAt("full", t); F.el = envAt("low", t, 4); F.eh = envAt("high", t, 1); F.f = floorAt(t); F.camY = camY(t);
    PX.value = size.height / 700 * gl.getPixelRatio();
    const z = 13.6 * Math.max(1, 1.5 / (size.width / size.height));
    camera.position.set(Math.sin(t * 0.07) * 1.2, F.camY + 0.9 + Math.cos(t * 0.05) * 0.3, z); camera.lookAt(0, F.camY, 0);
  });
  return null;
}
export function Hud() { useFrame(({ camera, size, gl }) => drawHud(camera, size, gl.getPixelRatio()), 2); return null; }

/* ---------- sky ---------- */
export function Stars() {
  const mat = useMemo(() => pointsMaterial(`attribute vec3 aColor; attribute vec2 aSP; uniform float uPx, uTime, uLevel; varying vec3 vC; varying float vA;
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vC=aColor;
      vA=uLevel*(.6+.4*sin(uTime*(.5+aSP.y)+aSP.y*40.)); gl_PointSize=aSP.x*uPx*(60./-mv.z); }`, { uTime: { value: 0 }, uLevel: { value: 1 } }), []);
  const geo = useMemo(() => { const n = 11000, r = rng(7), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sp = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { pos[i * 3] = (r() * 2 - 1) * 190; pos[i * 3 + 1] = -110 + r() * (11 * SP + 220); pos[i * 3 + 2] = -14 - r() * 190;
      const k = r(), c = k < 0.2 ? [1, 0.7, 0.42] : k < 0.45 ? [0.42, 0.6, 1] : [0.85, 0.88, 1], b = 0.25 + r() * 0.9;
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b; sp[i * 2] = (0.7 + r() * 1.5) * (r() < 0.04 ? 2.4 : 1) * (1 - pos[i * 3 + 2] / 70); sp[i * 2 + 1] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aColor", new THREE.BufferAttribute(col, 3)); g.setAttribute("aSP", new THREE.BufferAttribute(sp, 2)); return g; }, []);
  const neb = useRef();
  const clouds = useMemo(() => { const r = rng(5), a = [], cols = [[70, 50, 150], [30, 90, 150], [120, 40, 110], [20, 60, 120], [100, 70, 40]];
    for (let i = 0; i < 26; i++) a.push({ p: [(r() * 2 - 1) * 150, -80 + r() * (11 * SP + 160), -150 - r() * 60], s: 90 + r() * 120, c: lin(cols[i % 5]) }); return a; }, []);
  useFrame(() => { const lvl = F.t < 51 || F.t > 666 ? 1 : starLevel(F.f); mat.uniforms.uTime.value = F.t; mat.uniforms.uLevel.value = lvl * (1 + 0.5 * F.eh);
    neb.current.children.forEach(s => { s.material.opacity = 0.22 * lvl; }); });
  return <>
    <points geometry={geo} material={mat} frustumCulled={false} />
    <group ref={neb}>{clouds.map((c, i) => <Glow key={i} position={c.p} scale={c.s} color={c.c} opacity={0.2} />)}</group>
  </>;
}

/* ---------- station 0: the two voices (intro, wrap-up, credits) ---------- */
function Voice({ x, c, hostSide, name, role }) {
  const lines = useMemo(() => makeLines(97 * 3), []), core = useRef(), gl = useRef();
  useFrame(() => {
    const t = F.t, on = isHost(t) === hostSide, e = F.e; lines.begin();
    for (let ring = 0; ring < 3; ring++) { // three rings tracing the last second of this voice
      const tilt = ring * Math.PI / 3 + t * 0.2, ct = Math.cos(tilt), st = Math.sin(tilt); let px = 0, py = 0, pz = 0;
      for (let k = 0; k <= 96; k++) { const kk = Math.min(k % 96, 96 - (k % 96)), v = on ? envAt("full", t - kk * 0.014, 1) : 0.05 + 0.03 * Math.sin(t * 1.4 + k * 0.4);
        const rr = 0.95 * (1 + 0.6 * v), a = -Math.PI / 2 + k / 96 * TAU, lx = Math.cos(a) * rr, X = lx * ct, Y = Math.sin(a) * rr, Z = lx * st;
        if (k) lines.put(px, py, pz, X, Y, Z, c, (on ? 1.6 : 0.3) * (ring ? 0.5 : 1)); px = X; py = Y; pz = Z; }
    }
    lines.end();
    core.current.scale.setScalar(on ? 0.34 + 0.14 * e : 0.24); setLin(core.current.material.color, c, on ? 2.4 : 0.5);
    gl.current.scale.setScalar(on ? 3.4 + 2.2 * e : 1.8); gl.current.material.opacity = on ? 0.6 : 0.15;
    const a = near(0) * (t > 806 ? 1 - sst(806, 809, t) : 1);
    label3(name, x, 0.2 - 1.75, 0, 17, c, a * (on ? 1 : 0.55), 600); label3(role, x, 0.2 - 1.75, 0, 12, SOFT, a * (on ? 0.9 : 0.5), 400, 0, 22);
  });
  return <group position={[x, 0.2, 0]}><primitive object={lines.obj} /><mesh ref={core} geometry={SPHERE_GEO}><meshBasicMaterial toneMapped={false} /></mesh><Glow ref={gl} color={lin(c)} /></group>;
}
function Books() {
  const g = useRef(), cols = [[80, 100, 150], [112, 84, 142], [64, 122, 132], [255, 196, 120]];
  useFrame(() => { const t = F.t, ba = Math.max(sst(692, 696, t) * (1 - sst(735, 740, t)), sst(782, 786, t) * (1 - sst(804, 808, t)));
    g.current.visible = ba > 0.01; g.current.scale.setScalar(0.001 + ba); g.current.rotation.y = Math.sin(t * 0.3) * 0.25;
    label3("Until the End of Time", 0, -2.05, 0, 13, GOLD, ba * near(0), 600, 0, -20); });
  return <group ref={g} position={[0, -2.9, 0]}>{cols.map((c, i) => <mesh key={i} position={[i % 2 ? 0.12 : -0.1, i * 0.27, 0]} rotation={[0, (i - 1.5) * 0.12, 0]}>
    <boxGeometry args={[2.2, 0.24, 1.5]} /><meshBasicMaterial color={lin(c, i === 3 ? 1.5 : 0.35)} toneMapped={false} /></mesh>)}</group>;
}
function Voices() {
  const wsf = useRef(0);
  useFrame(() => { const t = F.t, wa = sst(737, 741, t) * (1 - sst(778, 782, t)); label3("World Science Festival", 0, 3.3, 0, 24, WHITE, wa * near(0), 300, 1);
    const p = sst(22, 34, t) * (1 - sst(44, 49, t)); if (p > 0) { label3("how we got here", -2.6, -3.6, 0, 13, SOFT, p); label3("now", 0, -3.6, 0, 13, GOLD, p * sst(26, 28, t)); label3("the far future", 2.6, -3.6, 0, 13, SOFT, p * sst(30, 33, t)); } });
  return <><Voice x={-3.1} c={HOSTC} hostSide={true} name={HOSTN} role="host · The Diary Of A CEO" /><Voice x={3.1} c={GUESTC} hostSide={false} name={GUESTN} role="physicist · author" /><Books /></>;
}

/* ---------- station 1: every floor is ten times longer ---------- */
function Scale() {
  const refs = useRef([]);
  useFrame(() => {
    const f = Math.round(F.f), a = near(ST.scale), y0 = wy(ST.scale);
    refs.current.forEach((m, i) => { const on = i <= f, h = 0.15 + Math.pow(i / 10, 1.6) * 3.6; m.scale.set(0.46, h, 0.46); m.position.set(-3.5 + i * 0.7, -2.4 + h / 2, 0);
      if (on) setLin(m.material.color, GOLD, i === f ? 2.4 + F.e : 0.5); else m.material.color.setRGB(0.03, 0.045, 0.09);
      label3("10" + sup(i), -3.5 + i * 0.7, y0 - 2.75, 0, 11, SOFT, a * (on ? 0.9 : 0.4)); });
    const yrs = f === 0 ? "1 year" : "1" + ",000".repeat(Math.floor(f / 3)).replace(/^/, "0".repeat(f % 3)) + " years";
    label3("FLOOR " + f, 0, y0 + 3.6, 0, 46, WHITE, a, 200, 6); label3(yrs, 0, y0 + 2.45, 0, 28, GOLD, a, 300); label3("each step up: ×10", 0, y0 + 1.6, 0, 14, SOFT, a * 0.9);
  });
  return <>{Array.from({ length: 11 }, (_, i) => <mesh key={i} ref={el => { refs.current[i] = el; }}><boxGeometry /><meshBasicMaterial toneMapped={false} /></mesh>)}</>;
}

/* ---------- station 3: today, then the Sun swells ---------- */
const PLANETS = [[1.1, 1.9, 0.09, [190, 170, 150], "Mercury"], [1.65, 1.25, 0.13, [235, 205, 150], "Venus"], [3.2, 0.8, 0.15, [90, 160, 255], "Earth"], [4.3, 0.55, 0.11, [220, 120, 90], "Mars"]];
function Solar() {
  const sun = useRef(), corona = useRef(), bang = useRef(), planets = useRef([]), light = useRef(), tmp = useMemo(() => new THREE.Vector3(), []);
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uGain: { value: 1 } },
    vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime, uGain; uniform vec3 uColor; varying vec3 vP; varying vec3 vN; ${NOISE}
      void main(){ vec3 p=normalize(vP); float n=fbm(p*3.5+vec3(0.,uTime*.07,uTime*.05)); float cell=fbm(p*9.-vec3(uTime*.1));
        float rim=pow(1.-max(dot(vN,vec3(0.,0.,1.)),0.),2.2);
        vec3 hot=mix(uColor, vec3(1.,.96,.82), smoothstep(.38,.75,n)); vec3 col=hot*(.55+1.1*n+.5*cell); col=mix(col, uColor*.5, rim*.75);
        gl_FragColor=vec4(col*uGain,1.); }` }), []);
  const orbit = useMemo(() => { const pts = []; for (let i = 0; i <= 128; i++) pts.push(new THREE.Vector3(Math.cos(i / 128 * TAU), 0, Math.sin(i / 128 * TAU))); return new THREE.BufferGeometry().setFromPoints(pts); }, []);
  const orbits = useRef([]);
  useFrame(() => {
    const t = F.t, e = F.e, grow = sst(114, 128, t), sunR = lerp(0.55, 2.55, grow) * (1 + 0.03 * e), sc = mix([255, 190, 80], [255, 70, 26], grow);
    sun.current.scale.setScalar(sunR); mat.uniforms.uTime.value = t; setLin(mat.uniforms.uColor.value, sc); mat.uniforms.uGain.value = 0.62 + 0.2 * e;
    corona.current.scale.setScalar(sunR * (5.2 + 1.2 * e)); setLin(corona.current.material.color, sc); corona.current.material.opacity = 0.42;
    setLin(light.current.color, sc); light.current.intensity = 2.6;
    const bb = (t - 76) / 7; bang.current.visible = bb >= 0 && bb < 1; bang.current.scale.setScalar(2 + 34 * bb); bang.current.material.opacity = (1 - bb) * 0.95;
    PLANETS.forEach(([or, sp, pr, pc, name], i) => { const m = planets.current[i], alive = clamp((or - sunR) / 0.25), th = t * sp * 0.35 + or * 4;
      m.visible = alive > 0; orbits.current[i].material.opacity = 0.22 * alive; m.scale.setScalar(pr * (0.4 + 0.6 * alive)); m.position.set(Math.cos(th) * or, 0, Math.sin(th) * or);
      if (name === "Earth") { setLin(m.material.color, mix(pc, [120, 50, 30], grow)); setLin(m.material.emissive, [255, 90, 30], grow * 0.9);
        m.getWorldPosition(tmp); label3(grow > 0.6 ? "Earth: scorched" : t > 84 ? "you are here" : "", tmp.x, tmp.y, tmp.z, 13, [225, 233, 255], near(ST.solar), 400, 0, -18); } });
  });
  return <>
    <mesh ref={sun} geometry={SPHERE_GEO} material={mat} />
    <Glow ref={corona} /><Glow ref={bang} color="#fff6e6" />
    <pointLight ref={light} decay={0} />
    <group rotation={[0.42, 0, 0.12]}>
      {PLANETS.map(([or, , , pc], i) => <group key={i}>
        <lineLoop ref={el => { orbits.current[i] = el; }} geometry={orbit} scale={or}><lineBasicMaterial color="#8496c4" transparent opacity={0.2} /></lineLoop>
        <mesh ref={el => { planets.current[i] = el; }} geometry={SPHERE_GEO}><meshStandardMaterial color={lin(pc)} roughness={0.85} /></mesh></group>)}
    </group>
  </>;
}

/* ---------- station 4: the galaxies slip past the horizon ---------- */
function Dark() {
  const grp = useRef(), obs = useRef();
  const gals = useMemo(() => { const r = rng(21), a = []; for (let i = 0; i < 54; i++) { const z = r() * 2 - 1, ph = r() * TAU, s = Math.sqrt(1 - z * z);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: galaxyTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: r() * TAU }));
    a.push({ sp, d: [s * Math.cos(ph), s * Math.sin(ph), z * 0.8], r: 0.12 + r() * 0.75, s: 0.34 + r() * 0.5 }); } return a; }, []);
  useFrame(() => {
    const t = F.t, dt = Math.max(0, t - 134), R = 4.6;
    for (const g of gals) { const r = g.r * (1 + Math.pow(dt / 13, 2.2)) * R, a = clamp((R * 1.12 - r) / (R * 0.3)), k = clamp(r / R);
      g.sp.visible = a > 0; g.sp.position.set(g.d[0] * r, g.d[1] * r, g.d[2] * r); g.sp.scale.setScalar(g.s * (1 + k * 0.3));
      setLin(g.sp.material.color, mix([205, 222, 255], [255, 80, 40], k * k), 1.5); g.sp.material.opacity = a; g.sp.material.rotation += 0.001; }
    obs.current.scale.setScalar(0.9 + 0.7 * F.e);
    const a = near(ST.dark); label3("cosmic horizon", 0, wy(ST.dark, 4.6), 0, 12, [150, 170, 220], a * 0.9, 400, 0, -14); label3("observer", 0, wy(ST.dark), 0, 11, GOLD, a * 0.85, 400, 0, 20);
  });
  return <>
    <group ref={grp}>{gals.map((g, i) => <primitive key={i} object={g.sp} />)}</group>
    <mesh geometry={SPHERE_GEO} scale={4.6}><meshBasicMaterial color="#7f95d6" wireframe transparent opacity={0.05} depthWrite={false} /></mesh>
    <FaceCam><mesh geometry={RING_GEO} scale={4.6}><meshBasicMaterial color={lin([150, 170, 220], 0.9)} transparent opacity={0.45} toneMapped={false} /></mesh></FaceCam>
    <mesh geometry={SPHERE_GEO} scale={0.07}><meshBasicMaterial color={lin(GOLD, 3)} toneMapped={false} /></mesh><Glow ref={obs} color={lin(GOLD)} opacity={0.7} />
  </>;
}

/* ---------- station 5: the stars burn out ---------- */
function Burn() {
  const dp = useMemo(() => makePoints(460), []);
  const stars = useMemo(() => { const r = rng(44), a = []; for (let i = 0; i < 460; i++) { const z = r() * 2 - 1, ph = r() * TAU, s = Math.sqrt(1 - z * z), rr = Math.cbrt(r()) * 5.2;
    a.push({ x: s * Math.cos(ph) * rr * 1.25, y: s * Math.sin(ph) * rr * 0.9, z: z * rr * 0.9, tb: 287.5 + r() * 13.5, s: 1.6 + r() * 4.5, ph: r() * TAU, c: r() < 0.3 ? [255, 205, 150] : r() < 0.6 ? [160, 195, 255] : [240, 244, 255] }); } return a; }, []);
  useFrame(() => { const t = F.t; dp.begin();
    for (const s of stars) { const q = clamp((t - s.tb) / 3), puff = Math.sin(clamp(q * 2.2) * Math.PI);
      dp.put(s.x, s.y, s.z, mix(s.c, [225, 60, 24], clamp(q * 1.6)), s.s * (lerp(1, 0.5, q) + puff * 0.9), lerp(1, 0.22, q) * (0.75 + 0.25 * Math.sin(t * 2 + s.ph) * (1 - q)), (1.8 + F.eh) * (1 - 0.75 * q) + puff); }
    dp.end(); });
  return <primitive object={dp.obj} />;
}

/* ---------- station 6: Earth spirals into the dead Sun ---------- */
function Spiral() {
  const earth = useRef(), eglow = useRef(), flash = useRef(), trail = useMemo(() => makeLines(90), []);
  const grid = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uPhase: { value: 0 }, uAmp: { value: 0 } }, wireframe: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uPhase, uAmp; varying float vH; varying float vR;
      void main(){ vec3 p=position; float r=length(p.xy); float ang=atan(p.y,p.x); float w=sin(2.*ang-2.*uPhase+r*2.3); float fall=smoothstep(.25,1.3,r)/(1.+r*.22);
        p.z+=w*uAmp*fall-1.1*exp(-r*r*1.4); vH=w*fall; vR=r; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uAmp; varying float vH; varying float vR;
      void main(){ float a=(1.-smoothstep(4.6,6.4,vR))*(.07+1.1*max(vH,0.)*uAmp); gl_FragColor=vec4(mix(vec3(.12,.2,.55),vec3(.5,.75,1.4),clamp(vH*2.,0.,1.)),a); }` }), []);
  useFrame(() => {
    const t = F.t, p = clamp((t - 195) / 21), r0 = 4.4, K = TAU * 9, base = (Math.min(t, 195) - 187) * 0.5;
    const rad = pp => r0 * Math.pow(1 - pp, 0.25), ang = pp => K * (1 - Math.pow(1 - pp, 0.625)) + base, th = ang(p), r = rad(p);
    grid.uniforms.uPhase.value = th; grid.uniforms.uAmp.value = (p < 1 ? 0.12 + 0.5 * p : 0.1 * (1 - sst(216, 222, t))) * (0.8 + 0.5 * F.e);
    earth.current.visible = eglow.current.visible = p < 1; earth.current.position.set(Math.cos(th) * r, Math.sin(th) * r, 0.12); eglow.current.position.copy(earth.current.position);
    trail.begin(); for (let i = 0; i < 90; i++) { const a = Math.max(0, p - i * 0.004), b = Math.max(0, p - (i + 1) * 0.004);
      trail.put(Math.cos(ang(a)) * rad(a), Math.sin(ang(a)) * rad(a), 0.1, Math.cos(ang(b)) * rad(b), Math.sin(ang(b)) * rad(b), 0.1, [90, 160, 255], 1 - i / 90, 1 - (i + 1) / 90); } trail.end();
    const fl = (t - 216) / 2.5; flash.current.visible = fl >= 0 && fl < 1; flash.current.scale.setScalar(1 + 12 * fl); flash.current.material.opacity = 1 - fl;
    label3("dead Sun", 0, wy(ST.spiral), 0, 11, [210, 150, 130], near(ST.spiral) * 0.85, 400, 0, 26);
  });
  return <>
    <group rotation={[-Math.PI / 2 + 0.55, 0, 0]}>
      <mesh material={grid}><planeGeometry args={[13, 13, 96, 96]} /></mesh>
      <mesh ref={earth} geometry={SPHERE_GEO} scale={0.14}><meshBasicMaterial color={lin([90, 160, 255], 2.2)} toneMapped={false} /></mesh>
      <Glow ref={eglow} scale={0.9} color={lin([90, 160, 255])} opacity={0.8} />
      <primitive object={trail.obj} />
    </group>
    <mesh geometry={SPHERE_GEO} scale={0.42}><meshBasicMaterial color={lin([120, 44, 30], 0.9)} toneMapped={false} /></mesh>
    <Glow scale={2.6} color={lin([200, 70, 40])} opacity={0.5} /><Glow ref={flash} color="#ffe6c8" />
  </>;
}

/* ---------- black hole (used at stations 7 and 10) ---------- */
function Disc({ gain, inner = 1.5, outer = 3.3 }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uIn: { value: inner }, uOut: { value: outer } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime, uGain, uIn, uOut; varying vec3 vP; ${NOISE}
      void main(){ float r=length(vP.xy), k=(r-uIn)/(uOut-uIn), ang=atan(vP.y,vP.x)+uTime*1.1/pow(r,1.5);
        float st=fbm(vec3(cos(ang)*r*1.6, sin(ang)*r*1.6, r*5.)); st=pow(st,1.6)*2.4;
        vec3 col=mix(vec3(1.,.93,.78), vec3(1.,.28,.05), smoothstep(0.,.9,k));
        float a=smoothstep(0.,.1,k)*smoothstep(1.,.3,k), dop=.55+.6*cos(atan(vP.y,vP.x)-2.7);
        gl_FragColor=vec4(col*(.5+2.2*st)*dop*uGain, a*(.35+st)); }` }), [inner, outer]);
  useFrame(() => { mat.uniforms.uTime.value = F.t; mat.uniforms.uGain.value = gain.current; });
  return <mesh material={mat}><ringGeometry args={[inner, outer, 160, 8]} /></mesh>;
}

/* ---------- station 7: stars fall into the galaxy's black hole ---------- */
function Galaxy() {
  const hole = useRef(), halo = useRef(), gain = useRef(1), discG = useRef();
  const mat = useMemo(() => pointsMaterial(`attribute vec4 aP; attribute vec3 aColor; uniform float uPx, uT, uDark; varying vec3 vC; varying float vA;
    void main(){ float p=clamp((uT-226.)/(aP.z-226.),0.,1.); float r=aP.x*pow(1.-p,.45); float th=aP.y+uT*.05/sqrt(aP.x/4.6)+13.*(1.-pow(1.-p,.55));
      vec3 pos=vec3(cos(th)*r, sin(th)*r, position.z*(1.-p)); vec4 mv=modelViewMatrix*vec4(pos,1.); gl_Position=projectionMatrix*mv;
      vA=step(p,.999)*step(.5,r)*mix(1.,.75,uDark); vC=mix(aColor*(1.+1.5*p), vec3(.3,.12,.07), uDark); gl_PointSize=aP.w*uPx*(60./-mv.z)*(1.+p*.8); }`, { uT: { value: 0 }, uDark: { value: 0 } }), []);
  const geo = useMemo(() => { const n = 7000, r = rng(33), pos = new Float32Array(n * 3), ap = new Float32Array(n * 4), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const rr = 0.18 + Math.sqrt(r()) * 0.84, arm = i % 2; pos[i * 3 + 2] = (r() - 0.5) * 0.5 * (1.2 - rr);
      ap[i * 4] = rr * 4.6; ap[i * 4 + 1] = arm * Math.PI + rr * 5.2 + (r() + r() - 1) * 0.9; ap[i * 4 + 2] = 233 + r() * 48; ap[i * 4 + 3] = 0.45 + r() * r() * 1.6;
      const k = r(), c = k < 0.3 ? [1, 0.68, 0.4] : k < 0.6 ? [0.45, 0.62, 1] : [0.86, 0.9, 1], b = 0.25 + r() * 0.6; col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aP", new THREE.BufferAttribute(ap, 4)); g.setAttribute("aColor", new THREE.BufferAttribute(col, 3)); return g; }, []);
  useFrame(() => {
    const t = F.t, dark = t > 290, tt = dark ? 262 + (clamp(t, 304, 316) - 304) * 1.7 : t, fed = sst(232, 281, tt), bh = 0.36 * (1 + 0.55 * fed);
    mat.uniforms.uT.value = tt; mat.uniforms.uDark.value = dark ? 1 : 0;
    hole.current.scale.setScalar(bh); halo.current.scale.setScalar(bh * 1.55); discG.current.scale.setScalar(bh / 0.36 * 0.36);
    gain.current = (dark ? 0.5 : 1.1 + 0.6 * F.e); halo.current.material.opacity = dark ? 0.35 : 0.8;
    label3("black hole", 0, wy(ST.galaxy), 0, 11, [255, 196, 130], near(ST.galaxy) * 0.85, 400, 0, 46);
  });
  return <>
    <group rotation={[-Math.PI / 2 + 0.5, 0, 0.15]}>
      <points geometry={geo} material={mat} frustumCulled={false} />
      <group ref={discG}><Disc gain={gain} /></group>
    </group>
    <mesh ref={hole} geometry={SPHERE_GEO}><meshBasicMaterial color="#000" /></mesh>
    <FaceCam><mesh ref={halo} position={[0, 0, -0.01]}><ringGeometry args={[0.66, 1, 96]} /><meshBasicMaterial color={lin([255, 190, 110], 2.2)} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></FaceCam>
    <Glow scale={7} color={lin([150, 120, 200])} opacity={0.25} />
  </>;
}

/* ---------- station 8: protons fall apart ---------- */
function Proton() {
  const dp = useMemo(() => makePoints(1700), []), gl = useMemo(() => makeLines(75), []), shell = useRef(), pglow = useRef(), wave = useRef(), quarks = useRef([]);
  const fres = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(vN,vV)),2.4); gl_FragColor=vec4(vec3(1.5,.8,.4), (f*.9+.06)*uA); }` }), []);
  const atoms = useMemo(() => { const r = rng(55), a = []; for (let i = 0; i < 42; i++) { const z = r() * 2 - 1, ph = r() * TAU, s = Math.sqrt(1 - z * z), rr = 2.3 + r() * 2.3;
    a.push({ x: s * Math.cos(ph) * rr * 1.15, y: s * Math.sin(ph) * rr * 0.9, z: z * rr * 0.7, td: 333 + r() * 16, ph: r() * TAU, tilt: r() * 3, curl: (r() - 0.5) * 1.8,
      d: [0, 1, 2].map(() => { const zz = r() * 2 - 1, p2 = r() * TAU, s2 = Math.sqrt(1 - zz * zz); return [s2 * Math.cos(p2), s2 * Math.sin(p2), zz]; }) }); } return a; }, []);
  const QC = [[255, 80, 80], [90, 235, 120], [90, 140, 255]];
  useFrame(() => {
    const t = F.t, e = F.e, dt = t - 345, j = 1 + 3.5 * sst(338, 345, t); dp.begin(); gl.begin();
    const track = (x, y, z, d, tt, len, c, a, curl, size) => { for (let i = 0; i <= 10; i++) { const u = Math.max(0, tt - 1.5 + 1.5 * i / 10), dist = len * Math.sqrt(u), ca = Math.cos(curl * u), sa = Math.sin(curl * u);
      dp.put(x + (d[0] * ca - d[1] * sa) * dist, y + (d[0] * sa + d[1] * ca) * dist, z + d[2] * dist, c, size * (0.35 + 0.65 * i / 10), a * (i / 10) * (i === 10 ? 1 : 0.55), i === 10 ? 2.5 : 1); } };
    for (const a of atoms) { const ad = t - a.td;
      if (ad < 0) { const sh = sst(-3, 0, ad) * 0.06; dp.put(a.x + Math.sin(t * 30 + a.ph) * sh, a.y, a.z, [255, 200, 130], 3.2, 1, 1.8);
        for (let k = 0; k < 2; k++) { const ea = t * (3 + k) + a.ph, ct = Math.cos(a.tilt + k * 1.3), st = Math.sin(a.tilt + k * 1.3), ex = Math.cos(ea) * 0.3, ey = Math.sin(ea) * 0.3;
          dp.put(a.x + ex * ct, a.y + ey, a.z + ex * st, [170, 210, 255], 1.5, 0.95, 1.5); } }
      else { if (ad < 0.7) dp.put(a.x, a.y, a.z, [255, 240, 210], 14 * (1 - ad / 0.7) + 3, 1 - ad / 0.7, 2);
        a.d.forEach((d, i) => track(a.x, a.y, a.z, d, ad, 0.75 * (1 + i * 0.2), [200, 222, 255], lerp(0.95, 0.25, clamp(ad / 6)), a.curl * (i ? 1 : -1.5), 2.2)); } }
    const live = dt < 0; shell.current.visible = live; quarks.current.forEach(q => { q.visible = live; });
    if (live) {
      shell.current.scale.setScalar(0.95 * (1 + 0.025 * Math.sin(t * 9) * j)); fres.uniforms.uA.value = 0.8 + 0.4 * e;
      const q = [0, 1, 2].map(i => { const a = t * 1.7 + i * TAU / 3, b = t * 0.9 + i * 2.1; return [Math.cos(a) * 0.45 + Math.sin(t * 11 + i) * 0.02 * j, Math.sin(a) * 0.45 * Math.cos(b * 0.3) + Math.cos(t * 13 + i * 2) * 0.02 * j, Math.sin(a) * 0.45 * Math.sin(b * 0.3)]; });
      q.forEach((p, i) => { quarks.current[i].position.set(p[0], p[1], p[2]); dp.put(p[0], p[1], p[2], QC[i], 9, 0.9, 2); });
      for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3]; let px = a[0], py = a[1], pz = a[2]; // springy gluon lines
        for (let s = 1; s <= 24; s++) { const u = s / 24, w = Math.sin(u * Math.PI * 7 + t * 14) * 0.055 * Math.sin(u * Math.PI);
          const x = lerp(a[0], b[0], u) + w * (b[1] - a[1]), y = lerp(a[1], b[1], u) - w * (b[0] - a[0]), z = lerp(a[2], b[2], u) + w * 0.3; gl.put(px, py, pz, x, y, z, [240, 240, 255], 0.9); px = x; py = y; pz = z; } }
      label3("proton", 0, wy(ST.proton, -1.0), 0, 12, [255, 206, 150], near(ST.proton) * 0.9, 400, 0, 16);
    } else {
      [[0.8, 0.5, 0.3], [-0.7, 0.6, -0.4], [0.1, -0.95, 0.3]].forEach((d, i) => track(0, 0, 0, d, dt, 1.5 * (1 + i * 0.25), [[255, 240, 160], [160, 230, 255], [255, 240, 160]][i], lerp(1, 0.3, clamp(dt / 10)), i === 1 ? 1.4 : -0.5, 4));
    }
    dp.end(); gl.end();
    pglow.current.scale.setScalar(live ? 3.4 + 1.2 * e : 3 + 14 * clamp(dt / 1.4)); pglow.current.material.opacity = live ? 0.55 : clamp(1 - dt / 1.4);
    wave.current.visible = dt >= 0 && dt < 3.5; wave.current.scale.setScalar(0.95 * (1 + dt * 1.2)); wave.current.material.opacity = clamp(0.9 - dt * 0.26);
  });
  return <>
    <primitive object={dp.obj} /><primitive object={gl.obj} />
    <mesh ref={shell} geometry={SPHERE_GEO} material={fres} />
    {QC.map((c, i) => <mesh key={i} ref={el => { quarks.current[i] = el; }} geometry={SPHERE_GEO} scale={0.1}><meshBasicMaterial color={lin(c, 3)} toneMapped={false} /></mesh>)}
    <Glow ref={pglow} color={lin([255, 170, 100])} />
    <FaceCam><mesh ref={wave} geometry={RING_GEO}><meshBasicMaterial color={lin([255, 214, 160], 2.5)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></FaceCam>
  </>;
}

/* ---------- station 9: the last thought ---------- */
function Thought() {
  const dp = useMemo(() => makePoints(260), []), ln = useMemo(() => makeLines(400), []), heatG = useRef(), coreG = useRef(), rings = useRef([]);
  const cloud = useMemo(() => { const r = rng(66), a = []; for (let i = 0; i < 110; i++) { const z = r() * 2 - 1, ph = r() * TAU, s = Math.sqrt(1 - z * z), rr = Math.pow(r(), 0.6) * 1.9;
    a.push({ x: s * Math.cos(ph) * rr * 1.3, y: s * Math.sin(ph) * rr, z: z * rr, ph: r() * TAU, sp: 0.3 + r(), s: 2 + r() * 2.5 }); }
    const edges = []; a.forEach((p, i) => { a.map((q, j) => [Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), j]).sort((u, v) => u[0] - v[0]).slice(1, 4).forEach(u => edges.push([i, u[1]])); });
    return { a, edges }; }, []);
  useFrame(() => {
    const t = F.t, e = F.e, heat = sst(408, 422, t), burn = sst(417, 425, t), scat = sst(422, 428, t), dead = sst(425, 432, t);
    const cc = mix(mix([140, 195, 255], [255, 140, 60], heat), [255, 250, 235], burn * (1 - scat));
    const pos = cloud.a.map(p => { const j = 0.03 * (1 + 5 * burn), k = 1 + scat * 2.6;
      return [p.x * k + Math.sin(t * p.sp + p.ph) * j, p.y * k + Math.cos(t * p.sp * 1.3 + p.ph) * j, p.z * k + Math.sin(t * p.sp * 0.7 + p.ph * 2) * j]; });
    dp.begin(); ln.begin();
    pos.forEach((p, i) => dp.put(p[0], p[1], p[2], dead > 0 ? mix(cc, [150, 60, 40], dead) : cc, cloud.a[i].s * (1 + burn), lerp(1, 0.2, dead), 1.6 + 2 * burn * (1 - dead)));
    if (scat < 1) {
      for (const [i, j] of cloud.edges) ln.put(pos[i][0], pos[i][1], pos[i][2], pos[j][0], pos[j][1], pos[j][2], cc, 0.16 * (1 - scat));
      const slot = Math.floor(t / 0.1), sc = mix([200, 240, 255], [255, 214, 150], heat); // signals: more of them while the voice is louder
      for (let n = slot - 6; n <= slot; n++) for (let m = 0; m < 9; m++) {
        if (hash(n * 13 + m) > 0.2 + e * (0.65 + heat)) continue;
        const ed = cloud.edges[Math.floor(hash(n * 31 + m * 7) * cloud.edges.length)], pr = (t / 0.1 - n) / 7, a = pos[ed[0]], b = pos[ed[1]];
        ln.put(a[0], a[1], a[2], b[0], b[1], b[2], sc, (1 - pr) * 1.6 * (1 - scat));
        dp.put(lerp(a[0], b[0], pr), lerp(a[1], b[1], pr), lerp(a[2], b[2], pr), sc, 4.5, (1 - pr * 0.5) * (1 - scat), 3);
      }
    }
    dp.end(); ln.end();
    heatG.current.scale.setScalar(13); heatG.current.material.opacity = 0.55 * heat * (1 - dead);
    coreG.current.scale.setScalar(7); setLin(coreG.current.material.color, cc); coreG.current.material.opacity = (0.22 + 0.14 * e + 0.5 * burn) * (1 - dead);
    const on = t > 398 && t < 428, lim = lerp(6.2, 2.7, sst(408, 417, t));
    rings.current.forEach((m, k) => { const q = ((t * 0.3 + k / 6) % 1); m.visible = on; m.scale.setScalar(lerp(2, lim, q)); m.material.opacity = (t < 408 ? 1 - q : 0.55) * 0.8 * sst(398, 400, t) * (1 - scat); });
    if (t < 399) label3("a thinking cloud", 0, wy(ST.thought, -2.4), 0, 12, [160, 205, 255], near(ST.thought) * 0.8);
  });
  return <>
    <primitive object={dp.obj} /><primitive object={ln.obj} />
    <Glow ref={heatG} color={lin([255, 60, 24])} /><Glow ref={coreG} />
    <FaceCam>{Array.from({ length: 6 }, (_, k) => <mesh key={k} ref={el => { rings.current[k] = el; }} geometry={RING_GEO}>
      <meshBasicMaterial color={lin([255, 110, 60], 2)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>)}</FaceCam>
  </>;
}

/* ---------- station 10: black holes evaporate ---------- */
function Hawking() {
  const dp = useMemo(() => makePoints(1400), []), hole = useRef(), rim = useRef(), halo = useRef(), flash = useRef(), wave = useRef();
  useFrame(() => {
    const t = F.t, second = t >= 480.5, t0 = second ? 484 : 453, t1 = second ? 493 : 478, r0 = second ? 2.6 : 1.5, seed = second ? 72 : 71, fade = second ? sst(480.5, 483, t) : 1;
    const p = clamp((t - t0) / (t1 - t0)), r = r0 * Math.cbrt(1 - p), rr = rng(seed); dp.begin();
    for (let k = 0; k < 260; k++) { // pairs appear at the edge: one escapes, one falls back in
      const u = rr(), ts = t0 - 4 + (t1 - t0 + 4) * Math.sqrt(u), zc = rr() * 2 - 1, ph = rr() * TAU, v = 0.25 + rr() * 0.4, dt = t - ts;
      if (dt < 0 || dt > 7) continue;
      const s = Math.sqrt(1 - zc * zc), ux = s * Math.cos(ph), uy = s * Math.sin(ph), uz = zc, ps = clamp((ts - t0) / (t1 - t0)), rs = r0 * Math.cbrt(1 - ps), d = rs + v * dt, a = (1 - dt / 7) * fade;
      dp.put(ux * d, uy * d, uz * d, [190, 220, 255], 2.6, a, 2.2);
      for (let i = 1; i < 4; i++) dp.put(ux * (d - i * 0.07), uy * (d - i * 0.07), uz * (d - i * 0.07), [150, 190, 255], 1.6, a * (0.5 - i * 0.12));
      if (dt < 0.8 && p < 1) dp.put(ux * (rs - dt * 0.25), uy * (rs - dt * 0.25), uz * (rs - dt * 0.25), [255, 120, 110], 1.8, (1 - dt / 0.8) * fade, 1.5);
    }
    dp.end();
    const live = p < 1; hole.current.visible = rim.current.visible = live; hole.current.scale.setScalar(Math.max(0.001, r)); rim.current.scale.setScalar(r * 1.06 + 0.02); rim.current.material.opacity = (0.55 + 0.45 * p) * fade;
    halo.current.scale.setScalar(live ? r * 3.6 + 1.2 : 0.001); halo.current.material.opacity = (0.45 + 0.4 * p) * fade;
    const fl = (t - t1) / 1.8, on = fl >= 0 && fl < 1; flash.current.visible = wave.current.visible = on; flash.current.scale.setScalar(1 + 16 * fl); flash.current.material.opacity = 1 - fl; wave.current.scale.setScalar(0.3 + 6 * fl); wave.current.material.opacity = (1 - fl) * 0.9;
    if (live) label3(second ? "one with the mass of billions of Suns" : "a black hole with the mass of the Sun", 0, wy(ST.hawking, -r0 - 0.5), 0, 12, [170, 200, 245], near(ST.hawking) * 0.85 * fade, 400, 0, 14);
  });
  return <>
    <primitive object={dp.obj} />
    <Glow ref={halo} color={lin([120, 165, 255])} />
    <mesh ref={hole} geometry={SPHERE_GEO}><meshBasicMaterial color="#000" /></mesh>
    <FaceCam><mesh ref={rim}><ringGeometry args={[0.96, 1.04, 128]} /><meshBasicMaterial color={lin([200, 225, 255], 2.6)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={wave} geometry={RING_GEO}><meshBasicMaterial color={lin([220, 235, 255], 2.5)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></FaceCam>
    <Glow ref={flash} color="#ebf5ff" />
  </>;
}

/* ---------- station 11: the cold mist, and what might lie beyond ---------- */
function Mist() {
  const dp = useMemo(() => makePoints(90), []), ln = useMemo(() => makeLines(40), []), seed = useRef(), flash = useRef(), wave = useRef(), fog = useRef();
  const mist = useMemo(() => { const r = rng(88), a = []; for (let i = 0; i < 80; i++) a.push({ x: (r() * 2 - 1) * 5, y: (r() * 2 - 1) * 3.6, z: (r() * 2 - 1) * 3.5, ph: r() * TAU, sp: 0.1 + r() * 0.25 }); return a; }, []);
  useFrame(() => {
    const t = F.t, spread = 1 + 0.012 * (clamp(t, 494, 546) - 494), conv = sst(546, 559.5, t), after = t > 560, q = (t - 560) / 8; dp.begin(); ln.begin();
    if (!after) for (const m of mist) { const k = (1 - conv * 0.985);
      dp.put((m.x * spread + Math.sin(t * m.sp + m.ph) * 0.3) * k, (m.y * spread + Math.cos(t * m.sp + m.ph) * 0.3) * k, (m.z * spread + Math.sin(t * m.sp * 1.3 + m.ph) * 0.3) * k, [180, 200, 240], 2.2 + 3 * conv, 0.5 + 0.5 * conv, 1 + 3 * conv); }
    else for (let i = 0; i < 40; i++) { const a = hash(i) * TAU, zc = hash(i + 60) * 2 - 1, s = Math.sqrt(1 - zc * zc), L = 1 + (4 + 6 * hash(i + 4)) * q, al = clamp(1 - q) * 1.5;
      ln.put(Math.cos(a) * s * L * 0.4, Math.sin(a) * s * L * 0.4, zc * L * 0.4, Math.cos(a) * s * L, Math.sin(a) * s * L, zc * L, [255, 236, 200], 0, al); }
    dp.end(); ln.end();
    seed.current.scale.setScalar(1.6); seed.current.material.opacity = after ? 0 : clamp((conv - 0.5) * 2);
    flash.current.visible = wave.current.visible = after && q < 1; flash.current.scale.setScalar(3 + 22 * q); flash.current.material.opacity = clamp(1 - q); wave.current.scale.setScalar(0.5 + 6 * q); wave.current.material.opacity = clamp(1 - q) * 0.9;
    fog.current.material.opacity = 0.12;
    if (after) label3("again?", 0, wy(ST.mist, -3.2), 0, 17, GOLD, clamp(1 - q * 1.2) * sst(560.5, 562, t) * near(ST.mist));
  });
  return <>
    <primitive object={dp.obj} /><primitive object={ln.obj} />
    <Glow ref={fog} scale={16} color={lin([50, 80, 160])} /><Glow ref={seed} color="#fff0d2" /><Glow ref={flash} color="#fff6e1" />
    <FaceCam><mesh ref={wave} geometry={RING_GEO}><meshBasicMaterial color={lin([255, 230, 190], 2.5)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh></FaceCam>
  </>;
}

/* ---------- station 2: the brief window of light ---------- */
const WST = (() => { const r = rng(99), a = []; for (let i = 0; i < 110; i++) a.push({ x: r(), y: r() * 0.8, s: 0.7 + r() * 1.6, ph: r() * TAU }); return a; })();
const MILKY = (() => { const r = rng(123), a = []; for (let i = 0; i < 420; i++) { const u = r(), g = (r() + r() + r() - 1.5) * 0.09; a.push({ x: u + g * 0.4, y: 0.52 - u * 0.36 + g, s: 0.5 + r() * 1.1, b: 0.3 + r() * 0.7 }); } return a; })();
function drawSky(g, w, h, t, e, eh, dim, fa) { // the lit era: a night sky over two people looking up
  const b = (0.65 + 0.35 * e) * dim, gr = g.createLinearGradient(0, 0, 0, h), c = (a, bb) => `rgb(${mix(a, bb, b).map(v => v | 0).join(",")})`;
  gr.addColorStop(0, "#060a24"); gr.addColorStop(0.5, c([24, 30, 80], [46, 44, 112])); gr.addColorStop(0.8, c([90, 60, 90], [176, 98, 112])); gr.addColorStop(1, c([150, 90, 60], [255, 180, 98]));
  g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const blob = (x, y, r, col, a) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${col},${a})`); rg.addColorStop(1, `rgba(${col},0)`); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (let i = 0; i < 10; i++) blob(w * i / 9, h * (0.52 - i / 9 * 0.36), w * 0.16, "130,140,230", 0.17 * dim);
  g.fillStyle = "#dfe5ff"; for (const s of MILKY) { g.globalAlpha = s.b * 0.75 * dim; g.fillRect(s.x * w, s.y * h, s.s, s.s); }
  for (const s of WST) { const a = dim * (0.5 + 0.5 * Math.sin(t * 1.5 + s.ph)) * (0.7 + 0.7 * eh); g.globalAlpha = Math.min(1, a); g.fillStyle = "#fff"; g.beginPath(); g.arc(s.x * w, s.y * h, s.s, 0, TAU); g.fill();
    if (s.s > 1.7) { g.globalAlpha = 1; blob(s.x * w, s.y * h, s.s * 7, "200,215,255", 0.35 * Math.min(1, a)); } }
  const sn = Math.floor(t / 7), sp = (t / 7 - sn) * 7 / 0.7; // an occasional shooting star
  if (sp < 1) { const x0 = w * (0.2 + 0.5 * hash(sn)), y0 = h * (0.08 + 0.25 * hash(sn + 5)), x1 = x0 + sp * w * 0.22, y1 = y0 + sp * h * 0.1;
    g.globalAlpha = (1 - sp) * dim; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x1 - w * 0.07, y1 - h * 0.032); g.lineTo(x1, y1); g.stroke(); }
  g.globalAlpha = 1; blob(w / 2, h, w * 0.6, "255,170,90", 0.5 * b);
  g.fillStyle = "#141834"; g.beginPath(); g.ellipse(w * 0.22, h * 1.22, w * 0.6, h * 0.36, 0, 0, TAU); g.fill();
  g.fillStyle = "#06070d"; g.beginPath(); g.ellipse(w * 0.56, h * 1.27, w * 0.62, h * 0.43, 0, 0, TAU); g.fill();
  const fig = (x, y, s, dir) => { g.strokeStyle = "#06070d"; g.fillStyle = "#06070d"; g.lineCap = "round"; g.lineWidth = s * 0.26;
    g.beginPath(); g.moveTo(x - s * 0.12, y); g.lineTo(x - s * 0.04, y - s * 0.55); g.lineTo(x + s * 0.12, y); g.stroke();
    g.lineWidth = s * 0.3; g.beginPath(); g.moveTo(x - s * 0.04, y - s * 0.5); g.lineTo(x, y - s * 1.08); g.stroke();
    g.lineWidth = s * 0.15; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + dir * s * 0.34, y - s * 1.3); g.lineTo(x + dir * s * 0.5, y - s * 1.62); g.stroke();
    g.beginPath(); g.moveTo(x, y - s); g.lineTo(x - dir * s * 0.2, y - s * 0.62); g.stroke();
    g.beginPath(); g.arc(x + dir * s * 0.05, y - s * 1.36, s * 0.19, 0, TAU); g.fill(); g.lineCap = "butt"; };
  g.globalAlpha = fa; fig(w * 0.49, h * 0.848, h * 0.075, 1); fig(w * 0.56, h * 0.845, h * 0.064, -1); g.globalAlpha = 1;
}
function Window() {
  const L = useRef(), Rr = useRef(), eL = useRef(), eR = useRef(), light = useRef(), spill = useRef();
  const sky = useMemo(() => { const c = document.createElement("canvas"); c.width = 896; c.height = 700; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return { c, g: c.getContext("2d"), tex }; }, []);
  useFrame(() => {
    const t = F.t; if (Math.abs(F.camY - ST.window * SP) > SP * 1.3) return;
    const w = lerp(0.14, 6.6, sst(604, 634, t)), dim = 1 - 0.65 * sst(654, 657, t) * (1 - sst(659, 663, t)), b = (0.65 + 0.35 * F.e) * dim;
    drawSky(sky.g, sky.c.width, sky.c.height, t, F.e, F.eh, dim, sst(628, 640, t)); sky.tex.needsUpdate = true;
    L.current.position.x = -(w / 2 + 2.4); Rr.current.position.x = w / 2 + 2.4; eL.current.position.x = -w / 2; eR.current.position.x = w / 2;
    light.current.intensity = 9 * b; spill.current.scale.set(w * 1.4 + 5, 11, 1); spill.current.material.depthTest = false; spill.current.material.opacity = 0.17 * b; // drawn over the doors so it never slices through them
    const a = near(ST.window), la = sst(580, 586, t) * (1 - sst(612, 624, t)) * a, y0 = wy(ST.window);
    label3("before life", -(w / 2 + 2.4), y0 + 0.3, 0.2, 17, SOFT, la, 600); label3("a chaos of particles", -(w / 2 + 2.4), y0 + 0.3, 0.2, 13, [130, 144, 180], la, 400, 0, 24);
    label3("the far future", w / 2 + 2.4, y0 + 0.3, 0.2, 17, SOFT, la, 600); label3("darkness", w / 2 + 2.4, y0 + 0.3, 0.2, 13, [130, 144, 180], la, 400, 0, 24);
    label3("NOW", 0, y0 + 3.75, 0.2, 13, GOLD, sst(590, 594, t) * a, 600, 3, -16);
  });
  const door = <meshStandardMaterial color="#0b0d16" roughness={0.9} metalness={0} />;
  const edge = <meshBasicMaterial color={lin([255, 220, 170], 3)} toneMapped={false} />;
  return <>
    <mesh position={[0, 0, -0.5]}><planeGeometry args={[9.6, 7.5]} /><meshBasicMaterial map={sky.tex} toneMapped={false} /></mesh>
    <mesh ref={L}><boxGeometry args={[4.8, 7.5, 0.08]} />{door}</mesh><mesh ref={Rr}><boxGeometry args={[4.8, 7.5, 0.08]} />{door}</mesh>
    <mesh ref={eL} position={[0, 0, 0.05]}><boxGeometry args={[0.035, 7.5, 0.02]} />{edge}</mesh><mesh ref={eR} position={[0, 0, 0.05]}><boxGeometry args={[0.035, 7.5, 0.02]} />{edge}</mesh>
    <pointLight ref={light} position={[0, 0, 2.2]} color="#ffc282" decay={2} />
    <Glow ref={spill} position={[0, 0, 0.4]} color={lin([255, 196, 130])} />
  </>;
}

export function World() {
  return <>
    <ambientLight intensity={0.06} />
    <Station i={ST.voices}><Voices /></Station>
    <Station i={ST.scale}><Scale /></Station>
    <Station i={ST.window} from={560}><Window /></Station>
    <Station i={ST.solar}><Solar /></Station>
    <Station i={ST.dark}><Dark /></Station>
    <Station i={ST.burn}><Burn /></Station>
    <Station i={ST.spiral}><Spiral /></Station>
    <Station i={ST.galaxy}><Galaxy /></Station>
    <Station i={ST.proton}><Proton /></Station>
    <Station i={ST.thought}><Thought /></Station>
    <Station i={ST.hawking}><Hawking /></Station>
    <Station i={ST.mist}><Mist /></Station>
  </>;
}
