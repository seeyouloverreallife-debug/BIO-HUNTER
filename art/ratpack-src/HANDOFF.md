# Ratpack v0.9.5 — Normal Pack + Toxin Vomit Pool (PRODUCTION HANDOFF)

**Source:** continued from v0.9.4, not rebuilt. This package modifies only Ratpack monster modules and Lab/tests, **not** Bio-Hunter host code. Existing `RatpackCore.createInstance`, `step`, `snapshot`, `beginAttack`, `interrupt`, `applyDamage`, `setStatus`, `hurtboxes`, `sweptContact` and `RatpackArt.draw` names are unchanged. Offline ES5-friendly IIFEs; include with `<script>` in order: `RatpackConfig.js`, `RatpackCore.js`, `RatpackArt.js`. No imports/build/network/DOM inside Core. No direct `Math.random` in combat logic.

## Release changes

1. **Normal** now has **Alpha + minion1 + minion2 + minion3** (4 entities). Third minion has HP **310** independently and the same M01/M02, horn/flank/hind parts, disease/injection anchors and interrupt handling as other minions. Normal's initial actor IDs are stable and the new fourth actor is appended only; Toxin and Zombie retain Alpha + 2 minions. `actorCap:3` in instance config removes the extra Normal minion for backward compatibility; default is `actorCap:4`. Only **one regular minion attacks autonomously at once** by default (`minionAttackConcurrency:1`), preserving readable T3 combat. Other roles, AI, damage, HP and Undying remain unchanged.
2. **Toxin** gains **T13 สำรอกบ่อพิษ** (Toxin Vomit Pool), enabled from Phase 2 when `toxinVomit !== false`. Target/geometry is committed *once* from the current player location when telegraph starts; warning persists for the entire **1.05 s tele**. At 50% of its **0.34 s act**, the projectile becomes a circular puddle if the target is valid. **Recover 0.96 s**; window is not reduced.
3. Pool lasts **4.5 s**, nominal radius **34 px**; first contact pulse **0.35 s after emission**, then every **0.90 s** (at most **5 pulses**, default damage **6 HP per pulse** before host armor/resistance, `status:'toxin'`, `parryable:false`). Default active pool cap **2** per encounter; creating a third expires the oldest. Players have full visual warning and can leave the marked area. Obstacles block placement and line-of-sight damage; no pool extends beyond the arena radius.
4. `RatpackArt` shows committed telegraph, short green vomit jet and animated translucent bubbling pool; `draw(ctx, snapshot)` reads data without mutating Core state. Original `createTransitionLayer()` is retained; render-only smoothing must **never** be used for combat adjudication.
5. `lab.html` now supports minion3 selection, T13 forced execution and visible pool overlay. `NORMAL_FOUR_RATS_LAB.png` and `TOXIN_POOL_LAB.png` are verified screenshots from an offline-script-injected Chromium page; the other gallery PNGs are archived visual examples from v0.9.4.

## Complete T13 attack specification

| ID | Name (TH) | Phase | Telegraph | Act | Recover / opening | Damage | Hits | Minimum gap | Parry | Status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| T13 | สำรอกบ่อพิษ | 2+ | 1.05 s | 0.34 s | 0.96 s | 6 HP/tick | up to 5 | 0.90 s | No — dodge / leave pool | toxin |

Pool emission is a telegraphed environmental hazard; **there is no instant player hit just because vomit is cast**. It pulses only on actual contact at the scheduled tick time. The target is committed from the last world passed to `step`; before a manual `beginAttack('T13')` the host should call `step(0,world)` to refresh the world context if it has changed. Dynamic rocks which obstruct landing make the vomit fizzle, never randomly reposition it. Hazard remains active for its own lifetime if Alpha is interrupted after emission. Interrupt before emission cancels the attack and no puddle spawns.

### Host API / integration notes

```js
const ratpack = RatpackCore.createInstance({variant: 'toxin', seed: 17});
// world: player {x,y,r,vx,vy}, arena {cx,cy,r}, obstacles [{x,y,r}], tNow
const authoritativeFrame = ratpack.step(dtSeconds, world);
for (const contact of authoritativeFrame.hits) {
  // Example T13 candidate:
  // {sourceId:'alpha',targetId:'player',attackId:'T13',poolId:'toxin_pool_1',
  //  pulse:0,damageBase:6,damageMultiplier:1,parryable:false,status:'toxin',contact:{x,y},at:...}
  // YOUR HOST decides damage, armor, invulnerability, poison duration, immunity, etc.
}
RatpackArt.draw(ctx2d, authoritativeFrame);
```

Read `frame.pools` for persistent hazard visuals and state, `frame.hazardHitboxes` for currently active puddle circles (only on `step` result), `frame.telegraphs` during warning, `frame.events` for `toxin_pool_spawn`, `toxin_pool_expired`, and `toxin_pool_fizzled`, and `frame.hits` for real scheduled pulses. **T13 does not emit ordinary direct `attackHitboxes`**; the pool is the attack geometry. Host player HP/status are never modified inside Ratpack. There is no player prediction or random safe-zone reroll.

Pool descriptor: `{id,sourceId,attackId,x,y,r,createdAt,expiresAt,remaining,nextTick,damageBase,status}`. Hazard circle: `{poolId,sourceId,attackId,type:'circle',x,y,r,damageBase,status,parryable:false}`. `hits` from pools have a `poolId` and `pulse`, so the host can deduplicate per pool/pulse if necessary. `remaining` uses the monster runtime clock (seconds), not `Date.now()`.

### Balance and configuration

| Variant | Actors | Alpha HP | Minion HP each | Move | Turn |
|---|---:|---:|---:|---:|---:|
| Normal | **4 (1+3)** | 1480 | 310 | 100 px/s | 3.6 rad/s |
| Toxin | 3 (1+2) | 1550 | 330 | 94 px/s | 3.2 rad/s |
| Zombie | 3 (1+2) | 1700 | 360 | 82 px/s | 2.8 rad/s |

Config overrides: `actorCap:4`, `minionAttackConcurrency:1`, `toxinVomit:true`, `toxinPoolRadius:34`, `toxinPoolDuration:4.5`, `toxinPoolFirstTick:.35`, `toxinPoolTick:.90`, `toxinPoolCap:2`. Non-Toxin encounters cannot force T13. Optional `toxinVomit:false` blocks both AI selection and forced T13. The new persistent status is **not a monster disease**; the host owns the poison condition on the player. No change to Zombie `undying` / `soul_seal` behavior.

## Verification (actual runs, not projected)

| Scope | Result | Details |
|---|---|---|
| Existing Node regression suite | **PASS 104/104** | Includes animation, pack, time, collision, dodge, Zombie and deterministic tests; test assumptions updated for the approved extra member and new attack |
| v0.9.5 focused Node tests | **PASS 13/13** | Actor count, independent HP, T13 contract, tele lock, timing, tick gaps, rock/arena occlusion, dodge, interrupt, cap, repeatability across six dt values, AI selection |
| Chromium Canvas2D UI smoke | **PASS** | Script injected fully offline; Normal four actors visible, Toxin active pool visible, no page errors |
| Host Bio-Hunter integration | **NOT TESTED** | No host code was modified |
| Real Android/iOS FPS | **NOT TESTED** | Browser screenshot is not a game FPS benchmark |
| Chromium navigation to local HTTP URL | **BLOCKED** | Sandbox security policy; UI rendered via script injection instead |

See `test-results.json`, `v095-test-results.json`, `browser-v095-qa.json` for raw outcomes. Run `node run-tests.cjs` (legacy/updated suite), `node run-v095-tests.cjs` (features); alternatively open `lab.html` in a normal local browser (all assets in same folder, no network). The `file://` pathway has not been verified in this restricted environment. All assets are local and modules are usable offline in a PWA.

## Content references

Legacy lore, drop tables, clues, 3 standard injection zones, set armor and suggested weapons, and the 18 unchanged attack definitions are preserved in the archived v0.9.4 handoff below. T13 is the 19th attack definition. No additional armor or game-main changes are part of this version.

---

# Archived v0.9.4 handoff (historical information)

The content below describes the preceding version; **new counts and current API extensions above take precedence**.

# Ratpack v0.9.4 — Animation Transitions / Production Handoff

**Scope:** upgraded **Art only**. Unchanged SHA-256 of `RatpackConfig.js`, `RatpackCore.js`, and `RatpackBot.js` compared with v0.9.3. Retains three variants, every v0.9.3 attack and combat AI, separate HP, Undying mutation and burial behavior. Host gameplay files are not included or edited.

**Runtime:** Vanilla JS IIFE, load order `RatpackConfig.js` → `RatpackCore.js` → `RatpackArt.js`. No npm, bundler, external fonts/images, network calls, DOM usage or random numbers within the art module. `RatpackArt.styleVersion` **0.9.4**; `RatpackConfig.version` remains **0.9.0**, because attack/config data was not changed. All old Art and Core APIs remain available.

## New API: `createTransitionLayer(options?)`

The renderer `RatpackArt.draw(ctx, snapshot, options?)` is still pure and reads its passed snapshot only. The new **optional and separate** `RatpackArt.createTransitionLayer()` keeps a small local visual-history cache and returns an **unmodified-core** render view by calling `.decorate(snapshot, dt?)`. No combat decision or hit detection is performed by it.

```js
const instance = RatpackCore.createInstance({ variant: 'zombie', seed: 17 });
const animator = RatpackArt.createTransitionLayer();

function onGameStep(dt, world, context2d) {
  const original = instance.step(dt, world); // Core remains combat-authoritative
  const visualView = animator.decorate(original, dt);
  RatpackArt.draw(context2d, visualView); // never use visualView for hit handling
  // Process damage/parry/status using original.hits / original.attackHitboxes only.
}
// On fresh monster encounter / new save scene:
animator.reset();
```

**`options`** in seconds (optional): `locomotion: 0.19`, `threat: 0.30`, `stagger: 0.12`, `collapse: 0.34`, `recovery: 0.24`. Values finite, clamped to 0.001–2.0 seconds. `decorate(snapshot, dt?)` may infer elapsed time from `snapshot.time` if `dt` is omitted. `reset()` clears all art history. `inspect(entityId)` returns display/debug transition state, or `null` for missing entity. Removed entities are purged from transition cache.

The decoration shallow-copies the top-level snapshot and each entity, adding ONLY `entity.visualBlend`, which contains `{motion, anatomy, weight, transitioning, fromKey, toKey}`. Attack poses, telegraphs, hitboxes, hurtboxes, actor position, disease/injection points, HP, AI, phase and player-health decisions remain untouched. When an actor enters tele/act/recover, burrow or feint, the `visualBlend` movement is **immediately locked to the Core pose**; never interpolate the strike angle or hurtboxes. This prioritizes faithful combat over smoothing cosmetic motion at that boundary.

To request visual-only acting from the host or gallery, provide **cosmetic hints** on a render-copy entity: `visualState:'threat'|'stagger'|'neutral'`, `visualProgress:0..1`; `mode:'stunned'|'downed'` already enters stagger/collapse. If the host does not supply these hints, idle/chase/downed changes still transition automatically. The adapter never invents a gameplay stun or attack.

### Transition timing (seconds)

| State change | Duration | Contact authority |
|---|---:|---|
| Idle ↔ Chase | 0.19 | Original Core positions |
| Neutral → Threat | 0.30 | Cosmetic only |
| Threat → Stagger | 0.12 | Cosmetic only; can be interrupted |
| Standing → Downed | 0.34 | Actual `downed` gameplay mode, no damage |
| Recovery → Idle | 0.24 if host signals recovery | Original Core recovery |
| Any → Tele / Act / Recover | 0 (pose lock) | Original Core attack timing and geometry |

