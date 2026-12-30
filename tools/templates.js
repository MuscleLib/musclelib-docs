// Template syntax:
//   {{> name}}               file src/partials/name.html
//   {{#flag}}...{{/flag}}    kept only when the value is set
//   {{t:key}}                text from content/<language>/ui.json
//   {{name}}, {{{name}}}     value given by build.js
import path from "node:path";
import { SRC, read } from "./config.js";

const partial = (name) => read(path.join(SRC, "partials", `${name}.html`)).replace(/\n$/, "");

export function renderPage(template, values, ui) {
  return read(path.join(SRC, "pages", `${template}.html`))
    .replace(/\{\{> ([\w-]+)\}\}/g, (_, name) => partial(name))
    .replace(/[ \t]*\{\{#(\w+)\}\}\n([\s\S]*?)[ \t]*\{\{\/\1\}\}\n/g, (_, flag, content) =>
      values[flag] ? content : "")
    .replace(/\{\{\{?(t:)?([\w.]+)\}?\}\}/g, (_, isText, key) => {
      const value = (isText ? ui : values)[key];
      if (value === undefined) throw new Error(`Missing value in ${template}.html: ${key}`);
      return value;
    });
}
