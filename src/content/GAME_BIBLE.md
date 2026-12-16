# Subject Zero: Eden Rift — Master Game Bible

> **LIVING DOCUMENT RULE (MANDATORY):** Whenever a new character, story panel, skill, element, stage, gear item, or major mechanic is added or modified, the corresponding file in `/src/content/docs/` MUST be updated in the same task so no design rule or visual trait is ever forgotten.

## Modular Documentation Index
- **Master Index & Core Rules:** `/src/content/GAME_BIBLE.md` (this file)
- **Master Story Arc & 10-Chapter Roadmap:** `/src/content/docs/STORY_ARC.md`
- **Character Sheets & Visual Consistency:** `/src/content/docs/CHARACTERS.md`
- **Combat, Hunter Arts, Elements & Stage 1-1 Flow:** `/src/content/docs/COMBAT_SYSTEM.md`
- **Asset Pipeline, Webtoon Content & APK Readiness:** `/src/content/docs/CONTENT_PIPELINE.md`

---

## 1. World & Setting Pillars
- **Working Title Note:** *Subject Zero: Eden Rift* is the current working title and may be rebranded prior to commercial store release.
- **Two Colliding Realms:**
  - **Earth (2026 Modern Western/International Setting):** Realistic modern cities, concrete streets, rain-slicked asphalt, glass towers, and tactical infrastructure (European/American modern feel — does not need to be Korean-styled).
  - **Eden (Fallen Paradise — Dark Medieval Fantasy):** Once a luminous paradise of golden forests and marble sanctuaries, now scarred by the **Blight** — inhabited by human knightly orders, high elves, dark elves, dwarves, lycans, blood-nobles, goblins, ogres, and mythic beasts/dragons.
- **Why HELION PMC & AURA Exist:**
  - Modern firearms and heavy ordnance *can* wound or kill low-tier Rift creatures (basic goblins, hounds, crawlers), **but fail against higher-tier Eden threats** such as elves, armored elites, and boss anomalies protected by Mana Resonance.
  - Because conventional armies could not hold major breaches, **HELION PMC** was established with **government backing** to deploy operatives equipped with **AURA**—a system channeling physical blade arts and (in upcoming expansions) elemental powers to seal Rifts and absorb condensed Rift Cores. *(Confidential canon in `STORY_ARC.md`: HELION's Inner Directorate secretly exploits Eden Cores, accelerating Eden's corruption.)*
- **Signature Recruitment Hook (`AWAKE.`):**
  - Defeated Blight-corrupted chapter bosses (across all races and genders) are purified via the protagonist's DNA-locked Service Tag command **`AWAKE.`**, freeing their minds so they join his Vanguard Squad.
- **Storytelling Format:**
  - Narrative is delivered through **vertical Webtoon / Comic panel sequences** (focused on `x-1`, `x-5`, and `x-10` beats per chapter) stored cleanly as modular JSON + replaceable image files under `/public/content/images/comics/`.
- **Visual Direction & Color Language:**
  - High-contrast dark-fantasy / modern-tactical action aesthetic.
  - Primary UI palette: Obsidian (`#0B0D12`), Golden Amber (`#F59E0B`), Ice Cyan (`#38BDF8`), Deep Crimson (`#F43F5E`).
  - Avoid generic cyberpunk tropes; keep Earth grounded in 2026 reality and Eden rooted in dark medieval fallen-paradise fantasy.

---

## 2. Google Play & Apple App Store Compliance (16+ / Teen-Mature Safe Zone)
This game targets eventual packaging via **Capacitor + Android Studio (APK)** for **Google Play** and **Apple App Store**.

- **Character Appeal Within Store Policy:**
  - Adult female characters (Isabella, Elena, and future squadmates) are designed to be **highly attractive, confident, and visually striking**, wearing form-fitting, figure-accentuating combat armor and stylish, daring off-duty outfits (bodysuits, high slits, open shoulders/midriff/cleavage highlights—comparable to *Nikke* / *Genshin* / *Azur Lane* 16+ standards).
  - **Strict Red Lines (Never Cross):** No nudity (no exposed nipples or genitalia), no sheer/see-through erotic fabrics, no sexually explicit poses or sexualized dialogue, and strictly adult proportions on every character.
  - **Store Listing Rule:** Promotional store screenshots and app icons must emphasize combat, story drama, and clean portraits so automated Google Play / App Store visual reviewers never flag metadata.
- **Copyright & Trademark Safety (Zero IP Infringement):**
  - Inspiration in progression-fantasy pacing and atmosphere is welcome, **but every title, skill name, file key, UI tag, character design, and story line must be 100% original**.
  - Never include third-party anime/game brand names, abbreviations, or exact signature move names in code, asset filenames, JSON content, or store metadata.

---

## 3. Technical Architecture & Localization Contract
- **Stack:** React (TypeScript) + Vite + Tailwind CSS + Phaser (2D Arcade Physics) + Web Audio API (`audioFx.ts`).
- **Mobile-First Vertical Layout:** Clean portrait battle HUD with zero side-panel clutter; active skills and controls live inside the **Pause Modal**.
- **Language Rule:** All source code, identifiers, JSON content, and in-game copy are written in **English**. Future Turkish (`tr`) localization will be added via a dedicated i18n dictionary layer.
- **APK & Persistence Readiness:**
  - Vite uses `base: './'` and all runtime media loads via relative `./content/...` paths from `public/content/`.
  - Persistence currently uses `localStorage` (`subject_zero_eden_save_v1`); before final Android Studio release, storage will be routed through a storage adapter supporting `@capacitor/preferences` and cloud sync.
