# plasma-foil

Holographic plasma effect for certification badges, triggered by pointer movement.

```bash
npm install
npm run dev
```

## How it works

`components/HoloBadge.tsx` stacks three layers inside a tilting wrapper:

1. the badge image;
2. a WebGL canvas running a classic sine plasma, recoloured as rainbow foil
   (`mix-blend-mode: color-dodge`). Pointer position moves one ripple centre and
   slides the colour bands; pointer travel also scrubs plasma time;
3. a radial glare that follows the pointer (`mix-blend-mode: overlay`).

Layers 2 and 3 are clipped to the badge's own alpha with `mask: url(src)`, so any
transparent PNG/SVG works. Rendering runs only while hovered.

Tuning knobs: constants at the top of `HoloBadge.tsx` (`SPEED`, `SCRUB`, `TILT`,
`BANDS` in the shader) and layer opacities in `HoloBadge.module.css`.

## Integrating

Copy `HoloBadge.tsx` + `HoloBadge.module.css`, then `<HoloBadge src="/badge.png" alt="..." />`.

The badge image must be same-origin (or served with CORS headers): CSS masks
fetch in CORS mode, so a hotlinked image from another host shows no effect.