## Lab & visual review

- `transition-gallery.html`: new interactive standalone art preview with Normal, Toxin and Zombie in parallel; select idle, chase, threat, stagger, downed, R03 Core attack, autoplay and pause.
- `art-gallery.html`: full existing anatomical and species portrait studies, with link to transition preview.
- `lab.html`: existing independent combat lab enhanced to decorate its snapshot before visual draw, without any changes to its hit logic.
- `TRANSITION_SHOWCASE.png`: captured Chromium screenshot, for review only; it is NOT loaded by RatpackArt at runtime.

## Test evidence — actually executed

| Group | Result | Scope |
|---|---|---|
| Node.js automated tests | **104/104 PASS** | 94 regression + 10 new transition checks |
| Chromium Canvas2D automated tests | **104/104 PASS** | The same suite via Playwright in Chromium |
| 3-variant transition gallery rendering | **PASS** | Three distinct canvas images, mid-vs-end transition pixel differences |
| Pause freezes output | **PASS** | Snapshot/Canvas held stable |
| Interrupted transition | **PASS** | No pose jump on preemption, can settle in new state |
| Telegraph/act/recover pose lock | **PASS** | Attack pose isn't delayed or blended |
| dt 0.004–0.12 | **PASS** | Transition reaches same final pose at same elapsed target |
| Input snapshot immutability | **PASS** | Multiple species, repeated frames, original attack geometry preserved |
| Visual scene drawing 360 frames | **0.796 ms/frame** | Chromium isolated Art+blend microbenchmark, not game FPS |
| `file://` direct browser launch in container | **BLOCKED** | Test container administrator blocks file URLs, not confirmed on user device |
| Actual Bio-Hunter host integration | **NOT TESTED** | Host sources not modified |
| Phone/mobile FPS | **NOT TESTED** | No phone device QA |

These tests do not establish real player win rate or combat difficulty. As before, do not interpret isolated Canvas2D timing as a claim of 60 FPS for the complete game.

## Backward compatibility / constraints

Core, Config and Bot files are byte-identical to v0.9.3. No new attacks, no gameplay HP/speed changes, no extra sprites, no external resources. The new art adapter is opt-in; callers of `RatpackArt.draw(ctx, snapshot)` without it retain v0.9.3 pose snapping but otherwise normal behavior.

---

## Archived v0.9.3 and older historical handoff notes

The following is retained for provenance. Any old painter-version statement below refers to its historical version; current painter is **0.9.4** as above.

# BIO-HUNTER — Ratpack v0.9.3 / Creature Anatomy & Animation Polish

**Scope and compatibility:** Independent, offline-only Ratpack monster package based on v0.9.2. Changes: `RatpackArt.js`, Gallery/QA and documentation only. Original `RatpackCore.js`, `RatpackConfig.js` and `RatpackBot.js` are **byte-identical** to v0.9.2. No game-host files, AI weights, HP, damage, collision, times, abilities or undying logic changed.

`RatpackConfig.version` remains `0.9.0` (gameplay data), while `RatpackArt.styleVersion` is now `0.9.3` (visual renderer). Every existing public Core and Art API name is preserved. UMD/IIFE globals, no build step. No network, fonts, DOM or RNG in painter.

## v0.9.3 feature matrix

| New graphical layer | Normal · หนูเขี้ยวหิน | Toxin · หนูต่อมพิษ | Zombie · หนูซากคืนชีพ |
|---|---|---|---|
| Shoulder / pelvis / neck anatomy | Strong chest and shoulder-blade ridges | Weighted sac-bearing torso with fluid wobble | Visible, irregular ribs and loose neck |
| Four articulated legs | Forward-braced paws, grounded wrists | Uneven hind support and knee bend | Rear drag, asymmetric splay |
| Threat silhouette | Fur rises along ridge, forward forelegs, snarling jaw | Less forward weight, sac-supported threat stance | Split jaw and crooked neck |
| Stagger | Shoulder roll and defensive splay | Heavy body fold and imbalanced feet | Delayed neck drop and unstable hips |
| Collapse | Low torso and supported skull, splayed paws | Compressed frame with protruding toxic sacs | Asymmetric dislocated-looking grounded pose |

All variants still draw at original world scale and direction. High/Low rendering modes remain. `downed`, `dead` and `captured` from Core automatically affect collapse; no host integration needed for those states. Other expressive preview states use an **optional, art-only visual hint** and are not generated by Core automatically.

## New additive, read-only helper

`RatpackArt.inspectAnatomy(entity, variant)` returns a deterministic, bounded cosmetic descriptor, including `threat`, `stagger`, `collapse`, `bodySquash`, `legSplay`, `frontBrace`, `scapulaLeft`, `scapulaRight`, `neckFlex`, `headDrop` and `rearDrag`. Neither this helper nor `draw()` mutates the supplied snapshot.

For custom visual reactions **only**, host may optionally add `visualState: 'threat'|'stagger'|'collapse'` and `visualProgress: 0..1` to the entity object of a presentation snapshot before calling `draw(ctx, snapshot)`. This is optional and has no gameplay effect: it **does not trigger attacks**, apply stuns, add hitboxes, change revivals, or alter player health. Default runtime can be used unchanged.

```html
<script src="RatpackConfig.js"></script>
<script src="RatpackCore.js"></script>
<script src="RatpackArt.js"></script>
```

```js
const monster = RatpackCore.createInstance({ variant: 'zombie', seed: 17 });
const frame = monster.step(1/60, world);
RatpackArt.draw(ctx, frame, { quality: 'high' });
// Optional diagnostics only:
const visual = RatpackArt.inspectAnatomy(frame.entities[0], frame.variant);
```

## Open gallery and lab

- Open `art-gallery.html` after extracting the complete ZIP. Gallery compares **28** preview canvases: identity, idle, gait, wounded gait, **threat**, **stagger**, **collapse**, attacks, and quest icons. Click Pause to freeze the exact animation frame.
- Open `lab.html` for the same original battle sandbox and original attacks. No Art-only visual hint affects gameplay.
- `ART_SHOWCASE.png` is a screenshot for review; it is **not loaded at runtime**.
- `node run-tests.cjs` runs all regression tests and writes `test-results.json`.

## v0.9.3 measured QA

| Test performed | Real result |
|---|---|
| Node.js baseline + 7 new anatomical suites | **94/94 PASS** |
| Chromium Canvas2D baseline + new suites | **94/94 PASS** |
| Snapshots are not changed by helper/painter | PASS |
| Visual intent cannot override Core tele/act/recover pose | PASS |
| Downed/dead/captured collapse | PASS (9 cases) |
| Cosmetic anatomy remains finite/replayable | PASS (336 samples) |
| Gallery has 28 canvases and distinct states | PASS |
| Pause freezes canvas pixel contents | PASS |
| Draw performance (isolated only) | ~0.573ms/frame across 300 frames, measured in headless Chromium |
| Main Bio-Hunter integration | **NOT TESTED** |
| Mobile device full-game FPS | **NOT TESTED** |
| Direct `file://` loading | **NOT VERIFIED** (administrative browser policy blocked local file access in this environment) |

The Chromium tests used inlined **identical local JS file contents** via Playwright set_content to render native Canvas2D. They did not verify direct `file://` or PWA install conditions. Test suite pass totals include all previous 87 categories, not 94 independent new feature tests. The 0.573 ms value measures Art.draw only and **must not** be presented as game FPS.

### Technical constraints retained

- Strict deterministic Core RNG and second-based dt; no animation timer `Date.now()` or direct random in painter.
- Core still returns runtime-owned attack hitboxes; Art uses immutable snapshot state only.
- 960×600 circular arena (480,312,r=268), host-supplied obstacles and player object.
- All original 18 attack IDs, three variants, independent pack HP, undying Zombie / soul sealing and Core-derived hit zones (`horn`, `flank`, `hind`) are untouched.
- PNG preview is a deliverable file, not runtime texture; runtime art JS remains below the ~1.5MB budget.

---

# Archive: Complete v0.9.2 Integration Reference

The following section is included verbatim to preserve the complete API, ability tables, item/lore data and earlier handoff history. For the current Art renderer version, new anatomy behavior and verified QA, use the v0.9.3 section above.

# BIO-HUNTER — Ratpack v0.9.2 / Distinct Species Motion

**Scope:** Art-only update from Ratpack v0.9.1. No edits to game host, combat AI, attacks, hitboxes, movement speeds, HP, damage, Zombie undying, or configuration. `RatpackCore.js`, `RatpackConfig.js`, `RatpackBot.js` are byte-identical to v0.9.1. The unchanged gameplay config version remains `0.9.0`; the painter's `styleVersion` is `0.9.2`.

## What's new

| Variant | Idle and locomotion | Wounded feedback | Combat readability |
|---|---|---|---|
| **Normal · หนูเขี้ยวหิน** | Alert head checks, pricked asymmetrical ears, short quick forepaw steps, shoulder bracing | Shortens rear leg stroke; still appears controlled | During telegraph/attack the authored Core pose takes precedence |
| **Toxin · หนูต่อมพิษ** | Swollen body sways off-balance, short dragged rear step, pulsating toxin glands, intermittent spasms | Injured hind leg has less reach; irregular torso lean | Cosmetic gland pulse and gait cease displacing head/limbs during active attack |
| **Zombie · หนูซากคืนชีพ** | Stiff uneven gait, one rear limb trailing, broken neck twitches, slackened jaw, asymmetrical ears | Dragging hind foot shortens further if hind wound is marked | No cosmetic locomotion when downed/dead/captured; reanimation is still Core-governed |

An additive **read-only** `RatpackArt.inspectMotion(entity, variant)` helper is provided for debugging/tests. The host does **not need** to call this; the existing `RatpackArt.draw(ctx, snapshot, options)` API is unchanged. This helper only computes numerical cosmetic offsets from `entity.animT`, `entity.visualSpeed`, `entity.mode`, `entity.attack`, `entity.broken` and `entity.evolution`.

The cosmetic shifts are bounded to small fractions of the actor's base radius (`r`). On `tele`, `act`, `recover`, burrow, feint, `downed`, `dead`, or `captured`, leg/head/torso gait shifts are zero, so impact poses and Core's attack hitboxes stay aligned. Rendering uses no random generator, DOM, clocks or external assets.

## View in 2 minutes

1. Extract all ZIP files to one directory.
2. Open `art-gallery.html` in a supported local browser. It now includes rows for **Living Idle**, **Species Gait**, **Wounded Gait**, combat stages and 128x128 quest icons. Click **Pause** to compare frozen frames.
3. Open `lab.html` to interact with the encounter, force the original 18 attack IDs and inspect Core-provided actual hitboxes.
4. `ART_SHOWCASE.png` is a captured gallery screenshot for review, **not** an image loaded at runtime.

## Stable integration — zero host edits

```html
<script src="RatpackConfig.js"></script>
<script src="RatpackCore.js"></script>
<script src="RatpackArt.js"></script>
```

```js
const rat = RatpackCore.createInstance({ variant: 'zombie', seed: 104 });
const frame = rat.step(1 / 60, world);   // host supplies world + owns player HP
RatpackArt.draw(ctx, frame, { quality: 'high' });
// Optional debug only:
const gait = RatpackArt.inspectMotion(frame.entities[0], frame.variant);
```

No imports/exports, npm, framework, build step, external imagery or font files. Art remains procedural Canvas2D. Host still owns damage to the player, statuses, Parry, and arena validation; this update contains no host source code.

## QA run — actual results, not predictions

