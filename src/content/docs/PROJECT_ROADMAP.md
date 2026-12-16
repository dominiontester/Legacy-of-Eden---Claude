# Project Roadmap & Locked Design Decisions

> **LIVING DOCUMENT RULE:** Update status checkboxes and new approved decisions at the end of every completed package so long sessions never lose context.

---

## 1. Completed Milestones
- [x] **Core Loop & Chapter 1 Foundation:** 5-panel Prologue, 10-stage Chapter 1 campaign, singular gear & cross-chapter rarity merging, Squad Bond & off-duty interactions, Rank F → SSS progression, Living Codex with unread counters, and interactive Stage 1-10 `[ AWAKE ]` finisher.
- [x] **Paket 1 — Scripted Onboarding & Visual Clarity:** Stage 1-1 zero-button clean start → Mid-run Vanguard Red-Zone `DASH` tutorial → 86% Siege corner rescue → Isabella's `ULT` assist; high-contrast character & arena palettes; animated sprites.
- [x] **Paket 2A — Hades-Style Arena & Tag-In Companion:** Physical obstacle pillars, breakable supply crates (Magnet / Medkit / Credits), physical Isabella/Elena drop-in combat companion, and Codex → Hostiles Bestiary.
- [x] **Paket 2B — Infinite Streaming, 3-Stage Assist & 5-Element Fusion System:**
  - Infinite chunk-streamed arena (`540px` `5x5` pooling, zero yellow chest arrows, zero boss arena locks).
  - 3-Stage Sequenced Support Assist (Cut-In freeze → physical drop-in + 180ms beat + visible elemental ultimate → `9.5s–13.5s` field combat → cooldown starts after departure).
  - 5 Core Elements (`Physical`, `Fire`, `Water`, `Earth`, `Wind`), 4 Elemental Arts (`Cinder Scorch`, `Tectonic Rift`, `Abyssal Surge`, `Tempest Gale`), 4 Cross-Element Fusions (`Magma Field`, `Frost Tempest`, `Inferno Cyclone`, `Quake Tsunami`), enemy elemental weaknesses (`+45%` + `WEAK!`), and Mid-Stage Vanguard Elite dropping an AURA Supply Pod.
  - Clickable Codex → Hostiles Full-Artwork showcase modal + Cross-Element Fusions Codex guide.

---

## 2. Active Package Queue (Approved Sequence)

### **Paket 3A — "Rift Sealed" Finale, Tactile Combat Feel, Reroll & DPS Report** *(COMPLETED)*
- Establish `ART_VFX_BIBLE.md` and `PROJECT_ROADMAP.md` + update `STORY_ARC.md` with dual-heirloom **Service Tag (Adam's tag + Evelyn's sealed Eden Shard)**.
- **2-Second "Rift Sealed" Cinematic Finale:** Slow-mo final kill → golden-cyan AURA collapse wave vaporizing leftover mobs & vacuuming all XP → crisp in-arena **`RIFT SEALED`** banner → smooth fade into Victory Summary.
- **Combat Feel & Mobile 60 FPS:** Micro-hitstop, directional camera impact impulse, diegetic under-hero HP/Dash arc, DPR cap (`<= 2`), and dynamic low-FPS particle guard.
- **Build Agency & Telemetry:** Level-Up **Reroll** button (`2` base uses per run, `+1` at Rank C+, `+1` at Rank A+), **Kill Streak Overdrive** (`40` rapid kills → `5.5s` AURA Overdrive speed/tempo surge), and **Compact Run DPS Breakdown** (top 4 damage sources with proportional bars on the Victory/Defeat modal).

### **Paket 3B — Chapter 1 "Sanctum Breach" Ecology Overhaul (Original IP Identity)** *(COMPLETED)*
- Replaced derivative Metro/Wolf/Wraith/Ogre theme with original **Sanctum Breach** (*Earth 2026 city plaza fractured by Eden marble ruins*).
- Generated unified top-left 45° transparent 4-frame spritesheets & bestiary portraits for the cohesive **Fallen Cathedral / Ivory Husk** enemy family:
  - `Ash Thrall` (Swarm · Weak to Fire) · `Fractured Zealot` (Flanker · Weak to Water) · `Blight Cantor` (Ranged Caster firing crimson Blight orbs · Weak to Wind) · `Sanctum Warden` (Heavy Elite / 1-5 Mid-Boss with golden-marble ground slams · Weak to Earth) → `Fallen Knight Elena Voss` (1-10 Boss).
