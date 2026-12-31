import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read = name => readFile(new URL("../"+name, import.meta.url), "utf8");
for (const name of ["index.html", "start-here.html", "direction.html", "join.html", "local-government.html", "government-tracker.html", "outreach-templates.html", "find-representatives.html", "delete-data.html"]) {
 const html = await read(name); assert.doesNotMatch(html, /<form\b/i); assert.doesNotMatch(html, /name=["'](?:email|country)["']/i);
}
const code = await read("functions/api/join.js"); const endpoint = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const res = endpoint.onRequest({request:{get body(){throw Error("must not read request")}}}); assert.equal(res.status,410);
assert.doesNotMatch(await read("script.js"), /\/api\/(join|metrics)/);
assert.match(await read("outreach-templates.html"), /Direct sending through OneTomorrow is disabled/);
assert.doesNotMatch(await read("find-representatives.html"), /direct-representative-send|id="(?:directSendArea|directReply|enableDirectSend|directSendButton)"/);
assert.doesNotMatch(await read("local-government.html"), /collect outreach information/i);
assert.match(await read("find-representatives.html"), /issue and your GitHub account name are public/i);
assert.doesNotMatch(await read("find-representatives.html"), /selected public directory identifier is sent to the service/i);
console.log("No-collection paths and retired endpoint checks passed.");