| Check | Status |
|---|---|
| Node.js `node run-tests.cjs` | **87 / 87 PASS** (81 inherited + 6 new species-motion categories) |
| Native Chromium Canvas2D regression via Playwright `set_content` | **87 / 87 PASS** |
| Distinct Normal / Toxin / Zombie motion profiles | PASS |
| Gait is not applied over Core-owned telegraph / attack / recovery / burrow | PASS |
| Injured hind leg shortens step without changing gameplay | PASS |
| Motion helper deterministic, pure, no nonfinite transforms | PASS (225 numerical profiles checked) |
| Corpse states: no phantom walking | PASS |
| Gallery: 19 working canvases, all 3 gait previews animate, pause freezes pixels | PASS |
| 3 individual quest icons | PASS |
| Three-rat painter, 480 isolated calls in headless Chromium | ~291.8 ms total (~0.608 ms/draw); **not integrated game FPS** |
| Live Bio-Hunter host / Android FPS / PWA offline cache loading | **NOT TESTED** |

Chromium tests executed inside a real Chromium engine and real Canvas2D via `page.set_content` with the unchanged local script contents inlined, because direct `file://` and local navigation was not verified. This is **not** validation of the user's device, game integration, actual mobile FPS, or a real player win rate. Test details are in `test-results.json` and `browser-art-qa.json`.

## Visual safety and compatibility

- Neither `RatpackConfig.js` nor `RatpackCore.js` is edited; gameplay hitbox/hurtbox coordinates/timings and 18 attack definitions remain exactly unchanged.
- All three `horn`, `flank`, and `hind` parts, injection points, and Zombie sealing logic are inherited unchanged.
- The gallery creates synthetic **visual-only** `visualSpeed`/hind injury samples; they do not correspond to real damage calls or change balancing.
- HUD / UI / actual scene drawing remains the host's responsibility. The image gallery is optional tooling.

---

## Historical handoff (v0.9.1 and earlier)

# BIO-HUNTER — Ratpack v0.9.1 / LIVING CREATURE ART

**Type:** Art-only polish update based on Ratpack v0.9.0, preserving the original independent UMD/IIFE monster package and all gameplay behavior.

## What changed in this update

- Secondary motion from `entities[].animT` and `pose`: slow breathing, twitching ears, whisker movement, idle tail movement, nose sniffing, infrequent blinking; dampened while attacking and disabled while downed/reanimating/dead/captured. No `Date.now`, `Math.random`, DOM or timers inside `RatpackArt.js`.
- Normal: amber dorsal bristles and nape highlights; Toxin: pulsing vein detail and toxin filaments; Zombie: ragged rib/sinew patterns, asymmetric eye scar linked to `evolution.stage`.
- Combat hitbox warning always remains Core-authoritative. Cosmetic motion does not change collision/hurtbox anchors, attack pose, telegraph geometry or damage calculation.
- Gallery: an interactive 3-variant living-idle strip with Play/Pause (viewer UI only). Existing combat gallery/quest portrait/lab functions retained.

## Stable integration

```html
<script src="RatpackConfig.js"></script>
<script src="RatpackCore.js"></script>
<script src="RatpackArt.js"></script>
```

```js
const rat = RatpackCore.createInstance({variant:'toxin',seed:104});
const frame = rat.step(1/60,world); // world supplied by host
RatpackArt.draw(ctx,frame,{quality:'high'}); // read-only painter
```

All existing `createInstance`, `step`, `beginAttack`, `interrupt`, `snapshot`, `hurtboxes`, `sweptContact`, and status APIs retained. `RatpackArt.styleVersion` = `0.9.1`, while **`RatpackConfig.version` remains `0.9.0`** to avoid changing unchanged gameplay data. `RatpackCore.js`, `RatpackConfig.js` and `RatpackBot.js` hashes are byte-identical to v0.9.

## Real QA summary

| Scenario | Actual result |
|---|---|
| Node (`node run-tests.cjs`) | **81/81 PASS** |
| Chromium 144 JS regression with native Canvas2D | **81/81 PASS** |
| Deterministic art trace, same snapshot | PASS |
| Different `animT` creates visible animation pixels | PASS |
| Pause keeps identical pixels | PASS |
| Three distinct quest icons | PASS |
| Zero snapshot mutation | PASS |
| Legacy 18 attacks/timing/interrupt/dodge tests | PASS within inherited suite |
| Visual modes: alive, tele, act, recover, downed, reanimating, captured | PASS on Canvas mock and browser |
| Isolated painter, 480 three-rat draws | ~344.9ms; **0.719ms/frame** in this Chromium instance |
| Live Bio-Hunter host integration | **NOT TESTED** |
| Real Android or iOS FPS | **NOT TESTED** |
| Opening from actual PWA offline cache | **NOT TESTED** |

**Review:** Open `art-gallery.html` in a regular browser with scripts in same folder; `lab.html` for Core-owned attacks and telegraphs. The screenshots are reference only; they are not loaded by the runtime.

---

# BIO-HUNTER — Ratpack v0.9.0 / Creature Art Polish

**Scope:** art-only visual refinement of Ratpack v0.8. Core AI, damage, HP, 18 attack definitions (14 available in an encounter), Zombie undying behavior, current poses and hitbox timing **have not been altered**. Two development utilities are included: `art-gallery.html` and a High/Low detail switch in the Lab. No host-code changes.

## Art highlights

- **Rat anatomy:** pointed muzzle, brow ridges, expressive eyes, independently articulated ears and four clawed paws; skin folds and whiskers.
- **Skin & coat:** layered Canvas gradients, intentional light/shadow planes, repeatable hand-authored fur lines, dorsal tufts and segmented tail rings.
- **Normal:** chestnut coat, warm dorsal markings, amber armor-like spines.
- **Toxin:** translucent green toxin reservoirs + veins across the back, pale eyes and distinct muted-green coat.
- **Zombie:** exposed rib plates and flesh injuries, infected wounds and eyes with sickly glow. Evolution stages 1–4 add marks progressively, using only the existing `snapshot.entities[].evolution`.
- **Combat legibility:** visual head/teeth accent in bite pulse, tail-tip tracking from Core pose, existing telegraphs and burrow state honored. No new unsafe hitbox or unsignaled damage.
- **Quest icons:** 3 newly composed, variant-specific 128×128 procedural portraits with separate emblems. No external assets.

## Files & handoff

- `RatpackConfig.js` (v0.9 metadata), `RatpackCore.js` (v0.8 logic retained), `RatpackArt.js` (new v0.9 painter), `RatpackBot.js` (unchanged), `tests.js` and `lab.html`.
- `art-gallery.html` and `ART_SHOWCASE.png`: visual review and quick comparison, not used by the actual game runtime.
- `ART_STYLE_GUIDE.md`: instructions for art integration and distinguishing details of each variant.
- `browser-art-qa.json`, `test-results.json`: separately recorded actual browser and Node tests.
- Host script order and all public APIs remain the same: Config → Core → Art. The added draw option is optional:

```js
RatpackArt.draw(ctx, instance.snapshot()); // Default enhanced visuals
RatpackArt.draw(ctx, instance.snapshot(), {quality:'low'}); // Lighter painter
RatpackArt.drawQuestIcon(iconCtx, 'zombie', 128); // New quest portrait
```

`draw()` only consumes the provided state; the host remains responsible for player damage, statuses, Parry and arena interaction. Existing hitbox/hurtbox API is unchanged.

## Actual verification

| Test | Result |
|---|---|
| Original v0.8 Node regression | 73/73 PASS |
| Added art-specific Node test categories | 4/4 PASS |
| **Total Node JS test categories** | **77/77 PASS** |
| **Chromium 144 / Canvas2D regression** | **77/77 PASS**, scripts loaded inline by QA harness (see below) |
| Three distinct variant quest icons | PASS, pixel images differ |
| Art snapshot immutability across variants/attacks | PASS |
| Canvas coordinates finite (no NaN/Infinity) | PASS |
| Optional high/low detail mode has no gameplay impact | PASS |
| Isolated art renderer timing | 480 frames / 319.6ms (~0.666ms per three-rat draw); indicative only |
| Bot baseline after art-only changes | 20/30 wins, 10/30 losses, identical to previous version (simulated host) |
| Direct file navigation in headless Chrome on this system | BLOCKED_BY_ADMINISTRATOR; QA used `page.set_content` with locally inlined scripts instead |
| Integrated into live Bio-Hunter host / real mobile FPS | NOT TESTED |

**No blanket claim of 60 FPS**: drawing-only benchmark is not the integrated game. No real player win-rate or mobile performance conclusion is claimed.

### How to visually review

Extract ZIP. Open **`art-gallery.html`** to compare all 3 variants in enlarged top-down poses and quest icons. Open **`lab.html`** to watch the rats in the arena; toggle `ภาพ: High/Low` to compare draw detail; use `Speed: 0.25×` and manual `+1 frame` to examine bite and tail frames with optional actual hitbox overlay.

---

# Historical API, content and QA notes (v0.8 and earlier)

# BIO-HUNTER — Ratpack v0.8 / ARTICULATED COMBAT MOTION

**Deliverable:** independent HTML5 Canvas monster pack, JS IIFE, offline, no npm, no host edits. Upgrade from v0.7. Keep `RatpackConfig`, `RatpackCore`, `RatpackArt` (optional `RatpackBot`), all public instance methods, all 18 attack IDs and all three variants. Alpha + 2 independent-HP minions unchanged. **No new attacks or rebalance.**

## What changed from v0.7

- **Articulated pose:** Core now calculates `entities[].pose` from animation clock, attack ID, the *exact* active/tele/recover phase and normalized attack progress. The pose is a read-only data object consumed by `RatpackArt.draw(ctx, snapshot)`.
- **Bites:** independently yawing jaw/head, two fang edges, jaw-opening pulse for R01, M01, R04, R06, R09 and R11; inter-pulse wind-down instead of a static head with a decorative teeth overlay. R05 flanking bite follows its attack heading.
- **Tail:** R02 / N08 / N12 draw the tail tip at `tail.reach` along the same strike angle used by the active Core capsule. The rendering and capsule sample ONE shared angle computation in Core, including direction changes in multi-hit motions.
- **Legs + chest:** independently articulated front/rear paws, forward push on bites, bracing during telegraph, recovery settling and procedural body squash/stretch. Walking gait derives from **actual substep displacement** (`visualSpeed`), not from animation time alone; a stationary idle rat does not shuffle in place.
- **R10 underground:** remains unchanged in timing, collision, tell, movement, and damage. Pose still supports windup/bracing and emergence artwork from the existing burrow snapshot.
- **Debug lab:** added `+1 frame` manual stepping (pauses simulation) and 0.25× / 0.5× / 1× playback speeds; inspect `pose` jaw, pulse and sweep angle. The host doesn't need the lab.
- **Attack frame metadata:** each `frame.attackHitboxes[]` now has two optional numeric attributes `strikeAngleFrom`, `strikeAngleTo` (world radians), representing the attack capsule/pose sweep angle at the swept interval's *actual* start/end. Especially useful for checking fast `dt`, where the last hitbox interval can end before the snapshot's phase progress.

### Core-owned pose fields

