// Vercel serverless function: GET /api/popular?commander=<exact card name>&bracket=<1-5>&colors=<WUBRG letters, optional>
// Returns the cards played most often in popular public Archidekt decks for that commander, for the rater's Deck Optimizer:
//   {source, commander, fallback, decks: [{id, name, url, bracket, views}], cards: [{name, n, cats: ["Ramp", ...]}]}
//
// It reads Archidekt's public deck search, takes the most-viewed Commander decks (preferring ones tagged at or below the asked
// bracket), and counts how many of them play each card. Results are cached for a day per commander and bracket.
// Archidekt is the only source: Moxfield has no public search this tool is approved to use.

const {allowedOrigin, FetchError, getJson, ARCHIDEKT_UA} = require("./deck.js");

const MAX_DECKS = 12;          // deck lists read per request (each is a ~200 KB download)
const MIN_PREFERRED = 6;       // below this many decks at the right bracket, top up with the most viewed of any bracket
const BASIC = /^(snow-covered )?(plains|island|swamp|mountain|forest|wastes)$/i;
const COLOR_NAME = {W: "White", U: "Blue", B: "Black", R: "Red", G: "Green"};
const SKIP_CATS = new Set(["commander", "sideboard", "maybeboard", "tokens", "considering", "acquireboard", "creature", "creatures", "artifact", "artifacts", "enchantment", "enchantments", "instant", "instants", "sorcery", "sorceries", "planeswalker", "planeswalkers", "land", "lands", "battle", "battles", "other", "uncategorized"]);

const headers = () => ({"User-Agent": process.env.ARCHIDEKT_USER_AGENT || ARCHIDEKT_UA});

async function search(params){
  const q = new URLSearchParams({orderBy: "-viewCount", deckFormat: "3", ...params});
  const j = await getJson("https://archidekt.com/api/decks/v3/?" + q, headers());
  return Array.isArray(j.results) ? j.results : [];
}

// Complete 100-card public lists, most-viewed first; ones tagged at or below the bracket come first.
function pick(results, bracket){
  const ok = results.filter(d => d && !d.private && d.size >= 95 && d.size <= 110);
  const fits = d => d.edhBracket == null || bracket >= 5 || d.edhBracket <= bracket;
  const first = ok.filter(fits);
  const chosen = first.length >= MIN_PREFERRED ? first : [...first, ...ok.filter(d => !fits(d))];
  return chosen.slice(0, MAX_DECKS);
}

// One Archidekt deck JSON → [{name, cats}] for the main deck (no commander, sideboard, maybeboard or basic lands).
function cardsOf(d){
  const cats = d.categories || [];
  const outside = new Set(cats.filter(c => c.includedInDeck === false).map(c => c.name));
  const premier = new Set(cats.filter(c => c.isPremier).map(c => c.name));
  const out = [];
  (d.cards || []).forEach(c => {
    const name = (c.card && c.card.oracleCard && c.card.oracleCard.name) || (c.card && c.card.name);
    const inCats = c.categories || [];
    if (!name || BASIC.test(name)) return;
    if (inCats.length && inCats.every(x => outside.has(x))) return;
    if (inCats.some(x => x === "Commander" || premier.has(x))) return;
    out.push({name, cats: inCats.filter(x => !SKIP_CATS.has(x.toLowerCase()))});
  });
  return out;
}

async function popular(commander, bracket, colors){
  let results = commander ? await search({commanderName: commander}).catch(e => { if (e.code === "unreachable" || e.code === "blocked") throw e; return []; }) : [];
  let picked = pick(results, bracket), fallback = "";
  if (picked.length < 4 && colors){
    const names = [...colors].map(c => COLOR_NAME[c]).filter(Boolean);
    if (names.length){ picked = pick(await search({colors: names.join(",")}), bracket); fallback = "colors"; }
  }
  if (!picked.length) throw new FetchError(404, "no_decks", "No public Archidekt decks found for this commander.");
  const settled = await Promise.allSettled(picked.map(d => getJson(`https://archidekt.com/api/decks/${d.id}/`, headers())));
  const decks = [], tally = new Map();
  settled.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const meta = picked[i];
    decks.push({id: meta.id, name: String(meta.name || "").slice(0, 80), url: "https://archidekt.com/decks/" + meta.id, bracket: meta.edhBracket ?? null, views: meta.viewCount || 0});
    const seen = new Set();
    cardsOf(r.value).forEach(c => {
      if (seen.has(c.name)) return; seen.add(c.name);           // a card counts once per deck
      const t = tally.get(c.name) || {name: c.name, n: 0, cats: new Map()};
      t.n++; c.cats.forEach(x => t.cats.set(x, (t.cats.get(x) || 0) + 1));
      tally.set(c.name, t);
    });
  });
  if (!decks.length) throw new FetchError(502, "upstream", "Couldn't read any of the popular decks.");
  const min = decks.length >= 6 ? 2 : 1;
  const cards = [...tally.values()].filter(t => t.n >= min).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 400)
    .map(t => ({name: t.name, n: t.n, cats: [...t.cats].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0])}));
  return {source: "Archidekt", commander, fallback, decks, cards};
}

async function handler(req, res){
  const origin = allowedOrigin(req.headers && req.headers.origin, req.headers && req.headers.host);
  if (origin){ res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (status, body) => { res.statusCode = status; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(body)); };
  if (req.method === "OPTIONS"){ res.statusCode = 204; return res.end(); }
  if (req.method !== "GET") return send(405, {error: "method", message: "Use GET."});
  if (req.headers && req.headers.origin && !origin) return send(403, {error: "origin", message: "This site isn't allowed to use the deck optimizer."});

  const url = new URL(req.url, "http://x");
  const q = (req.query && req.query.commander) || url.searchParams.get("commander") || "";
  const commander = String(q).trim();
  if (commander.length > 160 || /[\u0000-\u001f<>]/.test(commander)) return send(400, {error: "bad_commander", message: "That commander name isn't valid."});
  const bracket = Math.min(5, Math.max(1, parseInt((req.query && req.query.bracket) || url.searchParams.get("bracket"), 10) || 3));
  const colors = String((req.query && req.query.colors) || url.searchParams.get("colors") || "").toUpperCase().replace(/[^WUBRG]/g, "").slice(0, 5);
  if (!commander && !colors) return send(400, {error: "bad_commander", message: "Give a commander name."});
  try {
    const out = await popular(commander, bracket, colors);
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return send(200, out);
  } catch (e) {
    return send(e.status || 500, {error: e.code || "error", message: e.message || "Something went wrong.", ...(e.detail ? {detail: e.detail} : {})});
  }
}

module.exports = handler;
module.exports.pick = pick;
module.exports.cardsOf = cardsOf;
module.exports.popular = popular;
