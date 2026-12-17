# Combat System, Progression & Stage Flow Bible

> **LIVING DOCUMENT RULE:** Update this file whenever skills, weapon/art evolutions, elemental mechanics, bosses, or stage balance change.

---

## 1. Core Combat Rules
- **Base Loadout Weapon (`Combat Dagger` / internal id `dual_daggers`):**
  - Equipped gear item; **NEVER** appears in the mid-run level-up card pool.
  - Scales strictly from Hub Loadout gear, Base Training upgrades, and Rank promotions (calmer starter rhythm: `540ms` throw / `0.45x` close crescent cleave; upgrades at `28+ ATK`, `36+ ATK`, `42+ ATK`, and `48+ ATK`).
- **Mid-Run Level-Up Pool (Hunter Arts, Elemental Arts & Passives — 100% Original Names):**
  - **Classic Hunter Arts (Max Lv.4):**
    1. `orbiting_blades` — **Severing Orbit** (*Physical*): Rotating astral blades shredding close swarms.
    2. `rift_nova` — **Sovereign Pulse** (*Physical*): Expanding AURA shockwave with heavy knockback.
    3. `neural_arc` — **Aether Lightning** (*Wind*): Chaining lightning with paralyzing stagger.
    4. `blade_fan` — **Crescent Barrage** (*Physical*): Sweeping piercing blade fan.
  - **Elemental Active Arts (Max Lv.3):**
    1. `ember_zone` — **Cinder Scorch** (*Fire*): Ignites ground zones that burn hostile packs over time.
    2. `seismic_slam` — **Tectonic Rift** (*Earth*): Shatters the earth in radial fissures with stun impact.
    3. `tidal_wave` — **Abyssal Surge** (*Water*): Sweeps directional surge waves that chill and slow enemies by 35%.
    4. `gale_blades` — **Tempest Gale** (*Wind*): Launches returning razor cyclones that pierce twice.
  - **Passives (Max Lv.3):**
    1. `vital_core` — **Iron Vessel**: Max HP, instant heal, and Lv.3 continuous HP regeneration.
    2. `kinetic_haste` — **Shadow Step**: Move speed and attack tempo.
    3. `lethal_edge` — **Executioner's Edge**: Critical chance and attack damage multiplier.
- **Art Evolutions (Base Hunter Art Lv.4 + Paired Passive >= Lv.1):**
  - `Severing Orbit` (Lv.4) + `Executioner's Edge` → **Crimson Severance**
  - `Sovereign Pulse` (Lv.4) + `Iron Vessel` → **Cataclysmic Dominion**
  - `Aether Lightning` (Lv.4) + `Shadow Step` → **Aether Tempest**
  - `Crescent Barrage` (Lv.4) + `Executioner's Edge` → **Eclipse Barrage**
- **Cross-Element Fusions (Two Maxed Lv.3 Elemental Arts):**
  - `Cinder Scorch` (Fire) + `Tectonic Rift` (Earth) → **Magma Field** (molten pools that erupt and burn continuously).
  - `Abyssal Surge` (Water) + `Tempest Gale` (Wind) → **Frost Tempest** (orbiting cryo-vortex shredding & chilling packs).
  - `Cinder Scorch` (Fire) + `Tempest Gale` (Wind) → **Inferno Cyclone** (homing firestorm vortex igniting whole waves).
  - `Abyssal Surge` (Water) + `Tectonic Rift` (Earth) → **Quake Tsunami** (crushing seismic-tidal shockwaves with stun + chill).
- **Enemy Elemental Weaknesses (`+45%` bonus + `WEAK!` popup; `+20%` vs Fusions/Evolutions on Bosses):**
  - `Void Crawler` → Weak to **Fire**
  - `Ash Stalker` → Weak to **Water**
  - `Rift Wisp` → Weak to **Wind**
  - `Eden Brute` / `Executioner Brute` → Weak to **Earth**
  - `Elena Voss (Boss)` → Vulnerable (`+20%`) to **Fusions & Art Evolutions**