```js
const mon = RatpackCore.createInstance({variant:'normal',seed:9123,config:{aiEnabled:false}});
mon.beginAttack('R09');
const f = mon.step(1/60, {
  player:{x:546,y:312,r:14,vx:0,vy:0},
  arena:{cx:480,cy:312,r:268},obstacles:[],tNow:0
});
const alpha = f.entities.find(e=>e.id==='alpha');
const p = alpha.pose;
// p.version === 1; p.mode: idle/tele/act/recover
// p.id; p.pulse (-1 if no current hit-pulse); p.pulseStrength: 0..1
// p.body {x,y,tilt,sx,sy}
// p.head {x,y,rotation,jaw}
// p.feet {frontLeft,frontRight,rearLeft,rearRight,reach}
// p.tail {angle,reach,striking,intensity}
// p.strike {angle,localAngle,reach,active,type}
// p.recovery, p.crouch, p.burrow, p.impact
// alpha.visualSpeed: measured actual travel px/s, visual descriptor only
RatpackArt.draw(ctx,f);  // Pure snapshot consumer. Does not modify f or mon.
// Hit candidate contact still comes ONLY from f.attackHitboxes / f.hits.
```

- **Frame precision:** Art uses `snapshot.entities[].pose`, not an Art-side elapsed clock, Date, or RNG. Core uses identical `motionPose()` strike angles for collision and painting. The active hitbox can have `pulse:0/1/2` etc.; damage remains determined by real swept collision within predefined `pulseWindows` and host-authoritative Parry/status logic.
- **Coordinate convention:** `pose.strike.angle` and the two new hitbox strike angles are absolute/world radians. `pose.strike.localAngle` and `pose.tail.angle` are relative to the rat's current facing, for the renderer's rotated local coordinate system.
- **Backward compatibility:** All public functions stay unchanged; `pose`, `visualSpeed` and swept-box angle fields are additive. Old custom host painters ignoring these fields continue to work. Any host that loads `RatpackArt.js` receives the pose art automatically after replacing Config, Core and Art together; do not mix v0.8 Art with an older Core if you expect articulated poses.

## Source / handoff

Load in exactly this order:

```html
<script src="RatpackConfig.js"></script>
<script src="RatpackCore.js"></script>
<script src="RatpackArt.js"></script>
<!-- optional --> <script src="RatpackBot.js"></script>
```

Stable public API (`createInstance({config,variant,seed})`, `instance.step(dt,world)`, `beginAttack(id,entityId?)`, `interrupt(t,entityId?)`, `snapshot()`, `getLastFrame()`, `applyDamage(id,amount,zone)`, `setStatus`, `setPose`, `setDisease`, `capture`, `hurtboxes(instance)`, `sweptContact`) unchanged. `world` schema and canvas 960×600 arena `(480,312,r=268)` unchanged. `frame.hits[]` is only a host candidate; Core **never subtracts player HP**.

### Test results — locally executed on Node.js

Command: `node run-tests.cjs`; output: `test-results.json`.

| QA item | Actual result |
|---|---|
| Full historical v0.7 suite | 66/66 PASS |
| New v0.8 pose/animation checks | 7/7 PASS |
| **Overall regression suite** | **73/73 PASS** |
| Original attack timing (18 IDs × 6 dt) | 108/108 passing checks |
| Original attack interrupts (all modes) | 198/198 passing checks |
| Original controlled dodge-bot tests | 432/432 dodges; **not** human player testing |
| New Core strike-angle / capsule synchronization | PASS for bite, multi-hit and tail capsule types, including dt .004/.016/.07/.12 |
| New visible jaw pulses & recovery separation | PASS |
| New locomotion visual gait vs actual movement | PASS |
| Pure Canvas draw with all variants / elites | PASS (test mock context, not real browser screenshot) |
| Same-seed frames including poses with dynamic world | PASS (480 byte-identical frames) |
| 30 isolated deterministic combat-bot scenarios | **20 victories, 10 defeats**, arena clear 8/15 victories, two rocks 12/15; *not* human difficulty |
| Chromium headless Lab rendering | **NOT VERIFIED**; attempted `chromium --headless --dump-dom file://.../lab.html?verify`, timed out after 16s, exit 124 |
| Full Bio-Hunter integration / physical phone perf | **NOT TESTED** |

**No artificial win-rate claim.** All bot results are from the included deterministic simulated-host harness, without player equipment or human inputs. No new attacks or damage/HP/revival parameters were added/changed; the art changes should not alter combat balance, but this is not a substitute for gameplay QA.

### Manually inspect

Extract ZIP and open `lab.html`, pick variant, toggle `AI: OFF`, select a boss attack, click Force. Use **Speed: 0.25×** or **+1 frame** to inspect head/jaw/front paws/tail, and enable `Hitbox` in the right panel. Key demonstrations: R02 tail sweep, R04 two jaw hits, R09 three jaw hits, N08/N12 tail sweep, R06/R11 Alpha/minion coordination, R10 emergence. The lab is developer tooling only and does not hook into or alter main Bio-Hunter.

### File sizes

All graphics are procedural JavaScript Canvas shapes with no external fonts, sprite downloads, third-party resources or build step. RatpackArt.js is under 18 KB uncompressed, comfortably below the 1.5 MB art budget.

---

# Historical handoff — v0.7 and earlier

# BIO-HUNTER — RATPACK v0.7 / UNDERGROUND COMBAT & ANIMATION SYNC

**T3 rat-pack boss · offline IIFE JavaScript only · no host source changes.**

`RatpackConfig.js` → `RatpackCore.js` → `RatpackArt.js` (optional: `RatpackBot.js`). Globals and all v0.6 public API signatures are preserved. Load by `<script>`; no npm, network, external art or build step. One Alpha and two minions with independent HP. All three variants (Normal, Toxin, Zombie) and all **18 attack definitions / 14 usable per encounter** are retained. No new attack IDs.

## v0.7 behavioral change — R10 burrow / มุดดินพุ่งเสย

R10 remains `tele=1.16 s`, `act=0.53 s`, `recover=1.15 s`, `baseDamage=32`, phase 3, parryable during the physically active surfacing hitbox; it is not an unblockable teleport. The `pulseWindows` for **R10 only** change from `[0.10,0.90]` to `[0.70,0.96]`, deliberately removing the underground damage window. Telegraph, act, recover durations and all other attack configurations are unchanged.

1. **Commit:** when Alpha begins R10, Core locks a deterministic straight route in its current facing direction. Intended distance is the player's **current** projected position at commitment, clamped to 48–164 px. No player future-position prediction or random safe lane. Each 3 px path check reserves the rat's full radius against stationary circular rocks and arena rim. `snapshot.entities[].burrow.landing` records this *already committed* point; `burrow.blocked` and `blockedBy` explain any shortening.
2. **Windup (`tele`, 1.16s):** the same marked tunnel lane **and end circle** remain visible throughout the entire tele. The player can move after commitment; the marked landing will not home onto them.
3. **Tunnel (`act progress 0..0.68`):** Alpha moves from route start toward landing, with no R10 attack hitbox; its `horn/flank/hind` hurtboxes are hidden during the submerged interval. It cannot penetrate a newly obstructing rock: movement stops and `burrow_route_blocked` fires. During the tunnel no player HP or status is modified.
4. **Emergence (`act progress 0.68..1.0`):** `burrow_emerge` fires once. The visible body expands back to full size and a circular hitbox grows around its **actual** position; physical hit candidates are emitted only in the configured pulse `0.70..0.96`. The player can sidestep the previously visible landing circle or use the existing parry rules. A rock between contact and monster still blocks hit reports.
5. **Recovery:** `1.15 s` committed opening after act. `interrupt()` in windup, tunnel, emergence, or recovery clears the attack and all associated movement/visual state immediately.

**Fairness and behavior:** default circle impact is actor radius plus 6 px (from previous R10 runtime); no damage is generated by dusty footprints or trail. Submerged `entities[].burrow.stage` is an art/hurtbox descriptor, *not* a new hidden invulnerability buff outside the tunnel. Core does not draw to Canvas and Art consumes immutable snapshots. If the host adds/moves rocks after a tell is committed, Core prevents crossing, even though the initially drawn destination may no longer be reachable; keep obstacles stable during the tele for best readability.

### New data, no breaking API changes

```js
const m = RatpackCore.createInstance({variant:'zombie',seed:20261016});
const frame = m.step(1/60,{player:{x:550,y:312,r:14,vx:0,vy:0},
  arena:{cx:480,cy:312,r:268},obstacles:[],tNow:0});
// For QA/host-forced attacks:
m.beginAttack('R10','alpha');
const s=m.snapshot();
// s.entities.find(e => e.id === 'alpha').burrow:
// null OR {stage,progress,emerged,start:{x,y},landing:{x,y},blocked,blockedBy}
// s.telegraphs[].geometry for R10: {type:'burrow',ax,ay,bx,by,width,landingRadius,blocked}
// frame.events may include burrow_emerge, burrow_route_blocked
// frame.attackHitboxes and frame.hits still originate ONLY from physical active-frame collision
RatpackArt.draw(ctx,s); // read-only painter; ctx belongs to the host
```

New `config` options: `burrowSurfacingFraction:0.68` (default surfacing threshold for movement) and `burrowPathSpacing:3` (route-search step in px). Keep the former at its default because the attack hitbox activation thresholds and Art stage split are fixed to 0.68 for compatibility; avoid treating it as an independent balance control. Ratpack collision radius remains `actor.r+6`.

## Changes to pack movement

The existing chase goal and Alpha/Minion tactical roles remain. Detouring around rocks now caches the obstacle index and clockwise/counter-clockwise preference on each actor. That prevents changing the preferred side every time a new steering point is calculated. The waypoint is still recomputed from the current geometry; no navigation planner predicts player hits or invents a safe zone during attacks. Three-rat / two-rock deterministic replay is covered by QA.

## v0.7 QA — ACTUAL local execution

**Node.js:** `node run-tests.cjs` → **66/66 PASS** (57 existing regression tests + 9 new tests). Results saved to `test-results.json`.

| Test | Observed result |
|---|---|
| 18 attack definitions × 6 dt values | **108/108 PASS** (including R10 unchanged phase timestamps) |
| Existing interrupts across attacks | **198/198 PASS** |
| Existing bot escape challenges | **432/432 dodges** in controlled simulation, *not* human ability |
| New R10 burrow timing/landing/obstruction/interrupt/art | **9/9 PASS** |
| Same-seed R10 deterministic frames | **155 identical frames** |
| Dt 0.004–0.12s burrow landing | **6/6 PASS** |
| Pack paths near two circular obstacles | **390 frames, deterministic** |
| Controlled bot fights (no real game integration) | **20/{b['total']} victories**, 10 defeats; arenas: clear 8/15, rocks 12/15 |
| Chromium headless `lab.html?verify` | **NOT VERIFIED** — attempted, timed out at 14s (`exit 124`) |
| Full Bio-Hunter integration, human playtest, performance on mobile | **NOT TESTED** |

| # | Added automated test | Result | Evidence |
|---:|---|---|---|
| 1 | v0.7 R10 telegraph commits a fixed safe landing, unaffected by player reposition | **PASS** | 24 unchanged landing tell frames despite target relocation |
| 2 | v0.7 R10 submerged movement has no attack hitboxes and no targetable body | **PASS** | 34 non-hitting underground frames, 18 emerging hitbox frames |
| 3 | v0.7 Burrow emergence uses locked landing and scores actual frame contact | **PASS** | one emergence event, one swept hit, 18 active frames |
| 4 | v0.7 Route respects rock/rim present at start and arrival never penetrates stone | **PASS** | locked route truncated, no damage behind rock or out-of-arena geometry |
| 5 | v0.7 Burrow dt invariance, 0.004..0.12 seconds | **PASS** | 6 timestep layouts, <=1.2 px endpoint variation |
| 6 | v0.7 Interrupt R10 in windup/submerged/emerging/recovery clears route and damage | **PASS** | 4 interruption checkpoints |
| 7 | v0.7 Same seed world and forced R10 produces byte-identical frames | **PASS** | 155 identical R10 full frames |
| 8 | v0.7 Canvas art only consumes burrow snapshot, never modifies logic state | **PASS** | snapshot pure, no DOM, no frame RNG |
| 9 | v0.7 Deterministic rock detour retains valid moving bodies in three-actor pack | **PASS** | 390 3-rat navigation frames |

