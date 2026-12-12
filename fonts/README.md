# Fonts

The two typefaces the app uses, kept in the repo so the page needs no outside service:

- **Archivo** (variable, weights 400 to 700), by the Archivo Project Authors. License: `OFL-Archivo.txt`.
- **IBM Plex Mono** (weights 400, 500, 600), by IBM. License: `OFL-IBM-Plex-Mono.txt`.

Both are under the SIL Open Font License 1.1. The files are the unmodified Google Fonts web files for the Latin and Latin Extended character sets, downloaded in December 2026. Other scripts (Greek letters in labels, for example) fall back to system fonts, as they did when the fonts loaded from Google.

The `@font-face` rules that use these files are near the top of `index.html`.
