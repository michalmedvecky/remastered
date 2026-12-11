# Rendering and presentation reference

Static implementation notes from saved Ghidra exports; no original executable was run. Full source evidence remains in `../analysis/moorhuhn/`.

## Round frame order

In `0x406c20`: current input and camera, spawn request, firing using **previous selection**, ammunition/HUD values, actor update `0x4043d0`, popup update `0x406640`, then:

1. Copy 640 pixels × 260 rows from `layer0`, source x=camera and source pitch1920.
2. Actors depth5.
3. Layer1, actors4, popups4.
4. Layer2, actors3, popups3.
5. Layer3, actors2, popups2.
6. Layer4, actors1, popups1.
7. Layer5, tree-hole effect pool, actors0, popups0.
8. Recompute target selection `0x406150` against this scene.
9. Ammunition, score digits, time digits, cursor.
10. Present; expiry/Escape/quit return after rendering this iteration.

Layer factors are1.3,1.6,double1.9,2.2,2.5. Source sample coordinate is `T(camera*factor)`; y recoil factors0.2,0.4,0.6,0.8,1.0, with layer5 additionally y=-8. Original layer strips are64px wide, duplicated from30 to60 strips to cover3840world pixels. Modulo1920 is equivalent for ordinary strips, subject to shield exception below.

## Shield image replacement

Only layer5's first-copy strips24..27 (absolute source x1536..1791) are replaced with a four-strip bank from `shield.raw` (768×488). Initial load uses shield source x256..511 (bank1). Prop type1 with mode>0 installs bank0(x0..255), sets mode0; type2 with mode<2 installs bank2(x512..767), sets mode2. The duplicate layer5 strips54..57 retain their original unpatched layer5 pixels: do **not** apply the patch modulo1920.

Round initialization sets shieldMode0 but does not restore image pointers, so the selected bank can persist between rounds independently of the reset mode. This is a shipped quirk.

## HUD and cursor

The bigfont atlas has135 frames,24×40. Standard result-message glyphs use `ASCII-32`. HUD numeric glyphs instead use `ASCII+77`: digits0..9 map125..134, blank maps109; colon is explicitly frame123 and minus124.

- Score uses `sprintf("%4i",score)` and first four characters at x544,568,592,616,y8.
- Time is `minutes=T(remainingMs/60000)`, `seconds=T((remainingMs-minutes*60000)/1000)`, each `%02i`; draw minutes x0,24, colon x48, seconds x72,96,y8.
- Entire timer group draws when remainingMs>9999 or `(elapsedMs&511)<256`, producing its last-ten-seconds blink.
- The cursor is32×32 at aim top-left, and **index0 is its transparent pixel** (`0x401a30`). Ordinary sprite transparency is index0x12. Hit point is aim+(16,16).
- The cursor is drawn after hit selection and cannot occlude a target. HUD/ammo likewise follow selection.

## Ammunition animation

Eight `huls` sprites60×80,20frames. Initialize slot i at x370+30i,y400,frame8,state0. Firing slot i sets q=float32(1.4),frame8,state1. Each loop for state1:

`x=F(560+30i+200*sin(q*57.29579162597656))`

`y=F(400-100*cos(q*57.29579162597656))`

frame increments once, wraps at20; state becomes2 when x>640; q becomes F(q+0.001). Render all ammo states except2. Reload resets positions/frame/state immediately. Ejection is per-loop, not dt-scaled.

## Title

Render `main.raw` background, `virtuell` at x160,y starting-75 and ending approximately10, `mschiess` at x140,y485 moving to<=360. Entrance/exit panels move4pixels per loop. Space chooses gameplay departure; Escape chooses quit departure.

After entrance, demonstration shoots eight holes at X=[257,250,287,321,274,290,269,220],Y=[123,102,109,122,129,142,160,135]. The first fires once elapsed>0; thresholds advance200ms per shot, at most one per iteration. At elapsed>2000, `guck` at(230,115) advances frames0..8 at100ms per step, then idles frame8. Each idle loop draws the original RNG once: `(r&127)==50` starts frames8..9, `==100` frames10..11,400ms per frame, then return to frame8. Only one animation frame advances per iteration.

## Results

Background `score.raw`; `highscor` at x120,y-80 enters toward10; `target` at x308,y485 enters toward380. `highfly` starts x340,y0,frame0. Standard text starts with80characters: `Dein Punktestand` followed by64spaces. Replace indices36..40 with `score.padStart(5," ")`; glyphs use ASCII-32.

Five rows of16glyphs: y120+40r, initial left x640+40r. Each loop row x-=4 until128, wait5000ms, then x-=4 until<-399. Last row departure triggers panel exit. Glyph spacing24px. Results panel entrance is followed by shots at>200,>400,>600ms, then highfly frames at62.5ms; fall sound6 at frames12 and21, then wait on21. Space forces departure. Highfly y+=4 per departure iteration; exit when y>280.

Results dark-red rectangle recolors original `score.raw` indices through `ClutTrns` (one-input LUT, not alpha). Bounds start L320,R321,T180,B181; per dt step s=dt*.001*60: L-=4s,R+=4s,T-=1.5s,B+=1.5s; at L<=121 clamp L120,R520 and hold. On collapse reverse changes until negative extent, then stop drawing rectangle.

## Mask transition

Initialize32slots with phase[i]=-2i, xy0, tableCounter0. Per loop each slot increments phase if<14. While counter<300, a slot reaching0 increments counter and takes table x[counter],y[counter]; a slot reaching14 recycles to0/increments counter unless counter==299. Completion is all32phases14. Table stores300xuint32 then300yuint32. Mask is448×32,14tiles of32×32; if mask byte at row*448+phase*32+col equals0x32, copy the selected source pixel or erase to0. There is no source-code phase<14 guard in draw: terminal14 advances into next row, with the last32bytes outside the stored mask. Safe browser handling must not invent a fifteenth mask tile; complete the source/clear at finish and document bounded terminal handling. Space forces complete image/clear. Transitions preserve their framebuffer between iterations.

## Source references

Round and HUD: `pseudocode/raw/0x406c20.c`, `assembly/0x406c20.asm` (especially0x407c02..0x407da4 and0x407dc7..end). Cursor:0x401a30; ammunition draw:0x406120; shield bank writes:0x401c30 and0x4069b0; title/results: supplemental assembly0x402400/0x402940 plus platform-ui-report.md; mask:0x402100,0x402140,0x402200,0x402300.