### Delivery and host checklist

- All module names remain `RatpackConfig`, `RatpackCore`, `RatpackArt`, optional `RatpackBot`.
- Core never reduces player HP. Use `frame.hits[]` to decide applying hit/status effects and parry in the host. `frame.attackHitboxes[]` are physically active swept shapes, not danger forecasts.
- `R10` now exposes `burrow` as a new *optional* property of Alpha's snapshot, and `telegraphs[].geometry.type='burrow'` instead of a lane. Update any **custom host painter** that directly interprets R10 telegraphs; `RatpackArt.draw` handles this automatically.
- `undying`, `soul_seal`, Zombie evolution, grave guarding, minion HP and phases remain unchanged. The host must validate any seal action before calling `setStatus`.
- To reproduce: extract ZIP → `node run-tests.cjs`, `node run-bot-benchmark.cjs`; open `lab.html` locally to inspect visual animations manually.
- Notes below document v0.6 and prior versions for history. Read the v0.7 overrides above where prior R10 details differ.

---

# Historical handoff — v0.6 / UNDYING EVOLUTION & GRAVE GUARD

**T3 Monster Package** · JavaScript IIFE/UMD · no npm/build/import/export · runs offline. Compatible public API with v0.5; no host-game source modified.

## What shipped in v0.6

**Zombie evolution (no new attack IDs):** each successful resurrection increments `entities[].revival.count`. `entities[].evolution` exposes `enabled, stage, stageId, reviveCount`.

| Successful revives | Stage | Behavior / art | Damage / attack timing |
|---:|---|---|---|
| 0 | `latent` | default zombie | unchanged |
| 1 | `scarred` | additional visible scars | unchanged |
| 2 | `deceptive` | AI can show a **cyan fake R03 lunge warning** (`mode:'feint'`, `telegraphs[].type:'feint'`) before the *real* R03 red/orange warning; the fake interval is non-damaging | real R03 tele/act/recover remain 0.82/0.32/0.80 s |
| 3 | `coordinated` | pack-rally event; living mutated zombie biases Alpha toward R06/R11 coordinated attacks and a minion toward M02 while Alpha attacks | no hidden damage buff; normal original cooldown/timings |
| 4 and later | `apex` | stronger visible scar/glow and same capped coordinated behavior | **stage capped at 4**, no infinite stat escalation |

- Resurrections remain **unlimited** until host-confirmed `soul_seal` during `downed`/`reanimating`; timers 4.0s Alpha, 3.0s minion + 1.05s tele, revived HP 33% / 42% are unchanged.
- Fake lunge: only Zombie **Alpha** using AI, after revival #2; it is a **new non-attacking AI wind-up**, not an additional attack. Default `zombieFeintDuration:0.58` seconds, max once per `zombieFeintAttackSpacing:3` Alpha attacks. It is clearly cyan to distinguish from the committed attack telegraph. `beginAttack('R03')` bypasses this optional wind-up so scripted/QA forced attack timing is stable. All player hits still come exclusively from real active-frame hitboxes.
- Grave guard: when a living ally is near a downed/reanimating **unsealed** packmate and the player is within the configured distance, a single living defender receives tactical role `grave_guard` and goes to a position near the body. It can use **existing**, fully telegraphed R03/M02 attacks to pressure an approaching player. **Grave guards never automatically reject a host-validated seal** and do not make downed bodies immune to sealing. Guard assignment ends when sealed, out of range, or no defender alive.
- All three variants retain their original 18 shared/config IDs, **14 usable IDs in one encounter**, 3 hit zones, base HP, movement and damage. Normal/Toxin do not mutate unless host deliberately enables `undying` *and* opts in to non-Zombie evolution.
- Pure procedural art: scar tiers, stage4 rim, cyan feint meter/lane and a guard tether are calculated from `snapshot` only. No new files fetched and no external fonts/images.

### New configurable options (passed to `createInstance({config:{...}})`)

| Field | Default | Meaning |
|---|---:|---|
| `undyingEvolution` | `true` | Enable mutation stages for Zombie with `undying` |
| `evolveGrantedUndying` | `false` | Allow mutation of non-Zombie monsters explicitly granted `undying` |
| `graveGuard` | `true` | Enable corpse protection roles when `adaptivePack` is also on |
| `graveGuardRange` | `165` px | Player–corpse proximity to assign a guard |
| `graveGuardCooldownFactor` | `0.82` | Guard recovery-to-next-attack cooldown modifier, not attack telegraph/recover modifier |
| `zombieFeintDuration` | `0.58` s | Purely non-damaging fake tell before a full R03 |
| `zombieFeintAttackSpacing` | `3` | Minimum Alpha attack sequences between feints |
| `packEcho` | `true` | Enable attack-selection bias for living stage3+ Zombie |

`undyingEvolution:false` disables mutation/feint while keeping infinite revival. `graveGuard:false` disables the corpse guard, and `packEcho:false` disables the coordinated selection bias. `advancedAttacks:false` retains its v0.4 meaning; never alters the attack definitions or forced attack API.

### Host API and frame fields

```js
const monster = RatpackCore.createInstance({variant:'zombie',seed:20261016,config:{
  undyingEvolution:true,graveGuard:true,packEcho:true
}});
const frame = monster.step(1/60,{
  player:{x:555,y:312,r:14,vx:0,vy:0},
  arena:{cx:480,cy:312,r:268},
  obstacles:[{x:400,y:245,r:22}],tNow:0
});
RatpackArt.draw(ctx,frame); // visual only, snapshot unchanged
// frame.entities[].evolution: { enabled, stage, stageId, reviveCount }
// frame.entities[].feint: null OR {elapsed,duration,progress,followUp,angle}
// frame.telegraphs[].type === 'feint' means warning ONLY, zero damage.
// frame.coordination: {graveTargetId,graveDefenderId,packEchoActive,...existing fields}
// frame.events: mutation_stage_change, pack_rally, feint_start, attack_start, ...
// To seal: validate player location/line of sight/channel/completion in host first.
if (hostVerifiedSuccessfulSeal) monster.setStatus('minion1','soul_seal',true);
// Do NOT decide quest success from hp==0; use frame.encounterResolved.
```

Existing exports remain unchanged: `RatpackCore.createInstance`, `RatpackCore.hurtboxes(instance)`, `RatpackCore.sweptContact(...)`, `instance.step`, `beginAttack`, `interrupt`, `applyDamage`, `capture`, `setStatus`, `setDisease`, `setPose`, `snapshot`, `getLastFrame`, `hurtboxes`. Monster logic uses its seeded PRNG and receives seconds-based dt; **the host alone decides damage/status to players, parry, dodge, sealing and quest rewards**. No window/document/DOM in Core or Config, and no `Math.random()` calls in attack logic.

### Readability and fairness limits

- Blue/cyan `feint` is an **explicitly non-damaging signal**, never a real orange attack. The actual follow-up R03 retains its complete normal telegraph, so fake lane is not a way to bypass human reaction time.
- The guard has ordinary HP, hurtboxes and interruptible attacks. One protector at a time; it does not create additional units, spawn traps, or silently block seals.
- Mutations never scale up attack base damage, timing, movement speed, resurrection HP percentage or monster maximum HP. No stacking power growth after stage 4.
- Downed actors have no attack hitboxes, and coordinated revival only affects AI *choices* for living actors. No guessed/planned hit decisions: all `hits[]` from actual active-frame swept contacts.
- `step` with `dt` 0.004–0.12s was exercised by the original timing suite. Feint finish is sampled to the internal ≤0.008-second substep; real R03 timing is measured relative to its own `attack_start` event.

## v0.6 actual automated QA

**Node.js test runner:** `node run-tests.cjs` (57/57 PASS), includes all 47 original regression categories and 10 new v0.6 mutation/guard/feint tests.

| Measured check | Actual result |
|---|---|
| Regression categories | **57 / 57 PASS** |
| Existing 18 attack definitions × 6 dt values | **108 / 108 PASS** |
| Interrupt existing attacks at sampled stages | **198 / 198 PASS** |
| Original controlled dodge-bot cases | **432 / 432 escaped** (not human gameplay) |
| Revivals 1–7, stage max4 and consistent bounded HP | **PASS** |
| Mutation opt-outs and opt-in for normal status | **PASS** |
| Grave guard proximity, alpha defense, seal immediately clears role | **PASS** |
| Pack echo only when qualifying mutated actor is alive | **PASS** |
| AI fake-lunge, zero ghost hits, correct real attack tell | **PASS** |
| Interrupt during fake-lunge / deterministic replay | **PASS** |
| Stage4 procedural rendering purity | **PASS** |
| 30-run seeded gear-less bot pilot | **21 bot victories, 9 defeats, 0 timeouts** |
| Chromium headless lab (`file://` with `?verify=1`) | **NOT VERIFIED: timed out at 14 seconds, exit 124, no DOM result** |
| Integration with BIO-Hunter host | **NOT TESTED — host source deliberately untouched** |

Bot outcomes vary with an intentionally simplified simulated player controller; not a meaningful estimate of human win rate. See `test-results.json` and `bot-benchmark.json` for the raw output.

### New v0.6 test case ledger

| Test case | Result | Evidence |
|---|---|---|
| 1 | v0.6 Mutation evolves on revives 1/2/3/4 and stays capped at 4 indefinitely | **PASS** | revivals 1–7 stages 1,2,3,4,4,4,4; 4 mutations; 5 rally events; HP bounded |
| 2 | v0.6 Mutation remains optional and undying works on other variants | **PASS** | undyingEvolution:false keeps revives, normal opt-in is explicit |
| 3 | v0.6 Corpse guard forms near player and clears as soon as corpse sealed | **PASS** | defender alpha protects only while corpse unsealed; host seal unblocked |
| 4 | v0.6 Downed Alpha protected by living minion; no protector when all downed | **PASS** | living minion defends alpha until all downed, no invulnerable guard state |
| 5 | v0.6 Corpse protection is range-sensitive and never applies to Normal/Toxin | **PASS** | guard requires player proximity + unsealed undying corpse |
| 6 | v0.6 Echo unlocks at third resurrection, disables while actor downed | **PASS** | echo gated to living undead mutation stage >=3, no damage buff |
| 7 | v0.6 Feint is an attack-free cyan warning followed by original full R03 telegraph | **PASS** | 14 feint frames, no hits, full subsequent R03 telegraph |
| 8 | v0.6 Interrupt during feint cancels follow-up and does not leave hitboxes | **PASS** | interrupt cancels fake lunge, no stale geometry and no automatic R03 |
| 9 | v0.6 seeded mutation/guard/replay produces byte-identical snapshots | **PASS** | 320 identical guard/revival frames |
| 10 | v0.6 mutation snapshot/art are read-only including stage 4 and feint tell | **PASS** | pure procedural stage4 art, finite frame, host-owned player HP |

### v0.6 launch / integration checklist

