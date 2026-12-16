import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const dir = "public/locales/";
const files = (locale) =>
  readdirSync(dir + locale)
    .filter((x) => x.endsWith(".json"))
    .sort();
function signature(text) {
  if (typeof text === "string")
    return [
      ...new Set(
        Array.from(text.matchAll(/{([a-zA-Z]\w*)\s*[,}]/g), (m) => m[1]),
      ),
    ].sort();
  return Object.fromEntries(
    Object.entries(text).map(([k, v]) => [k, signature(v)]),
  );
}
assert.deepEqual(files("vi"), files("en"));
for (const name of files("vi")) {
  const load = (locale) =>
    signature(JSON.parse(readFileSync(dir + locale + "/" + name, "utf8")));
  assert.deepEqual(load("vi"), load("en"), name);
}
console.log("Locale keys and placeholders match.");
