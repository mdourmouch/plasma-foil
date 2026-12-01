"use client";

import { useEffect, useRef } from "react";
import s from "./HoloBadge.module.css";

// Tuning knobs.
const SPEED = 0.6; // plasma drift per second while hovered
const SCRUB = 8; // extra plasma time per unit of pointer travel (badge widths)
const TILT = 14; // max tilt in degrees
const FOLLOW = 4; // how fast plasma + glare catch up with the pointer (1/s); lower = lazier
const DPR_CAP = 1.5; // canvas resolution cap, plasma is soft anyway

// Classic demoscene sine plasma, recoloured as a holographic foil.
// The pointer moves one ripple centre and slides the rainbow bands (fake viewing angle).
const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPtr; // 0..1, y down
#define SCALE 5.0  // plasma zoom; lower = bigger blobs
#define BANDS 8.0  // posterised colour steps per rainbow cycle; 0 = smooth

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  uv.y = 1.0 - uv.y;
  vec2 p = (uv - 0.5) * SCALE;
  float t = uTime;

  float v = sin(p.x + t)
          + sin((p.y + t) * 0.5)
          + sin((p.x + p.y + t) * 0.5);
  vec2 c = p - (uPtr - 0.5) * SCALE + vec2(sin(t * 0.33), cos(t * 0.5)) * 1.5;
  v += sin(length(c) * 1.6 - t * 1.5);
  v *= 0.25; // ~ -1..1

  // ~1 rainbow cycle across the badge, so each colour band is wide
  float angle = (uPtr.x - 0.5) + (uPtr.y - 0.5);
  float hue = v * 0.45 + (uv.x + uv.y) * 0.35 + angle * 0.8;
  if (BANDS > 0.0) hue = floor(hue * BANDS) / BANDS;
  vec3 col = 0.5 + 0.5 * cos(6.28318 * (hue + vec3(0.0, 0.33, 0.67)));

  // soft metallic contour lines along the plasma field
  col += pow(1.0 - abs(sin(v * 4.0)), 12.0) * 0.35;

  gl_FragColor = vec4(col, 1.0);
}`;

const VERT = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

function initGL(cv: HTMLCanvasElement) {
  const gl = cv.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(sh));
      return null;
    }
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  return { gl, uRes: u("uRes"), uTime: u("uTime"), uPtr: u("uPtr") };
}

export default function HoloBadge({ src, alt, size = 240 }: { src: string; alt: string; size?: number }) {
  const card = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = card.current!;
    const cv = canvas.current!;
    // ponytail: one WebGL context per badge; browsers cap ~16, share one offscreen context if you show more
    const g = initGL(cv);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ptr = { x: 0.5, y: 0.5 }; // raw pointer, drives tilt
    const sp = { ...ptr }; // eased pointer, drives plasma, scrub and glare
    let t = Math.random() * 100;
    let raf = 0;
    let last = 0;
    let stopAt = Infinity;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const k = 1 - Math.exp(-dt * FOLLOW); // frame-rate independent easing
      const dx = (ptr.x - sp.x) * k;
      const dy = (ptr.y - sp.y) * k;
      sp.x += dx;
      sp.y += dy;
      t += (still ? 0 : dt * SPEED) + Math.hypot(dx, dy) * SCRUB;
      el.style.setProperty("--mx", `${sp.x * 100}%`);
      el.style.setProperty("--my", `${sp.y * 100}%`);
      if (g) {
        g.gl.uniform2f(g.uRes, cv.width, cv.height);
        g.gl.uniform1f(g.uTime, t);
        g.gl.uniform2f(g.uPtr, sp.x, sp.y);
        g.gl.drawArrays(g.gl.TRIANGLES, 0, 3);
      }
      raf = now < stopAt ? requestAnimationFrame(frame) : 0;
    };

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ptr.x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      ptr.y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      el.style.setProperty("--rx", `${(ptr.x - 0.5) * 2 * TILT}deg`);
      el.style.setProperty("--ry", `${(0.5 - ptr.y) * 2 * TILT}deg`);
      el.dataset.active = "";
      stopAt = Infinity;
      if (!raf) {
        const dpr = Math.min(devicePixelRatio, DPR_CAP);
        cv.width = r.width * dpr;
        cv.height = r.height * dpr;
        g?.gl.viewport(0, 0, cv.width, cv.height);
        Object.assign(sp, ptr); // start where the pointer enters, no sweep from last position
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const leave = () => {
      delete el.dataset.active;
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      stopAt = performance.now() + 700; // keep drawing while the fade-out transition runs
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={card} className={s.card} style={{ width: size }}>
      <div className={s.tilt} style={{ "--mask": `url("${src}")` } as React.CSSProperties}>
        <img className={s.img} src={src} alt={alt} draggable={false} />
        <canvas ref={canvas} className={`${s.layer} ${s.plasma}`} aria-hidden />
        <div className={`${s.layer} ${s.glare}`} aria-hidden />
      </div>
    </div>
  );
}
