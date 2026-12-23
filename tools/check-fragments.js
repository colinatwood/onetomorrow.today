// Check static same-site HTML fragment links. Dynamic targets and external URLs
// need browser testing; callers provide the page map to keep this testable.
function missingFragments(pages) {
  const failures = [];
  for (const [file, html] of Object.entries(pages)) {
    for (const [, href] of html.matchAll(/\bhref="([^"]+)"/g)) {
      if (!href.includes('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue;
      const hash = href.indexOf('#');
      const route = href.slice(0,hash).split('?')[0];
      const fragment = href.slice(hash+1);
      if (!fragment) continue;
      let id;
      try { id = decodeURIComponent(fragment); }
      catch { failures.push(`${file}: invalid fragment encoding: ${href}`); continue; }
      const target = !route ? file : route === '/' ? 'index.html' : route.startsWith('/') ? `${route.slice(1)}.html` : null;
      if (!target || !(target in pages)) continue; // Missing pages are checked separately.
      const ids = new Set([...pages[target].matchAll(/\sid="([^"]+)"/g)].map(match=>match[1]));
      if (!ids.has(id)) failures.push(`${file}: missing target ${href} in ${target}`);
    }
  }
  return failures;
}
module.exports = {missingFragments};
