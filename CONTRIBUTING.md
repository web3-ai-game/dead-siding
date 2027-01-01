# Contributing

Pull requests are welcome, and so are new features. Small ones can go straight to a PR. For anything big (multiplayer, a new map, a new mode), open an issue first so two people don't build the same thing.

## Ideas that need an owner

- Co-op or PvP. The rules already run without a browser, so a server could run them.
- Enemy movement and animation. They still look like bots.
- A new map, or more places to search on this one
- Graphics settings for weaker machines
- Gamepad support
- Touch controls
- A leaderboard. Raid results come from the player's browser and are only range-checked, so this needs server-side verification first.
- Firefox, Safari, Windows and Linux testing

## Ground rules

- No frameworks, bundlers or npm packages. three.js is the only dependency and it lives in `web/vendor`.
- Game rules go in `web/js/sim`. Nothing in there may touch the DOM, three.js or the network. That is what makes the tests and the server possible.
- Tuning numbers go in `web/data/feel.json`, not in code.
- No real-world brands, flags or units, and nothing taken from another game.
- Only add assets you are allowed to redistribute, and list them in `docs/ASSETS.md`.
- No keys or secrets in the repo.

Code comments are in Traditional Chinese because that is how the project started. English comments are fine in new code.

## Before you open a PR

```bash
node --test test/
```

Say what you changed and how you checked it. For anything visual, add a screenshot or a short clip.
