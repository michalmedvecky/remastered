# Independent HD assets

All **44** original graphic resource banks and **845** stored frames (including font glyphs and source-unused frames) have individually upscaled bitmap assets. They live in `hd/frames/`, indexed by `hd/manifest.json`; `hd/gallery.html` lets reviewers inspect any bank/frame. The game composes these images directly into a 1920 × 1440 Canvas2D surface. There is no final-frame upscale, shader or image filter. Every PNG/WebP is already three times its original frame dimensions.

## Offline generation

The process runs entirely on the Mac. Real-ESRGAN `realesr-general-x4v3` performs 4× neural inference, then each frame is cropped out and resampled to its final 3× dimensions. A 40-source-pixel gutter separates frames, exceeding the compact network's 34-pixel convolution radius. Large panoramic resources are split with contextual padding and reassembled before delivery. Identical weights/process settings apply to every animation frame; temporal consistency is constrained by this deterministic processing but was not measured against the original Windows runtime.

The 32 input atlases map back to every pixel of every source frame in `hd-source/atlas-layout.json`. `hd-source/inference-0.json` and `inference-1.json` record all input/output hashes, the weights hash, local MPS half-precision device and runtime version. Model weights and the BSD-3-Clause architecture attribution are retained for reproducibility. No source artwork was uploaded to an external processing service. The attempted external upload was rejected before upload initialization; generation proceeded locally.

Transparent RGB is dilated from each frame's nearest opaque pixels before inference, avoiding a magenta fringe. Original transparent-index masks are independently resized into alpha and applied after inference, so the model cannot invent opaque hit silhouettes. Original indexed bytes continue to control hit testing. Lossless PNG masters for all 845 frames are retained locally under `hd-source/masters/` and supplied separately as `moorhuhn-HD-assets.zip`. Web delivery retains PNG for small sprites/fonts and uses quality-96 WebP with alpha quality 100 for large frames; delivery totals about 30 MB. These are actual image files, not runtime reconstruction of the completed framebuffer.

## Compositing and preserved behavior

`src/hd.mjs` paints each asset/frame with image smoothing disabled at 1:1 target pixels. Six landscape layers retain their original scroll factors, integer truncation, vertical recoil and wrap. Shield-bank replacement is composed before alpha blending and applies only to the first physical copy. Sprites, holes, shell frames, score/time glyphs, popups, cursors, title/results panels and all stored animation frames use their corresponding independent files. Fifteen transition alpha images retain the original mask addressing, including its terminal row-overread; the results tint derives from the recovered palette LUT while retaining enhanced artwork detail.

The indexed renderer runs alongside the HD compositor for unchanged 640 × 480 hit selection and the Original display option. Mouse coordinates, previous-frame targeting, model timing, animation indices, sound and original resource bytes are unchanged. The non-interactive HD overlay leaves input on the original canvas. HD / Original switches without resetting the round, including during transitions. No WebGL context is required. If HD assets cannot decode, the game explicitly indicates their unavailability and keeps the original surface playable.

All HD files decode with bounded concurrency before play; the decoded artwork is about 535 MB before browser cache eviction, so this mode has a larger memory footprint. Original mode shares the loaded bank; it is not advertised as a low-memory launch. The single HTML embeds original bytes and the HD manifest, and requires its adjacent `hd/` sidecar for HD rendering.

## Reproduction and checks

Install `tools/upscale-requirements.txt` in a Python virtual environment and the game directory's pinned Node development dependencies. From `moorhuhn/`:

1. `node tools/prepare-hd-atlases.mjs`
2. `python tools/upscale-hd-atlases.py --end 1`
3. `python tools/upscale-hd-atlases.py --start 1`
4. `node tools/export-hd-assets.mjs`
5. `node tools/optimize-hd-assets.mjs`
6. `node tools/create-hd-review.mjs`
7. `npm run build`; from the collection root run `npm run snapshot` and `npm run verify`.

`tests/hd.test.mjs` and `tools/verify-hd-assets.mjs` check all 845 source mappings, image dimensions/hashes, 16 derived images, inference evidence, direct per-frame drawing, background/shield wrapping, mask/tint use, switching and unchanged indexed framebuffer/targeting. Reproducibility on another GPU can have rounding differences; hashes identify the delivered artifacts, not a promise of cross-device bit identity. Inference intermediates and PNG masters are reproducible local outputs excluded from Git; final delivery images, manifest, model and evidence are retained.
