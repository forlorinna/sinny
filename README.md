# Bramble Hollow

Bramble Hollow is an original top-down farming and mining RPG built with Phaser 3, Vite, and TypeScript. Grow crops through four seasons, explore 15 mine floors, and help the village restore its square. The game uses procedural pixel art and synthesized WebAudio. Once loaded, play and saves stay local to the browser or Android app.

## Play

Start a farm in one of three save slots. The garden is just below your starting tile. Face a plot and till it with the hoe, cycle to seeds and plant, then water it. Face the cottage door to enter and the bed to finish the day. Farm tools act on the outlined tile.

Follow the east path to the **mine** and farther east to the **village**. Talk to Mira for seeds and backpack upgrades, Rowan for tool upgrades, and Fern for quests. Bring the six deliveries listed on the village restoration board to see the ending. You can keep playing afterward.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move and face a tile | Drag the joystick | WASD or arrow keys |
| Use the selected tool, talk, or interact | Tap the large action button | E |
| Cycle the equipped tool | Tap the current tool | Q |
| Pause or go back | Tap Menu or the panel’s Back button | Esc |

The pause menu opens the backpack, quest log, settings, manual save, and title screen. Select a backpack item to see its uses, equip a seed variety, or eat produce. The game fits in portrait and landscape. Landscape gives the world and menus more space, and the Android activity opens in landscape.

## Gameplay decisions

- Every ten real seconds advances the clock by ten in-game minutes. Settings can change the speed. The clock pauses in menus and while the tab is hidden. Days end at the bed or at 2:00 AM. Passing out at 2:00 AM reduces next morning’s stamina.
- Crops grow after watered nights. Rain waters the whole garden. The pond refills the can, and plants outside their growing season die when the season changes. Sleeping and eating replenish stamina. Waiting seasons offer different seeds.
- The shipping bin removes items when you consign them and pays the next morning. Tools can be upgraded to copper and iron with gold and ore. Bag upgrades increase capacity from 12 to 24 to 36 slots.
- Every fifth mine floor unlocks an elevator stop. Mine rocks, buried ladders, and enemies reset overnight. Checkpoints and cleared-floor credit persist, and trees grow back on the first day of each season. Enemy drops go straight to the bag and are lost if the bag is full. Losing all health in the mine sends you back to the farm and costs a small amount of gold.
- Villagers switch between morning, working hours, and evening locations. You can give each villager one gift per day. Quests and the restoration board track progress independently.
- Sleep, area transitions, and leaving the page autosave the current slot. Save version 2 loads the prior RPG save into slot 1. The earlier prototype’s carrots and seeds become turnips, ore becomes copper, and garden plots are relocated. The prototype’s map position and mined rocks restart because the map and mine layouts changed.
- The optional scythe was omitted. Use the action button to harvest any ripe crop. Physical Android-device performance and audio have yet to be measured.

## Run and verify locally

Use Node 22 for local development. Both GitHub Actions workflows use Node 20.

```sh
npm ci
npm run dev
npm run typecheck
npm run test
npm run build
npm run preview
```

The build writes to `dist/`. Run `npm run build:android` to build just the web bundle with relative asset paths for Capacitor. The native build runs in GitHub Actions.

The optional touch smoke suite uses an installed Chromium. Start Vite with port 3000 and run the smoke suite in a second terminal:

```sh
npm run dev -- --port 3000
BRAMBLE_CHROMIUM="$(command -v chromium)" node tests/browser.mjs
```

Set `BRAMBLE_URL` to test another dev or preview URL. The browser smoke suite plays the first farming actions from a new farm and uses save fixtures for overnight, mining, and restoration scenarios.

## GitHub Pages and Android

- In **Settings → Pages**, select **GitHub Actions** as the build source. The [Pages workflow](.github/workflows/pages.yml) runs on pushes to `main` or manual dispatch and builds with `VITE_BASE=/sinny/`. After deployment, the game is available at [forlorinna.github.io/sinny](https://forlorinna.github.io/sinny/).
- Run the [Android workflow](.github/workflows/android.yml) in the **Actions** tab or push to `main`. It generates a Capacitor Android project with app ID `com.forlorinna.bramblehollow`, builds with JDK 17 and Android SDK 34, and uploads **bramble-hollow-debug-apk**. Download the artifact, unzip it, and install `app-debug.apk` on your Android device.
- Push a tag such as `v1.0.0` to attach the debug APK to the matching GitHub Release. These are debug-signed builds for direct installation.

## Architecture

- `src/data` contains maps, procedurally drawn tiles and sprites, crop and item catalogs, NPC schedules, enemies, quests, and prices.
- `src/systems` holds pure farming, time, inventory, economy, mining, community, and save logic. The WebAudio module owns the browser audio context.
- `src/scenes` and `src/entities` connect those rules to Phaser tilemaps, the camera, sprites, combat, and pooled effects.
- `src/ui` contains touch controls, HUD, menus, dialogue, and inventory views. `src/util` contains seeded randomness and the local-storage adapter.
- `tests` contains Vitest domain tests and the Chromium touch smoke suite.

The project is [MIT licensed](LICENSE).
