# Art Direction, VFX & Biome Ecology Bible

> **LIVING DOCUMENT RULE:** Read before generating sprites, arenas, VFX, or UI graphics; update whenever art palettes, lighting rules, biome families, or VFX assets change.

---

## 1. Anti-AI-Slop Visual Constitution
- **Unified Master Lighting:** Every top-down sprite, prop, and arena tile assumes a **top-left 45-degree primary light source** with cool dark-slate fill shadows beneath the feet (`contact shadow + subtle faction rim`).
- **60-30-10 Combat Readability Budget:**
  - **60% Arena Surface:** Restrained dark slate / weathered stone (`#111622`–`#1E2636`) with low-frequency texture so actors pop instantly.
  - **30% Structural Actors & Props:** High-contrast silhouettes (Hero in matte obsidian + ice-cyan/gold AURA ring; allies in Crimson or Ivory-Gold; enemies in distinct biome silhouettes).
  - **10% High-Intent VFX & Telegraphs:** Electric cyan/gold for AURA, elemental hues (`Fire #F97316`, `Water #38BDF8`, `Earth #D97706`, `Wind #34D399`), crimson (`#F43F5E`) strictly reserved for hostile danger telegraphs.
- **Silhouette Test Rule:** Squinting at the playfield must instantly distinguish Hero, Companion, Swarm Minion, Hunter, Ranged Caster, Heavy Elite, and Boss without relying on tiny text labels.
- **HUD Restraint:** Zero floating neon sci-fi glass clutter, zero static pill badges. Use diegetic under-hero HP/Dash arcs, clean dark-slate cards, hairline borders, dot separators (`·`), and tabular monospace numerals.

---

## 2. Cohesive Biome Enemy Ecologies (No Random Monster Mixing)

### Chapter 1 — **Sanctum Breach** *(LIVE — Paket 3B Completed)*
- **Setting:** Modern city plaza shattered from beneath by rising cracked white marble ruins and golden stained glass from Eden (*Earth 2026 × Fallen Paradise Eden*). Zero subway/wolf clichés.
- **Unified Enemy Family — Fallen Cathedral / Ivory Husk Constructs:**
  1. **Ash Thrall** *(Swarm · Weak to Fire)*: Fast, agile porcelain-masked husk clad in torn slate vestments.
  2. **Fractured Zealot** *(Flanker · Weak to Water)*: Disciplined corrupted acolyte wielding a jagged relic spear/blade.
  3. **Blight Cantor** *(Ranged Caster · Weak to Wind)*: Floating corrupted choir-priest swinging a cracked golden censer that casts dark Blight orbs.
  4. **Sanctum Warden** *(Elite & Stage 1-5 Mid-Boss · Weak to Earth)*: Towering cracked-marble and obsidian-blight cathedral sentinel wielding a colossal censer-mace with telegraphed ground slams.
  5. **Fallen Knight Elena Voss** *(Stage 1-10 Chapter Boss · Vulnerable to Fusions/Evolutions)*: Commander of Eden's Ivory Order — directly connected in lore to the Sanctum constructs.

### Future Chapter Ecology Blueprints
- **Chapter 2 — Genesis Ruins:** Quarantined dimensional research crater (Blighted Containment Automata & Rift-Mutated Lab Remnants → High Elf Ranger **Sylvara**).
- **Chapter 3 — The Threshold:** Dimensional borderland (Feral Borderland Pack & Primal Stalkers → Lycan Alpha **Fenris**).
- **Chapter 4 — Scarlet Harvest:** Outer Eden petrified woods with HELION extraction rigs (Corrupted Black-Ops Exo-Troopers & Mining Constructs → **Commander Marcus Kane**).

---

## 3. Combat Juice, Mobile 60 FPS & VFX Architecture
- **Hitstop Discipline:**
  - Crits / Heavy Strikes: `22–28ms` micro-hitstop (throttled so movement inputs remain silky smooth).
  - Elite / Boss Final Blows: `320ms` dramatic slow-motion (`timeScale`) into the **Rift Sealed** AURA collapse wave.
- **Mobile GPU Protection:**
  - Cap Canvas DPR at `Math.min(window.devicePixelRatio, 2)`.
  - Avoid full-screen post-processing blur/bloom passes on mobile; prefer additive (`ADD`) pre-baked soft glow sprites and pooled particles.
  - Dynamic FPS Guard: Monitor rolling frame delta; if sustained FPS dips below `52`, automatically trim secondary ambient impact sparks to hold steady responsiveness.
- **VFX, Cover & Icon Architecture (LIVE — Paket 3C Completed):**
  - **5-Frame Hero Sheet:** `hero_sheet.png` (`800x160`) includes dedicated grounded Standing Idle (`frame 0`), Run (`[1,2]`), and Slash (`[3,4]`).
  - **Tactical Urban-Eden Cover:** Fractured city-concrete & Eden-marble barricade blocks form 3-wall 1-entrance **Vault Alcoves** (guarding HELION Supply Cases), 3-block Barricades, and L-Corners with real projectile blocking for both Hero daggers and Blight Cantor orbs.
  - **Additive VFX & Skill Emblems:** Hand-painted `combat_vfx_sheet.png` renders additive blade slashes and elemental fissure/cyclone bursts; bespoke `SkillIcon` vector emblems identify every Hunter Art, Elemental Art, Passive, Evolution, and Fusion cleanly.
