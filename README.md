# PolyWar

Set up a squadron of circles, squares and triangles, then watch it fight another.

Play it at https://polywar.jkwoo.dev

By Jordan Woo and Quinn Morris.

## How it works

Everything runs in the browser. Squads you make are saved on your device, and a
share link holds the whole squad, so there are no accounts and no database.

- `web/engine.js` has the rules. A battle has no randomness, so two squads always give the same result.
- `web/app.js` draws the pages and the battles.
- `test/engine.test.mjs` checks the rules: `node --test test/engine.test.mjs`

To try it locally, serve the `web` folder, for example with `npx serve web`.
Pushing to `master` deploys it to Cloudflare.

The original 2019 version, with accounts, MongoDB and an Express server, is on
the [`server-version`](https://github.com/minersail/PolyWar/tree/server-version) branch.
