# Baseball Academy — Project Lessons & Guardrails

1. **TypeScript & Strictness**: Always verify `npx tsc --noEmit` (and Reviewer runs `npm test` + `npm run build` outside sandbox; inside Codex sandbox `esbuild` may throw `spawn EPERM` — do not retry `esbuild` if it throws `spawn EPERM`).
2. **Existing Field & API Contracts**:
   - `SfxKind` uses `'fastball'` (not `'pitch'`).
   - `matchEngine.ts` chemistry fields are `clutchPowerBonus`, `sluggingSuppress`, `doublePlayBonus`.
   - `getAptitudeDefenseMultiplier` takes 1 argument (`aptitude`).
   - `v13Remediation.test.ts` asserts campus zoom floor `0.42`.
   - `tests/iosPlatform.test.ts` asserts `ios/App/App.xcodeproj/project.pbxproj` `MARKETING_VERSION` matches `package.json` `version`.
   - Keep `vite.config.ts` `base: './'` intact so Windows EXE / Android Capacitor relative asset paths (`./assets/...`) always resolve.
3. **Backward-Compatible Saves**: `src/engine/saveManager.ts` must gracefully hydrate older v2/v3/v4.0/v4.1 saves without crashing or wiping progress, and `loadSettings()` / `loadNewGamePlusData()` must always merge defaults safely so partial JSON never yields `NaN` or crashes.
4. **No Temp Backup Folders in Repo Root**: Never create backup folders inside the repository working directory (use `%TEMP%` if needed).
5. **Protected Directories**: Do not delete or corrupt `releases/`, `android/`, `ios/`, or existing passing tests (extend/update cleanly only when PRD explicitly requires fixing a broken test contract).
6. **Math & Balance Lessons (v4.1 Audit)**:
   - Never multiply raw `stats.velocity` (km/h with 108 baseline) directly — scale only `(velocity - 108)` or add bounded km/h bonuses, and cap `isK <= 0.82`.
   - Always pass `state.equipmentStars` to `getEffectiveStats` / `getPlayerOverall` / `getTeamRating`.
   - Real in-match morale is `match.spiritGauge` (never rely solely on write-only `Player.morale`).
   - Always deduplicate `ActiveCombo` monthly bonuses by `comboId`, and never leave `selectedFacilityUid` freezing the campus tick clock after auto-placement.
