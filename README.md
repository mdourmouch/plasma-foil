# plasma-foil

Holographic plasma hover effect for badge images, as a React component.
Point it at any transparent badge (certifications, achievements, stickers) and it
tilts toward the pointer, runs a 90s demoscene sine plasma recoloured as rainbow
foil, and adds a glare spot, all clipped to the badge's own shape.

**[Live demo](https://mdourmouch.github.io/plasma-foil/)**

## Install

```bash
npm install plasma-foil
```

Requires React 19+. No CSS import or bundler config: the component injects its
own styles once per page. Works in Next.js App Router (ships with `"use client"`).

## Usage

```tsx
import { HoloBadge } from "plasma-foil";

<HoloBadge src="/badges/my-cert.png" alt="My Certification" size={200} />
```

### Props

| Prop        | Type               | Default | Description                                              |
| ----------- | ------------------ | ------- | -------------------------------------------------------- |
| `src`       | `string`           | –       | Badge image URL (see requirements below).                |
| `alt`       | `string`           | –       | Alt text for the image.                                  |
| `size`      | `number \| string` | `240`   | Width; numbers are px. The badge box is square.          |
| `tilt`      | `number`           | `14`    | Max tilt in degrees.                                     |
| `intensity` | `number`           | `0.65`  | Plasma opacity while hovered, 0–1.                       |
| `speed`     | `number`           | `0.6`   | Plasma drift per second while hovered.                   |
| `follow`    | `number`           | `4`     | How fast plasma and glare chase the pointer; lower = lazier. |
| `className` | `string`           | –       | Extra class on the outer element, for layout.            |

### Image requirements

- **Transparent background** (PNG with alpha, or SVG). The effect is masked to
  the image's alpha, so an opaque rectangle gets the effect on the whole rectangle.
- **Same origin, or served with CORS headers.** CSS masks fetch images in CORS
  mode, so a hotlinked image from another host (e.g. Credly) shows the badge but
  no effect. Download the image into your own `public/` folder instead.
- Square-ish images look best; non-square ones are letterboxed with `contain`.

## How it works

Three stacked layers inside a 3D-tilting wrapper: the image, a WebGL canvas
running the plasma shader (`mix-blend-mode: color-dodge`), and a radial glare
(`mix-blend-mode: overlay`). The effect layers use `mask: url(src)` so they
only paint on the badge. Rendering runs only while hovered.
`prefers-reduced-motion` disables tilt and the automatic drift.
Without WebGL, tilt and glare still work.

Each badge uses one WebGL context; browsers allow roughly 16 per page.

## Demo / development

```bash
npm install
npm run dev        # demo page at http://localhost:3000
npm run build:lib  # builds dist/ for npm
```

The demo lists its badges in `app/page.tsx`. To try your own, drop images into
`public/badges/` and add them to that list.

## License

Code: [MIT](LICENSE).

The AWS Certification badge images in `public/badges/` are trademarks of
Amazon Web Services, Inc. They are included for demo purposes only and are
**not** covered by the MIT license.
