# Bonus Game

A pixel-art brawler where every stage is the bonus stage. Pick a fighter, smash cars, crates, walls and one very large robot before the clock runs out.

```
npm install
npm run dev      # play at http://localhost:5173/street-buster/
npm test         # save, shop, data and platform checks
npm run build    # production build in dist/
npm run deploy   # publish dist/ to GitHub Pages

npm run dev:run    # the RUN.world version, with RUN's Playground around it
npm run build:run  # the RUN.world build, in dist-run/
npm run deploy:run # build it and upload it to RUN.world
```

Add `?unlock=all` to the URL to open every fighter, skill and stage for testing. That session is not saved.

## Controls

| Action | Keys | Phone | Gamepad (Xbox) |
| --- | --- | --- | --- |
| Move, jump, crouch | Arrows or WASD | Joystick, or JUMP | Stick or d-pad, A to jump |
| Punch, kick | Z, X or J, K | PUNCH, KICK (hold to repeat) | X, B |
| Skill 1, skill 2 | C, V or U, I | The two picture buttons | LB, RB |
| Super (full meter) | Space or L | SUPER | Y |
| Dash | Shift, or double-tap a direction | DASH, or flick the joystick twice | LT, RT, or flick the stick twice |
| Pause | Esc or P | Top right corner | Menu |

**Controllers** work everywhere in the game, menus included: A confirms, B goes back, and the right stick scrolls. Connect one and press any button on it. The game then shows that controller's own buttons (Xbox, PlayStation or Nintendo), and a phone hides the buttons on its screen until a finger touches it again. If the controller is unplugged or runs out of battery, the fight pauses.

The game shows the same list with pictures in Settings, in How To Play, in the pause menu and before a new player's first fight.

Keep pressing punch for a combo: jab, cross, haymaker. Hold down while you punch for a second one: body blow, hook, rising uppercut. Down + kick is a sweep, and down + kick in the air is a dive.

Pressing start on the title screen makes the announcer shout "BONUS GAME!". Browsers block sound until the first press, so it can't play any earlier.

On a phone the joystick comes to wherever the left thumb lands, and a light push walks slowly. Held sideways, the game fills the screen and the camera keeps the fighter out from under the thumbs. Held upright, the controls sit below the game. `--u` in the "touch controls" part of `src/ui/styles.css` is the size of every button, and `--j` the size of the joystick.

## Weekly reward

Free gold once a day for seven days, with a big chest on day 7. Missing a day costs nothing: the week waits. The amounts are in `src/game/data/rewards.js`. RUN.world tells the game the date, so changing the phone's clock doesn't help there; the web version has to trust the device.

## Two versions

The same code makes a web version (GitHub Pages) and a [RUN.world](https://series-1.gitbook.io/rundot-docs) version. `src/platform/web.js` or `src/platform/run.js` is picked at build time, and the rest of the game imports `@platform` without knowing which one it got.

| | Web | RUN.world |
| --- | --- | --- |
| Progress | The browser's storage | The player's RUN account |
| Leaderboard | The player's own ten best runs per stage | The same, plus world rankings for this week and all time |
| Ads | None | In RUN's phone app only |
| Vibration, full screen, back button | No | Where the device has them |

**Keep the RUN SDK out of the web version.** Until 2028 its licence only allows it in the RUN version of a game. `run.js` and `vite.config.js` are the only files that may import it, and a test checks the rest.

**Ads** come from RUN and need no account or key here. Watching one doubles the gold of a run or of the weekly reward, and is always the player's choice. A short ad may also come between two runs: not before the third run, then at most every third run and every three minutes. Those numbers are at the top of `src/platform/ad-breaks.js`. Where RUN shows no ads, the game doesn't mention them.

The game is registered on RUN.world as "Bonus Game". `game.config.prod.json` holds its game ID, so keep that file.

- `npm run deploy:run` builds and uploads a new private version.
- `npm run build:run`, then `rundot deploy --public`, sends a version to RUN's review for everybody.
- `rundot store-page set --description-file ./store/description.txt`, then `rundot store-page submit`, changes the description.
- `rundot game set-keywords "..."` changes the type of game. RUN has no other field for it, and uses the keywords for search and recommendations. The list is in `store/keywords.txt`.

RUN runs the game without an origin of its own, so an image or sound may only be read if it was requested with CORS. Check a new version on its private link, not only on this computer.

`rundot predeploy --dist-dir ./dist-run` runs RUN's checks without uploading anything. The two "unquantized PNG" warnings are backgrounds with soft glows, which need more than 256 colours.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/game/data/` | Fighters, skills, stages, upgrades: names, prices, times, star targets |
| `src/game/data/cars.js` | The cars: shapes, paint jobs, hit boxes |
| `src/game/data/effects.js` | Sizes of the skill pictures: boulder, orb, kunai, phoenix, drill |
| `src/game/data/frames.js` | Every punch, kick and pose: which key poses, and when |
| `src/game/data/songs.js` | The soundtrack, one song per stage, written as riffs, leads and drum beats |
| `src/game/director.js` | What appears in each stage and wave, and Rush mode |
| `src/game/fighter.js` | Movement and the attack table (damage, reach, timing) |
| `src/game/skills.js` | One script per skill and super |
| `src/game/targets/` | Everything breakable, plus the bosses |
| `src/game/engine/` | Rendering, input, effects, sounds, and `band.js`, which plays the songs |
| `src/game/data/rewards.js` | Gold for each day of the weekly reward |
| `src/game/data/tips.js` | The tips in How To Play and on the loading screens |
| `src/ui/` | Menus and screens (React) |
| `src/ui/screens/LoadingScreen.jsx` | The loading screen at the start and the one before each stage |
| `src/ui/components/ControlsGuide.jsx` | The controls with pictures and plain words |
| `src/ui/components/TouchControls.jsx` | The joystick and the buttons on phones |
| `src/save.js` | Progress, shop rules and rewards |
| `src/platform/pad.js` | Reads the controller, and knows what each brand prints on its buttons |
| `src/platform/` | Everything that differs between the web and RUN.world: saving, ranking, ads, today's date, pausing, vibration |
| `rundot/leaderboard.config.json` | The RUN.world ranking boards and the limits a score must respect |
| `public/thumbnail.jpg` | The picture on RUN.world. It must be a JPG of exactly 512 x 512. The full-size one is `art/source/thumbnail.jpg` |
| `store/` | The description and the keywords for the RUN.world page |
| `public/art/` | The images the game loads |
| `art/source/` | The original artwork, kept for reference; the game no longer uses it |
| `src/game/engine/impacts.js` | How punches, kicks and every material sound, hit and broken |
| `public/voice/` | The announcer, and one shout per skill in `skills/`. Replace a file to change the voice |
| `tools/art/` | Scripts that draw everything in `public/art/` |

## Changing the art

Any PNG in `public/art/` can be painted over by hand, as long as its size stays the same. `npm run art` regenerates **all** of them and overwrites hand edits; use `npm run art -- targets` (or `fighters`, `cars`, `backgrounds`, `effects`, `icons`) to rebuild one group.
