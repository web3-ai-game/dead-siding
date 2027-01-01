# Dead Siding

A first-person raid shooter that runs in a browser tab. Pick your loadout, go into a rail yard at night, search crates and bodies, and get out through a gate on the far side within eight minutes. Die in there and your armor, grenades and medkits are gone.

**Play it: https://dead-siding.35-185-241-146.sslip.io** (desktop Chrome, first load is about 33 MB)

No game engine, no bundler, no npm install. three.js is the only dependency, and it is in the repo.

![Lobby](docs/lobby.jpg)

| | |
|---|---|
| ![Store](docs/store.jpg) | ![Going in](docs/rail-gate.jpg) |

It was built by Claude, directed by one person who doesn't write code. The first playable version took about an hour.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer and desktop Chrome with WebGPU.

```bash
git clone https://github.com/web3-ai-game/dead-siding.git
```

```bash
cd dead-siding && node server/server.mjs
```

Open http://127.0.0.1:8793. The first load is about 33 MB.

Controls: WASD to move, Shift to run or steady a scope, right click to aim, R to reload, Q or 1 2 3 to switch weapon, E to search, G for a grenade, F for a medkit, L for the flashlight.

## How it works

| Folder | What is in it |
|---|---|
| `web/js/sim` | The rules: movement, ballistics, enemies, raids, money. No DOM and no three.js, so Node can run them too |
| `web/js` | Drawing and sound. Reads the state of the rules and never changes it |
| `web/data/feel.json` | Every tuning number |
| `server` | Static files, Google sign-in and cloud saves. Plain Node, no packages |
| `tools` | Builds the map, traces the baked lighting, makes textures and sounds |
| `blend` | Blender scripts that make the soldiers and weapons |
| `test` | Rule and server tests, plus scripts that play the game in headless Chrome |

Lighting is path traced offline and baked. Wet-floor reflections are traced every frame.

## Test

```bash
node --test test/
```

## Host it

The live site runs on one small Ubuntu server behind Caddy: `bash deploy/pack.sh out.tgz` builds the package and `deploy/setup.sh` installs or updates it. The `Dockerfile` runs on Cloud Run or anywhere else that takes a container. Two optional settings turn on accounts:

- `GOOGLE_ID`: a Google OAuth client ID for a web app. Add your site, with a trailing slash, as an authorized redirect URI. Only the `openid` scope is requested, so the server never sees names or email addresses.
- `FIRESTORE`: `projects/PROJECT/databases/DATABASE`, where saves are kept. The service account needs the Cloud Datastore User role.

Without them everyone plays as a guest and progress stays in the browser.

## What is rough

- Single player only.
- Enemies still move like bots.
- It has only been run in Chrome on an Apple silicon Mac. Reports from other machines are useful.
- Raid results come from the player's browser. The server range-checks them but does not replay them, so cheating is possible.
- There is an older, larger map at `?map=river` with waves instead of raids. It is not maintained.
- The trailer was rendered in this engine with choreographed fights. It is not a recording of someone playing.

## Contributing

Pull requests and new features are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for ideas that need an owner.

## License

Code is MIT. Assets are CC0, OFL or MIT, listed in [docs/ASSETS.md](docs/ASSETS.md).
