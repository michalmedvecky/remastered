# Complete graphics upscale

HD is enabled by default and reconstructs the complete 640 × 480 composited frame into a real 1920 × 1440 framebuffer. Its 3× scale preserves 4:3 without stretching or cropping. The wider page and fullscreen view can display the higher resolution. The HD / Original button switches instantly, persists the preference when browser storage is available and does not reset a round.

This is a faithful graphics upscale, not AI repainting or newly invented texture detail. The WebGL2 shader uses separable Catmull–Rom bicubic reconstruction with a 4×4 source neighbourhood and a nearest-2×2 colour bound to suppress ringing around letters and silhouettes. Only the completed frame is filtered: all six landscape layers, sprites at every depth and animation frame, foreground occlusion, holes, shield banks, shell animation, score/time glyphs, popups, cursor, title/results panels and mask transitions receive the same treatment. All 44 `.raw` graphic resources are eligible through the existing renderer; unused original resources are not turned into new gameplay.

The indexed framebuffer and palette-based hit selection remain at 640 × 480. Mouse/touch coordinates, previous-frame targeting, scoring, camera movement, model timing, sound and original resources are unchanged. The HD canvas is an aria-hidden, non-interactive overlay. The original canvas continues rendering beneath it and remains the keyboard/pointer target.

If WebGL2 is absent, a 1920 × 1440 Canvas2D compatibility path uses the browser's image smoothing (high-quality where supported); it is not claimed to match the bicubic shader exactly. A shader failure or lost GPU context reveals the working original canvas immediately. Context restoration rebuilds GPU resources; the overlay reappears only after rendering a valid frame. Original mode skips all HD upload/draw work. No GPU readback occurs during normal play.

`src/hd.mjs` contains the shader, presenter and independent CPU reference used by `tools/capture-preview.mjs` for the portal's 1920 × 1440 preview. The CPU reference never runs in the game loop. `tests/hd.test.mjs` checks colour reconstruction, source-centre registration, borders, ringing bounds, mode persistence, compatibility rendering and loss fallback. Original payload hashes remain covered by `tests/game.test.mjs` and the package verifier.

## GPU verification

Run `node moorhuhn/tools/serve-hd-check.mjs`, then open its printed localhost URL. The manual integration page compares every channel of a deterministic 1920 × 1440 GPU frame against the CPU reference, then exposes context-loss/restoration controls. It is not shipped in `dist/`. Browser QA passed with WebGL2: all 11,059,200 channel bytes differed by at most 1 (8-bit rounding), and loss/restoration revealed the original then restored a valid HD frame. The actual game was also checked through title, gameplay, firing, scrolling, live graphics switching and the results screen with no browser warnings/errors.
