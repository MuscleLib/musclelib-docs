// Small helpers to write HTML: escaping and code colors.
import hljs from "highlight.js/lib/common";

export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const highlight = (code, language) =>
  language === "plaintext" ? escapeHtml(code) : hljs.highlight(code, { language }).value;
