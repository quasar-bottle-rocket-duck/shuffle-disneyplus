import { mkdir, readFile, writeFile } from "node:fs/promises";
import { minify } from "terser";

const root = new URL("../", import.meta.url);
const pkg = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
const source = await readFile(new URL("src/shuffle-plus.js", root), "utf8");

const { code } = await minify(source, {
  ecma: 2020,
  compress: { passes: 2 },
  mangle: true,
  format: { comments: false },
});

// `void` keeps browsers from replacing the page with the script's return value.
const bookmarklet = `javascript:void%20${encodeURIComponent(code)}`;

const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shuffle+ for Disney+</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; font: 16px/1.6 system-ui, sans-serif; background: #0f1117; color: #e8eaf0; }
  main { max-width: 640px; margin: 0 auto; padding: 48px 24px; }
  h1 { margin: 0 0 4px; font-size: 2rem; }
  .tagline { margin: 0 0 32px; color: #9aa3b5; }
  .install { display: inline-block; padding: 12px 22px; border-radius: 999px; background: linear-gradient(135deg, #0063e5, #00a3ff);
    color: #fff; font-weight: 600; text-decoration: none; cursor: grab; box-shadow: 0 6px 18px rgba(0, 99, 229, .4); }
  ol { padding-left: 1.2em; }
  textarea { width: 100%; height: 120px; box-sizing: border-box; background: #181b24; color: #c9cfdb; border: 1px solid #2a2f3d;
    border-radius: 8px; padding: 10px; font: 12px/1.4 ui-monospace, monospace; resize: vertical; }
  button { margin-top: 8px; padding: 6px 14px; border-radius: 6px; border: 1px solid #2a2f3d; background: #1f2330; color: #e8eaf0; cursor: pointer; }
  footer { margin-top: 48px; color: #6b7385; font-size: 13px; }
  a { color: #5fb4ff; }
</style>
</head>
<body>
<main>
  <h1>Shuffle+</h1>
  <p class="tagline">Play a random episode of any Disney+ series, from the series page or straight from the player.</p>

  <p><a class="install" href="${escapeHtml(bookmarklet)}" onclick="event.preventDefault(); alert('Drag this button to your bookmarks bar instead of clicking it.')">Shuffle+</a></p>

  <h2>Install</h2>
  <ol>
    <li>Show your bookmarks bar (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd>).</li>
    <li>Drag the <strong>Shuffle+</strong> button above onto it.</li>
  </ol>
  <p>Can't drag? Create a new bookmark and paste this as its URL:</p>
  <textarea id="code" readonly>${escapeHtml(bookmarklet)}</textarea>
  <button type="button" onclick="navigator.clipboard.writeText(document.getElementById('code').value).then(() => this.textContent = 'Copied!')">Copy</button>

  <h2>Use</h2>
  <ul>
    <li>On a series page: click <strong>Shuffle+</strong> to pick a random season and episode.</li>
    <li>While watching (playing or paused): click <strong>Shuffle+</strong> to jump to a different random episode of the same series.</li>
  </ul>

  <footer>v${escapeHtml(pkg.version)} · Not affiliated with or endorsed by Disney. · <a href="${escapeHtml(pkg.homepage ?? "")}">Source on GitHub</a></footer>
</main>
</body>
</html>
`;

await mkdir(new URL("dist/", root), { recursive: true });
await mkdir(new URL("docs/", root), { recursive: true });
await writeFile(new URL("dist/shuffle-plus.min.js", root), `${code}\n`);
await writeFile(new URL("dist/shuffle-plus.bookmarklet.txt", root), `${bookmarklet}\n`);
await writeFile(new URL("docs/index.html", root), page);

console.log(`Built Shuffle+ v${pkg.version}: ${code.length} bytes minified, ${bookmarklet.length} bytes as a bookmarklet.`);
