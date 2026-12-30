# The Citadel
A personal streak and nudge app. Plain JavaScript, no outside code.
- `src/core.js` rules, `src/sky.js` the picture, `src/example.js` made-up data, `src/app.js` screens.
- `node build.js` writes `dist/` (the site) and `preview.html` (one file, to try it).
- `node --test test/core.test.js` tests the rules; `node test/screens.js` uses the built app in a real browser.
- Only code and made-up examples belong here. Personal goals, names, links and data never do.
- `scan.sh` looks for secrets and personal details before anything is published.

Code: MIT, see `LICENSE`. Fonts: Philosopher and Nunito Sans, SIL Open Font License, see `licenses/`.
