const fs = require("node:fs");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(file,"utf8");
const text = JSON.parse(read("script.js").split("const copy = ")[1].split(";\n  const translations")[0]);
assert.equal(Object.keys(text).length,9);
for(const row of Object.values(text)){
  assert.equal(row.length,text.en.length);
  assert.ok(row.every(value=>value.trim()));
}
const used = new Set();
for(const file of fs.readdirSync(".").filter(f=>f.endsWith(".html"))){
  const html = read(file);
  const nav = html.match(/<nav class="site-nav"[^>]*>(.*?)<\/nav>/s)[1];
  assert.deepEqual(Array.from(nav.matchAll(/href="([^"]+)"/g),m=>m[1]),["/","/start-here","/direction"],file);
  assert.doesNotMatch(html,/<a[^>]*href="\/join"/i);
  for(const [,id,value] of html.matchAll(/<span data-copy="(\d+)">([^<]+)<\/span>/g)){
    assert.equal(value,text.en[id],file);
    used.add(Number(id));
  }
  if(html.includes('class="core"')){
    assert.ok(html.includes(text.en[12]));
    assert.doesNotMatch(html,/<form\b|<iframe\b|<script[^>]+src="https?:/i);
    for(const lang of Object.keys(text))assert.ok(html.includes('value="'+lang+'"'));
  }
}
used.add(12);used.add(40);
assert.equal(used.size,text.en.length);
console.log("Navigation and core translation coverage passed.");
