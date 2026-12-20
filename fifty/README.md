# Sixty Worlds

Sixty one-page personal sites, each a different world, plus a gallery to pick from. Static files, no build step.

    node tools/serve.mjs 5050     # then open http://localhost:5050

`worlds/<slug>/` holds each site, `shared/content.js` every fact they state, `media/` the gallery stills and trailers.
Screenshots and trailers are made on the Mac minis: run `node tools/keeper.mjs`, then `node tools/shot.mjs <slug>` or `node tools/clip.mjs <slug>`.
