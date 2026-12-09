#!/usr/bin/env node
// Builds the dummy vendor site into ./dist. No dependencies: Node 18+ only.
//
//   node build.mjs --base-url https://you.github.io/demo-vendor
//   node build.mjs --base-url https://you.github.io/demo-vendor --round 2
//
// --round 1 (default) is products.json as-is. --round N applies
// scenarios/round-2.json … scenarios/round-N.json on top, in order.
// dist/ is wiped on every build so a removed product really 404s.

import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, "dist");

// ── args ────────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const baseArg = argValue("--base-url");
if (baseArg === undefined) {
  console.error("Missing --base-url (the public address the site will be served at).");
  process.exit(1);
}
const base = baseArg.replace(/\/+$/, "");
const round = Number(argValue("--round") ?? "1");
if (!Number.isInteger(round) || round < 1) {
  console.error("--round must be a whole number, 1 or higher.");
  process.exit(1);
}

// ── data ────────────────────────────────────────────────────────────────────
let products = JSON.parse(readFileSync(join(root, "products.json"), "utf8"));
const applied = [];
for (let r = 2; r <= round; r += 1) {
  const file = join(root, "scenarios", `round-${r}.json`);
  if (!existsSync(file)) {
    console.error(`No scenario file for round ${r}: ${file}`);
    process.exit(1);
  }
  const s = JSON.parse(readFileSync(file, "utf8"));
  const remove = new Set(s.remove ?? []);
  products = products.filter((p) => !remove.has(p.slug));
  for (const [slug, patch] of Object.entries(s.update ?? {})) {
    const p = products.find((x) => x.slug === slug);
    if (p === undefined) {
      console.error(`Round ${r} updates "${slug}", which is not on the site at that point.`);
      process.exit(1);
    }
    Object.assign(p, patch);
  }
  for (const p of s.add ?? []) {
    if (products.some((x) => x.slug === p.slug)) {
      console.error(`Round ${r} adds "${p.slug}", which already exists.`);
      process.exit(1);
    }
    products.push(p);
  }
  applied.push(`round ${r}: ${s.summary ?? ""}`);
}

// ── helpers ─────────────────────────────────────────────────────────────────
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const productUrl = (p) => `${base}/products/${p.slug}/`;
const imageUrl = (key) => `${base}/images/${key}.svg`;

const hue = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

