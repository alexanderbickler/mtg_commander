// Vercel serverless function: lists EDHREC decks for a commander so the page can offer them to pick from.
//   GET /api/edhrec?commander=<name>[&bracket=2-5][&sort=recent|price][&limit=1-30]
// EDHREC publishes one JSON file per commander (json.edhrec.com/pages/decks/<slug>.json) with a row for every deck:
// its id, save date, price, salt score, bracket and tags. The file is several megabytes and sends no CORS permission,
// so this function reads it and sends back only a short list. A chosen deck is then loaded through api/deck.js
// (edhrec.com/deckpreview/<id>), the same as a pasted EDHREC link.
"use strict";

const {allowedOrigin, FetchError, UA} = require("./deck.js");

const HOST = "https://json.edhrec.com/pages/decks/";
const TIMEOUT_MS = 9000;
const MAX_BYTES = 40 * 1024 * 1024;   // the biggest commander files are about 12 MB

// "Atraxa, Praetors' Voice" -> "atraxa-praetors-voice"; a double-faced "A // B" uses the front face.
function slugify(name){
  return String(name || "").split("//")[0]
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Slugs to try, best first. One commander: its slug. Partners: the pair in both orders, then each on its own.
function candidates(commander){
  const names = String(commander || "").split(/\s*(?:\+|;)\s*/).map(s => s.trim()).filter(Boolean).slice(0, 2);
  const slugs = names.map(slugify).filter(Boolean);
  if (slugs.length === 2){
    const sorted = [...slugs].sort();
    return [{slug: sorted.join("-"), pair: true}, {slug: slugs.join("-"), pair: true}, ...slugs.map(slug => ({slug, pair: false}))]
      .filter((c, i, all) => all.findIndex(x => x.slug === c.slug) === i);
  }
  return slugs.map(slug => ({slug, pair: false}));
}

// EDHREC answers a missing page with 403 "AccessDenied" from its file store, so 403 and 404 both mean "no such page".
async function loadFile(slug){
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(HOST + slug + ".json", {headers: {Accept: "application/json", "User-Agent": UA}, signal: ctrl.signal, redirect: "follow"});
    if (res.status === 404 || res.status === 403) return null;
    if (!res.ok) throw new FetchError(502, "upstream", `EDHREC answered ${res.status}.`);
    const len = parseInt(res.headers.get("content-length"), 10);
    if (len > MAX_BYTES) throw new FetchError(502, "too_big", "EDHREC's deck list for this commander is too large to read.");
    return await res.json();
  } catch (e) {
    if (e instanceof FetchError) throw e;
    throw new FetchError(504, "unreachable", e.name === "AbortError" ? "EDHREC took too long to answer." : "Couldn't reach EDHREC.");
  } finally { clearTimeout(timer); }
}

const num = (x, d = 0) => Number.isFinite(+x) ? +x : d;

// Keeps rows with a usable id, applies the bracket filter, sorts, and trims each row to what the page shows.
function summarize(file, {bracket = 0, sort = "recent", limit = 12} = {}){
  const rows = Array.isArray(file && file.table) ? file.table : [];
  let list = rows.filter(r => r && typeof r.urlhash === "string" && /^[\w-]{6,40}$/.test(r.urlhash));
  const matching = bracket ? list.filter(r => num(r.bracket) === bracket) : list;
  const date = r => typeof r.savedate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.savedate) ? r.savedate : "";   // a bad date sorts last
  const sorted = [...matching];
  if (sort === "price") sorted.sort((a, b) => (num(a.price, 1e9) || 1e9) - (num(b.price, 1e9) || 1e9) || date(b).localeCompare(date(a)));
  else sorted.sort((a, b) => date(b).localeCompare(date(a)));
  const counts = {};
  for (const [k, v] of Object.entries((file && file.bracket_counts) || {})) if (/^[1-5]$/.test(k) && Number.isFinite(+v)) counts[k] = +v;
  return {
    header: typeof (file && file.header) === "string" ? file.header.slice(0, 120) : "",
    total: list.length,
    matching: matching.length,
    brackets: counts,
    decks: sorted.slice(0, limit).map(r => ({
      id: r.urlhash,
      date: date(r),
      bracket: num(r.bracket),
      price: Math.round(num(r.price)),
      salt: Math.round(num(r.salt) * 10) / 10,
      creatures: num(r.creature),
      lands: num(r.land),
      tags: (Array.isArray(r.tags) ? r.tags : []).filter(t => typeof t === "string").slice(0, 4).map(t => t.slice(0, 40))
    }))
  };
}

async function browse(commander, opts){
  const tried = candidates(commander);
  if (!tried.length) throw new FetchError(400, "bad_commander", "Give a commander name.");
  for (let i = 0; i < tried.length; i++){
    const file = await loadFile(tried[i].slug);
    if (!file) continue;
    return {commander, slug: tried[i].slug, fallback: tried.length > 1 && !tried[i].pair && i > 0, ...summarize(file, opts)};
  }
  throw new FetchError(404, "not_found", "EDHREC has no deck list for that commander. Check the spelling, or paste a deck link instead.");
}

async function handler(req, res){
  const origin = allowedOrigin(req.headers && req.headers.origin, req.headers && req.headers.host);
  res.setHeader("Vary", "Origin");
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (status, body) => { res.statusCode = status; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(body)); };
  if (req.method === "OPTIONS"){ res.statusCode = 204; return res.end(); }
  if (req.method !== "GET") return send(405, {error: "method", message: "Use GET."});
  if (req.headers && req.headers.origin && !origin) return send(403, {error: "origin", message: "This site isn't allowed to browse EDHREC decks."});

  const url = new URL(req.url, "http://x");
  const get = k => String((req.query && req.query[k]) || url.searchParams.get(k) || "").trim();
  const commander = get("commander");
  if (!commander || commander.length > 200 || /[\u0000-\u001f<>]/.test(commander)) return send(400, {error: "bad_commander", message: "Give a commander name."});
  const b = parseInt(get("bracket"), 10);
  const bracket = b >= 1 && b <= 5 ? b : 0;
  const sort = get("sort") === "price" ? "price" : "recent";
  const limit = Math.min(30, Math.max(1, parseInt(get("limit"), 10) || 12));
  try {
    const out = await browse(commander, {bracket, sort, limit});
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=600");
    return send(200, out);
  } catch (e) {
    return send(e.status || 500, {error: e.code || "error", message: e.message || "Something went wrong.", ...(e.detail ? {detail: e.detail} : {})});
  }
}

module.exports = handler;
module.exports.slugify = slugify;
module.exports.candidates = candidates;
module.exports.summarize = summarize;
module.exports.browse = browse;
