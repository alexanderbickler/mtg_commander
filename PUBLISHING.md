# Publishing on GitHub

How to put Commander Bracket Rater online with GitHub Pages.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The whole rater: a normal web page with no build step. |
| `README.md` | The page GitHub shows for the project. |
| `.nojekyll` | Empty file that tells GitHub Pages to serve the files as they are. |
| `PUBLISHING.md` | These instructions. |

## 1. Create the repository

1. Go to https://github.com/new and sign in.
2. Set **Repository name** to `commander-bracket-rater`.
3. Choose **Public**. The free GitHub Pages plan only publishes public repositories.
4. Leave **Add a README** unticked, because you already have one.
5. Click **Create repository**.

## 2. Upload the files

### Option A: in the browser (easiest)

1. On the new repository's page, click **uploading an existing file**.
2. Drag in `index.html` and `README.md`.
3. Click **Commit changes**.

Windows File Explorer hides `.nojekyll` and it's easy to miss when dragging. The site works without it, so you can skip it.

### Option B: from the terminal

This uploads every file in the folder. Run it in `C:\Users\alexa\commander-bracket-rater`, replacing `YOUR-USERNAME` with your GitHub username:

```
git init
git add .
git commit -m "Add Commander Bracket Rater"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/commander-bracket-rater.git
git push -u origin main
```

The first push opens a browser window to sign in to GitHub.

## 3. Turn on GitHub Pages

1. In the repository, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
4. Wait a minute or two, then refresh the page. It shows your address:
   `https://YOUR-USERNAME.github.io/commander-bracket-rater/`

## 4. Finish up

- In `README.md`, replace `YOUR-USERNAME` in the live-site link with your username.
- To let others reuse the code, add a license: go to **Add file → Create new file**, name it `LICENSE`, and pick a template such as MIT.

## Updating the site later

When Wizards updates the Game Changers list (the live list is at https://scryfall.com/search?q=is%3Agamechanger), edit the `GAME_CHANGERS` list in `index.html`, then either:

- **Browser:** open `index.html` in the repository, click the pencil icon, paste in the new version and click **Commit changes**, or
- **Terminal:**
  ```
  git add index.html
  git commit -m "Update Game Changers list"
  git push
  ```

The site updates within a minute or two.

## Protecting `main` and Vercel settings

These need the owner's own GitHub and Vercel logins. Changes made through an automated assistant's GitHub access can't set them, so run them yourself.

### GitHub: protect `main`

Easiest in the browser: **Settings → Branches → Add branch ruleset** (or classic rule) for `main`, with **Require a pull request before merging** (0 approvals is fine when you work alone), **Block force pushes** and **Restrict deletions**. Leave "Do not allow bypassing" off if you still want to push the odd fix yourself.

Or from a terminal signed in with `gh` as the repository owner:

```
gh api -X PUT repos/alexanderbickler/mtg_commander/branches/main/protection --input - <<'JSON'
{
  "required_status_checks": null,
  "enforce_admins": false,
  "required_pull_request_reviews": {"required_approving_review_count": 0},
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
```

Check it with `gh api repos/alexanderbickler/mtg_commander/branches/main/protection --jq '{pr: .required_pull_request_reviews, force: .allow_force_pushes.enabled}'`.

### Vercel (project `mtg_commander`)

- **Settings → Git → Production Branch:** `main`. Pushes to any other branch then only create previews.
- **Settings → Deployment Protection:** keep **Vercel Authentication** on for previews, so branch previews can't be used by others. Production stays public.
- **Settings → Environment Variables:** `MOXFIELD_USER_AGENT` and `ARCHIDEKT_USER_AGENT` (if set) should be **Sensitive** and **Production only**. Set `ALLOWED_ORIGINS` only if you add a domain beyond the defaults.
- **Firewall → Add rule:** rate limit the paths `/api/deck`, `/api/popular` and `/api/edhrec` (for example 30 requests a minute per IP, then block or challenge). Each uncached request calls Moxfield, Archidekt or EDHREC (`/api/edhrec` downloads a file of up to about 12 MB), so this protects their goodwill toward the site.
- **Domains:** `www.mtg-commander-deckrater.xyz` and `mtgcommander.vercel.app` both serve the same project, so one deployment keeps them identical.

### After a change

Merge through a pull request, wait for the Vercel deployment, then open the three addresses and import a deck from each site. `mtgcommander.vercel.app`, the custom domain and the GitHub Pages site should serve identical HTML.

### If GitHub Pages is behind Vercel

Vercel (`mtgcommander.vercel.app` and the custom domain) and GitHub Pages deploy separately from `main`, so one can lag. Compare them with `curl -s <address> | md5sum`; all three should print the same value. If Pages is behind:

1. Open **Actions → pages build and deployment** and look at the newest run, which should be for the latest commit on `main`.
2. **Failed** at "Build with Jekyll" with a message like `GET https://api.github.com/repos/…: 503`: this is a temporary GitHub error, not a problem in the site. Use **Re-run failed jobs**.
3. **Queued** for a long time: cancel the run and run it again from the same page. A run that was re-run while GitHub was having trouble can stay queued and block newer deploys.
4. Still stuck: any merge to `main` starts a new build, so the next real change will clear it. Don't push empty commits just to force one.

Pages serves a build for a minute or two after it succeeds, so check again before assuming it failed.
