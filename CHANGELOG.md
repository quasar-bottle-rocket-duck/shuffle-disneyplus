# Changelog

## 1.1.0

### Added

- Runs from the player (playing or paused): returns to the series page without a reload and queues a different random episode.
- Avoids repeats by remembering recently played episodes, then preferring the least recently played once a season is exhausted.
- Episodes-tab detection for several non-English labels.
- Build step (`npm run build`) that generates the bookmarklet and a GitHub Pages install page.

### Fixed

- Crash when the active tab panel briefly disappears while Disney+ re-renders, for example while switching seasons.
- A stuck "already running" flag can no longer block the bookmarklet forever; it expires after 60 seconds.
- Host check no longer accepts look-alike domains that merely end in `disneyplus.com`.
- The bookmarklet is prefixed with `void`, so browsers never replace the page with its return value.

### Changed

- Running it while it's already busy now shows a message instead of doing nothing silently.
- The status message is announced to screen readers (`role="status"`).

## 1.0.0

- Initial bookmarklet: picks a random season and episode from a Disney+ series page.