1. Load `RatpackConfig.js` → `RatpackCore.js` → `RatpackArt.js` as classic `<script>` tags. No dependencies or global renames.
2. `step(dt,world)` receives the real player center/velocity/radius and current arena/rocks each frame; do **not** supply player HP to runtime.
3. Render `frame.telegraphs` including cyan `type:'feint'` separately from real attacks; render `frame.revivalTelegraphs` and optionally `frame.sealTargets` for UX.
4. Use `frame.hits` to resolve damage/Parry/i-frame in the host; render `frame.attackHitboxes` only as debug overlays.
5. Validate distance, LOS and action completion **in host** before `setStatus('soul_seal',true)`. If guard attacks successfully interrupt a player's seal action, host decides; the guard does not automatically block it.
6. Declare victory only from `snapshot().encounterResolved`. Test three sealed/captured bodies on all variants.
7. Run `node run-tests.cjs`, `node run-bot-benchmark.cjs`, then `lab.html` locally. Browser QA and real BIO-Hunter integration remain REQUIRED before production.

---

# Historical v0.5 handoff — retained for full move tables / lore / drops / gear / injury anchors

# BIO-HUNTER — RATPACK v0.5 / UNDYING ZOMBIE

**สถานะ:** แพ็กเกจมอนสเตอร์ T3 แบบ offline, JavaScript IIFE, ไม่แก้โค้ดโฮสต์

**ผลที่รันจริง:** Node regression **47/47 PASS**, benchmark บอท **22/30 ชนะ** และ **8/30 แพ้**. การทดสอบ Chromium headless **ไม่สำเร็จ (timeout หลัง 25 วินาที, ไม่มีผล DOM)**. ยังไม่ได้ทำ integration กับเกมหลักหรือ user-playtest. **ห้ามตีความผลบอทเป็นอัตราชนะผู้เล่นจริง**.

## การเปลี่ยนแปลงหลัก v0.5 (ต่อจาก v0.4)

- Zombie ทั้ง **Alpha และลูกฝูง** เริ่มด้วยสถานะ `undying:true` โดยอัตโนมัติ. เมื่อ HP=0 จะเข้า `downed`, ไม่ตายถาวร และไม่มี hitbox โจมตีหรือ AI ต่อสู้ขณะล้ม.
- หลังนอนนิ่ง: **Alpha 4.00 วินาที**, ลูกฝูง **3.00 วินาที**, เริ่มสถานะ `reanimating` พร้อม telegraph วงสีเขียว **1.05 วินาที** ก่อนฟื้น. รอบต่อไปใช้เวลาเท่าเดิม.
- ฟื้น HP **Alpha 33%**, ลูกฝูง **42%** ของ max HP. ฟื้นได้ **ไม่จำกัดครั้ง** ตามคำขอ; ไม่มี RNG ในเวลาฟื้น และไม่เพิ่มจำนวนตัวใหม่.
- ขณะล้มหรือกำลังฟื้น โฮสต์สามารถส่ง `instance.setStatus(entityId,'soul_seal',true)` เพื่อ **ผนึกถาวร**. ต้องให้โฮสต์ตรวจระยะ, line of sight, การใช้ไอเท็ม/เวลาร่าย/ความเสี่ยง และสิทธิ์การกดสำเร็จก่อนเรียก API. คำสั่ง API เป็นเครื่องหมายยืนยันการผนึก ไม่ใช่การทำท่าผนึกแทนผู้เล่น.
- `instance.interrupt(t,entityId)` ระหว่าง `reanimating` ส่งหนูกลับ `downed` และเริ่มนับถอยหลังใหม่ **2.25 วินาที**; หยุดการฟื้นชั่วคราว ไม่ใช่การฆ่าถาวร.
- สถานะถูกออกแบบเป็น **generic status**: โฮสต์สามารถใช้ `setStatus(entityId,'undying',true/false)` กับ Normal/Toxin ได้ตามกรณีพิเศษ. Zombie ปิดความสามารถทั้ง encounter ได้โดย `config.undyingZombie:false` สำหรับโหมด legacy.
- **การจบเควส:** ห้ามนับ `hp===0` เป็นชัยชนะเมื่อศัตรูยัง `downed/reanimating`. ใช้ `snapshot().encounterResolved` (true เฉพาะเมื่อทุกตัว `dead` หรือ `captured`). โฮสต์ควรสร้าง interaction สำหรับการผนึกแบบแยกจากการโจมตี.
- ไม่เปลี่ยน attack ID, timings, damage, three-zone mapping หรือ API เดิมทั้งหมด และ **ไม่เพิ่มท่าโจมตี**.

### Lifecycle

```text
Alive (HP > 0, undying)
   | lethal damage
   v
Downed [HP 0; Alpha 4.0 s / Minion 3.0 s]
   | timer elapsed
   v
Reanimating [visible 1.05 s green warning; sealable]
   | success                  | interrupt (e.g. Parry/Stagger)
   v                          v
Alive [HP restored]       Downed [2.25 s delay]
   | lethal again              |
   +------> repeats <----------+

At either Downed/Reanimating:
   Host confirms soul_seal ---> Permanently Dead
```

**ผลต่อเกม:** ผู้เล่นจะชนะ zombie encounter ได้ด้วยการผนึกครบทุกตัว จับตัวที่ยังมีชีวิต หรือจัดการตามกลไกที่โฮสต์กำหนดเอง. `soul_seal` เป็นเพียงสถานะในแพ็กเกจ — **โฮสต์ต้อง implement การกดใช้และตรวจการเข้าถึงจริง**. ไม่ควรนำ Zombie ไปเชื่อมโดยนับชัยชนะตาม HP อย่างเดียว เพราะอาจทำให้เควสจบผิดหรือไม่มีทางจบ.

## โครงสร้างไฟล์

| ไฟล์ | บทบาท |
|---|---|
| `RatpackConfig.js` | Defs ของ 18 attacks, variants, zones, generic statuses, revive timings |
| `RatpackCore.js` | Deterministic combat/AI/collision/lifecycle + status API; **ไม่อ้าง DOM** และไม่หัก HP ผู้เล่น |
| `RatpackArt.js` | Procedural canvas (snapshot-only): normal/tele/flash/phase3/downed/reanimating/dead/icons |
| `RatpackBot.js` | Optional simulated host for QA; เลือกเป้าหมาย/โจมตี/หลบ/ร่าย seal; **ไม่ใช่เกมหลัก** |
| `lab.html` | สนามสาธิตออฟไลน์; เลือก zombie, กดตีให้ล้ม, ดูเวลาฟื้น, กดผนึกซาก |
| `tests.js`, `run-tests.cjs` | Regression + generic undying/seal/revival repeat/interrupt/determinism |
| `run-bot-benchmark.cjs` | จำลอง 30 seeded encounters + เก็บผลลง JSON |
| `test-results.json`, `bot-benchmark.json` | Log ผลทดสอบที่รันจริง |
| `CHANGELOG.md`, `START_HERE.txt`, `HANDOFF.md` | เอกสารส่งต่อและการเปลี่ยนแปลง |

**Script load order (no npm/build/import/export):**

```html
<script src="RatpackConfig.js"></script>
<script src="RatpackCore.js"></script>
<script src="RatpackArt.js"></script>
```

## API คงเดิม + ส่วนเพิ่ม

```js
const enemy = RatpackCore.createInstance({
  variant:'zombie',
  seed:20261016,
  config:{
    aiEnabled:true,
    undyingZombie:true,
    reviveDownTimeAlpha:4.0, reviveDownTimeMinion:3.0,
    reviveWindup:1.05,
    reviveHpFractionAlpha:.33, reviveHpFractionMinion:.42,
    reviveInterruptDelay:2.25
  }
});
const world = {
  player:{x:553,y:312,r:14,vx:0,vy:0},
  arena:{cx:480,cy:312,r:268},
  obstacles:[{x:400,y:245,r:22}], tNow:0
};
const frame = enemy.step(1/60,world);
// Original API: enemy.beginAttack('Z12'), enemy.interrupt(tNow,'alpha'),
// enemy.applyDamage('minion1',72,'flank'), enemy.capture('alpha'),
// enemy.snapshot(), enemy.getLastFrame(), enemy.setDisease(...), enemy.setPose(...)
// Original module API: RatpackCore.hurtboxes(enemy), RatpackCore.sweptContact(...)
// Example host-side validated seal action (check range, line-of-sight, resource and timing FIRST):
const target = frame.sealTargets.find(t => t.entityId === 'minion1');
if (target && hostHasConfirmedSeal) enemy.setStatus('minion1','soul_seal',true);
// Reusable status for other rats: enemy.setStatus('alpha','undying',true);
// Legacy zombie death: createInstance({variant:'zombie',config:{undyingZombie:false},seed:1})
RatpackArt.draw(canvasContext,frame); // render only, no state mutation
```

### Snapshot/step contract

- เดิมครบ: `position`, `mode`, `attack`, `entities[]`, `hurtboxes[]` (horn/flank/hind), `injectionPoints[]`, `telegraphs[]`, `attackHitboxes[]`, `hits[]`, `events[]`, `coordination`, `phase`, `arena`, `obstacles`, `time`.
- เพิ่ม: `entities[].statuses` เช่น `{undying:true,soul_seal:false}`, `entities[].revival={count,stage,remaining,duration,progress}`.
- เพิ่ม `revivalTelegraphs[]` เป็นวงบอกเวลาลุก (x,y,r,remaining,progress) สำหรับโฮสต์วาด; เพิ่ม `sealTargets[]` พิกัดใกล้หัวที่ผู้เล่นควรทำปฏิสัมพันธ์; เพิ่ม `encounterResolved`.
- เพิ่ม Event: `undying_downed`, `revive_telegraph`, `resurrected`, `revive_interrupted`, `permanent_death`. Event จาก `applyDamage`, `setStatus`, `interrupt` คิวออกมาใน `step` ถัดไป; เวลาอ้างนาฬิกาภายใน runtime.
- `applyDamage` คืน `{dead,downed,willRevive,hp,...}`. ขณะ downed/reanimating **การโจมตีทางกายภาพทำดาเมจไม่ได้**; จัดการด้วย `soul_seal` เท่านั้น.
- `setStatus` คืน boolean: `true` เมื่อยืนยันแล้ว. `soul_seal` ใช้ได้เฉพาะตอน downed หรือ reanimating, ไม่มีสถานะผนึกตั้งแต่ยังมีชีวิต. `undying=false` ระหว่างล้มทำให้ตายถาวร ใช้สำหรับกลไกพิเศษของโฮสต์เท่านั้น.
- `interrupt` กับท่าโจมตีเดิมยังกลับ idle ตามเดิม; เฉพาะระหว่าง revival telegraph เปลี่ยนกลับ downed. `capture` ใช้กับศัตรูมีชีวิต และเป็นการจบถาวรตาม API เดิม.
- โฮสต์ตัดสิน collision ฝั่งดาบผู้เล่น, Parry, i-frames, เกราะ, resource, การยิงยาฉีด, และการลด HP ผู้เล่น. Runtime ไม่แก้ player HP และไม่ใช้ `Math.random()`.

## ตารางท่าโจมตีทั้งหมด (หน่วย: วินาที)

