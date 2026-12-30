// Template syntax:
//   {{> name}}               file src/partials/name.html
//   {{#flag}}...{{/flag}}    kept only when the value is set
//   {{t:key}}                text from content/<language>/ui.json
//   {{icon:name}}            icon of the bootstrap-icons package, drawn in the page
//   {{name}}, {{{name}}}     value given by build.js
import path from "node:path";
import { ROOT, SRC, read } from "./config.js";

const ICONS = path.join(ROOT, "node_modules/bootstrap-icons/icons");

export const icon = (name) =>
  read(path.join(ICONS, `${name}.svg`))
    .replace(/class="[^"]*"/, 'class="icon" aria-hidden="true"')
    .replace(/\n\s*/g, "");

const includePartials = (html) =>
  html.replace(/\{\{> ([\w-]+)\}\}/g, (_, name) =>
    includePartials(read(path.join(SRC, "partials", `${name}.html`)).replace(/\n$/, "")));

export function renderPage(template, values, ui) {
  return includePartials(read(path.join(SRC, "pages", `${template}.html`)))
    .replace(/[ \t]*\{\{#(\w+)\}\}\n([\s\S]*?)[ \t]*\{\{\/\1\}\}\n/g, (_, flag, content) =>
      values[flag] ? content : "")
    .replace(/\{\{icon:([\w-]+)\}\}/g, (_, name) => icon(name))
    .replace(/\{\{\{?(t:)?([\w.]+)\}?\}\}/g, (_, isText, key) => {
      const value = (isText ? ui : values)[key];
      if (value === undefined) throw new Error(`Missing value in ${template}.html: ${key}`);
      return value;
    });
}