- Generated matching fractured-marble-on-asphalt seamless arena floor (`rift_ruins.jpg`) & updated Stage 1-5 Sanctum Warden comic panel (`briefing_1_5_elite.jpg`), plus Chapter 1 stage names, subtitles, and Codex → Hostiles entries.

### **Paket 3C — 5-Frame Hero, Tactical Cover & Vault Alcoves, VFX Sprites, Skill Icons & Boss Audio** *(COMPLETED)*
- Upgraded Hero sprite sheet (`hero_sheet.png`) to 5-frame animation with a true grounded **Standing Idle Stance** (Frame 0) + Run `[1,2]` + Attack `[3,4]` (fixes standing-still mid-stride pose).
- Replaced isolated arena pillars with **Sanctum Breach Tactical Cover Formations** (fractured city concrete + erupting Eden marble barricade blocks + upgraded HELION AURA Supply Case):
  - **1-Entrance Risk-Reward Vault Alcoves** (U-shaped 3-wall shrines guarding a Supply Crate; walls block BOTH Hero daggers and Blight Cantor crimson orbs, creating real Hades/Vampire Survivors risk-reward choices).
  - **3-Block Plaza Barricades & L-Corner Street Barriers** for kiting, line-of-sight cover, and swarm funneling.
- Added hand-painted additive combat VFX sprites (`combat_vfx_sheet.png`: cyan slash, crimson-gold slash, molten magma fissure burst, wind-frost cyclone vortex).
- Created bespoke SVG `SkillIcon` emblems across Level-Up cards and Pause Active Loadout.
- Upgraded `audioFx.ts` with elemental hit textures (`Fire`, `Water`, `Earth`, `Wind`), fusion detonation bursts, wall ricochet clinks, and dynamic Boss battle music layering.

### **Paket 3D — Clean Hub Simplification (Calm 4-Tab Drill-Down UX)** *(COMPLETED)*
- Redesigned `HubShell.tsx` around top-performing mobile ARPG navigation ergonomics (*Survivor.io*, *Archero 2*, *Solo Leveling: Arise*):
  - **Rifts Home:** Single dramatic active-stage focal card with 1-tap `Deploy Stage X-Y` + 2 clean drill-down tiles (`Stage Select & Maps` opening straight into Chapter 1 Stages `1-1..1-10`, and `Operations & Milestones` with 1-tap `Claim All`).
  - **Loadout:** Clean Hero/Squad switcher + 4-stat summary + 3 tactile equipment slot tiles (`Weapon`, `Armor`, `Relic`) that drill down into slot-filtered Armory & Merge views (with instant 1-tap slot switching inside Armory).
  - **Base (Sector Zero):** Compact Patrol Income collection bar + 3 large category tiles (`Stat Training`, `Squad Quarters`, `Gift Shop`) drilling cleanly into focused screens with consistent `← Back` headers.
  - **AURA Codex:** Replaced cramped 6-pill sub-tab bar with a calm 2-column Archive Directory (`Hostiles`, `Characters`, `Evolutions & Fusions` with bespoke `SkillIcon` emblems, `World Files`, `HELION Clearance`, `Story Archive`).
  - Mobile focus decluttering (hides redundant hero banner on sub-tabs), `>= 44px` touch targets, consolidated notification counters, and tab re-tap reset to overview.

