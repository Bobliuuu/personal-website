# Sixty Worlds: maker's brief

We are making 60 wildly different personal sites for one person, Jerry Zhu. A visitor should say "how was this even made?" at each one. You own a few of them. Treat each as a festival piece with its own director, not as a theme.

## The bar
- **First second**: the opening frame, before any scroll, is poster-worthy. Squint at the screenshot: strong focal point, deliberate light, real depth (foreground / subject / background), a controlled palette. If it looks like a three.js tutorial (floating primitives, default materials, purple gradient, starfield with bloom), start the look over.
- **Every section is a scene**. At least 5 distinct scenes, each with its own composition, camera, light and idea. No scene may be "text over the same background". No section falls back to a generic card grid, timeline or tag cloud: the content takes a form that only exists in this world (a plant label, a flap row, a stitched patch).
- **Detail at three scales**: silhouette, mid-size structure, micro texture (wear, grain, dust, stitching, tiny printed labels). Surfaces respond to light. Nothing is a bare box, sphere or cylinder.
- **Motion with craft**: things have weight, overlap, settle. Scroll scrubs the world continuously. Something always lives while the visitor is still. One signature moment per world worth screen-recording, and at least one interaction that surprises (say it in a short, natural hint in the scene).
- **Type is art direction**: choose faces that belong to the world's era and material (`node tools/font.mjs <fontsource-id>`), set large and small with care. Where it suits, the type is IN the world (carved, printed, lit), not floating on it. Never Inter/Roboto/system-ui, never the same pairing twice among your worlds.
- **Real simulation over faked loops** when it buys wonder: cloth, fluids, boids, raymarching, GPGPU, L-systems, gear trains.
- Original work only. Take technique inspiration from anywhere; never copy a site, game, film, character, logo or shader.

## Avoid (these read as machine-made)
Cream + serif + terracotta; near-black + one neon accent by default; glassmorphism cards; pill badges; tiny all-caps mono labels above every heading; "SCROLL ↓"; corner coordinates and fake version numbers; emoji; gradient text; bloom on everything; particles as filler; captions that explain the concept. Copy is short, warm, specific and a little funny, in the voice of the world.

## Facts
- `shared/content.js` is the only source of facts. Use it by import; do not retype or invent numbers, jobs, dates, quotes, scores or stats about Jerry. Fiction belongs to the world (a train announcement), never to his record.
- Each world must carry, readably: name and who he is; the main jobs (at least 6 of `experience`, incl. StackAdapt, Super.com, Aview, OPENLANE, Aviato) with what he did; `featured` projects and a selection of `projects`, linked; some awards/publications; the human side (ultimate, acapella, dance, gardening, clarinet); contact links and résumé. Choose and pace; do not dump everything.
- Do not state a jersey number. 
- Photos `/assets/jerry-warriors.webp` (clean transparent cutout, Waterloo Warriors jersey) and `/assets/jerry.webp` are optional; most worlds are better without. If used: as is, or cropped, or as a flat print treatment (halftone, duotone). Never alter the face, body or clothes, never composite him realistically into a place.

## Contract
- One folder, `worlds/<slug>/index.html` plus any `.js/.css` beside it. Touch nothing outside your own folders, except running `tools/font.mjs`. Never edit `shared/`, `vendor/`, `worlds.js`. Never run git. No build step, no network requests at runtime, no external assets: draw, model, synthesise everything in code. (You may add generated binary files to your folder if small.)
- Skeleton: `<!doctype html><html lang="en">`, title, viewport, `<link rel="stylesheet" href="/fonts/<id>/font.css">`, `<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/webgpu":"/vendor/three/three.webgpu.js","three/tsl":"/vendor/three/three.tsl.js","three/addons/":"/vendor/three/addons/"}}</script>`, your module script, and `<script type="module" src="/shared/nav.js"></script>`. Three is r187. You do not have to use three: raw WebGL2, canvas 2D, SVG and CSS 3D are all welcome where they are the better tool. Prefer WebGL2 to WebGPU.
- Import plumbing from `/shared/kit.js` (read it: `loop, scroll, pointer, ready, h, dpr, rng, damp, smooth, map, audio, reduced, content`) and `/shared/glsl.js`. Call `ready()` after the first real frame.
- The whole story is reachable by scrolling the document (typically a fixed canvas and a tall page, 600 to 1200vh). Interactions are extra. Text that matters is real DOM text (or has a DOM equivalent for screen readers), links are real links with visible focus. All text meets contrast over every frame it crosses. Do not cut off, overlap or collide.
- Leave the bottom-left 150x50 px free for the shared pill.
- 60 fps on a MacBook (M-series) at 1440x900, dpr 1.75. Budget: raymarchers at reduced resolution, instancing, no per-frame allocation, shadow maps frozen when static. First frame under ~3 s; if generation takes longer, spread it and show an in-world opening.
- Phone (390x844) must be composed, not merely survive: re-frame the camera for portrait, lighter counts, no horizontal overflow.
- `reduced` motion: calm or still version that is still beautiful. Sound is off until asked for, via a control that belongs to the world.

## How to work
The server is already running at http://localhost:5050 (do not start or stop it). From `fifty/`:
- **No browser ever runs on this laptop.** The owner needs its GPU memory. `node tools/shot.mjs <slug>` sends the world to a Mac mini, captures it there and brings the pictures back: it prints console errors, fps and overflow, and builds one contact sheet `.shots/<slug>/sheet.jpg` (read that first) with full frames next to it. Never launch a browser any other way, here or on a mini, and do not ssh to the minis yourself.
- Options: `--at 0.3,0.34`, `--mobile`, `--reduced`, `--settle ms`, `--clicks "sel,0.5:0.4"` (selectors or viewport points), `--drag "x0:y0:x1:y1" --hold`, `--eval "js"`.
- The minis are shared and skydive goes first, so a capture can wait many minutes: run it with a 600000 ms timeout, or in the background. Exit code 4 means "still in line": your place is kept, run the identical command again. So make each look count: batch many fixes and several stops into one capture, read full frames carefully, and write the next world while you wait. Three captures share a GPU, so judge fps by the better of two runs.
- Write down the scene list and palette for a world before coding it (in your head is fine), then build the whole thing, then LOOK. Judge the sheet as a hostile art director would: name the three weakest things, fix them, look again. Expect 3 to 5 rounds per world. Open full-size frames, not only the sheet. Finish one world fully before the next.
- Done means: shot tool prints `clean` on desktop and mobile, fps about 60 at every stop, and you would put every single frame of the sheet in a portfolio.
- Report back per world in 3 lines: the signature moment and the scroll position (0..1) with the best still for a thumbnail, the hidden interaction, and anything honestly weak or unfinished.
