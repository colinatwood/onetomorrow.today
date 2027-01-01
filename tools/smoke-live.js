#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const ORIGIN = process.env.SITE_ORIGIN || "https://onetomorrow.today";
const ROOT = path.join(__dirname, "..");
const pages = {
  "/": /shouldn’t have to fear/i,
  "/start-here": /Start with one decision/i,
  "/direction": /What should progress feel like/i,
  "/today": /From national to global sovereignty/i,
  "/tomorrow": /Entity consideration/i,
  "/future": /Ark creation/i,
  "/topics": /Searchable topic index/i,
  "/status": /Program status/i,
  "/governance": /Public contribution paths/i,
  "/transparency": /Trust begins with what you can see/i,
  "/find-representatives": /Find your local leader/i,
  "/why": /transparent by design/i,
  "/plan": /First 90 days/i,
  "/learn": /cognitive sovereignty/i,
  "/join": /Take part without signing up/i,
  "/news": /editorial/i,
  "/privacy": /privacy/i,
  "/terms": /terms/i,
  "/accessibility": /accessibility/i
};

async function check(path) {
  const response = await fetch(`${ORIGIN}${path}`, { redirect: "follow" });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const csp = response.headers.get("content-security-policy");
  if (!csp) throw new Error(`${path}: missing Content-Security-Policy`);
  if (/static\.cloudflareinsights\.com/.test(csp)) throw new Error(`${path}: analytics origin unexpectedly allowed by policy`);
  const html = await response.text();
  if (/<script\b[^>]*\bsrc=["']https:\/\/static\.cloudflareinsights\.com\//i.test(html)) throw new Error(`${path}: analytics beacon unexpectedly injected`);
  if (!html.includes("site-header mast") || /<a[^>]*href="\/join"/i.test(html) || (path === "/join" && /<form\b/i.test(html))) throw new Error(path + ": unexpected navigation or signup");
  if (!/<main\b[^>]*id="main"/.test(html)) throw new Error(`${path}: main landmark missing`);
  if (!/<link rel="canonical"/.test(html)) throw new Error(`${path}: canonical URL missing`);
  if (!pages[path].test(html)) throw new Error(`${path}: expected page content missing`);
  if (path === "/local-government") {
    if (!html.includes('id="participateLocally"') || !html.includes('id="decisionEvidenceTitle"')) throw new Error("/local-government: missing public participation or evidence guide");
    const followup = html.match(/<a\b[^>]*id="followupMailto"[^>]*href="([^"]+)"/);
    if (!followup || !followup[1].startsWith("mailto:?subject=")) throw new Error("/local-government: follow-up draft must retain raw mailto");
    const loc = new URL(followup[1].replace(/&amp;/g,"&"));
    if (loc.pathname || [...loc.searchParams.keys()].join(",")!=="subject,body") throw new Error("/local-government: follow-up must not prefill a recipient");
  }
  if (path === "/find-representatives") {
    const quick = html.match(/<a\b[^>]*id="quickMailto"[^>]*href="([^"]+)"/);
    if (!quick || !quick[1].startsWith("mailto:?subject=")) throw new Error("/find-representatives: direct local draft must retain raw mailto");
    const url = new URL(quick[1].replace(/&amp;/g,"&"));
    if(url.pathname || [...url.searchParams.keys()].join(",") !== "subject,body" || !url.searchParams.get("body") || !url.searchParams.get("subject")) throw new Error("/find-representatives: draft must have only subject and body");
  }
  if (path === "/") {
    if (!/<a class="contact-float" id="local-action-title" href="\/find-representatives">/.test(html) || !html.includes('class="mission-statement"') || html.includes('id="initialLocalMailto"')) throw new Error("/: mission-first native contact action missing or old module present");
  }
}

async function checkRevision() {
  if (process.env.VERIFY_CONTENT !== "1") return;
  // Cloudflare may rewrite HTML to inject challenge and email-protection code,
  // so compare an unmodified static asset to confirm the new revision landed.
  const scriptRef=fs.readFileSync(path.join(ROOT,"index.html"),"utf8").match(/src="\/(script\.js\?[^"]+)"/)?.[1] || "script.js";
  for(const asset of ["script.js","assets/together-v3.css","assets/urgency-index-v1.css","assets/header-v2.css","assets/horizon-hero-v1.css","assets/horizon-hero-v2.css","assets/resources-v1.css","assets/together-card.png","assets/conversation-kit.txt","assets/representative-composer-v14.js","assets/representative-composer-v15.js","assets/representative-composer-v16.js","assets/representative-composer-v1.css","assets/directory-levels-v1.css","assets/direct-representative-send-v1.js","assets/directory-review-v1.js","assets/outreach-templates-v5.json","assets/representative-templates-v5.txt","assets/local-outreach-guide-v3.txt","assets/community-conversation-worksheet.txt","assets/adaptive-review-worksheet.txt","assets/government-actions-v4.json","assets/local-action-v1.css","assets/local-action-v2.css","assets/mission-contact-v1.css","assets/local-leader-lookup-v1.css","assets/local-leader-lookup-v1.js","assets/local-leader-lookup-v2.js","assets/local-leader-lookup-v3.js","assets/local-leader-lookup-v4.js","assets/local-leader-lookup-v5.js","assets/local-leader-lookup-v6.js","assets/local-leader-lookup-v7.js","assets/local-leader-lookup-v2.css","assets/local-action-followup-v1.css","assets/local-action-next-step-v1.txt","assets/local-action-next-step-v2.txt","assets/local-outreach-guide-v4.txt","assets/local-outreach-guide-v5.txt","assets/local-action-next-step-v3.txt","assets/local-outreach-guide-v6.txt","assets/local-action-next-step-v4.txt","assets/local-outreach-guide-v7.txt","assets/local-action-next-step-v5.txt","assets/local-outreach-guide-v8.txt","assets/local-action-next-step-v6.txt","assets/local-outreach-guide-v9.txt","assets/local-draft-copy-v1.css","assets/local-draft-copy-v1.js","assets/local-draft-copy-v2.css","assets/local-draft-copy-v2.js","assets/local-draft-copy-v3.js","assets/local-draft-copy-v4.js"]){
  const response = await fetch(`${ORIGIN}/${asset === "script.js" ? scriptRef : asset}`);
  if (!response.ok) throw new Error(`${asset}: HTTP ${response.status}`);
  const expected = fs.readFileSync(path.join(ROOT, asset));
  if (!expected.equals(Buffer.from(await response.arrayBuffer()))) throw new Error(asset + ": revision mismatch");
  }
}

for (const file of fs.readdirSync(ROOT).filter(f => f.endsWith(".html") && !["404.html","index.html"].includes(f))){
  const route = "/" + file.slice(0,-5);
  pages[route] ||= /<h1[ >]/;
}
const paths = Object.keys(pages);

Promise.all([...paths.map(check), checkRevision()])
  .then(() => console.log(`Live smoke test passed for ${paths.length} pages at ${ORIGIN}.`))
  .catch(error => {
    console.error(error.message);
    process.exit(1);
  });