### **Paket 4A — Chapter 1 Gameplay Perfection (Boss Duels, 5-Flame Rift Shrines & Glowing Hands)** *(COMPLETED)*
- **Personality-Driven Boss Arrivals & Clean Duels:** Kept Chapter 1 stage durations unchanged; paused normal wave spawning once a stage boss spawns (`1-5` & `1-10`) and added boss-specific mob-clearing arrival VFX (1-5 Sanctum Warden golden-marble tremor crush; 1-10 Elena Voss diagonal silver-crimson X-slash) plus non-blocking top Warning Banners for Mid-Stage Elites & Bosses.
- **Non-Redundant Boss Mechanics (`1-5` vs. `1-10`):**
  - **1-5 Sanctum Warden:** Spawns with a breakable **Marble Aegis Shield** (`~38%` Boss Max HP; `1.0x` Physical / `1.75x` Elemental / `2.1x` Earth damage) rendered both as a hexagonal in-arena barrier and an amber HUD bar. Shattering triggers hitstop + **2.2s Stagger (`1.5x` dmg)** and unlocks a post-break **Triple-Crack Seismic Line Slam**.
  - **1-10 Elena Voss:** Pure **2-Phase Duel** (no shield). At `50% HP`, triggers a dramatic `PHASE II · FALLEN BLADE` cut-in + safe knockback shockwave + faster tempo + **Twin Cross-Slash Dash** and **5-Wave Blight Sword Fan** (wall-blockable & dash-dodgeable) leading into the interactive `[ AWAKE ]` finisher.
- **Procedural 5-Flame Rift Shrines (Risk/Reward Altars):** Deterministically streamed onto open non-starting plaza chunks. Standing in the rune circle ignites 5 surrounding braziers sequentially (`1 → 2 → 3 → 4 → 5`, ascending chimes, gentle `0.4x` cooldown if dodging out), launching a **10s Sanctum Trial** (2 mini-elites + swarmers) that rewards an **AURA Supply Pod + 60 CR + 30% HP Heal**.
- **Progressive Kill Streak "Glowing Hands" & Overdrive Visuals:** `10–24` kills (cyan hand sparks), `25–39` kills (cyan-gold blazing wisps), `40` kills **`AURA OVERDRIVE`** (blazing twin-hand rings, golden speed afterimages, and subtle non-blocking screen-edge energy pulse).

### **Paket 3E — Optional Auto-Pilot / Chill Farming Mode** *(QUEUED — DEFERRED BY USER)*
- Unlockable toggle in battle (e.g., for cleared stages or chill farming) where AURA smartly kites swarms, collects XP gems/crates, and triggers Dash/Assist automatically while the player relaxes.

---

## 3. Road to Release (milestones, in order)

Each milestone has an exit gate. Do not start the next one until the gate is met.
Retention targets are our own bar, not a guarantee.

- [ ] **M2 · Stabilize Chapter 1:** play 1-1 to 1-10 end to end, fix bugs, tune difficulty and economy, basic drop-off tracking. *Gate: 5 people play on a phone and most replay without being asked.*
  - [x] Crit stat showed 900% instead of 9%
  - [x] Top bar title clipped on narrow phones
- [ ] **M3 · Polish + TR/EN:** move copy into `/src/content/i18n/`, readable small text, bundled fonts. *Gate: a new player finishes 1-1 without help.*
- [ ] **M4 · Squad Phone:** messages and mail with 2-3 written replies (best reply = full Bond, others = less, Bond never drops), photo/dossier unlocks, date comic scenes. No free-text AI chat for now. *Gate: testers read messages instead of skipping.*
- [ ] **M5 · Return loop:** daily and weekly reasons to come back, hard mode, replay value. No energy system at launch.
- [ ] **M6 · Android package:** Capacitor, native save storage, back button, performance on a mid-range phone, `VITE_STORE_RELEASE=true`.
- [ ] **M7 · Closed test:** at least 12 testers for 14 continuous days (Google Play rule for new personal accounts). *Target: D1 30%, D7 8%.*
- [ ] **M8 · Revenue:** optional rewarded ads, ~$1 starter pack, remove-ads, cosmetics; pay-to-skip later. No pay-to-win.
- [ ] **M9 · Release:** Google Play first, then iOS. Age target 16+ (no nudity or sexual poses; all romance characters clearly adult).
- [ ] **M10 · Chapter 2**, then decide on Steam.

---

## 4. Permanent User UX Locks (Never Break)
- Working title is **Legacy of Eden** and may still change — keep architecture title-agnostic.
- **Service Tag** = Adam's military tag containing Evelyn's microscopic Eden Shard (DNA-matched to the protagonist; invisible power to outsiders).
- **`AWAKE`** remains the signature Boss purification finisher word.
- **NO** yellow chest/cache radar arrow.
- **NO** boss arena cage/lock.
- **3-Stage Sequenced Support Assist** always runs Cut-In → Drop-In + Ultimate → Extended Field Combat → Post-Departure Cooldown.
