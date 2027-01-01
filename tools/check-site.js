#!/usr/bin/env node
/**
 * Static checks for the site. `npm test` used to be `echo "Static site"`,
 * which always passed and asserted nothing.
 *
 * Deliberately dependency-free so it runs anywhere with plain node.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const failures = [];
const notes = [];

const fail = (file, message) => failures.push(`${file}: ${message}`);

const pages = fs.readdirSync(ROOT).filter(f => f.endsWith(".html"));
if (!pages.length) fail(".", "no HTML pages found");
const {missingFragments} = require('./check-fragments.js');
for (const error of missingFragments(Object.fromEntries(pages.map(file=>[file,fs.readFileSync(path.join(ROOT,file),'utf8')])))) failures.push(error);

// Asset budgets, in KB. The heroes are CSS backgrounds and therefore LCP.
const ASSET_BUDGET_KB = 450;
// Preserve immutable older copy helpers for cached pages; 4 KiB allows the new plain-text fix.
// Retain the previous immutable finder script for cached pages; v5 adds 4.4 KiB
// to the inventory, but replaces v4 in the live page (not a second download).
// Retain v15 for cached pages; v16 replaces it and defers the template request.
// Retain v5 for cached pages; v6 replaces it for the mixed-scope finder.
// Preserve the prior immutable lookup asset for cached pages; v7 adds 6 KiB on disk.
const TOTAL_ASSET_BUDGET_KB = 3030;

function checkPage(file) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  if (file === "index.html" && (!/<a class="contact-float" id="local-action-title" href="\/find-representatives">/.test(html) || /id="initialLocalMailto"/.test(html))) fail(file, "homepage must have native contact link instead of a duplicate email module");
  if (file === "find-representatives.html" && !/<!--email_off--><a class="button" id="quickMailto" href="mailto:\?subject=[^"]+"/.test(html)) fail(file, "finder mailto link must be explicitly excluded from edge email obfuscation");

  // --- structure -------------------------------------------------------
  const h1 = html.match(/<h1[\s>]/g) || [];
  if (h1.length !== 1) fail(file, `expected exactly 1 <h1>, found ${h1.length}`);

  if (!/id="main"/.test(html)) fail(file, 'missing id="main" (skip-link target)');
  if (/href="#main"/.test(html) && !/id="main"/.test(html)) {
    fail(file, "skip link points at a missing target");
  }

  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) fail(file, `duplicate id(s): ${[...new Set(dupes)].join(", ")}`);

  // --- headings in order ----------------------------------------------
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map(m => Number(m[1]));
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] > levels[i - 1] + 1) {
      fail(file, `heading level jumps from h${levels[i - 1]} to h${levels[i]}`);
      break;
    }
  }

  // --- links ------------------------------------------------------------
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (/^(https?:|mailto:|#|data:)/.test(href)) continue;

    // Internal links must be root-relative and extensionless, so they do not
    // bounce through a redirect on every click.
    if (/\.html(#|$)/.test(href)) fail(file, `internal link still uses .html: ${href}`);
    if (!href.startsWith("/")) fail(file, `internal link is not root-relative: ${href}`);

    const target = href.split("#")[0].replace(/^\//, "");
    if (!target) continue;
    const candidates = [target, `${target}.html`];
    if (!candidates.some(c => fs.existsSync(path.join(ROOT, c)))) {
      fail(file, `link target does not exist: ${href}`);
    }
  }

  // --- images -----------------------------------------------------------
  for (const tag of html.match(/<img[^>]*>/g) || []) {
    if (!/\salt=/.test(tag)) fail(file, `<img> without alt: ${tag.slice(0, 60)}`);
    if (!/\swidth=/.test(tag) || !/\sheight=/.test(tag)) {
      fail(file, `<img> without width/height (layout shift): ${tag.slice(0, 60)}`);
    }
    const src = (tag.match(/src="([^"]+)"/) || [])[1];
    if (src && !/^https?:/.test(src)) {
      const rel = src.replace(/^\//, "");
      if (!fs.existsSync(path.join(ROOT, rel))) fail(file, `image not found: ${src}`);
    }
  }

  // --- metadata ---------------------------------------------------------
  if (file === "404.html") {
    // A 404 is not a canonical URL; it should stay out of the index instead.
    if (!/<meta name="robots"[^>]*noindex/.test(html)) fail(file, "404 page is not noindex");
  } else {
    if (!/<link rel="canonical"/.test(html)) fail(file, "missing canonical link");
    if (!/<meta name="description"/.test(html)) fail(file, "missing meta description");
  }
  if (!/<html lang="/.test(html)) fail(file, "missing lang on <html>");

  // JSON-LD must parse.
  for (const [, block] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(block);
    } catch (error) {
      fail(file, `invalid JSON-LD: ${error.message}`);
    }
  }

  // --- regressions the audit found --------------------------------------
  if (/http-equiv="refresh"/.test(html)) {
    fail(file, "meta refresh redirect (use _redirects instead)");
  }
  if (/action="mailto:/.test(html)) {
    fail(file, "form posts to mailto: (unsupported in most browsers)");
  }
  if (/target="_blank"/.test(html)) {
    for (const tag of html.match(/<a[^>]*target="_blank"[^>]*>/g) || []) {
      if (!/rel="[^"]*noopener/.test(tag)) fail(file, `target="_blank" without rel=noopener: ${tag.slice(0, 60)}`);
    }
  }
  for (const [, hidden] of html.matchAll(/<[^>]+aria-hidden="true"[^>]*>([\s\S]*?)<\/[^>]+>/g)) {
    for (const link of hidden.match(/<a\b[^>]*>/g) || []) {
      if (!/tabindex="-1"/.test(link)) fail(file, `aria-hidden content contains a tabbable link: ${link.slice(0, 60)}`);
    }
  }
}

function checkAssets() {
  const dir = path.join(ROOT, "assets");
  if (!fs.existsSync(dir)) return;
  let total = 0;
  const walk = prefix => {
    for (const entry of fs.readdirSync(path.join(dir, prefix), { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(rel);
        continue;
      }
      const size = fs.statSync(path.join(dir, rel)).size;
      total += size;
      const kb = Math.round(size / 1024);
      if (kb > ASSET_BUDGET_KB) fail(`assets/${rel}`, `${kb} KB exceeds the ${ASSET_BUDGET_KB} KB budget`);
    }
  };
  walk("");
  const totalKb = Math.round(total / 1024);
  if (totalKb > TOTAL_ASSET_BUDGET_KB) {
    fail("assets/", `${totalKb} KB total exceeds the ${TOTAL_ASSET_BUDGET_KB} KB budget`);
  }
  notes.push(`assets/ total ${totalKb} KB`);
}

function checkConfig() {
  for (const f of ["_redirects", "_headers", "robots.txt", "sitemap.xml", "site.webmanifest"]) {
    if (!fs.existsSync(path.join(ROOT, f))) fail(f, "missing");
  }

  const manifest = path.join(ROOT, "site.webmanifest");
  if (fs.existsSync(manifest)) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(manifest, "utf8"));
    } catch (error) {
      fail("site.webmanifest", `invalid JSON: ${error.message}`);
    }
    for (const icon of (parsed && parsed.icons) || []) {
      const rel = icon.src.replace(/^\//, "");
      if (!fs.existsSync(path.join(ROOT, rel))) fail("site.webmanifest", `icon not found: ${icon.src}`);
    }
  }

  // Every sitemap URL should resolve to a real page.
  const sitemap = path.join(ROOT, "sitemap.xml");
  if (fs.existsSync(sitemap)) {
    const xml = fs.readFileSync(sitemap, "utf8");
    for (const [, loc] of xml.matchAll(/<loc>https:\/\/onetomorrow\.today\/([^<]*)<\/loc>/g)) {
      const file = loc === "" ? "index.html" : `${loc}.html`;
      if (!fs.existsSync(path.join(ROOT, file))) fail("sitemap.xml", `lists a missing page: /${loc}`);
    }
  }

  const headers = path.join(ROOT, "_headers");
  if (fs.existsSync(headers)) {
    const text = fs.readFileSync(headers, "utf8");
    for (const required of ["Content-Security-Policy", "X-Content-Type-Options", "frame-ancestors"]) {
      if (!text.includes(required)) fail("_headers", `missing ${required}`);
    }
  }
}

function checkNewsGovernance() {
  const file = path.join(ROOT, "news.html");
  if (!fs.existsSync(file)) return;
  const html = fs.readFileSync(file, "utf8");
  if (!/Last editorial review:[\s\S]*<time datetime="\d{4}-\d{2}-\d{2}">/.test(html)) {
    fail("news.html", "missing machine-readable editorial review date");
  }
  if (!/id="editorialTitle"/.test(html)) fail("news.html", "missing editorial policy");
  for (const [, card] of html.matchAll(/<article class="news-card[^>]*>([\s\S]*?)<\/article>/g)) {
    if (!/class="news-meta"/.test(card)) fail("news.html", "news card missing publication/review metadata");
  }
}

function checkThreeHorizonArchitecture() {
  const required = {
    "today.html": ["From national to global sovereignty", "Global economic shift in the age of AGI", "representative democracy", "economic transition"],
    "tomorrow.html": ["Entity consideration", "cybernetics", "voluntary"],
    "future.html": ["Ark creation", "life support", "conventional operator controls"]
  };
  for (const [file, phrases] of Object.entries(required)) {
    const location = path.join(ROOT, file);
    if (!fs.existsSync(location)) {
      fail(file, "missing required OneTomorrow horizon");
      continue;
    }
    const html = fs.readFileSync(location, "utf8");
    for (const phrase of phrases) {
      if (!html.toLowerCase().includes(phrase.toLowerCase())) fail(file, `missing required program boundary language: ${phrase}`);
    }
    if (!/<figure class="visual-model[^"]*"[\s\S]*?<figcaption/i.test(html)) {
      fail(file, "missing accessible horizon visual model");
    }
    if (!/class="change-roadmap"[\s\S]*?Decision gate/i.test(html)) {
      fail(file, "horizon visual model must include a change roadmap and decision gate");
    }
    if (!/<svg class="mission-graphic"[\s\S]*?<title[^>]*>[\s\S]*?<desc[^>]*>/i.test(html)) {
      fail(file, "horizon must include a titled and described mission graphic");
    }
  }

  const future = path.join(ROOT, "future.html");
  if (fs.existsSync(future)) {
    const html = fs.readFileSync(future, "utf8");
    if (!/cybernetics[\s\S]*belong to Entity/i.test(html)) {
      fail("future.html", "Ark/Entity ownership boundary is not explicit");
    }
  }
}

function checkPlainLanguage() {
  const requiredExplanations = {
    "today.html": ["Artificial general intelligence (AGI)"],
    "tomorrow.html": ["cybernetics—technology that connects human bodies and machines", "Symbiosis means"],
    "future.html": ["systems that recycle air and water"]
  };
  for (const [file, phrases] of Object.entries(requiredExplanations)) {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    for (const phrase of phrases) {
      if (!html.includes(phrase)) fail(file, `missing plain-language explanation: ${phrase}`);
    }
  }

  const opaquePhrases = /computational colonialism|bounded demonstrator|operating architecture|thermodynamic advantage/i;
  for (const page of pages) {
    const html = fs.readFileSync(page, "utf8");
    const body = html.match(/<body[\s\S]*<\/body>/i)?.[0] || "";
    if (opaquePhrases.test(body)) fail(path.basename(page), "contains unexplained specialist language");
  }
}

function checkPlanAndTopics() {
  const planFile = path.join(ROOT, "plan.html");
  const plan = fs.readFileSync(planFile, "utf8");
  const branchPlans = plan.match(/class="branch-plan /g) || [];
  if (branchPlans.length < 4) fail("plan.html", "must include four detailed 90-day starting plans");
  for (const phrase of ["Days 1–30", "Days 31–60", "Days 61–90", "Search all topics"]) {
    if (!plan.includes(phrase)) fail("plan.html", `missing detailed-plan element: ${phrase}`);
  }

  const topicsFile = path.join(ROOT, "topics.html");
  if (!fs.existsSync(topicsFile)) {
    fail("topics.html", "missing searchable topic lookup");
    return;
  }
  const topics = fs.readFileSync(topicsFile, "utf8");
  const cards = topics.match(/data-topic-card/g) || [];
  if (cards.length < 20) fail("topics.html", `expected at least 20 indexed topics, found ${cards.length}`);
  for (const required of ["data-topic-search", "data-topic-filter", "data-topic-count", "data-topic-empty"]) {
    if (!topics.includes(required)) fail("topics.html", `missing search control: ${required}`);
  }
  const statusOptions = topics.match(/<select id="topicStatus"[^>]*>([\s\S]*?)<\/select>/)?.[1] || "";
  const statusValues = Array.from(statusOptions.matchAll(/<option[^>]*value="([^"]+)"/g), match => match[1]);
  if (statusValues.join(",") !== "all,proposed,researching,active") {
    fail("topics.html", "work-status filter must contain only the four supported values");
  }
  for (const branch of ["today", "tomorrow", "future", "shared"]) {
    if (!topics.includes(`data-branch="${branch}"`)) fail("topics.html", `missing ${branch} topic group`);
  }

  const registryFile = path.join(ROOT, "data", "topics.json");
  if (!fs.existsSync(registryFile)) {
    fail("data/topics.json", "missing topic source registry");
  } else {
    try {
      const registry = JSON.parse(fs.readFileSync(registryFile, "utf8"));
      if (!registry.reviewed) fail("data/topics.json", "missing review date");
      if (!Array.isArray(registry.topics)) fail("data/topics.json", "topics must be an array");
      else {
        const ids = registry.topics.map(topic => topic.id);
        if (new Set(ids).size !== ids.length) fail("data/topics.json", "topic IDs must be unique");
        if (registry.topics.length !== cards.length) fail("topics.html", `rendered ${cards.length} cards but registry contains ${registry.topics.length}`);
        for (const topic of registry.topics) {
          for (const key of ["id", "branch", "status", "title", "summary", "href", "linkText"]) {
            if (!topic[key]) fail("data/topics.json", `${topic.id || "topic"} missing ${key}`);
          }
          if (!Array.isArray(topic.keywords) || !topic.keywords.length) fail("data/topics.json", `${topic.id || "topic"} has no keywords`);
        }
      }
    } catch (error) {
      fail("data/topics.json", `invalid JSON: ${error.message}`);
    }
  }
}

function checkAccountabilityLayer() {
  for (const file of ["status.html", "governance.html"]) {
    if (!fs.existsSync(path.join(ROOT, file))) fail(file, "missing accountability page");
  }
  for (const page of pages) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    if (!html.includes('href="/governance"')) fail(page, "header is missing Governance");
  }
  const plan = fs.readFileSync(path.join(ROOT, "plan.html"), "utf8");
  for (const phrase of ["Purpose and baseline", "People and authority", "Resources and dependencies", "Safeguards", "Proof", "Exit and learning"]) {
    if (!plan.includes(phrase)) fail("plan.html", `decision package missing: ${phrase}`);
  }

  const governance = fs.readFileSync(path.join(ROOT, "governance.html"), "utf8");
  const issueTemplates = ["proposal.yml", "correction.yml", "accessibility.yml", "status-update.yml"];
  for (const template of issueTemplates) {
    const location = path.join(ROOT, ".github", "ISSUE_TEMPLATE", template);
    if (!fs.existsSync(location)) fail(template, "missing guided public contribution form");
    if (!governance.includes(`template=${template}`)) fail("governance.html", `missing link to ${template}`);
  }
  if (!fs.existsSync(path.join(ROOT, "CONTRIBUTING.md"))) fail("CONTRIBUTING.md", "missing nontechnical contribution guide");
}

function checkEntityIntegration() {
  const tomorrow = fs.readFileSync(path.join(ROOT, "tomorrow.html"), "utf8");
  if (!tomorrow.includes('id="entity-project"')) fail("tomorrow.html", "missing Entity Project section");
  if (!tomorrow.includes("It is not proof that current AI is conscious")) fail("tomorrow.html", "missing evidence boundary");
}

checkEntityIntegration();
pages.forEach(checkPage);
checkAssets();
checkConfig();
checkNewsGovernance();
checkThreeHorizonArchitecture();
checkPlainLanguage();
checkPlanAndTopics();
checkAccountabilityLayer();

notes.forEach(n => console.log(`  ${n}`));
console.log(`  ${pages.length} pages checked`);

if (failures.length) {
  console.error(`\n${failures.length} problem(s):`);
  failures.forEach(f => console.error(`  - ${f}`));
  process.exit(1);
}
console.log("\nAll checks passed.");
