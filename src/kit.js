// Small 3D toolkit shared by the scenes: glow sprites, per-frame point clouds and line sets, shader snippets.
import * as THREE from "three";

export const PX = { value: 1 }; // point-size scale, set once per frame from the viewport
export const lin = (c, gain = 1) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(gain);
export const setLin = (col, c, gain = 1) => col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace).multiplyScalar(gain);

function canvasTex(size, draw) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const glowTex = canvasTex(128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.2, "rgba(255,255,255,0.5)"); gr.addColorStop(0.5, "rgba(255,255,255,0.13)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, s, s); });
export const galaxyTex = canvasTex(128, (g, s) => { const h = s / 2, gr = g.createRadialGradient(h, h, 0, h, h, h * 0.95);
  gr.addColorStop(0, "rgba(255,255,255,0.95)"); gr.addColorStop(0.16, "rgba(255,255,255,0.4)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, s, s);
  g.fillStyle = "rgba(255,255,255,0.8)"; const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 150; i++) { const p = i / 150, a = arm * Math.PI + p * 4.8, rr = 8 + p * 50;
    g.fillRect(h + Math.cos(a) * rr + (rnd(i + arm * 200) - 0.5) * 8, h + Math.sin(a) * rr + (rnd(i + arm * 200 + 9) - 0.5) * 8, 1.6, 1.6); } });

export const NOISE = `
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.03; a*=.5; } return s; }`;

export const POINT_FRAG = `varying vec3 vC; varying float vA;
void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d); a*=a; if(a*vA<.004) discard; gl_FragColor=vec4(vC,a*vA); }`;

export function pointsMaterial(vertexShader, uniforms = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uPx: PX, ...uniforms }, vertexShader, fragmentShader: POINT_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}

// A point cloud rewritten every frame from plain JS.
export function makePoints(n) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sa = new Float32Array(n * 2);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3)); geo.setAttribute("aSA", new THREE.BufferAttribute(sa, 2));
  const mat = pointsMaterial(`attribute vec3 aColor; attribute vec2 aSA; uniform float uPx; varying vec3 vC; varying float vA;
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vC=aColor; vA=aSA.y; gl_PointSize=aSA.x*uPx*(60./-mv.z); }`);
  const obj = new THREE.Points(geo, mat); obj.frustumCulled = false; let k = 0;
  return { obj, begin() { k = 0; },
    put(x, y, z, c, size, a, gain = 1) { if (k >= n || a <= 0) return; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      col[k * 3] = c[0] * c[0] / 65025 * gain; col[k * 3 + 1] = c[1] * c[1] / 65025 * gain; col[k * 3 + 2] = c[2] * c[2] / 65025 * gain; sa[k * 2] = size; sa[k * 2 + 1] = Math.min(1, a); k++; },
    end() { geo.setDrawRange(0, k); geo.attributes.position.needsUpdate = true; geo.attributes.aColor.needsUpdate = true; geo.attributes.aSA.needsUpdate = true; } };
}

// A set of glowing line segments rewritten every frame.
export function makeLines(n) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), col = new Float32Array(n * 6);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const obj = new THREE.LineSegments(geo, mat); obj.frustumCulled = false; let k = 0;
  return { obj, begin() { k = 0; },
    put(x0, y0, z0, x1, y1, z1, c, a0, a1 = a0) { if (k >= n) return; const i = k * 6; pos[i] = x0; pos[i + 1] = y0; pos[i + 2] = z0; pos[i + 3] = x1; pos[i + 4] = y1; pos[i + 5] = z1;
      const r = c[0] * c[0] / 65025, g = c[1] * c[1] / 65025, b = c[2] * c[2] / 65025; col[i] = r * a0; col[i + 1] = g * a0; col[i + 2] = b * a0; col[i + 3] = r * a1; col[i + 4] = g * a1; col[i + 5] = b * a1; k++; },
    end() { geo.setDrawRange(0, k * 2); geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; } };
}

export const RING_GEO = new THREE.RingGeometry(0.975, 1, 128);
export const SPHERE_GEO = new THREE.SphereGeometry(1, 48, 32);
