const manifestUrl = 'https://playloot.pages.dev/grogames/manifest.json';
const refreshMs = 60_000;
const outageGraceMs = 5 * 60_000;
let ids = new Set();
let lastSuccess = 0;
let nextRefresh = 0;
let catalogUnavailable = false;

export async function isPublishedGame(gameCode) {
  const now = Date.now();
  if (now >= nextRefresh) {
    try {
      const response = await fetch(manifestUrl, {
        redirect: 'manual',
        signal: AbortSignal.timeout(4000),
        cf: { cacheTtl: 60, cacheEverything: true },
      });
      if (!response.ok) throw new Error('Catalog request failed');
      const games = await response.json();
      if (!Array.isArray(games) || !games.every(game => typeof game?.id === 'string' && game.id))
        throw new Error('Invalid game catalog');
      ids = new Set(games.map(game => game.id));
      lastSuccess = now;
      nextRefresh = now + refreshMs;
      catalogUnavailable = false;
    } catch {
      nextRefresh = now + 5000;
      catalogUnavailable = true;
    }
  }
  if (catalogUnavailable && (now - lastSuccess > outageGraceMs || !ids.has(gameCode))) {
    throw new Error('Game catalog temporarily unavailable');
  }
  return ids.has(gameCode);
}
