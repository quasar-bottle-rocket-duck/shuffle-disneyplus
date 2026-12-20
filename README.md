# Shuffle+ for Disney+

A bookmarklet that plays a random episode of the Disney+ series you're on.

- **From a series page:** picks a random season, then a random episode, and starts it.
- **From the player (playing or paused):** goes back to that series and queues up a *different* random episode, without reloading the page.

It avoids repeats: episodes you've recently played through Shuffle+ are skipped until the season runs out of fresh ones, and then the least recently played are preferred.

## Install

**Easiest:** open the [install page](https://quasar-bottle-rocket-duck.github.io/shuffle-disneyplus/) and drag the **Shuffle+** button to your bookmarks bar.

**Manually:**

1. Show your bookmarks bar (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd>).
2. Create a new bookmark named `Shuffle+`.
3. Paste the contents of [`dist/shuffle-plus.bookmarklet.txt`](dist/shuffle-plus.bookmarklet.txt) as its URL.

## Use

1. Open a series on [disneyplus.com](https://www.disneyplus.com), or start watching any episode.
2. Click **Shuffle+** in your bookmarks bar.
3. A small status message in the bottom-right corner shows what it's doing ("Picking a season…", "Playing …").

Clicking it again while it's already running does nothing, so double-clicks are safe.

## How it works

Disney+ has no shuffle feature or public API, so Shuffle+ drives the site's own UI:

1. On the player, it finds the series page you came from in the tab's history (using the [Navigation API](https://developer.mozilla.org/docs/Web/API/Navigation_API) where available) and routes the app back to it without a reload, so the script keeps running. If that history isn't available, it falls back to the last series page Shuffle+ ran on in this tab.
2. It opens the **Episodes** tab, picks a random season from the season dropdown, and scrolls the lazy-loaded episode grid until every episode has loaded.
3. It picks an episode (never the one you just left), records it in `localStorage`, and clicks it.

Nothing is sent anywhere. The only data stored is a list of recently played episode IDs (`localStorage`) and the last series page (`sessionStorage`).

## Limitations

- Disney+ changes its markup from time to time. All selectors live in the `SEL` object at the top of [`src/shuffle-plus.js`](src/shuffle-plus.js); if Shuffle+ stops working, that's the first place to look.
- Seasons are picked uniformly, then episodes within the season, so episodes in short seasons come up more often than episodes in long ones.
- Finding the Episodes tab relies on its label. English and several other languages are covered (`EPISODES_TAB` in the source); open an issue if yours isn't.
- If the series page can only be reached with a full page reload (for example, the player was opened from a bookmark in a new tab), Shuffle+ loads the series page and you need to click it once more.
- If the chosen episode has saved progress, Disney+ resumes it from where you left off.

## Development

Requires Node.js 18 or later.

```sh
npm install
npm run build   # writes dist/ and docs/index.html from src/shuffle-plus.js
npm run check   # syntax check + build (what CI runs)
```

Edit only `src/shuffle-plus.js`; everything in `dist/` and `docs/` is generated. Commit the regenerated files with your change, because CI fails if they're out of date.

| File | Purpose |
| --- | --- |
| `src/shuffle-plus.js` | Readable source |
| `dist/shuffle-plus.min.js` | Minified script |
| `dist/shuffle-plus.bookmarklet.txt` | Ready-to-paste `javascript:` URL |
| `docs/index.html` | Install page for GitHub Pages |

To publish the install page, enable GitHub Pages under **Settings → Pages**, with source **Deploy from a branch**, branch `main`, and folder `/docs`.

## Disclaimer

This is an unofficial project. It is not affiliated with, endorsed by, or sponsored by Disney. "Disney+" is a trademark of Disney Enterprises, Inc.

## License

[Apache-2.0](LICENSE)
