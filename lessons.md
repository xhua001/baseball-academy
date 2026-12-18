# Baseball Academy — Project Lessons & Guardrails

1. **TypeScript & Strictness**: Always verify `npm run build` (`tsc --noEmit && vite build`) and `npm test` (`vitest run`) after every phase.
2. **Existing Field & API Contracts (v3.0.1)**:
   - `SfxKind` uses `'fastball'` (not `'pitch'`).
   - `matchEngine.ts` chemistry fields are `clutchPowerBonus`, `sluggingSuppress`, `doublePlayBonus`.
   - `getAptitudeDefenseMultiplier` takes 1 argument (`aptitude`).
   - `v13Remediation.test.ts` asserts campus zoom floor `0.42`.
   - Keep `vite.config.ts` `base: './'` intact so Windows EXE / Android Capacitor relative asset paths (`./assets/...`) always resolve.
3. **Backward-Compatible Saves**: `src/engine/saveManager.ts` must gracefully hydrate older v2/v3 saves without crashing or wiping player progress, managers, or unlocked CGs.
4. **Asset Fallback**: New v4 GPT heroine sprites (`public/assets/manga/heroines/<id>/<expr>.webp`) and CGs (`public/assets/manga/cg/v4_*.webp`) may not exist on disk before GPT art import; UI must fall back gracefully (`<expr>.webp` -> `normal.webp` -> existing v3 manager/CG artwork or styled anime silhouette) with zero broken `<img>` icons.
5. **Protected Unrelated Files**: Never delete or modify `releases/`, `android/`, `ios/`, or existing v3.0.1 tests unless extending them compatibly.
