# Moorhuhn

The remaster uses newly authored countryside layers, a new brown comic hen, animated props, menus, fonts and HUD at 1920 × 1440. All 44 resource banks and 845 logical frame slots are bound to new artwork; eight flight key poses, eight falling poses and eight portrait poses are reused across source animation slots and sizes. Switch between Remaster and Original during play. See [HD-GRAPHICS.md](HD-GRAPHICS.md) and the [asset gallery](hd/gallery.html).

The four tiny distant birds are now shootable bonus targets worth 25 points each, with a falling animation. This user-approved rule change applies in both graphics modes; see [FIDELITY.md](FIDELITY.md).

Playable reconstruction of the supplied 1998 Windows PE32 game, using 61 decoded original resources and statically recovered mechanics. No original executable or emulator is run. Original EXE/DAT files and private analysis are not included.

The collection serves the game at `/moorhuhn/` in its existing image; it uses the same CI commit and a distinct `MOORHUHN_SNAPSHOT`. No separate cluster workload or GitHub image publisher is needed. The source `index.html` embeds original data and the HD manifest, with adjacent `hd/` image files; `dist/index.html` adds the collection's source/commit links. Local commit metadata remains explicitly unassigned; CI injects the actual commit through `/moorhuhn/build.json`.

From the repository root, `npm start` serves the collection. Run `npm --prefix moorhuhn test`, `npm --prefix moorhuhn run build`, then `npm run snapshot` and `npm run verify` when intentionally changing this runtime. Builds need only this checkout, not a local research directory.

Space starts/skips, left-button down fires, right-button down refills ammunition at any time, arrows or pointer-edge aiming scroll, Escape leaves the round. Rounds last 90 seconds; bird depth awards 5/10/25 points, penalties stop at zero, and foreground palette pixels affect hit selection. Audio requires a user gesture.

Recovered quirks include previous-frame selection, no held-button autofire, one spawn after strictly more than 750ms even on long frames, one animation step per iteration, offscreen small-bird slot retention, and first-copy-only shield substitutions that can persist between rounds. See [FIDELITY.md](FIDELITY.md) for precise browser choices, unknown original frame pacing/x87 identity, safe terminal-mask handling, and neutral-first gamepad behavior. There is no invented persistent leaderboard.

The test suite checks original resource hashes, independent RNG vectors, timer/ammo/spawn boundaries, pixel-occlusion targeting, special actor actions and retained quirks. The local browser build has been exercised through title, round, scrolling, exhaustion/refill, results and return to title. The original Windows program was not executed for a runtime comparison.

The 57-state source model and resource interpretation came from Ghidra 12.1.4/REA static analysis. [ASSET-PROVENANCE.json](ASSET-PROVENANCE.json) identifies source input hashes and all copied payloads; its analysis path references describe the private investigation, not additional checkout requirements. No complete source recovery or frame-identical emulation is claimed.

Reloading a partially spent magazine is an approved adaptation; the recovered original required all eight shots to be used. The four moving windmill sails remain shootable for 25 points each and fall away after a hit.
