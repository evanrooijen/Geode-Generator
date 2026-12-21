# Geode Studio

A client-side procedural 3D geode generator built with TypeScript, React, React Three Fiber, Three.js, Tailwind CSS, and UI SDK.

## Development

```sh
npm ci
npm run dev
npm run build
```

Features nine mineral presets, reproducible numeric seeds, procedural shell and cavity geometry, adjustable concentric bands and crystal growth, orbit and lighting controls, PNG capture, and GLB export. Preferences are stored locally in the browser.

The geometry engine is in `src/geode.ts`. Seeded crystal families grow in three passes. A clearance estimate shortens competing crystals. Domain-warped ridges and cellular fractures displace the exterior while preserving the cavity. These are visual approximations of mineral formation. The Three.js WebGPURenderer prefers WebGPU and falls back to WebGL 2. Both backends use the same Three Shading Language (TSL) material in `src/stone.ts` for grain, pores, roughness and normal detail. The crystal shader in `src/crystal.ts` adds color zoning, inclusions, and mineral-specific transmission. Without either backend a reduced-resolution software preview is available. GLB exports use vertex colors and portable PBR materials without the procedural TSL effects. Run `node scene.test.mjs` to check seeded growth and mesh seams. Run `node shader.test.mjs` with Node 24 to check both shader targets.

## Deploy

Import this repository into Vercel as a Vite project. The build command is `npm run build` and the output directory is `dist`. No backend or environment variables are required.

Ambient occlusion defaults to 65%. Set it to zero under Lighting to disable it. The generator estimates surface horizons and nearby crystal coverage in object space and bakes the shading into vertex and instance colors. The studio floor follows the lowest rotated shell vertex and stays out of the GLB export. Both cameras orbit above the horizontal plane.
