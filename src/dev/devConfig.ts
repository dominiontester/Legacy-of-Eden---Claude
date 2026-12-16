/**
 * ISOLATED DEV / QA CONFIGURATION
 * Before publishing to Google Play or Apple App Store:
 *   1) Set ENABLE_DEV_CHEAT_PANEL = false, OR
 *   2) Delete the entire /src/dev/ folder and remove the single DevCheatPanel block in /src/App.tsx.
 */
export const ENABLE_DEV_CHEAT_PANEL = import.meta.env.VITE_STORE_RELEASE !== 'true';
