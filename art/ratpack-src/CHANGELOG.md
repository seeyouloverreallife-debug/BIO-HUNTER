# Ratpack v0.9.5 — Pack Size & Poison Terrain

- Normal spawns `minion3`, total 4 actors with independent HP, zones, status and hurtboxes.
- Toxin gets `T13` persistent vomit pool, committed telegraph, 4.5-second puddle, 5 scheduled 6 HP poison pulses max, pool cap 2; all host-authoritative.
- Core/Config/Art and lab updated; unchanged core API name signatures and existing combat actions.
- Regression 104/104 PASS, focused 13/13 PASS, Chromium offline UI smoke PASS; no game-host integration testing.

---

# Ratpack v0.9.4 — Art-only Animation Transitions

- Added `RatpackArt.createTransitionLayer(options)`; records display-only pose state per actor, including reset/cleanup.
- Added smooth blending across idle/chase, threat/stagger, standing/downed and interrupting a previous animation.
- Core attack tele/act/recover pose instantly overrides cosmetic blend to preserve frame-exact hitbox and telegraph alignment.
- Blended physical-looking collapse rotation and opacity rather than snapping to a fully fallen silhouette.
- Added `transition-gallery.html`; updated lab.html to use optional adapter; linked studio from anatomy gallery.
- Added 10 verified Node tests and Chromium integration check; 104/104 in both.
- Strictly no edits to Core/Config/Bot; all v0.9.3 attack IDs and HP preserved.

## v0.9.3 and earlier

# Ratpack v0.9.3 — Creature Anatomy & Animation Polish

- **Purely visual upgrade**, based on v0.9.2. No Core, Config, Bot or host modifications.
- Layered shoulder girdle, hips, rib/neck tendons and elbows/knees supporting the paws.
- Read-only `inspectAnatomy()` cosmetic descriptor for consistent posture rendering.
- Three characteristic visual stances for threat, stagger and collapse; genuine dead/downed Core states auto collapse.
- Low visual offsets when attack phase is tele/act/recover, keeping the authoritative Core pose and hitbox unaffected.
- Gallery now has 28 previews and interactive Pause. New browser/native Canvas QA and 7 extra Node/Chromium tests.
- Tested: Node 94/94, Chromium 94/94. Full game integration / mobile FPS not tested.

## Important semantic boundary

`visualState` is an optional presentation-only hint and **cannot be treated as a new runtime status or player debuff**. The unchanged Core does not emit `threat` and `stagger` modes on its own. A host may opt in to those art-only accents later without changing any damage logic.

---

# Earlier Change History

# Ratpack v0.9.2 — 2026-10-16

- Art-only: per-species stance, locomotion and wounds (Normal ready/alert, Toxin heavy/off-balance, Zombie uneven dragging step). New cosmetic `inspectMotion(entity,variant)` helper.
- Preserve collision/attack pose with zero extra head/limb gait offsets during tele/act/recover/burrow/feint; no gameplay or host logic changed.
- Gallery: 6 additional gait/wounded comparison cards, 19 live canvas previews, Play/Pause, updated screenshots.
- Node + native Chromium Canvas2D regression: **87/87 pass**. Chromium test uses inlined original scripts in `set_content`, not `file://` navigation.
- No mobile device, live host integration or actual PWA offline test yet.

---

# Ratpack v0.9.1 — Living Creature Art (2026-10-16)

**Art-only patch on top of v0.9.0.** No AI, HP, attacks, telegraphs, contact checks, player health, statuses, pose schema or Core/Config/Bot modifications.

- Added snapshot-driven secondary motion for idle breathing, facial sniff, ear flick, whisker swaying and tail follow-through; dampened when an attack is committed, and ceased when downed/dead/reanimating/captured.
- Added silhouette-identifying dorsal accents: amber bristled mane for Normal, raised green venom filaments and veins for Toxin, broken bone/sinew streaks for Zombie. Variant-specific effects do not create damaging hitboxes.
- Added eye blink and fallen-state eyelids; asymmetrical Zombie eye scar scales with existing mutation stage.
- Added interactive 3-variant **Living idle** gallery, with Play/Pause to inspect cosmetic motion. Lab stays backward compatible.
- Painter: `RatpackArt.styleVersion` changes from `0.9.0` to `0.9.1`. All public draw function signatures stay unchanged; `RatpackConfig.version` remains `0.9.0` intentionally because no gameplay data changed.
- Ran Node regression **81/81 PASS** (77 carried + 4 new visual tests). Ran Chromium 144 with real Canvas2D **81/81 PASS**. Living idle frames pixel-differ across time, pause yields pixel-identical frames, 3 unique quest icons. The QA harness uses `page.set_content` with local script bodies because standalone file navigation was blocked in this environment; direct user-device PWA load and main host integration remain unverified.
- Render-only Chromium benchmark: 480 three-rat draws / 344.9 ms (~0.719 ms/frame) on this machine; **not full game FPS** and not tested on phone.

---

# Ratpack v0.9.0 — Creature Art Polish (2026-10-16)

