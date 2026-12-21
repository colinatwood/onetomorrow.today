import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read = name => readFile(new URL("../"+name, import.meta.url), "utf8");
for (const name of ["index.html", "start-here.html", "direction.html", "join.html"]) {
 const html = await read(name); assert.doesNotMatch(html, /<form\b/i); assert.doesNotMatch(html, /name=["'](?:email|country)["']/i);
}
const code = await read("functions/api/join.js"); const endpoint = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const res = endpoint.onRequest({request:{get body(){throw Error("must not read request")}}}); assert.equal(res.status,410);
assert.doesNotMatch(await read("script.js"), /\/api\/(join|metrics)/);
console.log("No-collection paths and retired endpoint checks passed.");
