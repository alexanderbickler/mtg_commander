// Vercel serverless function: GET /api/popular?commander=<exact card name>&bracket=<1-5>&colors=<WUBRG letters, optional>
// Returns the cards played most often in popular public Archidekt decks for that commander, for the rater's Deck Optimizer:
//   {source, commander, fallback, decks: [{id, name, url, bracket, views}], cards: [{name, n, cats: ["Ramp", ...]}]}
//
// It reads a deck site's public deck search, takes the most-viewed Commander decks (preferring ones tagged at or below the asked
// bracket), and counts how many of them play each card. Results are cached for a day per commander and bracket.
// Sources, in order: Archidekt, then Moxfield. Moxfield's search is refused from Vercel's network even with the approved user agent
// that its deck pages accept (HTTP 403, bot protection), so it is only the backup for when Archidekt's search is refused, which it
// was for a while from Vercel. The reason a source was skipped is returned in `notes`.

const {allowedOrigin, FetchError, getJson, fromMoxfield, ARCHIDEKT_UA, UA} = require("./deck.js");

const MAX_DECKS = 12;          // deck lists read per request (each is a ~200 KB download)
const MOX_BATCH = 4;           // Moxfield deck lists read at a time, to stay polite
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

// ---- Archidekt ----
async function archidektSource(commander, bracket, colors){
  let results = commander ? await search({commanderName: commander}).catch(e => { if (e.code === "unreachable" || e.code === "blocked") throw e; return []; }) : [];
  let picked = pick(results, bracket), fallback = "";
  if (picked.length < 4 && colors){
    const names = [...colors].map(c => COLOR_NAME[c]).filter(Boolean);
    if (names.length){ picked = pick(await search({colors: names.join(",")}), bracket); fallback = "colors"; }
  }
  if (!picked.length) throw new FetchError(404, "no_decks", "No public Archidekt decks found for this commander.");
  const settled = await Promise.allSettled(picked.map(d => getJson(`https://archidekt.com/api/decks/${d.id}/`, headers())));
  const decks = [], lists = [];
  settled.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const meta = picked[i];
    decks.push({id: meta.id, name: String(meta.name || "").slice(0, 80), url: "https://archidekt.com/decks/" + meta.id, bracket: meta.edhBracket ?? null, views: meta.viewCount || 0});
    lists.push(cardsOf(r.value));
  });
  return {source: "Archidekt", fallback, decks, lists};
}

