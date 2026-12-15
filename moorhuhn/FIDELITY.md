# Fidelity and implementation boundary

This is a new JavaScript implementation using decoded source assets and static observations, not DOS/Windows emulation or execution of the original program. The input is PE32 Windows x86. Full source evidence remains unchanged in `../analysis/moorhuhn/`.

## Preserved behavior

- 640×480 indexed scene composition, five depth-dependent foreground layers, original frame dimensions and palette. Cursor index 0 and sprite index 18 have distinct transparency semantics.
- Original depth/draw ordering. Hit selection occurs before HUD, ammunition and cursor drawing. It checks strict interior bounds and equality with the composed scene's palette index; first matching actor slot wins, including same-color overlap quirks.
- Firing uses the previous completed target selection even after the pointer moves. Eight shots, misses consuming ammunition, no held-button repeat, instant refill (now also for partially spent magazines), and simultaneous fire/reload value 3 producing neither action.
- Epoch-second-seeded, byte-indexed unaligned XOR RNG; original tables, allocation order and random draw order. A full actor pool suppresses a spawn without consuming more random words. The title RNG continues after a round until the next round reseeds it.
- Two initial spawn requests; subsequent requests only after strictly more than 750 ms, resetting the accumulator and producing one request on a long iteration.
- Per-iteration camera, title, ammunition and animation behavior alongside delta-scaled actor movement. Animation takes at most one frame step per iteration, even with a large delta.
- Small straight birds test world Y for retirement, so they normally retain offscreen slots. They have not been “fixed.”
- Fixed windmill wings, hat/scarecrow record swap, paired plane/sign allocation, leaves/tree holes, penalties, popup lifetime and score floor. Actor states 0–56, including no-op values and retained branches, follow the recovered model.
- Shield substitution only affects the first physical background copy. Image-bank selection persists across rounds independently of the reset mode.
- Leaf animation uses 19 frames although the source payload contains 20. Menu panel entrance retains its original overshoot. Time blinking, original numeric glyphs, result message/score formatting and animated mask transitions use the source data.
- Score is the current round result. Registry preferences in the original engine were not evidence of working leaderboard/name-entry persistence; none has been invented.

## Explicit browser choices and limitations

- A browser presentation iteration is capped near 60 Hz and uses quantized integer clock samples. Each accepted iteration gets the full elapsed integer delta, without simulation catch-up loops. The original hardware frame rate was not observed, so exact perceived pacing remains unverified. Hidden-tab elapsed time is retained; there is no invented automatic focus pause.
- `Math.fround` preserves recorded float32 stores; JavaScript arithmetic and trigonometry cannot promise bit-identical x87 extended intermediates. Camera truncation and the distinct float/double layer constants are explicit.
- The original joystick first-button latch is uninitialized. This implementation deliberately requires a neutral gamepad sample before the first button action. Mouse controls preserve the recovered event semantics.
- The mask's terminal phase 14 reads the next row's first tile in the source, then 32 bytes beyond its payload. The renderer preserves all in-bounds reads, ignores the unavailable tail, and completes the final source/clear at transition completion. It does not invent a fifteenth mask tile or random memory content.
- Web Audio plays the original samples with single-buffer restart/loop/stop behavior. Volume converts hundredths-of-dB to gain and clamps invalid positive requests (the original ambient call requests +5000) to unity. Generated x86/MMX mixer code is replaced by browser audio; hardware mixing/perception and scheduling equivalence were not observed.
- Sound requires a user gesture. Play/Reload buttons, viewport scaling, fullscreen and mouse/touch adapters are browser conveniences. Escape at title ends the session in-page, because a browser tab cannot be closed like the original process.
- The large decoded font drives game UI. The small-font extended mapping remains uncertain and is not needed for core play. Exact legacy system-palette substitutions and unused engine feature paths are not emulated.

## Main evidence mapping

| Module | Original static evidence |
|---|---|
| `src/model.mjs` | `formulas.json`, spawn 0x403500, actor dispatch 0x4043d0, round 0x406c20 |
| `src/renderer.mjs` | renderers 0x408f40/0x409250, hit test 0x406150, cursor 0x401a30, layer/HUD loop 0x406c20 |
| `src/scenes.mjs` | repaired menu/results assembly 0x402400/0x402940; transition 0x402140/0x402200 |
| `assets/game-data.json` | immutable resource descriptors, static source tables and decoded resource manifests |

The original analysis documented one decompiler failure and residual indirect/generated-code uncertainties. This reconstruction preserves recoverable gameplay; it does not claim complete original source recovery or frame-identical emulator validation.

## Remaster presentation

All 44 graphics banks and 845 logical animation slots have newly authored 3× bitmap files. The compositor draws these images directly at 1920 × 1440. Flight, fall and portrait poses are mapped across the original frame slots; rotations, tinting, font glyphs and interface elements are generated from new sources. This is not a claim of 845 separately illustrated poses.

Original mode still uses original indexed pixels and collision silhouettes. Remaster mode uses new silhouettes, downsampled to the original logical dimensions and quantized to the original numeric palette. The selection algorithm retains strict bounding boxes, first actor ordering, previous-frame selection and palette-value equality, including same-color occlusion quirks. The artwork therefore changes the exact contour of a hittable target. Original timing, scoring, actor state machine, animation indices, scrolling, sounds and source bytes are retained except the explicitly approved gameplay adaptations below. See [HD-GRAPHICS.md](HD-GRAPHICS.md).

## Approved gameplay change: four distant birds

The four fixed `chickie` records (state56, slots0–3) were decorative and excluded by the recovered state<20 selection rule at0x406150. At the user's request they are now shootable in both graphics modes, worth25 points each, with a tiny falling animation (new state57) and no respawn until the next round. Strict bounds, pixel/occlusion tests and previous-frame targeting still apply. This is an intentional departure from the original; other recovered behavior is retained.

Sign-state replacement banks now contain the same oak crop as the foreground, so state substitution no longer cuts off the tree. Wooden mounting braces connect the signs to that oak; the flat full-height pole is removed.

## Approved gameplay change: partial reload

Right click, Reload and the reload gamepad action now refill any spent magazine immediately. Reloading a full magazine does nothing; simultaneous fire/reload value3 still does neither action. The original loop only accepted reload after eight used shots. Instructions, accessibility text and tests describe the new rule. No reload delay is introduced.

The four windmill sails are original shootable state10 actors, worth25 points each, transitioning to falling state51. Full renderer/model-loop tests cover selecting, shooting and retiring all four in both graphics modes; this interaction has not been replaced by a decorative animation.

Remaster sail geometry now extends through the axle instead of leaving a gap. Its32×104 logical layout keeps all rotated tips inside the260×250 sprite and restores a cloth width closer to the original. These are newly drawn pixels, with palette-based targeting unchanged.