---

## 2. Infinite Chunk-Streaming Arena, 3-Stage Assist & Tactical Escalation (Paket 2B)
- **True Infinite Chunk-Streaming Arena (Mobile-Optimized, ZERO Chest Radar Arrows, NO Boss Arena Lock):**
  - Screen-locked scrolling `TileSprite` floor removes world borders and arena clamps completely.
  - Deterministic `540px` `5×5` chunk pooling dynamically places and recycles ruined stone pillars (smooth circular collision bodies) and hidden HELION supply crates (guaranteed excluded from the starting `3×3` chunks around origin so players discover caches organically while roaming). Far XP gems recycle smoothly for flat mobile RAM.
  - Boss encounters never lock the player into a small cage—players roam freely while bosses dash and telegraph strikes.
- **3-Stage Sequenced Support Assist & Extended Field Combat:**
  1. **Cut-In Freeze:** Physics pauses cleanly while the text-free angled anime Cut-In flashes (`1.10s` first showcase, `0.44s` repeat).
  2. **Tag-In Drop & Ultimate Reveal:** Immediately after the Cut-In closes, physics resumes, **Isabella Brooks** (*Fire*, crimson-black tactical + 1 katana) or **Elena Voss** (*Wind*, ivory-gold knight + 2 longswords) drops physically beside the Hero, holds a crisp `180ms` landing beat, and unleashes her visible elemental ultimate cleave.
  3. **Extended Field Combat:** She fights dynamically alongside the Hero for **9.5s** base (`+0.2s` per Bond Level above 1, up to **13.5s**) dealing elemental damage. Cooldown begins strictly **after** she departs.
- **Vampire Survivors Escalating Tempo & Mid-Stage Vanguard Elite:**
  - Time-paced Rift Closure (`92s` Stage 1-1; `120–140s` Stages 1-2..1-10) prevents premature clears while 4 wave phases build steadily from calm early packs to intense late-stage swarms.
  - Snappy early XP curve (`24` base, `1.34x + 12`) delivers exciting build choices early.
  - At `48%` Rift Closure on Stages 1-2+, a golden **Vanguard Elite** spawns and drops an **AURA Supply Pod** (`+25% Max HP`, `+40 CR`, instant Level-Up choice).
- **Interactive Living Codex (`AURA Codex -> Hostiles` & `Evolutions`):**
  - Every scanned Hostile card is clickable, opening the Full-Artwork Showcase Modal (with `Hide Text` toggle and centered transparent monster art). `AURA Codex -> Evolutions` documents both **Cross-Element Fusions** and **Art Evolutions**.
- **Paket 3A — "Rift Sealed" Finale, Tactile Combat Feel, Overdrive & Telemetry:**
  - **2-Second "Rift Sealed" Finale:** Clearing the final Surge Elite or Boss triggers a dramatic slow-motion zoom (`1.07x`), golden-cyan Service Tag collapse waves that vaporize all remaining minor hostiles into embers, full-screen XP vacuum into the Hero, and a crisp **`RIFT SEALED`** slash banner before smoothly entering the Victory Summary.
  - **Diegetic Under-Hero Bar & Mobile Guard:** Compact HP + Dash charge bars sit directly beneath the Hero's boots; high-performance WebGL config + rolling FPS guard (`<50 FPS` trims extra impact sparks) keeps mobile play fluid.
  - **Kill Streak Overdrive (`40` rapid kills):** Grants `5.5s` of **AURA Overdrive** (`+18%` move speed, `+22%` attack cadence, golden aura ring).
  - **Level-Up Reroll & Compact DPS Report:** Players receive `2` Rerolls per run (`3` at Rank C/B, `4` at Rank A+), and every Victory/Defeat Summary renders the top 4 damage sources with proportional bars.

---

