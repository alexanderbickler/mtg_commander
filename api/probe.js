// TEMPORARY diagnostic, not for merge: which ways of reaching Archidekt work from Vercel's network?
const UA = "CommanderBracketRater/1.0 (+https://alexanderbickler.github.io/mtg_commander/)";
const ID = "27142389";
const variants = {
  api_ua:        ["https://archidekt.com/api/decks/" + ID + "/", {"User-Agent": UA, Accept: "application/json"}],
  api_small_ua:  ["https://archidekt.com/api/decks/" + ID + "/small/", {"User-Agent": UA, Accept: "application/json"}],
  api_www_ua:    ["https://www.archidekt.com/api/decks/" + ID + "/", {"User-Agent": UA, Accept: "application/json"}],
  api_default:   ["https://archidekt.com/api/decks/" + ID + "/", {Accept: "application/json"}],
  api_noaccept:  ["https://archidekt.com/api/decks/" + ID + "/", {"User-Agent": UA}],
  page_ua:       ["https://archidekt.com/decks/" + ID, {"User-Agent": UA, Accept: "text/html"}],
  export_ua:     ["https://archidekt.com/api/decks/" + ID + "/export/?format=txt", {"User-Agent": UA}]
};
module.exports = async (req, res) => {
  const out = {region: process.env.VERCEL_REGION, results: {}};
  await Promise.all(Object.entries(variants).map(async ([k, [url, headers]]) => {
    try {
      const r = await fetch(url, {headers, redirect: "follow", signal: AbortSignal.timeout(8000)});
      const t = await r.text();
      out.results[k] = {status: r.status, server: r.headers.get("server"), mitigated: r.headers.get("cf-mitigated"), ct: r.headers.get("content-type"), bytes: t.length, head: r.ok ? "" : t.slice(0, 120).replace(/\s+/g, " ")};
    } catch (e) { out.results[k] = {error: String(e.message || e)}; }
  }));
  res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(out, null, 1));
};
