/*!
 * Shuffle+ — play a random episode of the Disney+ series you're on.
 * Run it from a series page, or straight from the player while an episode is
 * playing or paused, and it queues up another random episode of that series.
 * https://github.com/quasar-bottle-rocket-duck/shuffle-disneyplus · Apache-2.0
 */
(async () => {
  const CONFIG = {
    recentLimit: 100, // played episodes remembered so shuffles avoid repeats
    settleRounds: 4, // unchanged scroll passes before the episode list counts as fully loaded
    maxScrollRounds: 80,
    busyTimeout: 60000, // ignore a stale "already running" flag after this long
  };

  const SEL = {
    tab: '[data-testid="details-page-tab"]',
    activePanel: '[data-testid="tab-panel--active"]',
    dropdownButton: '[data-testid="dropdown-button"]',
    dropdownOption: '[data-testid="dropdown-list"] [role="option"]',
    episode: '[data-testid="set-grid"] a[data-testid="set-item"][href*="/play/"]',
    paginationSpy: '[data-testid="grid-pagination-spy"]',
  };

  const KEY = {
    busy: "shufflePlusBusy",
    series: "shufflePlus.seriesUrl",
    recent: "shufflePlus.recent",
  };

  const EPISODES_TAB = /episod|epizod|jakso|aflevering|エピソード|에피소드|剧集|劇集/i;
  const DETAILS_PATH = /\/(?:browse\/entity-|series\/)/;
  const PLAY_PATH = /\/(?:play|video)\/([^/?#]+)/;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (sel, root = document) => root?.querySelector(sel) ?? null;
  const $$ = (sel, root = document) => (root ? [...root.querySelectorAll(sel)] : []);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const text = (el) => (el?.getAttribute("title") || el?.textContent || "").trim();
  const pathOf = (url) => new URL(url, location.href).pathname;
  const playId = (url) => PLAY_PATH.exec(pathOf(url))?.[1] ?? null;
  const isDetailsUrl = (url) => DETAILS_PATH.test(pathOf(url));
  const activePanel = () => $(SEL.activePanel);
  const episodeTiles = (panel) => $$(SEL.episode, panel);
  const findEpisodesTab = () => $$(SEL.tab).find((t) => EPISODES_TAB.test(t.textContent)) ?? null;

  async function waitFor(fn, timeout = 8000, interval = 100) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await sleep(interval);
    }
    return null;
  }

  function load(area, key, fallback) {
    try {
      const raw = window[area].getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function save(area, key, value) {
    try {
      window[area].setItem(key, JSON.stringify(value));
    } catch {}
  }

  function recentEpisodes() {
    const list = load("localStorage", KEY.recent, []);
    return Array.isArray(list) ? list : [];
  }

  function remember(id) {
    if (!id) return;
    const list = recentEpisodes().filter((x) => x !== id);
    list.push(id);
    save("localStorage", KEY.recent, list.slice(-CONFIG.recentLimit));
  }

  function toast(msg, ms = 3000) {
    let el = document.getElementById("shuffle-plus-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "shuffle-plus-toast";
      el.setAttribute("role", "status");
      el.style.cssText =
        "position:fixed;right:24px;bottom:24px;z-index:2147483646;max-width:360px;padding:10px 14px;" +
        "border-radius:8px;background:rgba(20,22,30,.95);color:#fff;font:14px/1.4 system-ui,sans-serif;" +
        "box-shadow:0 6px 20px rgba(0,0,0,.45);pointer-events:none";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    clearTimeout(el._timer);
    if (ms) el._timer = setTimeout(() => el.remove(), ms);
  }

  // Most recent same-origin history entry that is a details page (Navigation API, where supported).
  function previousDetailsEntry() {
    const nav = window.navigation;
    const index = nav?.currentEntry?.index ?? -1;
    if (index < 1) return null;
    return nav.entries().slice(0, index).reverse().find((e) => e.url && isDetailsUrl(e.url)) ?? null;
  }

  // Route the single-page app without a reload, so this script keeps running.
  function softNavigate(url) {
    history.pushState(null, "", url);
    dispatchEvent(new PopStateEvent("popstate", { state: null }));
  }

  async function returnToSeries() {
    toast("Heading back to the series page…", 0);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});

    const arrived = async (go, timeout) => {
      try {
        await go();
      } catch {}
      return waitFor(findEpisodesTab, timeout);
    };

    const entry = previousDetailsEntry();
    if (entry?.sameDocument && (await arrived(() => window.navigation.traverseTo(entry.key).committed, 15000))) return;

    const url = entry?.url ?? load("sessionStorage", KEY.series, null);
    if (url && (await arrived(() => softNavigate(url), 8000))) return;

    // No Navigation API and nothing saved: going back is what the player's own back arrow does.
    if (!url && !window.navigation && history.length > 1 && (await arrived(() => history.back(), 10000))) return;

    if (url) {
      location.assign(url);
      throw new Error("reloading the series page. Run Shuffle+ again once it loads.");
    }
    throw new Error("couldn't tell which series this is. Open its series page and try again.");
  }

  async function openEpisodesPanel(tab) {
    if (tab.getAttribute("aria-selected") !== "true") {
      tab.click();
      await waitFor(() => tab.getAttribute("aria-selected") === "true", 3000);
    }
    const panel = await waitFor(() => {
      const p = activePanel();
      return episodeTiles(p).length ? p : null;
    });
    if (!panel) throw new Error("couldn't find the episode list.");
    return panel;
  }

  // Returns the chosen season's label, or null for single-season shows without a dropdown.
  async function pickSeason(panel) {
    const button = $(SEL.dropdownButton, panel);
    if (!button) return null;

    toast("Picking a season…", 0);
    let options = null;
    for (let attempt = 0; attempt < 3 && !options; attempt++) {
      if (button.getAttribute("aria-expanded") !== "true") button.click();
      options = await waitFor(() => {
        const opts = $$(SEL.dropdownOption);
        return opts.length ? opts : null;
      }, 1500);
    }
    if (!options) throw new Error("couldn't open the season list.");

    const seasons = options.filter((o) => /\d/.test(text(o)));
    const choice = pick(seasons.length ? seasons : options);
    const season = text(choice);
    const alreadySelected = text(button) === season;
    const firstBefore = episodeTiles(panel)[0]?.href;
    choice.click();

    if (!alreadySelected) {
      const switched = await waitFor(() => {
        const p = activePanel();
        const first = episodeTiles(p)[0]?.href;
        return text($(SEL.dropdownButton, p)) === season && first && first !== firstBefore;
      }, 10000);
      if (!switched) throw new Error(`timed out loading ${season}.`);
    }
    await waitFor(() => !$$(SEL.dropdownOption).length, 1000);
    return season;
  }

  // The grid lazy-loads as you scroll, so keep scrolling until the tile count stops changing.
  async function loadAllEpisodes() {
    const startY = window.scrollY;
    let last = -1;
    let stableRounds = 0;
    for (let i = 0; i < CONFIG.maxScrollRounds && stableRounds < CONFIG.settleRounds; i++) {
      const p = activePanel();
      const tiles = episodeTiles(p);
      ($(SEL.paginationSpy, p) || tiles[tiles.length - 1])?.scrollIntoView({ block: "end" });
      await sleep(300);
      const n = episodeTiles(activePanel()).length;
      if (n === last) stableRounds++;
      else {
        stableRounds = 0;
        last = n;
      }
    }
    window.scrollTo({ top: startY });
    return episodeTiles(activePanel());
  }

  // Never the episode you just left; otherwise prefer never-played, then least-recently-played.
  function pickEpisode(tiles, currentId) {
    const recent = recentEpisodes();
    const rank = (t) => recent.indexOf(playId(t.href));
    const others = tiles.filter((t) => playId(t.href) !== currentId);
    const pool = others.length ? others : tiles;
    const unplayed = pool.filter((t) => rank(t) < 0);
    if (unplayed.length) return pick(unplayed);
    const oldestFirst = [...pool].sort((a, b) => rank(a) - rank(b));
    return pick(oldestFirst.slice(0, Math.ceil(oldestFirst.length / 2)));
  }

  const episodeName = (tile) =>
    (tile.getAttribute("aria-label") || "").split(/\s+(?:Rated|Select to watch)/)[0].trim();

  const root = document.documentElement;
  if (Date.now() - Number(root.dataset[KEY.busy]) < CONFIG.busyTimeout) {
    toast("Shuffle+ is already running…");
    return;
  }
  root.dataset[KEY.busy] = String(Date.now());

  try {
    if (!/(?:^|\.)disneyplus\.com$/.test(location.hostname)) {
      throw new Error("open a Disney+ series page or episode first.");
    }

    const currentId = playId(location.href);
    if (currentId) {
      remember(currentId);
      await returnToSeries();
    }

    const tab = await waitFor(findEpisodesTab, 2000);
    if (!tab) throw new Error("open a Disney+ series page or episode first.");
    save("sessionStorage", KEY.series, location.href);

    const panel = await openEpisodesPanel(tab);
    const season = await pickSeason(panel);

    toast(`${season ?? "Episodes"}: loading episodes…`, 0);
    const tiles = await loadAllEpisodes();
    if (!tiles.length) throw new Error("no episodes found.");

    const episode = pickEpisode(tiles, currentId);
    remember(playId(episode.href));
    toast(`Playing ${episodeName(episode) || "a random episode"}`);
    episode.click();
  } catch (err) {
    toast(`Shuffle+: ${err.message}`, 5000);
  } finally {
    delete root.dataset[KEY.busy];
  }
})();
