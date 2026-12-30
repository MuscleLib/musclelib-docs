// Code blocks: tabs, copy button and JSON colors.
document.querySelectorAll("[data-tabs]").forEach((block) => {
  const tabs = [...block.querySelectorAll('[role="tab"]')];

  const select = (tab) => tabs.forEach((item) => {
    const isSelected = item === tab;
    item.setAttribute("aria-selected", String(isSelected));
    item.tabIndex = isSelected ? 0 : -1;
    document.getElementById(item.getAttribute("aria-controls")).hidden = !isSelected;
  });

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const next = tabs[(index + step + tabs.length) % tabs.length];
      select(next);
      next.focus();
    });
  });
});

document.querySelectorAll("[data-copy]").forEach((button) => {
  const original = button.getAttribute("aria-label");
  let timer;
  button.addEventListener("click", async () => {
    const code = [...button.closest(".code").querySelectorAll("pre")].find((pre) => !pre.hidden);
    await navigator.clipboard.writeText(code.textContent);
    button.setAttribute("aria-label", button.dataset.copied);
    button.classList.add("is-copied");
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.setAttribute("aria-label", original);
      button.classList.remove("is-copied");
    }, 1500);
  });
});

// Same class names that the build uses, for JSON received in the page.
export function colorJson(value) {
  const fragment = document.createDocumentFragment();
  const text = JSON.stringify(value, null, 2);
  const pattern = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null|-?\d+(?:\.\d+)?)\b/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    fragment.append(text.slice(last, match.index));
    const token = document.createElement("span");
    token.className = match[2] ? "hljs-attr" : match[1] ? "hljs-string" : "hljs-number";
    token.textContent = match[1] || match[0];
    fragment.append(token, match[2] || "");
    last = match.index + match[0].length;
  }
  fragment.append(text.slice(last));
  return fragment;
}
