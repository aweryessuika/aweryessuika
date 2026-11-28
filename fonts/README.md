# Fonts

Subset (printable ASCII plus a few punctuation marks) and embedded as data URIs in the SVGs in `assets/`, because GitHub's image proxy blocks external font requests.

| File | Font | License |
| --- | --- | --- |
| `anton.woff2` | Anton by Vernon Adams | SIL Open Font License 1.1 |
| `instrument-serif.woff2`, `instrument-serif-italic.woff2` | Instrument Serif by Instrument | SIL Open Font License 1.1 |
| `jetbrains-mono.woff2` | JetBrains Mono by JetBrains (weight 500 instance) | SIL Open Font License 1.1 |

License text: https://openfontlicense.org/open-font-license-official-text/

`metrics.json` holds each glyph's advance width so `scripts/build.mjs` can lay out text without a browser.
