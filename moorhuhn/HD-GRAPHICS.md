# Newly authored remaster graphics

The game draws independent assets into a 1920 × 1440 Canvas2D surface, with no filter on the completed framebuffer. New landscape layers, hen animations, props, menu panels, glyphs, HUD, transition masks and cursors cover all **44 banks and 845 logical source frame bindings**, plus 16 derived mask/tint images. Inspect them in [the gallery](hd/gallery.html).

## Artwork and provenance

`remaster-source/approved/` retains the approved new landscape and eight aligned flight poses. `remaster-source/generated/` retains 17 newly generated source images: landscape components, props, eight falling poses and eight portrait poses. [prompts.json](remaster-source/prompts.json) records the prompts. Only the newly authored approved references were sent for generation; original game artwork was not uploaded or used as raster input.

`tools/build-remaster-assets.mjs` cleans source transparency, slices sheets, composes parallax layers and maps these key poses to the original animation slots. Mirroring and rotations supply directional and prop animations. Menus, fonts and cursors use newly drawn Canvas graphics. Eight flight poses are reused in nineteen logical frames at three sizes; this is intentionally **not** 845 independently illustrated poses. Per-bank `artRecipe` fields describe the mappings. The manifest hashes all 26 retained source files, each delivered bitmap and the silhouette package. Earlier upscale tooling and evidence under `hd-source/` describe the retired presentation, not this generation pipeline.

## Gameplay and hit silhouettes

The original indexed renderer and its data remain intact for Original mode. A second indexed buffer follows the new artwork. It downscales and quantizes each new bitmap to the original resource dimensions and numeric palette; new transparency determines its silhouettes. `hd/hit-data.deflate` contains these indexed banks, embedded in the HTML and also served as a sidecar.

Remaster selection runs the original strict-bounds, palette-equality loop against the new buffer. The four fixed distant birds now have an explicit user-approved target eligibility exception and award 25 points; see FIDELITY.md. First actor order, previous-frame selection, same-color occlusion behavior, foreground shield substitution and wrap quirks remain. Exact target contours follow new art, so they differ from Original. Timing, movement, audio and original input assets are retained; approved gameplay adaptations (distant bonus targets and partial reload) are documented in FIDELITY.md. Both buffers are updated throughout play; switching graphics never resets the round.

## Rebuild and verification

Install the pinned Node dependencies in this directory. Run `node tools/build-remaster-assets.mjs`, `node tools/create-hd-review.mjs`, `npm run build`, then `npm run verify` and `npm test`. From the collection root, update the portal capture with `node moorhuhn/tools/capture-preview.mjs`, regenerate the snapshot with `npm run snapshot`, and run collection verification/tests.

The builder uses retained new artwork, not an external image-generation request. The gallery and image hashes allow all stored frames to be reviewed. Tests cover dimensions/hashes, source provenance, silhouette offsets, actual per-asset drawing, foreground wrapping, masks/tint, switching, unchanged Original rendering and palette-based selection against new silhouettes. Browsers decode the 861 bitmaps with bounded concurrency before play; the decoded bank remains large (roughly 535 MB) and Original switching does not unload it. If new assets fail to load, the original game remains playable with an explicit unavailable label.
