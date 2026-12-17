# tadose

[![CI](https://github.com/alarboulletmarin/tadose/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/alarboulletmarin/tadose/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/alarboulletmarin/tadose)](https://github.com/alarboulletmarin/tadose/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

See what you drink. tadose draws the caffeine estimated in your body over the day: what rises after a cup, and what will still be there at bedtime. No account, no tracking: everything stays on your device. French and English.

![tadose on a phone: a dithered curve of the caffeine estimated in the body, 112 mg now, with the bedtime estimate below. Free, no account, open source.](docs/images/tadose-github.png)

[Open tadose](https://tadose.app) · [Changelog](CHANGELOG.md) · [The science](docs/SCIENCE.md) · [Specification](docs/SPEC.md)

## Why tadose

- **One curve, one glance.** From 6 am to 2 am, a dithered curve shows the caffeine estimated in your body, its peak and where it is heading.
- **Bedtime, first.** tadose tells you how much will be left when you go to bed, and why. The bedtime sheet sets that estimate against the EFSA reference of 100 mg at bedtime: a threshold, never a goal.

  ![The bedtime sheet: about 34 mg estimated at 11:00 pm, below the 100 mg EFSA marker, with the latest time for one more coffee.](docs/images/tadose-ph-gallery-03.png)

- **One tap to log.** Three shortcuts add your usual drinks. Add one at any time of day by pointing at the curve, then move, edit or delete it without a keyboard.
- **A published model.** A one-compartment Bateman model, with a half-life of 3, 5 or 7 hours to match how fast you clear caffeine. Every number in the app is in [SCIENCE.md](docs/SCIENCE.md), with its source. tadose estimates, it does not measure, and it is not medical advice.
- **Private by design.** No account, no analytics, no server. Your intakes live in IndexedDB on your device; export them as one JSON file and import them elsewhere.
- **Works offline.** Installable as an app on a phone or a desktop. It never reloads itself: when a new version is ready, it asks.

## Run it locally

tadose is a static React app. It needs Node (the version is in `.node-version`) and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/alarboulletmarin/tadose.git
cd tadose
pnpm install
pnpm dev          # http://localhost:5173
```

`pnpm build` writes the PWA to `dist/`. Any static host serves it.

Before a pull request, run the same checks as CI:

```bash
pnpm typecheck && pnpm lint && pnpm check:i18n && pnpm check:icons && pnpm check:changelog
pnpm test         # Vitest: engine, dithering, i18n, storage
pnpm build && pnpm e2e   # Playwright: zero scroll, sheets, gestures
```

## Documentation

| Page | What it covers |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | behaviour: screens, sheets, gestures, data, acceptance criteria |
| [docs/DESIGN.md](docs/DESIGN.md) | design system: tokens, type, chart, components, motion |
| [docs/SCIENCE.md](docs/SCIENCE.md) | the model, its parameters, control values and sources |
| [CLAUDE.md](CLAUDE.md) | stack, house rules, branches and releases, in short |

These pages are in French.

## Contributing

Bug reports, sourced drinks and translations are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) (in French). For a feature, open an issue first: tadose does one thing, and the list of what it will not do is in [SPEC.md §1](docs/SPEC.md). Pull requests target `develop`; `main` only receives releases.

## Support

tadose is free and will stay free. If it is useful to you, you can [buy me a coffee on Ko-fi](https://ko-fi.com/andrealarboulletmarin). Decaf counts.

## License

[AGPL-3.0](LICENSE). The Mona Sans font (GitHub) is under the [SIL Open Font License 1.1](licenses/mona-sans-OFL.txt).
