# Bramble Hollow

- Use Phaser 3, Vite, strict TypeScript, and Vitest. The local Node version is 22 and GitHub Actions uses Node 20. Commit package-lock.json when dependencies change.
- Keep changes incremental. Keep data tables in src/data, pure rules in src/systems, rendering in src/scenes and src/entities, touch UI in src/ui, shared helpers in src/util, and tests in tests.
- Keep touch and keyboard paths equivalent. Test simultaneous touch movement and action, landscape fit, and menus at a narrow viewport when changing controls or overlays.
- Generate game art with code and audio with WebAudio. Use the existing 16×16 tile grid and palette. Keep gameplay free of remote runtime dependencies.
- Treat local saves as persistent data. Validate fields, keep migrations, and cover schema changes with tests. Pass storage through the save API.
- Run npm run typecheck, npm run test, and npm run build before committing a milestone. Use PROGRESS.md to track milestones.
- Keep the Capacitor Android project and executable Gradle wrapper checked in. Build and sync Android in GitHub Actions with JDK 17 and the Android SDK. The local build:android script emits the web bundle with relative paths.
- Keep android/app/debug.keystore stable and use it only for debug builds. Main builds and manual workflow runs replace bramble-hollow.apk on the fixed latest GitHub Release.
