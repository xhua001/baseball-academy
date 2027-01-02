# Baseball Academy — Project Lessons & Guardrails

1. **TypeScript & Strictness**: Always verify `npx tsc --noEmit` (Reviewer runs `npm test` + `npm run build` outside sandbox; inside Codex sandbox `esbuild` may throw `spawn EPERM` — do not retry `esbuild` if it throws `spawn EPERM`).
2. **Existing Field & API Contracts**:
   - `SfxKind` uses `'fastball'` (not `'pitch'`).
   - `matchEngine.ts` chemistry fields are `clutchPowerBonus`, `sluggingSuppress`, `doublePlayBonus`.
   - `getAptitudeDefenseMultiplier` takes 1 argument (`aptitude`).
   - `v13Remediation.test.ts` asserts campus zoom floor `0.42`.
   - `tests/iosPlatform.test.ts` asserts `ios/App/App.xcodeproj/project.pbxproj` `MARKETING_VERSION` matches `package.json` `version`. Keep `package.json` version unchanged until final Phase 4 version sync!
   - `romanceV4.test.ts:253` asserts hydrated `state.version === 4` — keep `state.version = 4` in `saveManager.ts`!
   - Keep `vite.config.ts` `base: './'` intact so Windows EXE / Android Capacitor relative asset paths (`./assets/...`) always resolve.
3. **v5.2.0 TapTap Trial Compliance Guardrail (CRITICAL)**:
   - NEVER break or remove `src/channel.ts`, `src/trialPolicy.ts`, `src/components/TrialPrivacy.tsx`, `src/components/TrialBackupPanel.tsx`, `src/engine/trialImport.ts`, `src/engine/trialPicker.ts`, `src/tapBackup.ts`, `taptap.channel.json`, or any of the 273 existing passing tests (`trial*.test.ts`).
   - ALL v6.0 features MUST be **100% offline** with **ZERO external HTTP/CDN/analytics/SDK calls**, and must respect `IS_TAPTAP_TRIAL` (`src/channel.ts`) where external promotion copy or file downloads need trial-safe handling.
4. **Backward-Compatible Saves**: `src/engine/saveManager.ts` (`hydrateLoadedState`) must gracefully hydrate `v2/v3/v4/v5.0/v5.1/v5.2` saves without crashing or wiping progress, and `loadSettings()` / `loadNewGamePlusData()` must always merge defaults safely.
5. **No Temp Backup Folders in Repo Root**: Never create backup folders inside the repository working directory (use `%TEMP%` if needed).
6. **Math & Balance Lessons**:
   - Never multiply raw `stats.velocity` (km/h with 108 baseline) directly — scale only `(velocity - 108)` or add bounded km/h bonuses, and cap `isK <= 0.82`.
   - Always pass `state.equipmentStars` to `getEffectiveStats` / `getPlayerOverall` / `getTeamRating`.
   - Cap `state.newsTicker` to 12 entries.