const svg = (key, label) => {
  const h = hue(key);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <rect width="800" height="600" fill="hsl(${h} 45% 82%)"/>
  <rect x="40" y="40" width="720" height="520" rx="24" fill="none" stroke="hsl(${h} 45% 40%)" stroke-width="6" stroke-dasharray="18 12"/>
  <text x="400" y="290" font-family="Arial, sans-serif" font-size="44" font-weight="700" text-anchor="middle" fill="hsl(${h} 45% 25%)">${esc(label)}</text>
  <text x="400" y="350" font-family="Arial, sans-serif" font-size="26" text-anchor="middle" fill="hsl(${h} 45% 30%)">${esc(key)}.svg · demo image</text>
</svg>
`;
};

const css = `
*{box-sizing:border-box}body{margin:0;font-family:system-ui,Arial,sans-serif;color:#1d2327;background:#f6f7f7}
header.site-header{background:#23395d;color:#fff;padding:18px 32px}header.site-header a{color:#fff;text-decoration:none;font-weight:700;font-size:20px}
main{max-width:1100px;margin:0 auto;padding:32px}
.product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px;list-style:none;padding:0}
.product-card{display:block;background:#fff;border-radius:10px;overflow:hidden;text-decoration:none;color:inherit;box-shadow:0 1px 3px #0002}
.product-card img{width:100%;display:block}.product-card .card-body{padding:12px 14px}
.product-card .card-title{margin:0 0 4px;font-size:16px}.product-card .card-model{margin:0;color:#646970;font-size:14px}
.breadcrumb{font-size:14px;color:#646970;margin-bottom:12px}.breadcrumb a{color:#2271b1}
.product-name{margin:0 0 6px}.product-tagline{font-size:18px;color:#3c434a;margin:0 0 16px}
.product-meta{display:flex;gap:24px;flex-wrap:wrap;margin:0 0 20px;padding:0;list-style:none;font-size:15px}
.product-gallery{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:24px}.product-gallery img{width:320px;border-radius:8px}
.product-specs{border-collapse:collapse;background:#fff;min-width:420px}.product-specs th,.product-specs td{border:1px solid #dcdcde;padding:8px 12px;text-align:left}
.product-specs th{background:#f0f0f1;width:50%}
footer.site-footer{text-align:center;color:#8c8f94;font-size:13px;padding:24px}
`;

const page = (title, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="${base}/styles.css">
</head>
<body>
<header class="site-header"><a href="${base}/">Northfield Demo Equipment</a></header>
${body}
<footer class="site-footer">Test vendor site for scraper QA. All products are fictional. Site round ${round}.</footer>
</body>
</html>
`;

const listingHtml = () =>
  page(
    "All equipment | Northfield Demo Equipment",
    `<main>
<h1>All equipment</h1>
<ul class="product-grid">
${products
  .map(
    (p) => `  <li>
    <a class="product-card" href="${productUrl(p)}">
      <img src="${imageUrl(p.images[0])}" alt="${esc(p.name)}">
      <div class="card-body">
        <h2 class="card-title">${esc(p.name)}</h2>
        <p class="card-model">Model ${esc(p.model)}</p>
      </div>
    </a>
  </li>`,
  )
  .join("\n")}
</ul>
</main>`,
  );

const productHtml = (p) =>
  page(
    `${p.name} | Northfield Demo Equipment`,
    `<main class="product" itemscope itemtype="https://schema.org/Product">
<nav class="breadcrumb"><a href="${base}/">All equipment</a> › <span class="product-category">${esc(p.category)}</span></nav>
<h1 class="product-name" itemprop="name">${esc(p.name)}</h1>
<p class="product-tagline">${esc(p.tagline)}</p>
<ul class="product-meta">
  <li>Model: <span class="model-number" itemprop="model">${esc(p.model)}</span></li>
  <li>Brand: <span class="product-brand" itemprop="brand">${esc(p.make)}</span></li>
  <li>Type: <span class="product-type">${esc(p.type)}</span></li>
  <li>Status: <span class="listing-status">${esc(p.status)}</span></li>
</ul>
<div class="product-gallery">
${p.images
  .map(
    (key, i) =>
      `  <img class="product-image" itemprop="image" src="${imageUrl(key)}" alt="${esc(p.name)} photo ${i + 1}">`,
  )
  .join("\n")}
</div>
<h2>Description</h2>
<div class="product-description" itemprop="description"><p>${esc(p.description)}</p></div>
<h2>Specifications</h2>
<table class="product-specs">
${Object.entries(p.specs)
  .map(([k, v]) => `  <tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`)
  .join("\n")}
</table>
</main>`,
  );

const sitemapXml = () =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${products.map((p) => `  <url><loc>${productUrl(p)}</loc></url>`).join("\n")}
</urlset>
`;

// ── write ───────────────────────────────────────────────────────────────────
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "images"), { recursive: true });

writeFileSync(join(out, "index.html"), listingHtml());
writeFileSync(join(out, "styles.css"), css.trim() + "\n");
writeFileSync(join(out, "sitemap.xml"), sitemapXml());
writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
writeFileSync(join(out, ".nojekyll"), ""); // GitHub Pages: serve files as-is
writeFileSync(
  join(out, "404.html"),
  page("Not found", "<main><h1>Not found</h1><p>This product is no longer listed.</p></main>"),
);

for (const p of products) {
  const dir = join(out, "products", p.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), productHtml(p));
  p.images.forEach((key, i) => {
    writeFileSync(join(out, "images", `${key}.svg`), svg(key, `${p.model} · photo ${i + 1}`));
  });
}

console.log(`Built round ${round}: ${products.length} products → ${out}`);
for (const line of applied) console.log(`  applied ${line}`);
console.log(`Listing page: ${base}/`);
console.log(`Sitemap:      ${base}/sitemap.xml`);