| ID | ท่า | Tele | Act | Recover / Opening | DMG ต่อโดน | Hits | Min Hit Gap | Parry | เริ่มเฟส |
|---|---|---:|---:|---:|---:|---:|---:|---|---:|
| `R01` | กัดฉับ | 0.50 | 0.18 | 0.42 | 13 | 1 | — | ได้ | 1 |
| `R02` | กวาดหาง | 0.64 | 0.30 | 0.52 | 16 | 1 | — | ได้ | 1 |
| `R03` | พุ่งทะลวง | 0.82 | 0.32 | 0.80 | 24 | 1 | — | ได้ | 1 |
| `R04` | กระโจนคู่ | 0.65 | 0.55 | 0.68 | 15 | 2 | 0.26 | ได้ | 1 |
| `R05` | วิ่งอ้อมกัด | 0.95 | 0.50 | 0.72 | 18 | 1 | — | ได้ | 2 |
| `R06` | ฝูงรุมประสาน | 1.05 | 0.70 | 0.92 | 15 | 2 | 0.33 | ได้ | 2 |
| `R07` | คลื่นโพรงถล่ม | 1.10 | 0.82 | 1.10 | 29 | 1 | — | ไม่ได้ | 3 |
| `R09` | กรามฉีกสามจังหวะ | 0.74 | 0.96 | 0.92 | 13 | 3 | 0.25 | ได้ | 2 |
| `R10` | มุดดินพุ่งเสย | 1.16 | 0.53 | 1.15 | 32 | 1 | — | ได้ | 3 |
| `R11` | ปิดทางวงล้อม | 1.18 | 0.96 | 1.18 | 21 | 2 | 0.39 | ได้ | 3 |
| `N08` | หางกังหัน | 0.85 | 0.75 | 0.85 | 14 | 2 | 0.35 | ได้ | 2 |
| `T08` | พ่นกรวยพิษ | 0.90 | 0.95 | 0.80 | 12 | 2 | 0.45 | ไม่ได้ | 2 |
| `Z08` | คำรามเน่า | 0.95 | 0.75 | 0.92 | 20 | 1 | — | ไม่ได้ | 2 |
| `N12` | พายุหางคม | 1.10 | 1.13 | 1.22 | 12 | 3 | 0.32 | ได้ | 3 |
| `T12` | ระเบิดฝุ่นพิษ | 1.22 | 1.00 | 1.18 | 22 | 1 | — | ไม่ได้ | 3 |
| `Z12` | ทุบพื้นซาก | 1.25 | 0.88 | 1.26 | 35 | 1 | — | ไม่ได้ | 3 |
| `M01` | กระโจนกัด | 0.50 | 0.16 | 0.65 | 10 | 1 | — | ได้ | 1 |
| `M02` | พุ่งตัดหน้า | 0.75 | 0.28 | 0.90 | 12 | 1 | — | ได้ | 1 |

`N08`,`N12` เฉพาะ normal; `T08`,`T12` เฉพาะ toxin; `Z08`,`Z12` เฉพาะ zombie. `M01`,`M02` เฉพาะลูกฝูง. 18 รหัสทั่วทั้งแพ็กเกจ = 14 รหัสที่เป็นไปได้ในหนึ่ง encounter.

**Telegraph geometry (v0.6 historical)**: R10=`lane`, R09/R11=`cone`, N12=`arc`, T12/Z12=`circle`. ลำดับเวลาของทุกท่ามาจาก config เท่านั้น. Multi-hit ออกตาม `pulseWindows` และมี gap/registry จำกัดซ้ำ. รูปวาด telegraph เป็น UI เตือน ไม่ใช่การฟันธงว่าโดนผู้เล่น. จุดกำเนิดคลื่นพื้นที่จะนิ่งระหว่างท่า tele/act (ไม่ไล่ตามตำแหน่งในอนาคต).



## สรีระ สมดุล และจุดฉีดยา

| Variant / ชื่อไทย | Alpha HP | ลูกฝูง HP ต่อตัว | เดิน Alpha px/s | หมุน rad/s | Alpha r | Minion r |
|---|---:|---:|---:|---:|---:|---:|
| Normal · หนูเขี้ยวหิน | 1,480 | 310 | 100 | 3.6 | 29 | 22 |
| Toxin · หนูต่อมพิษ | 1,550 | 330 | 94 | 3.2 | 29 | 22 |
| Zombie · หนูซากคืนชีพ | 1,700 | 360 | 82 | 2.8 | 29 | 22 |

- `horn`: หัว/โคนหัว จุดคริสตัลอักเสบ — `anchor {x:0.63,y:0}`, hurtbox `x:0.68,y:0,r:0.54` (คูณ r ตัวหนู)
- `flank`: ลำตัวสีข้าง จุดแผลติดเชื้อ — `anchor {x:-0.07,y:0.62}`, hurtbox `x:-0.05,y:0,r:0.75`
- `hind`: สะโพก/ขาหลัง จุดข้อขาอักเสบ — `anchor {x:-0.70,y:-0.24}`, hurtbox `x:-0.73,y:0,r:0.54`

จุดยึดหมุนตามทิศตัวหนู. ระบบสุ่มโรคและการฉีดยาเป็นของโฮสต์; `setDisease` เก็บ annotation และคืนข้อมูลจุดสำหรับโฮสต์เท่านั้น. HP ของ Alpha และลูกฝูงแยกเด็ดขาด.



## ผลการทดสอบจริง

| หมวดหลัก | ผล |
|---|---|
| Node regression tests | **47/47 PASS** |
| Attack phase timings (18 attack IDs × 6 dt) | **108/108 PASS** |
| Interrupt tele/act/recover | **198/198 PASS** |
| Dodge bot (controlled conditions) | **432/432 dodge successes**; ไม่ใช่มนุษย์ |
| Zombie six consecutive resurrections | **PASS**; ไม่จำกัดรอบ (tested 6 cycles) |
| Revival alpha timing dt=0.004,0.008,0.016,0.033,0.07,0.12 | **PASS**; Down 4.000s, rise 1.050s |
| Sealing downed/reanimating / no seal while alive | **PASS** |
| Interrupt during resurrection and no ghost hits | **PASS** |
| Normal gets reusable `undying` / flag off | **PASS** |
| Deterministic resurrection replay | **175 identical frames PASS** |
| Victory flag while all three temporarily HP=0 | **PASS**; still false until permanent resolution |
| Bot pilot (30 bouts) | **22 victories, 8 defeats**; ไม่ใช่ human win-rate |
| Chromium headless browser | **UNVERIFIED**; timeout 25s, ไม่มี DOM result |
| Integration เข้า BIO-Hunter host | **UNVERIFIED**; ไม่มี host source ในแพ็กเกจ |

### Regression รายการละเอียดจาก `test-results.json`

| # | ชุดทดสอบ | ผล | หลักฐาน |
|---:|---|---|---|
| 1 | All 18 attacks: exact phase transitions at six dt values | **PASS** | 108 attack-dt runs, 18 IDs × 6 dt |
| 2 | Interrupt every attack in tele/act/recover | **PASS** | 198 interruption points |
| 3 | Independent minion HP, phases 66% / 33%, part zones and disease anchors | **PASS** | HP separate, 66/33 thresholds, horn/flank/hind |
| 4 | Repeatability: same seed + same input -> byte-identical frame sequences | **PASS** | 240 identical frames |
| 5 | Arena body / active hitboxes remain contained & obstacles block hits | **PASS** | 260 constrained shapes, rock blocked 0 vs 1 clear hits |
| 6 | True swept contact catches fast crossing between samples | **PASS** | 110px displacement caught |
| 7 | Pack assist activates only with living minions | **PASS** | independent M02 helper + correctly disabled with no helpers |
| 8 | Dodge bot: >=90% actual hitbox avoidance for every attack | **PASS** | 432 simulated attacks; 432 dodged; {"R01":"24/24","R02":"24/24","R03":"24/24","R04":"24/24","R05":"24/24","R06":"24/24","R07":"24/24","N08":"24/24","T08":"24/24","Z08":"24/24","R09":"24/24","R10":"24/24","R11":"24/24","N12":"24/24","T12":"24/24","Z12":"24/24","M01":"24/24","M02":"24/24"} |
| 9 | Stationary in-range targets can be hit by all 18 attacks; hit counts and minimum gaps | **PASS** | 27 physically registered hits, all 18 attacks had positive hit test |
| 10 | Art-data budget / no direct randomness and no player health mutation | **PASS** | Art API exposed; host owns HP |
| 11 | Obstacle navigation: Alpha rounds the rock instead of staying stuck | **PASS** | Alpha x=529.9 vs no steering x=358.0 |
| 12 | Dash stops once at blocking rock and never tunnels through | **PASS** | 1 stop event, zero through-rock hits |
| 13 | R06 assist relationship and alpha interrupt cascades cleanly | **PASS** | helper minion1 canceled alongside alpha |
| 14 | R06 cannot borrow missing, busy or dead helpers | **PASS** | helper reservation requires idle living minion |
| 15 | Signature attack belongs to its variant, even when forced | **PASS** | normal/toxin/zombie exclusivity confirmed |
| 16 | Fixed telegraph orientation and geometry during warning | **PASS** | 18 stationary committed telegraphs |
| 17 | Stress: three variants with moving player, rocks, long dt and valid poses | **PASS** | 1260 snapshots checked (3 variants, moving targets, 2 rocks) |
| 18 | Circle swept hit is continuous even for 3000px/frame | **PASS** | analytical 3000px continuous crossing |
| 19 | Art snapshot purity: all three variant paints, telegraphs and 128px icons | **PASS** | 270 procedural paint primitives; snapshot unchanged |
| 20 | Phase-change event emitted after host applies HP damage | **PASS** | 66% / 33% transition events confirmed |
| 21 | Adaptive pack reassigns surviving ally; full_pack -> duo -> solo | **PASS** | formation transitions and helper availability |
| 22 | Wounded guard: alpha protects, other minion screens, injured retreats | **PASS** | wounded minion retreats; guardian and screen roles assigned |
| 23 | Wounded minion is not requisitioned as R06 helper | **PASS** | injured last minion reserved, no forced assist |
| 24 | Counter requires explicit heavy_whiff token; no guessed player state | **PASS** | explicit event, committed telegraph, token de-dup |
| 25 | Counter safely ignores expired opening, distant player, busy actor | **PASS** | expired, distant and already committed attacks excluded |
| 26 | Counter cannot bypass projectile/area hitbox rules or host player HP | **PASS** | one telegraphed counter and 1 physical contact candidates |
| 27 | Tactical roles + counter remains byte-identical for same seed | **PASS** | 145 identical adaptive AI frames |
| 28 | Bot host simulation: 3 variants, chooses target, attacks, dodges, receives real contacts | **PASS** | normal:victory 44.34s; toxin:victory 44.22s; zombie:defeat 50.82s |
| 29 | Bot host end-to-end exact deterministic metrics | **PASS** | defeat 47.45s, 6 host-resolved incoming hits |
| 30 | Adaptive pack can be disabled without altering HP or legacy IDs | **PASS** | flag off maintains legacy formation and HP |
| 31 | Reactive counters can be explicitly disabled per encounter | **PASS** | counterOnWhiff:false suppresses reactive decisions |
| 32 | Tactical Canvas snapshot purity with injured shield and counter history | **PASS** | no state changes during tactical overlay rendering |
| 33 | R09 and N12 deliver three discrete physical contacts to stationary target | **PASS** | R09 3/3, N12 3/3 |
| 34 | v0.5 elite attacks: telegraph fairness, damage cap, phase locks, 18 definitions | **PASS** | six new elite attacks, warning >=0.7s, max 35 damage per hit, phase gated |
| 35 | v0.5 finishers: force permission restricted to matching variant | **PASS** | N12/T12/Z12 force permission matches variant |
| 36 | R11 pincer requires an available living helper and cascades interrupt | **PASS** | telegraphed independent helper, no orphan hitboxes after interrupt |
| 37 | R10 burrow charge cannot tunnel through rocks or hit sheltered player | **PASS** | one rock stop and zero sheltered contacts |
| 38 | Phase 3: AI deploys new elite kit in controlled seeds | **PASS** | normal: R09,R10,N12,R11 / toxin: R09,T12,R10,R11 / zombie: R09,Z12,R11 |
| 39 | Elite mode disabled: no new attack chosen by AI, force still available | **PASS** | advancedAttacks:false disables elite AI but preserves forced test interface |
| 40 | v0.5 zombie: downed -> reanimating -> resurrected repeatedly, unlimited by default | **PASS** | 6 consecutive minion resurrections with independent HP |
| 41 | v0.5 resurrection exact time across dt 0.004–0.12 and stable reanimation tell | **PASS** | six dt schedules revive at 4.000s + 1.050s |
| 42 | v0.5 soul_seal permanently kills only a downed or reanimating actor | **PASS** | alive cannot be sealed; both downed and warning windows permit host-side finish |
| 43 | v0.5 interrupt reanimation pauses resurrection and never leaves attack/hitboxes | **PASS** | interrupt cancels revival tell; repeatable from downed state |
| 44 | v0.5 generic undying status works on non-zombie without changing normal default | **PASS** | generic setStatus works and zombie flag has safe opt-out |
| 45 | v0.5 resurrection snapshots, hitboxes and seal target are pure and coherent | **PASS** | telegraph, seal target and pure Canvas art |
| 46 | v0.5 identical seed + command sequence yields identical revive snapshots and events | **PASS** | 175 byte-identical frames |
| 47 | v0.5 encounter victory requires permanent resolution, not temporary HP=0 | **PASS** | no premature win; 3 independent soul seals resolve encounter |

