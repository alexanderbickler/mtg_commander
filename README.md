# Commander Bracket Rater

Paste a Magic: The Gathering Commander decklist or deck link and get a recommended bracket (1–5) based on Wizards of the Coast's published Commander Bracket rules (December 14, 2026 beta update), a 1–10 power level, and a breakdown of the mana base.

**Live site:** [https://alexanderbickler.github.io/commander-bracket-rater/](https://alexanderbickler.github.io/mtg_commander/)

## What it checks

The rules set a *floor*: the lowest bracket the deck can be in. Each rule below raises the floor if the deck breaks it.

| Rule | Bracket effect |
| --- | --- |
| Game Changers (59-card list, December 2026 update) | 1–3 → Bracket 3, 4–6 → Bracket 4, 7+ → Bracket 5 |
| Fast-mana Game Changers (the "Permanent Fast Mana" group) | 1–3 → Bracket 4, 4+ → Bracket 5. Sol Ring isn't a Game Changer and is fine everywhere |
| Mass land denial | Bracket 5 (Brackets 1–4 all bar it) |
| Extra turns | One extra-turn card is fine. More than one, a repeatable engine, or one plus ways to recast it → Bracket 4 |
| Two-card combos | Any known two-card combo → Bracket 4 (the old "not before turn six" wording is gone) |

### The five brackets (December 2026)

| | 1 Exhibition | 2 Battlecruiser | 3 Clash | 4 High-Power | 5 Unlimited |
| --- | --- | --- | --- | --- | --- |
| Expected setup turns | About 9 | About 8 | About 7 | About 5 | As fast as possible |
| Game Changers | None | None | Up to 3 | Up to 6 | Any |
| Fast-mana Game Changers | None | None | None | Up to 3 | Any |
| Mass land denial | No | No | No | No | Allowed |
| Extra turns | No intent for more than one | No intent for more than one | No intent for more than one | Allowed | Allowed |
| Two-card combos | No | No | No | Allowed | Allowed |

What changed from the February 2026 version: Brackets 4 and 5 were merged into one new Bracket 5, so Bracket 4 is now **High-Power** and Bracket 5 is **Unlimited** (it includes cEDH but isn't limited to it). Bracket 2 is now **Battlecruiser** and Bracket 3 is **Clash**. Bracket 3 no longer allows fast-mana Game Changers or any two-card combo, and Bracket 4 allows up to six Game Changers, three of them fast mana. Extra turns are judged by intent to take more than one, instead of "chaining".

Wizards also sorted the Game Changers into five groups: Disruption, Tutors, Resource Advantage, Permanent Fast Mana and Combo Pieces. The result page shows the deck's Game Changers under those groups.

Game Changers added in December 2026: Griselbrand, Sylvan Primordial (both unbanned), Entomb, Demonic Consultation, Tainted Pact, Displacer Kitten, Mana Drain, Mox Opal, Mox Amber and Gemstone Caverns. Removed: Biorhythm, Coalition Victory, Consecrated Sphinx and Panoptic Mirror. Source: [Wizards' announcement](https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026).

## Power level (1–10)

The page looks up every card on [Scryfall](https://scryfall.com/docs/api), scores eight factors from 0 to 10, and combines them with the formula from [CodingAce's EDH power level calculator](https://codingace.net/general/edh_power_level.html):

**Power Level = Mana Engine × 18% + Consistency × 18% + Win Pressure × 20% + Interaction × 14% + Resilience × 10% + Protection × 8% + Disruptive Pressure × 7% + Card Quality × 5%**

The weights are CodingAce's. How each factor is scored from the cards is this site's own estimate:

| Factor | Weight | Built from |
| --- | --- | --- |
| Mana Engine | 18% | Curve (30%), land count and color fixing (25%), ramp (20%), fast mana (25%) |
| Consistency | 18% | Dedicated card draw (40%), tutors (35%), synergy: commander impact and share of spells on the commander's creature types (25%) |
| Win Pressure | 20% | Win condition efficiency (55%) and expected win turn (45%) |
| Interaction | 14% | Removal, counterspells, bounce and board wipes. 18 answers score 10 |
| Resilience | 10% | Recursion, repeatable token makers and draw engines |
| Protection | 8% | Hexproof, indestructible, ward, phasing or protection, plus counterspells |
| Disruptive Pressure | 7% | Taxes, locks, discard, theft and mass land denial aimed at opponents |
| Card Quality | 5% | Game Changers, known staples, and the share of spells costing 2 or less |

The result also lists the headline deck stats: tutors, dedicated card draw, interaction/removal, win condition efficiency, mana base consistency, commander impact and average CMC.

The power level maps to a bracket:

| Power level | 1.0–3.9 | 4.0–5.9 | 6.0–6.9 | 7.0–7.9 | 8.0–10 |
| --- | --- | --- | --- | --- | --- |
| Bracket | 1 Exhibition | 2 Battlecruiser | 3 Clash | 4 High-Power | 5 Unlimited |

The recommended bracket is the higher of the power level's bracket and the rules floor above, so the power level can raise a bracket but never lower it below what the rules require. You can also mark a deck as "theme first" (lets a Bracket 2 power level with no rule violations drop to Bracket 1) or "all-out power, winning above all" (turns Bracket 4 into Bracket 5). The power bands are this site's own estimate and were not changed by the December 2026 update.

While cards are being looked up, the verdict panel shows a loading spinner, **"Rating your deck, please wait…"** and a progress bar, so a provisional bracket never flashes up and then changes. If Scryfall can't be reached, the page falls back to its built-in lists: tutors, fast mana and free interaction are shown as power signals and can move a deck from the rules floor up to Bracket 3, and the verdict is labeled "rules only".

### How the rules show up in the result

The result has no separate "Bracket rules" list. The rules still set the bracket; these sections show where:

- **Power level section:** says which rule or power band set the bracket (the *rules floor* versus the *power band*), and compares the deck's expected win turn with Wizards' setup turns (about 9, 8, 7 and 5 turns in Brackets 1–4).
- **How the power level is built:** each factor notes the rule it touches. Fast mana is counted in Mana Engine and its fast-mana Game Changers also set the floor. Any two-card combo shapes Win Pressure and is Bracket 4+. Game Changers count in Card Quality. Mass land denial counts as Disruptive Pressure and is Bracket 5 only.
- **To play at a lower bracket:** one block per lower bracket, listing exactly what to cut for the Game Changer, fast-mana, mass land denial, extra-turn and combo limits, then how far the power level has to fall.

All of these read from one `LIMITS` table in `index.html`, so a future change to Wizards' limits is one edit.

## Deck Optimizer

Under the verdict, type what the deck should do better in plain words, for example *"My deck lacks protection. Recommend the most popular protection spells and what to cut for them."* The optimizer then:

1. Finds the most-viewed complete public Commander decks for your commander on [Archidekt](https://archidekt.com/), preferring ones tagged at or below your bracket, and counts how many play each card (`api/popular.js`). A commander with few decks uses popular decks in the same colors. If Archidekt's search is refused (it has been from Vercel's network at times; `ARCHIDEKT_USER_AGENT` is where an approved agent goes), it falls back to [Moxfield](https://moxfield.com/) with the same approved user agent as the deck importer (`MOXFIELD_USER_AGENT`). Moxfield's search currently answers HTTP 403 from Vercel even with that agent, so treat it as a backup only. If neither can be read, the page says so and shows what each source answered. When a source was skipped, the reason is listed first under **Decks this is based on**.
2. Keeps the popular cards your deck doesn't play that match what you asked for (protection, ramp, card draw, removal, board wipes, counterspells, tutors, recursion, win conditions or disruption). With no card type named, it works on the deck's two weakest power-level factors. A number in the question sets how many swaps, up to 10.
3. Pairs each with a card to cut: cards the popular decks mostly don't play and that have no main role. It never cuts the commander, lands, Game Changers, combo pieces or cards that already do what you asked for.
4. **Re-runs the full rating on every swap**, cumulatively, and drops any that would raise the recommended bracket, either through the rules floor (more Game Changers or fast mana than the bracket allows, a combo, mass land denial, extra turns) or by lifting the power level into the next band. The skipped cards are listed with the reason. It also skips swaps that wouldn't make the deck stronger.

Popularity isn't the same as fit for your plan, and the cut suggestions are a heuristic, so read each card first. Moxfield's search isn't a documented API, so `api/popular.js` reads its response defensively; the popularity lists are cached for a day per commander.

## Mana base

The result counts the basic lands by type (Plains, Island, Swamp, Mountain, Forest, plus Wastes when the deck makes colorless mana), shows how many lands can make each color, and lists the nonbasic and mixed lands grouped by the colors they make. Fetch lands count toward the basic types they can find.

Each color has its own gem: white (Plains), blue (Island), black (Swamp), red (Mountain), green (Forest) and colorless. The gems are original drawings (sun, drop, skull, flame, tree, diamond in a hexagon), not Wizards' mana symbols, which the Fan Content Policy doesn't allow fan sites to use.

## Cards by role

After a rating, the **Cards by role** section shows the deck's card images grouped by what each card does: Commander, Board Wipes, Removal & Interaction, Ramp, Card Draw, Tutors, Protection, Recursion, Win Conditions, Creatures, Other Spells and Lands. Each card appears once, in the first group it fits, using the same rules-text reading as the power level. Images come from Scryfall, are shown whole (never cropped or covered, so the artist and copyright lines stay visible), load only as you scroll to them, and link to the card on Scryfall.

## Design, accessibility and fan-content rules

- **Theme:** an original parchment-and-gold look (midnight and gold in dark mode). It uses no Wizards logos, mana symbols, planeswalker, guild or set symbols, card frames, card backs, card art or the Beleren typeface. The required Fan Content notice is in the footer.
- **Accessibility:** built to WCAG 2.2 AA. Every color pair meets contrast minimums in both themes, the page has landmarks, a skip link and a clean heading order, and screen readers hear "Rating your deck, please wait" and the result through a live region. Every result section except the recommended bracket can be collapsed with a keyboard-accessible button, and **Hide all** / **Show all** in the verdict collapses or opens every section below it together: Notes, Power level, Mana base, How the power level is built, To play at a lower bracket and Cards by role (Notes and the lower-bracket steps only appear when there is something to show). Links that open new tabs say so, the spinner stops for people who prefer reduced motion, and the layout reflows at 320px wide with no sideways scrolling. Checked with axe-core in every state, in light, dark and high-contrast modes.

## How to use

There are three ways to get a deck in. None of them rates the deck until you choose **Rate deck**, so you can check the fields first.

1. **Paste a deck link** from Moxfield, Archidekt, EDHREC (a `edhrec.com/deckpreview/…` page), TappedOut, Deckstats or MTGGoldfish (a deck page or a Commander archetype page) into the deck link box. The page asks a small server function (`api/deck.js`, hosted on Vercel) to fetch the deck, then fills in the commander and decklist. Browsers can't read these sites directly, so the server does it. Private decks can't be loaded, and some sites refuse servers: Moxfield until it grants API access (see below), and TappedOut and Deckstats, which block automated requests. For those, use the bookmark.
2. **Send to Rater bookmark (fallback for Moxfield, Archidekt, TappedOut and Deckstats):** drag it from **One-click import** to your bookmarks bar, then click it on any Moxfield, Archidekt, TappedOut or Deckstats deck page. It reads the deck in your own browser, so it works even when the server is refused.
3. **Paste the text export** (Moxfield: **More** → **Export** → plain text; Archidekt and MTGO/Arena exports work too) into the decklist box. A full list replaces both fields: a Commander section goes into the Commander box and the rest into the decklist. Sideboard and maybeboard sections are left out.

Editing the fields after a rating shows a notice instead of re-rating; choose **Rate deck** again to update.

## Where the site is served

The same `index.html` is served from GitHub Pages (`alexanderbickler.github.io/mtg_commander`) and from Vercel (`mtgcommander.vercel.app` and the custom domain `www.mtg-commander-deckrater.xyz`). On either Vercel address the page calls that site's own `/api/deck`, `/api/popular` and `/api/edhrec`. On GitHub Pages (or a local file) it calls the shared Vercel deployment, which allows that origin. If you add another domain, add it to `VERCEL_HOST` in `index.html` if Vercel serves it, or to `ALLOWED_ORIGINS` if it doesn't.

## Deck link importer (Vercel)

`api/deck.js` (deck links), `api/popular.js` (the Deck Optimizer's popularity data) and `api/edhrec.js` (the EDHREC deck browser) are Vercel serverless functions. GitHub Pages keeps serving the site; Vercel only runs these three.

1. Sign in at [vercel.com](https://vercel.com) with GitHub and choose **Add New → Project**, then import this repository. Keep the defaults: **Framework Preset: Other**, no build command.
2. Deploy. This project's importer lives at `https://mtgcommander.vercel.app/api/deck`, which is what `DECK_PROXY` in `index.html` points to. If you move it to another Vercel domain, update `DECK_PROXY` to match.
3. Optional **Environment Variables** (Project → Settings):
   - `ALLOWED_ORIGINS`: comma-separated sites allowed to use the importer. Defaults to `https://alexanderbickler.github.io`, the `mtg-commander-deckrater.xyz` custom domain and localhost. The Vercel deployment's own domain is always allowed.
   - `MOXFIELD_USER_AGENT`: Moxfield blocks unknown servers. If you email Moxfield and they grant API access, they give you a user agent string; put it here and Moxfield links will load.
   - `ARCHIDEKT_USER_AGENT`: the same for Archidekt. Its bot protection (Cloudflare) refuses requests from shared hosting networks such as Vercel's, even though the same request works from a home connection. If Archidekt links fail with "HTTP 403, bot protection", ask Archidekt to allow this tool and put the user agent or key they give you here. Until then, the Send to Rater bookmark and pasted text exports still work, since they run in your own browser.

How each site is read:

| Site | Link | What the importer fetches |
| --- | --- | --- |
| Moxfield | `moxfield.com/decks/<id>` | Moxfield's deck API (v3, then v2) |
| Archidekt | `archidekt.com/decks/<id>` | Archidekt's deck API (tried twice). Needs `ARCHIDEKT_USER_AGENT` approval to work from Vercel; the page's browser can't read it directly because Archidekt's CORS only allows its own sites |
| TappedOut | `tappedout.net/mtg-decks/<slug>/` | The text export (`?fmt=txt`, then `?fmt=dec`); the commander comes from TappedOut's `*CMDR*` marker when present. TappedOut blocks automated requests, so the bookmark is the dependable route |
| Deckstats | `deckstats.net/decks/<id>-<name>` | For `/decks/<owner>/<id>-<name>` links, Deckstats' internal deck API first (unofficial; its maintainer has said tools may use it). Then the text export (`?export_txt=1`, then `?export_dec=1`). The commander comes from the `# !Commander` flag. Deckstats blocks many automated clients, so the bookmark is the dependable route |
| EDHREC | `edhrec.com/deckpreview/<id>` | EDHREC's deck preview JSON (`/api/deckpreview/<id>`): the commander and the cards grouped by type with quantities. It sends no CORS permission, so the server reads it |
| MTGGoldfish | `mtggoldfish.com/deck/<id>` or `/archetype/commander-<name>` | The deck's download, or the decklist on the archetype page; the commander is matched from the archetype name |

If a list doesn't mark its commander, the commander box stays empty so you can type it. The importer only fetches deck links on these six sites, never other URLs. It caches each deck for 5 minutes, and gives up after 8 seconds. Vercel's free Hobby plan covers this use.

**EDHREC notes.** EDHREC needs no key or user agent, and it loaded from Vercel when tested (the example `edhrec.com/deckpreview/qWhHNFba33Hump1sJ9pGcg` imports as the deck with Choco, Seeker of Paradise: the commander plus 99 cards; EDHREC removes decks over time, so an older link can answer "doesn't exist"). Only `deckpreview` links work; EDHREC commander and average-deck pages are not decklists. An unknown or private id shows "doesn't exist or is private" with the paste-the-text fallback. The Send to Rater bookmark doesn't cover EDHREC. If EDHREC ever starts refusing servers, copy the decklist from the deck page as text and paste it into the decklist box. To pick a deck instead of pasting a link, use **Browse EDHREC decks for this commander** (below).

**Browse EDHREC decks.** Under the Commander field, **Browse EDHREC decks for this commander** lists decks players saved to EDHREC for the commander you typed. Filter by EDHREC's bracket (2–5) and sort by most recent or lowest price; each row shows the bracket, save date, price, salt score, creature and land counts and tags, with **Use this deck** and a link to the deck on EDHREC. Using a deck puts its link in the deck link box and loads it through the normal importer, so you then choose **Rate deck**. EDHREC's bracket is its own estimate; this site rates the deck by Wizards' rules. `api/edhrec.js` (`GET /api/edhrec?commander=<name>&bracket=<2-5>&sort=recent|price&limit=<1-30>`) reads EDHREC's per-commander file (`json.edhrec.com/pages/decks/<commander-slug>.json`, up to about 12 MB) and returns only the short list, cached for an hour. EDHREC answers a missing page with "Access Denied", which is shown as "no deck list for that commander". For partners it tries the pair in both orders, then each partner alone (the page says when it used one partner). It works the same on the Vercel addresses and on GitHub Pages, which calls the shared Vercel deployment.

**Caching and CORS.** Both API functions always send `Vary: Origin`, and send `Access-Control-Allow-Origin` only to allowed sites. Without `Vary`, a reply cached after a request with no `Origin` header (curl, a monitor) could be served to a GitHub Pages visitor without the permission header and the browser would block it.

## Protecting `main` and Vercel settings

Setup that has to be done by the repository owner, in GitHub and Vercel. See [PUBLISHING.md](PUBLISHING.md#protecting-main-and-vercel-settings) for the exact steps: branch protection on `main`, Vercel's production branch, Sensitive environment variables, and a Firewall rate limit on `/api/deck`, `/api/popular` and `/api/edhrec`.

## Limits

- Card draw, removal, tutor, ramp and finisher counts come from reading each card's rules text, so unusual wording can be missed or miscounted. Factor scoring and the bracket bands are estimates. Edit `POWER_WEIGHTS` and `powerLevel()` in `index.html` to tune them.
- The power level and the land colors need an internet connection to reach Scryfall.
- This is not legal advice. The theme and gems were designed to stay clear of Wizards' protected marks, but only a lawyer can assess legal risk.
- Deck import relies on Moxfield's, Archidekt's and EDHREC's own deck data, which they can change at any time. If an import stops working, paste the text export instead.
- Mass land denial, extra-turn, combo and tutor detection uses built-in lists of well-known cards and may miss obscure ones. Use [Commander Spellbook's Find My Combos](https://commanderspellbook.com/find-my-combos/) for a full combo check.
- Doesn't check the [banned list](https://magic.wizards.com/en/banned-restricted-list).
- Wizards' bracket system is still in beta. When it updates the Game Changers list, edit `GAME_CHANGERS` and `GC_CATEGORIES` in `index.html` (the categories decide which cards count as fast mana), and the limits in `rate()`. The live list is on [Scryfall](https://scryfall.com/search?q=is%3Agamechanger).

## Running locally

It's one static file with no build step. Open `index.html` in a browser (the power level needs internet access for Scryfall).

---

Commander Bracket Rater is unofficial Fan Content permitted under the [Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not approved or endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