// ---- Moxfield ----
const moxHeaders = () => ({"User-Agent": process.env.MOXFIELD_USER_AGENT || UA});
// Moxfield's deck JSON → [{name, cats}] for the main deck (no commander, basic lands or sideboard).
function moxCardsOf(d){
  const x = fromMoxfield(d), out = [];
  x.cards.forEach(l => {
    const name = l.replace(/^\d+\s+/, "");
    if (name && !BASIC.test(name)) out.push({name, cats: []});
  });
  return out;
}
// Moxfield's search lists decks as {publicId, name, viewCount, ...}; read it defensively since the shape isn't documented.
function moxPick(json, bracket){
  const list = (json && (json.data || json.decks || json.results)) || [];
  const rows = list.map(d => ({id: d.publicId || d.id, name: d.name, views: d.viewCount || d.views || 0, bracket: d.bracket ?? d.autoBracket ?? null, size: d.mainboardCount ?? d.cardCount ?? null, hub: d.privacy || d.visibility}))
    .filter(d => d.id && /^[\w-]{1,64}$/.test(String(d.id)) && (d.size == null || (d.size >= 90 && d.size <= 110)) && (!d.hub || /public/i.test(String(d.hub))));
  const fits = d => d.bracket == null || bracket >= 5 || d.bracket <= bracket;
  const first = rows.filter(fits);
  return (first.length >= MIN_PREFERRED ? first : [...first, ...rows.filter(d => !fits(d))]).slice(0, MAX_DECKS);
}
async function moxfieldSource(commander, bracket){
  if (!commander) throw new FetchError(404, "no_decks", "No commander to search Moxfield for.");
  const front = commander.split(" // ")[0];
  const names = front !== commander ? [commander, front] : [commander];
  let picked = [], note = "";
  for (const name of names){
    const q = new URLSearchParams({pageNumber: "1", pageSize: "40", sortType: "views", sortDirection: "Descending", fmt: "commander", commanderCardName: name});
    let j;
    try { j = await getJson("https://api2.moxfield.com/v2/decks/search?" + q, moxHeaders()); }
    catch (e) { throw new FetchError(e.status || 502, e.code || "upstream", e.code === "not_found" ? "the search address answered 404" : (e.message || "the search failed"), e.detail); }
    picked = moxPick(j, bracket);
    if (picked.length) break;
    const rows = j && (j.data || j.decks || j.results);
    note = Array.isArray(rows) ? `the search for "${name}" listed ${rows.length} deck${rows.length===1?"":"s"}, none usable (first entry's fields: ${rows[0] ? Object.keys(rows[0]).slice(0, 14).join(", ") : "none"})` : `the search for "${name}" answered in an unexpected shape (fields: ${Object.keys(j || {}).slice(0, 10).join(", ") || "none"})`;
  }
  if (!picked.length) throw new FetchError(404, "no_decks", "No public Moxfield decks found for this commander.", note);
  const decks = [], lists = [];
  for (let i = 0; i < picked.length; i += MOX_BATCH){
    const batch = picked.slice(i, i + MOX_BATCH);
    const settled = await Promise.allSettled(batch.map(d => getJson(`https://api2.moxfield.com/v3/decks/all/${d.id}`, moxHeaders())));
    settled.forEach((r, k) => {
      if (r.status !== "fulfilled") return;
      const meta = batch[k];
      decks.push({id: meta.id, name: String(meta.name || "").slice(0, 80), url: "https://moxfield.com/decks/" + meta.id, bracket: meta.bracket, views: meta.views});
      lists.push(moxCardsOf(r.value));
    });
  }
  return {source: "Moxfield", fallback: "", decks, lists};
}

// Counts how many of the decks play each card.
function tallyLists(lists){
  const tally = new Map();
  lists.forEach(list => {
    const seen = new Set();
    list.forEach(c => {
      if (seen.has(c.name)) return; seen.add(c.name);           // a card counts once per deck
      const t = tally.get(c.name) || {name: c.name, n: 0, cats: new Map()};
      t.n++; c.cats.forEach(x => t.cats.set(x, (t.cats.get(x) || 0) + 1));
      tally.set(c.name, t);
    });
  });
  return tally;
}

async function popular(commander, bracket, colors){
  const tries = [["Archidekt", () => archidektSource(commander, bracket, colors)], ["Moxfield", () => moxfieldSource(commander, bracket)]];
  const why = [];
  for (const [name, run] of tries){
    try {
      const src = await run();
      if (src.decks.length < 3){ why.push(`${name}: only ${src.decks.length} readable deck${src.decks.length===1?"":"s"}`); continue; }
      const tally = tallyLists(src.lists);
      const min = src.decks.length >= 6 ? 2 : 1;
      const cards = [...tally.values()].filter(t => t.n >= min).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 400)
        .map(t => ({name: t.name, n: t.n, cats: [...t.cats].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0])}));
      return {source: src.source, commander, fallback: src.fallback, decks: src.decks, cards, notes: why};
    } catch (e) {
      why.push(`${name}: ${e.code === "blocked" ? "refused the request (" + (e.detail || "HTTP 403") + ")" : (e.message || "failed") + (e.detail ? " (" + e.detail + ")" : "")}`);
    }
  }
  throw new FetchError(502, "no_source", "Popular-deck lookup isn't available right now.", why.join("; "));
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
module.exports.moxPick = moxPick;
module.exports.moxCardsOf = moxCardsOf;
module.exports.tallyLists = tallyLists;
