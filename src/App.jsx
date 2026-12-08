import { Canvas } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { Tick, Hud, Stars, World } from "./scenes.jsx";

export default function App() {
  return (
    <Canvas flat dpr={[1, 2]} camera={{ fov: 45, near: 0.1, far: 700, position: [0, 0, 15] }} gl={{ antialias: false, powerPreference: "high-performance" }}>
      <color attach="background" args={["#03040a"]} />
      <Tick />
      <Stars />
      <World />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.22} luminanceSmoothing={0.35} radius={0.8} />
        <Vignette darkness={0.62} offset={0.22} />
      </EffectComposer>
      <Hud />
    </Canvas>
  );
}