## เนื้อหาเกมสำหรับโฮสต์ (ข้อเสนอข้อมูล; ยังไม่เขียนระบบดรอป/อุปกรณ์)

### ชื่อ สายพันธุ์ และคำอธิบาย

| Variant | ชื่อไทย | คำบรรยาย |
| --- | --- | --- |
| Normal | **หนูเขี้ยวหิน** | ฝูงนักขุดรูใต้เมืองเก่า ฟันของมันสึกจนหนาเหมือนหินและใช้กระแทกศัตรูร่วมกัน |
| Toxin | **หนูต่อมพิษ** | ฝูงใต้แอ่งน้ำชื้น ต่อมบนหลังสะสมสารสีเขียวที่กระจายเป็นละอองเมื่อถูกคุกคาม |
| Zombie | **หนูซากคืนชีพ** | ซากที่ยังขยับในอุโมงค์ต้องห้าม การเคลื่อนไหวสะดุดแต่ยังตอบสนองกันเป็นฝูง |

### วัสดุและอัตราหายาก (รายการเสนอ ยังไม่เขียน drop code)

| Variant | ระดับ | วัสดุ (ไทย) | คำอธิบายหนึ่งบรรทัด |
| --- | --- | --- | --- |
| Normal | ทั่วไป | หนังหลังโพรง | หนังเหนียวปนดินชื้น เหมาะทำชั้นเกราะ |
| Normal | ทั่วไป | หนวดจับแรงสั่น | หนวดแข็งที่ไวต่อแรงสั่นจากใต้ดิน |
| Normal | ทั่วไป | เขี้ยวขูดหิน | เขี้ยวสั้นทนการเสียดสี ใช้แต่งคมอาวุธ |
| Normal | หายาก | กระดูกกรามจ่าฝูง | กรามหนาพิเศษจากตัวนำฝูง นำไปทำกลไกจับล็อก |
| Toxin | ทั่วไป | ขนตะไคร่หมอก | ขนซับไอน้ำและมีคราบเขียวอ่อน |
| Toxin | ทั่วไป | เยื่อต่อมชื้น | เนื้อเยื่อยืดหยุ่นใช้เป็นซองเก็บสาร |
| Toxin | ทั่วไป | ฟันพิษพรุน | ฟันมีโพรงเล็กสำหรับระบายของเหลว |
| Toxin | หายาก | แก่นต่อมมรกต | แกนตกผลึกจากต่อมพิษที่สมบูรณ์ที่สุด |
| Zombie | ทั่วไป | หนังรังเย็บ | แผ่นหนังเก่าที่เชื่อมด้วยเส้นใยประหลาด |
| Zombie | ทั่วไป | กระดูกสีเถ้า | กระดูกที่น้ำหนักเบาผิดปกติแต่ไม่แตกง่าย |
| Zombie | ทั่วไป | เศษคราบฟื้นตัว | สะเก็ดแผลแห้งที่ยังตอบสนองต่อความชื้น |
| Zombie | หายาก | หัวใจไร้จังหวะ | อวัยวะที่ไม่เต้นแต่ยังเก็บพลังฟื้นสภาพ |

### เบาะแส 3 ข้อต่อสายพันธุ์ (ก่อนต่อสู้ ไม่บอกชื่อสัตว์ตรง ๆ)

| Variant | เบาะแส 1 | เบาะแส 2 | เบาะแส 3 |
| --- | --- | --- | --- |
| Normal | รอยขูดคู่ลึกต่อกันตามพื้นหิน | เสียงเคาะสั้น ๆ โต้ตอบกันใต้ดิน | ก้อนมูลแห้งกระจุกริมช่องหินแคบ |
| Toxin | คราบเขียวบนขอบท่อเก่าชื้น ๆ | กลิ่นเปรี้ยวค้างในโพรงลม | หยดน้ำมีวงมันสีเขียวลอยบาง ๆ |
| Zombie | รอยลากสะดุดไม่สม่ำเสมอในฝุ่น | เสียงฝีเท้าขาดช่วงหลายจังหวะใต้พื้น | ก้อนมูลสีเทาแห้งปนเศษด้ายเหมือนเส้นใย |

### 2 ท่าเด่นที่ผู้เล่นควรจำ

| ท่า | สิ่งที่ต้องสังเกต | การตอบโต้แนะนำ |
| --- | --- | --- |
| **R03 พุ่งทะลวง** | Alpha ย่อตัวตรง, lane สีส้ม, tele .82 s | หลบด้านข้างใกล้ปลาย tele แล้วเข้าโจมตีช่วง recover .80 s หรือ Parry ที่จังหวะพุ่ง |
| **R06 ฝูงรุมประสาน** | มี lane ประสานจาก Alpha และตัวช่วยก่อนเข้ารุม; 2 จังหวะ Alpha | ให้ความสำคัญกับตำแหน่งลูกฝูง, หลบออกจากแนวซ้อน, แยกหรือกำจัดลูกฝูงเพื่อปิดท่านี้; Parry เฉพาะการพุ่ง/กัด |

### ข้อเสนอชุดเกราะ 1 ชุด (4 ชิ้น) — ยังไม่พัฒนาโค้ดเกม

ชื่อชุด: **ชุดผู้ฝ่ารัง (Burrowbreaker Set)**

| Slot | ชื่อไทย | ไอเดียผลอุปกรณ์ |
| --- | --- | --- |
| หัว | หมวกหนวดสั่น | แสดงจุดอันตรายจากการพุ่งที่มองเห็นได้ชัดขึ้นเล็กน้อย (visual only) |
| อก | เกราะหนังโพรง | ลดดาเมจจากการโดนกระแทกต่อเนื่องอย่างจำกัด |
| แขน | ปลอกแขนกรามหิน | หลัง Parry สำเร็จ บูสต์ part damage ชั่วคราว |
| ขา | สนับขานักวิ่งรัง | ฟื้นความเร็วเคลื่อนหลังหลบสำเร็จเล็กน้อย |

**Set synergy (ข้อเสนอ):** 2 ชิ้น: ลดการถูกขัดจังหวะเมื่อมีศัตรูหลายตัวอยู่ใกล้; 4 ชิ้น: หลังหลบท่าโจมตีประสานสำเร็จ ได้ `Packbreaker` 1 stack ทำให้การโจมตีครั้งถัดไปเพิ่มความเสียหายต่อชิ้นส่วน (จำกัด stack 1/มีคูลดาวน์) — ไม่เพิ่มดาเมจฟรีเมื่อยืนเฉย ๆ

### ข้อเสนออาวุธ 2 แบบ — ยังไม่พัฒนาโค้ดเกม

| อาวุธ | ประเภท/ความต่าง | กลไกเฉพาะ |
| --- | --- | --- |
| **หอกหนวดสั่น** | หอกคุมระยะ เน้นแทงชิ้นส่วนโซน `hind` | แทงสวนทันทีหลังหลบการพุ่ง เพิ่มค่า stagger เฉพาะจังหวะ (ต้องอ่านท่าก่อน) |
| **ค้อนกรามโพรง** | ค้อนหนักเน้น `flank`, รีคัฟเวอรียาว | ชาร์จแล้วกระแทกเพื่อสะสม `Crack` บนส่วนที่ไม่หัก เพิ่ม part damage ครั้งถัดไป แต่เสียความคล่องตัว |

ทั้งสองเป็น *ข้อเสนอระบบของเกมหลัก* ไม่ได้เพิ่มระบบสกิล อาวุธ หรือ balancing code เข้า Ratpack




## ข้อเสนอเฉพาะ Zombie จาก v0.5 (ยังไม่เขียนระบบอุปกรณ์)

| หัวข้อ | ข้อเสนอ |
|---|---|
| ผู้เล่นควรจำ | หลัง Zombie ล้ม HP=0 อย่าหันหลังทันที; วงสีเขียวเป็นช่วงสุดท้ายที่ใช้ผนึกได้ |
| ชื่อวัตถุดิบหายากเดิม | **หัวใจไร้จังหวะ** — เสนอให้ดรอปหลังผนึกซากสำเร็จเท่านั้น (การคำนวณดรอปยังเป็นของโฮสต์) |
| ไอเท็มสวนทาง | **ตะปูผนึก** — ไอเท็มโฮสต์ที่ใช้เวลาร่าย 0.65s แล้วส่ง `soul_seal` เมื่อสำเร็จ |
| ดุลเกม | รอบคืนชีพไม่จำกัด แต่มีเวลาล้ม 3–4s + windup 1.05s; ไม่มีดาเมจระหว่างล้ม; อัตราฟื้น HP 33%/42% เพื่อสร้างแรงกดดันโดยไม่ออกบอสใหม่ |

## Host acceptance checklist

1. **ต้องเพิ่มทางจบ encounter ของ Zombie**: เมื่อผู้เล่นผนึกสำเร็จ ให้ยืนยันระยะและมองเห็นหัวซาก จากนั้นเรียก `setStatus(entityId,'soul_seal',true)`. อย่านับชัยชนะจาก `alpha.hp===0`.
2. วาด `revivalTelegraphs`/`sealTargets` ให้ผู้เล่นทราบเวลาเสี่ยงและทางออก; อย่าวาดจาก `Date.now()` หรือแอบเปลี่ยนสถานะระหว่าง render.
3. ส่ง `world` ปัจจุบันทุก frame และส่ง `frame.hits` ให้โฮสต์หักดาเมจเมื่อผ่าน parry/dodge/armor; ห้ามนับ `attackHitboxes` ซ้ำกับ `hits`.
4. ตรวจ collision ขณะล้มและลุกกลางหิน/กลางฝูง (core พยายามย้ายออกในช่วง revive แต่ต้อง QA ในเกมจริง), ตรวจว่าการผนึกจากหลังหินถูกปฏิเสธโดยโฮสต์.
5. Mobile PWA: ทดสอบตอนสลับหน้าจอ/หยุดเกม/กลับมาใหม่ (dt สูง) และใช้ seed เดียวกัน replay กับสถานะเหมือนเดิม; อย่างน้อย 60 FPS ตามเป้าเกม แต่ยังไม่มีผลยืนยัน FPS จริง.
6. ขอ user-playtest ทั้งผู้เล่นใหม่และผู้เล่นอุปกรณ์อัปเกรด ก่อนปรับเวลา/HP รอบคืนชีพ.

**ไฟล์นี้เป็นแพ็กเกจมอนสเตอร์อย่างเดียว — ไม่แก้โค้ดหรือส่งโค้ดฝั่งเกมหลัก.**
