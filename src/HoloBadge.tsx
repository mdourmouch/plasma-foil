"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

export type HoloBadgeProps = {
  /** Badge image URL. Transparent PNG/SVG; must be same-origin or served with CORS headers (CSS mask). */
  src: string;
  alt: string;
  /** Width; number = px. Badge is square. Default 240. */
  size?: number | string;
  /** Max tilt in degrees. Default 14. */
  tilt?: number;
  /** Plasma layer opacity while hovered, 0..1. Default 0.65. */
  intensity?: number;
  /** Plasma drift per second while hovered. Default 0.6. */
  speed?: number;
  /** How fast plasma + glare catch up with the pointer (1/s); lower = lazier. Default 4. */
  follow?: number;
  className?: string;
};

const SCRUB = 8; // extra plasma time per unit of pointer travel (badge widths)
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

  // saturation boost, same luma weights as CSS saturate(1.3) but without a per-frame filter pass
  col = clamp(col, 0.0, 1.0);
  col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.3);

  gl_FragColor = vec4(col, 1.0);
}`;

const VERT = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

// Plain CSS, injected once per page by React 19 (<style href precedence> is deduped and hoisted).
const CSS = `
.pf-card { --mx: 50%; --my: 50%; --rx: 0deg; --ry: 0deg; aspect-ratio: 1; perspective: 700px; }
.pf-tilt {
  position: relative; height: 100%;
  transform: rotateY(var(--rx)) rotateX(var(--ry)) scale(var(--s, 1));
  transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
  will-change: transform;
}
.pf-card[data-active] { --s: 1.06; }
.pf-card[data-active] .pf-tilt { transition-duration: 0.12s; }
.pf-img, .pf-layer { position: absolute; inset: 0; width: 100%; height: 100%; }
/* Shadow on the static image, not the wrapper: wrapping the animated canvas would re-blur every frame. */
.pf-img { object-fit: contain; user-select: none; filter: drop-shadow(0 10px 18px rgb(0 0 0 / 0.45)); }
.pf-card[data-active] .pf-img {
  filter: drop-shadow(0 18px 28px rgb(0 0 0 / 0.55)) drop-shadow(0 0 18px rgb(140 120 255 / 0.35));
}
/* Each layer is clipped to the badge's alpha and blends with the image below.
   Mask + blend live on each layer, not a wrapper: a wrapper would isolate the blending. */
.pf-layer { mask: var(--mask) center / contain no-repeat; opacity: 0; transition: opacity 0.6s; pointer-events: none; }
.pf-plasma { mix-blend-mode: color-dodge; }
.pf-glare { background: radial-gradient(circle at var(--mx) var(--my), rgb(255 255 255 / 0.85), transparent 55%); mix-blend-mode: overlay; }
.pf-card[data-active] .pf-plasma { opacity: var(--pf-intensity, 0.65); }
.pf-card[data-active] .pf-glare { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .pf-tilt { transform: none !important; } }
`;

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

export function HoloBadge({
  src,
  alt,
  size = 240,
  tilt = 14,
  intensity = 0.65,
  speed = 0.6,
  follow = 4,
  className,
}: HoloBadgeProps) {
  const card = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const opts = useRef({ tilt, speed, follow });
  opts.current = { tilt, speed, follow }; // read live by the loop, so prop changes don't re-init WebGL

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
      const k = 1 - Math.exp(-dt * opts.current.follow); // frame-rate independent easing
      const dx = (ptr.x - sp.x) * k;
      const dy = (ptr.y - sp.y) * k;
      sp.x += dx;
      sp.y += dy;
      t += (still ? 0 : dt * opts.current.speed) + Math.hypot(dx, dy) * SCRUB;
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
      const max = opts.current.tilt;
      ptr.x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      ptr.y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      el.style.setProperty("--rx", `${(ptr.x - 0.5) * 2 * max}deg`);
      el.style.setProperty("--ry", `${(0.5 - ptr.y) * 2 * max}deg`);
      el.dataset.active = "";
      stopAt = Infinity;
      if (!raf) {
        const dpr = Math.min(devicePixelRatio, DPR_CAP);
        const w = Math.round(r.width * dpr);
        const h = Math.round(r.height * dpr);
        if (cv.width !== w || cv.height !== h) {
          // assigning width/height reallocates the drawing buffer, so only do it when the size changed
          cv.width = w;
          cv.height = h;
          g?.gl.viewport(0, 0, w, h);
        }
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
    <div
      ref={card}
      className={className ? `pf-card ${className}` : "pf-card"}
      style={{ width: size, "--pf-intensity": intensity } as CSSProperties}
    >
      <style href="plasma-foil" precedence="default">
        {CSS}
      </style>
      <div className="pf-tilt" style={{ "--mask": `url("${src.replace(/"/g, "%22")}")` } as CSSProperties}>
        <img className="pf-img" src={src} alt={alt} draggable={false} />
        <canvas ref={canvas} className="pf-layer pf-plasma" aria-hidden />
        <div className="pf-layer pf-glare" aria-hidden />
      </div>
    </div>
  );
}