## 3. Stage 1-1 Scripted First-Run Flow & Assist Cut-In Rules
Applies **only** when `stage.id === '1-1'` and Stage 1-1 has not been cleared yet (`isFirstStage1Run === true`):
1. **Clean Start:** Both bottom-right action buttons (`DASH` and `ULT`/Assist) start hidden (0 buttons on screen).
2. **Mid-Run Vanguard Red-Zone Tutorial (~38% Rift Closure):** A Vanguard Brute spawns and telegraphs a clear **red-zone slam circle** beneath the player. Mid-windup before impact, AURA pauses and unlocks **DASH** (`Space`/`Shift` or tap `DASH`) so the player learns to evade telegraphed red attacks.
3. **86% Rift Closure (Elite Surge Siege):** A 4-Elite pack + surrounding swarm corners the player.
4. **Critical HP Rescue (~15–20% HP):** Death is prevented, game pauses, Isabella calls in (`"Hold steady, <PlayerName>—I will clear this breach! Watch my strike!"`), and the **`ULT`** badge pulses on her portrait button.
5. **3-Stage Cinematic Assist Sequence:** Text-free angled anime slash banner (`1.10s` first showcase / `0.44s` repeat) → physical drop-in beside Hero → visible Fire Katana ultimate cleave → extended side-by-side field combat.
6. **Replays & Stage 1-2+:** Both `DASH` and `Squad Assist` buttons are unlocked from second 0.

---

## 4. Chapter 1 Structure & Progression
- **Standard Stages (`1-1..1-4`, `1-6..1-9`):** Escalating `92s–130s` runs; build to `86%`, spawn 4-Elite Surge pack, clearing surge seals Rift to `100%`.
- **Stage `1-5` Mid-Boss:** **Eden Executioner Brute** (Amber UI accent, red-zone ground slam telegraphs, Earth weakness).
- **Stage `1-10` Chapter Boss & Interactive `[ AWAKE ]` Finisher:** **Elena Voss · Fallen Knight of the Ivory Order** (Crimson UI accent, dash-slash & blade-ring telegraphs, vulnerable to Fusions/Evolutions). On first clear (and all future `x-10` corrupted bosses), dropping Boss HP to 0 freezes combat, dims the arena, shows pulsing dark Blight rings around the kneeling boss + Service Tag halo on the hero, and displays a glowing **`[ AWAKE ]`** button. Tapping **`[ AWAKE ]`** unleashes a golden-cyan beam, dual shockwaves, shattering corruption shards, and resonant Web Audio chime before transitioning seamlessly into `awake_1_10` and unlocking Elena in the squad.
- **Singular Gear & Cross-Chapter Merge:**
  - Unique items equip on either Hero OR one Squadmate at a time (`squadEquipped`).
  - Duplicates stack automatically (`+15 CR` salvage) and merge upward: `Common -> Uncommon -> Rare` (Maps 1–3), `Epic` (Map 4+), `Legendary` (Map 8+).
- **Ranks:** `F` (0 XP) → `E` (150 XP) → `D` (400 XP) → `C` (800 XP) → `B` (1500 XP) → `A` (2600 XP) → `S` (4400 XP) → `SS` (7000 XP) → `SSS` (**Apex Sovereign**, 10500 XP). Hub displays current Rank cleanly without confusing "Next Rank" labels.
- **Base Patrol Income:** Uncapped slow AFK credits (`+1 CR/min` base + Squad Bond bonus) housed exclusively inside `Sector Zero -> Train & Patrol`.

## One-Thumb Controls (current)
- Drag to move. **Double-tap** to dash toward the tapped spot (Space/Shift on desktop). There is no dash button.
- Squad Assist is one bottom-centre button with an **Auto** toggle.

## Element identities
- Fire: burning ground, enemies keep burning. Earth: stone spikes, burst + stun. Water: cresting wave, knockback + slow.
- Wind: whirlwind, pulls enemies together. Lightning: sky bolt that chains.
