# Northfield Demo Equipment: a test vendor site for scraper QA

This is a fake equipment dealer site with 8 fictional products, made for testing the 4RE Marketing Console scraper (QA checks SCRAPER-260 to SCRAPER-320). Every page is static HTML, so any static host will serve it.

## What's in it

| File | Purpose |
| --- | --- |
| `products.json` | The 8 products shown at the start (round 1). |
| `scenarios/round-2.json` | The vendor-side changes for **test 3** ("What changed") and **test 6a** (delisted product). |
| `scenarios/round-3.json` | The vendor-side change for **test 4** (Kept edits). |
| `build.mjs` | Builds the site into `dist/`. Needs only Node 18 or newer; nothing to install. |

The build creates:

- a **listing page** at `/`
- one **product page** per product at `/products/<slug>/`
- `sitemap.xml`
- `robots.txt`, which points to the sitemap
- SVG placeholder photos

## Build

The scraper needs absolute URLs in the sitemap, so the build needs the address the site will be served at:

```bash
node build.mjs --base-url https://YOUR-USER.github.io/demo-vendor            # round 1
node build.mjs --base-url https://YOUR-USER.github.io/demo-vendor --round 2  # after round-2 changes
node build.mjs --base-url https://YOUR-USER.github.io/demo-vendor --round 3  # after round-2 and round-3 changes
```

Each build clears `dist/` first, so a removed product really returns 404.

To preview on your own machine, run `node build.mjs --base-url http://localhost:8000`, then `python3 -m http.server 8000 -d dist`.
**Don't point the console at localhost**: the scraper refuses private addresses.

## Host it (GitHub Pages)

1. Create a **public** GitHub repo named `demo-vendor`.
2. Build with `--base-url https://YOUR-USER.github.io/demo-vendor`.
3. Copy everything in `dist/` (including `.nojekyll`) into the repo root, then commit and push.
4. In the repo, go to **Settings → Pages**. Under **Deploy from a branch**, choose `main` and `/ (root)`.
5. Open `https://YOUR-USER.github.io/demo-vendor/` to check it's live.

To move to the next round, rebuild with `--round N`. Replace the repo's files with the new `dist/`, then commit and push.
**Wait 1–2 minutes after each push before re-scraping.** GitHub Pages caches pages, and an early scrape can see the old version.

Netlify Drop and Cloudflare Pages also work. Pick the site's address first, build with it, then upload `dist/`.

## Create the source in the console

- **Listing URL:** `https://YOUR-USER.github.io/demo-vendor/`
- **Product URL:** `https://YOUR-USER.github.io/demo-vendor/products/trailblazer-cx40-compact-tractor/`

Run Analyze, confirm the proposal, then run the first full scrape. All 8 products should appear as **New products**.

## Test script

| Step | Site round | What to do in the console | What the site changes |
| --- | --- | --- | --- |
| 1. Edits survive (260) | 1 | **Edit prices** on the **Verdant Z60** and the **Groundworks E35**. | none |
| 2. Export → upload (270) | 1 | Export CSV. Change the **Trailblazer CX40 name** and one price. Upload into the same source. | none |
| 3. What changed (280) + 6a (300) | **2** | Re-scrape and open the run. | adds **Packmaster S90**; adds a 2nd photo to **CX55**; changes the **E35 description**; removes **Z60** |
| 4. Kept edits (290) | **3** | Re-scrape, re-scrape again, then click **Use the site's version**. | renames **CX40** to "… (2027 Edition)" |
| 6b. Hand-added row (300) | any | Upload a CSV with a row that's **not** on the site, then re-scrape. | none |

What to expect at round 2:

- **New products:** S90
- **Updated on the site:** CX55 with a *Photos* chip, and E35 with a *Description* chip
- **No longer on the site:** Z60. It was priced in step 1 and is still removed.
- **E35's price** from step 1 is kept, while its new description is applied. This also covers the second half of test 1.

## Changing the scenarios

Each scenario file has three parts:

- `add`: full product objects
- `update`: `slug → fields to change`
- `remove`: a list of slugs

Rounds apply on top of each other, in order. To add a round 4, create `scenarios/round-4.json`.
