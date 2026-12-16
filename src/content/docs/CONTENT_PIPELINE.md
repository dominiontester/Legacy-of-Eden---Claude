# Content Pipeline, Swappable Assets & APK Packaging Guide

> **LIVING DOCUMENT RULE:** Whenever new image categories, audio folders, story JSONs, or i18n language packs are added, document them here.

---

## 1. Swappable Media Directory (`/public/content/`)
All runtime visual assets live under `/public/content/images/` and are mapped exclusively through `/src/content/manifest.json` using relative `./content/...` URLs.

**To replace any artwork yourself without touching code**, overwrite the matching file (keep the same filename and aspect ratio):

| Folder | Purpose | Recommended Aspect Ratio |
|---|---|---|
| `/public/content/images/comics/` | Full-screen Webtoon/Comic story panels | `3:4` or `9:16` (Portrait) |
| `/public/content/images/characters/` | Hero, family, and Squad combat/casual portraits | `3:4` (Portrait) |
| `/public/content/images/cutins/` | Wide horizontal Squad Assist battle cut-in banners | `16:9` (Landscape) |
| `/public/content/images/codex/` | World Files (HELION HQ, Genesis Campus, relics) | `4:3` or `16:9` |
| `/public/content/images/arenas/` | Seamless tileable top-down battle arena floors | `9:16` or `1:1` (Tileable) |

### Current Manifest Key → File Map (`manifest.json` v2.0.0)
- **Prologue & Story Comics:** `prologue_duel.jpg`, `prologue_family.jpg`, `prologue_genesis.jpg`, `prologue_rifts_helion.jpg`, `prologue_service_tag.jpg`, `briefing_1_1_isabella.jpg`, `briefing_1_1_armory.jpg`, `briefing_1_5_elite.jpg`, `briefing_1_10_clash.jpg`, `awake_1_10_resonance.jpg`
- **Characters:** `hero_enlistment.jpg`, `hero_hub.jpg`, `adam_walker.jpg`, `evelyn_walker.jpg`, `isabella_combat.jpg`, `isabella_casual.jpg`, `elena_combat.jpg`, `elena_casual.jpg`
- **Cut-Ins:** `isabella_assist.jpg`, `elena_assist.jpg`
- **Codex:** `helion_hq.jpg`, `genesis_campus.jpg`
- **Arenas:** `rift_ruins.jpg`

---

## 2. Adding a New Webtoon Story Sequence
1. Drop your new panel images into `/public/content/images/comics/`.
2. Register each `imageId` in `/src/content/manifest.json` with a relative path (`./content/images/comics/<file>.jpg`).
3. Create a JSON file in `/src/content/stories/<story_id>.json` following `StorySequence` in `/src/types/game.ts`.
4. Import and register it inside `/src/systems/contentLoader.ts` (`storiesCatalog`).

---

## 3. Android Studio / Capacitor APK Readiness Rules
- **Relative Base Path:** `vite.config.ts` sets `base: './'` so static assets load cleanly inside Android WebView (`https://localhost/` or `capacitor://localhost/`).
- **No External Image Hotlinks:** Every image and future audio clip must be bundled locally inside `/public/content/`.
- **Storage Migration Plan:** Before final Play Store / App Store build, wrap `localStorage` in a unified storage adapter backed by `@capacitor/preferences` so Android OS memory cleanup never evicts player save data.
- **App Lifecycle Plan:** Hook `@capacitor/app` `appStateChange` during native packaging to pause Phaser game loops and Web Audio cleanly when backgrounded.
- **Future Localization (`i18n`):** Keep all new UI copy in English and plan extraction into `/src/content/i18n/en.json` + `tr.json` before release.
