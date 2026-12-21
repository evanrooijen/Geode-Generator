# Geode Studio

A client-side procedural 3D geode generator built with TypeScript, React, React Three Fiber Three.js, Tailwind CSS, and UI SDK.

## Development

```sh
npm ci
npm run dev
npm run build
```

Features six mineral presets, reproducible numeric seeds, procedural shell and cavity geometry, adjustable concentric bands and crystal growth, orbit and lighting controls, PNG capture, and GLB export. Preferences are stored locally in the browser.

The geometry engine is in `src/geode.ts`. It approximates geological specimens with seeded noise and stratified crystal placement rather than simulating actual mineral formation. WebGL is used when available; otherwise a reduced-resolution software 3D renderer is available.

## Deploy

Import this repository into Vercel as a Vite project. The build command is `npm run build` and the output directory is `dist`. No backend or environment variables are required.

Ambient occlusion defaults to 65%. Set it to zero under Lighting to disable it. The generator estimates surface horizons and nearby crystal coverage in object space and bakes the shading into vertex and instance colors. The studio floor follows the lowest rotated shell vertex and stays out of the GLB export. Both cameras orbit above the horizontal plane.