- Replaced the previous flat ellipse-heavy procedural rat painter with layered anatomical silhouettes and directional coat texture.
- Each variant now has separate visual markers and distinct color/skin treatments, including Toxin toxin sacs and Zombie exposed ribs.
- Four articulated, clawed paws; tapered muzzle, differentiated eyes, ear folds, whiskers, teeth and banded tail.
- Attacking, hurt, downed, high-revival-stage, R10 subterranean and quest-portrait art uses existing snapshot fields only.
- Three refreshed offline quest icons and `art-gallery.html` visual review panel.
- Optional `RatpackArt.draw(ctx, snapshot, {quality:'low'})` and Lab toggle for lower-fidelity rendering.
- 73 inherited regressions + 4 v0.9 art categories: **77/77 PASS** in Node JS and **77/77 PASS** with actual Chromium 144 JS execution + Canvas2D.
- Pixel-different quest icons; measured 480 three-rat snapshot draws in 319.6ms on Chromium (isolated art only; does not prove full-game 60 FPS).
- Core/attack logic, HP, damage, phases, timing, AI and bot harness unchanged. No host game code touched.
- Browser policy blocked direct navigation to file:// and localhost in the QA sandbox; inline local script contents under `page.set_content` used for real Chromium browser verification.

---

# Ratpack v0.8.0 — Articulated Combat Motion

- Added pure `motionPose()` state to Core and per-entity `pose` in snapshots.
- Added jaw/head, body compression, paw bracing and true displacement-driven walking animation.
- Matched tail, bite and combo motion swing angles to Core capsule attack geometry.
- Added `strikeAngleFrom` and `strikeAngleTo` metadata to each swept active hitbox.
- Kept all 18 attack definitions / variants / HP, damage, phase, telegraph and status timings unchanged.
- Added manual +1 frame and slower playback to offline Lab.
- Automated Node.js suite: 73/73 PASS (66 v0.7 regression + 7 motion tests).
- Bot pilot: 20/30 victory; not comparable to real player win rate.
- Chromium UI verification: NOT VERIFIED (16s timeout); integration with main game: NOT TESTED.

---

# Ratpack CHANGELOG

## v0.7.0 — 2026-10-16 — Underground Combat & Animation Sync
- R10 attack ID unchanged; windup 1.16s, active 0.53s, recovery 1.15s, base 32, but damaging pulse shifted from act 0.10–0.90 to **act 0.70–0.96**. New explicitly non-damaging subterranean traversal; actual emergence hitbox remains swept/rock-blocked.
- Locked landing position and ground warning from attack commitment; `entities[].burrow`, new R10 `telegraphs.geometry.type='burrow'`, `burrow_emerge` and `burrow_route_blocked` events.
- Snapshot-only procedural art: shrinking subterranean silhouette, deterministic disturbed soil line and visible landing ring; no assets or RNG required at render time.
- Stable per-rat obstacle-navigation side preference. No changes to Zombie resurrection, pack size, existing AI ability roster, HP or host-owned damage contract.
- **66/66 actual Node test categories PASS**, 9 new v0.7 tests; 30 simulated bot fights = 20 victories / 10 defeats; Chromium headless timed out; host integration not performed.

## v0.6.0 — 2026-10-16 — Undying Evolution & Grave Guard
- Mutation stage grows on successful undying resurrections, permanently capped at 4 without damage/HP/time inflation. Explicit API in `entities[].evolution` and `mutation_stage_change` events.
- Stage2 cyan **feint** is non-attacking; the subsequent R03 uses its full original warning and real active-frame hitbox. Alpha-only AI variation, no new attack ID.
- Stage3+ enables optional `packEcho` formation attack weighting; stage4 extends visual effects only, keeping difficulty bounded.
- Grave defense: one living ally can gain `grave_guard` near an unsealed corpse; it is interruptible and does not automatically deny host-confirmed seals.
- Opt-outs and non-Zombie explicit opt-in; updated Lab with 4-resurrection quick test, log overlay, and mutation/guard status display.
- 57/57 actual Node regression tests PASS; 30 seeded bot episodes 21 victories / 9 defeats; Chromium browser timed out 14s, host integration not performed.

# Ratpack CHANGELOG

## v0.5.0 — 2026-10-16 — Unlimited Zombie Reanimation
- Zombie Alpha and minions gain reusable `undying` status by default; infinite cycles until host applies `soul_seal` during downed or reanimating window.
- Downed: 4.0s (Alpha) / 3.0s (minion); reanimation telegraph: 1.05s; revived HP 33%/42%.
- `interrupt` during reanimation resets stage to downed for 2.25s; no new attack IDs or host game modifications.
- Generic `setStatus` for `undying` and `soul_seal`; `encounterResolved` and `sealTargets`/`revivalTelegraphs` in snapshots.
- Procedural art for corpse stage and visible circular revival warning, updated lab controls, optional bot host sealing behavior.
- Node regression 47/47 PASS; bot pilot 30 fights: 22 victories / 8 defeats. Chromium browser attempt timed out; integration unverified.

## v0.4.0 (carried forward)
- 6 elite attack IDs, 18 total definitions / 14 per encounter. R09/R10/R11 + N12/T12/Z12; AI phase gating.
- Still includes all v0.1–v0.3 movement, pack coordination, wounded protection and reactive counter systems.
