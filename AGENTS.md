# Bramble Hollow

- Use Phaser 3, Vite, and TypeScript. Capacitor wraps the Vite build for Android. Use Node.js 22 and commit package-lock.json when dependencies change.
- Keep features small and incremental. Reuse the shared scene and systems. Put map and item definitions in src/data, gameplay and persistence in src/systems, and scene behavior in src/scenes.
- Keep the game playable in landscape with simultaneous touch movement and action. Desktop keyboard controls are a secondary input.
- Use original colored placeholders or documented CC0 assets. Do not use Stardew Valley assets.
- Keep localStorage saves compatible. Version and migrate saves if their format changes.
- Verify changes with npm run build. Generate and build Android through GitHub Actions using JDK 17 and the Android SDK. Do not run Android builds in the Cloud workspace.
