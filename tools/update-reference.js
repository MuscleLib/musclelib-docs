// Refreshes docs/content/reference/ from a running API:
//   npm run update-reference            (production)
//   API_URL=http://localhost:3000 npm run update-reference
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LANGS, sampleRequests } from "./reference.js";

const API_URL = (process.env.API_URL || "https://libapi.vercel.app").replace(/\/$/, "");
const OUTPUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../docs/content/reference");

async function request(pathname, expectedStatus) {
  const response = await fetch(API_URL + pathname);
  if (response.status !== expectedStatus) {
    throw new Error(`${pathname}: expected ${expectedStatus}, received ${response.status}`);
  }
  return response.headers.get("content-type").includes("json") ? response.json() : response.text();
}

const save = (name, data) =>
  fs.writeFileSync(path.join(OUTPUT, name), `${JSON.stringify(data, null, 2)}\n`);

// Every request must succeed before a file changes.
const openApi = await request("/openapi.json", 200);
const responses = {};
for (const lang of LANGS) {
  responses[lang] = {};
  for (const { id, status, url } of sampleRequests(openApi, lang)) {
    (responses[lang][id] ??= {})[status] = await request(url, status);
  }
}

save("openapi.json", openApi);
save("responses.json", responses);
console.log(`Reference updated from ${API_URL} (API ${openApi.info.version}).`);
