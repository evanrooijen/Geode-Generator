# Geode Studio

A client-side procedural 3D geode generator built with TypeScript, React, React Three Fiber and Three.js.

## Development

```sh
npm ci
npm run dev
npm run build
```

Features six mineral presets, reproducible numeric seeds, procedural shell and cavity geometry, adjustable concentric bands and crystal growth, orbit and lighting controls, PNG capture, and GLB export. Preferences are stored locally in the browser.

The geometry engine is in `src/geode.ts`. It approximates geological specimens with seeded noise and stratified crystal placement rather than simulating actual mineral formation. Rendering requires WebGL.

## Deploy

Import this repository into Vercel as a Vite project. The build command is `npm run build` and the output directory is `dist`. No backend or environment variables are required.
