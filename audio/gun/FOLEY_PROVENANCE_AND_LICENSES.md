# Recorded source licensing and provenance

## Original firearm recordings
- Source: **The Free Firearm Sound Library**, as published at
  https://opengameart.org/content/the-free-firearm-sound-library
- Creators: Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney
- License: **CC0 1.0 / no rights reserved** as stated by the publisher.
- User-supplied archive: `Prepared SFX Library.7z` (~194 MB compressed).
- 56 recorded WAV files, sampled at 96 kHz, 24-bit, stereo, with metadata
  `Prepared Master Sheet.csv`.
- Included in output: selected, trimmed, resampled, edited excerpts and the
  metadata map. The large source archive is **not** bundled again.
- Since the original archive itself had no standalone license document, the
  public CC0 licensing page above is the verification source.

## Metal/material Foley
- Kenney RPG Audio, https://kenney.nl/assets/rpg-audio
- License: CC0 (see KENNEY_LICENSE.txt)
- Used for: click, latch, casing-like metal and existing V3 hybrid.
- These are recordings of objects and **not recordings of actual firearm reloads**.

## Other V3 sounds
- The 81 V3 non-gunshot assets are retained unchanged, with Kenney CC0
  material Foley mixed into BIO Hunter procedural synthesis.
- The 3 pre-existing gunshot WAV/OGG effects are **replaced** with recorded
  gunshot-based ones under exactly the same filenames.

## Sound implementation
- Recorded gunshots source: A_42P, X_31P, D_24P, T_17P, N_26P,
  P_16P, R_30P.
- 6 gunshot categories × 3 files = 18 recorded-shot-based exports.
- 3 new gun-specific mechanical events × 3 = 9 recordings-based material
  Foley effects.
- 3 of the 18 shots replace V3 `hunter_gun__shot__0N`, the other 15 add events.
- 9 extra mechanical effects; total full pack is 108 event variations.
- Ember shots combine recorded gunshot and **clearly synthetic** subtle game
  resonance. Distant shots are filtered/delayed versions of gunshot recordings.

Attribution is not required by CC0; keeping this file in the project
is nonetheless strongly recommended for reproducible rights tracking.
