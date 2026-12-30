// Text field with a list of options, for the keyboard and for touch.
// getOptions(query, signal) returns items, or a string to show as a message.
export function createCombobox({ input, list, message, getOptions, renderOption, onSelect, onToggle, loadingText, delay = 0 }) {
  let items = [];
  let active = -1;
  let timer;
  let request;

  const setActive = (index) => {
    active = index;
    [...list.children].forEach((option, position) => option.setAttribute("aria-selected", String(position === index)));
    if (index < 0) input.removeAttribute("aria-activedescendant");
    else {
      input.setAttribute("aria-activedescendant", list.children[index].id);
      list.children[index].scrollIntoView({ block: "nearest" });
    }
  };

  const show = (result) => {
    const text = typeof result === "string" ? result : "";
    items = text ? [] : result;
    list.replaceChildren(...items.map((item, index) => {
      const option = document.createElement("div");
      option.className = "option";
      option.role = "option";
      option.id = `${list.id}-${index}`;
      option.style.setProperty("--index", index);
      option.append(...renderOption(item));
      return option;
    }));
    message.textContent = text;
    message.hidden = !text;
    input.setAttribute("aria-expanded", String(items.length > 0));
    onToggle?.(items.length > 0 || Boolean(text));
    setActive(items.length ? 0 : -1);
  };

  const close = () => {
    clearTimeout(timer);
    request?.abort();
    show([]);
  };

  const update = () => {
    clearTimeout(timer);
    request?.abort();
    const query = input.value.trim();
    if (!query) return show([]);
    timer = setTimeout(async () => {
      const current = new AbortController();
      request = current;
      // Only a slow answer needs a warning; a fast one would just blink.
      const warning = loadingText && setTimeout(() => {
        if (!current.signal.aborted && !items.length) show(loadingText);
      }, 300);
      const result = await getOptions(query, current.signal);
      clearTimeout(warning);
      if (!current.signal.aborted) show(result);
    }, delay);
  };

  const select = (index) => {
    if (items[index]) onSelect(items[index], list.children[index]);
  };

  input.addEventListener("input", update);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (["ArrowDown", "ArrowUp"].includes(event.key) && items.length) {
      event.preventDefault();
      setActive((active + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      select(active);
    } else if (event.key === "Escape" && (items.length || !message.hidden)) {
      event.preventDefault();
      close();
    }
  });

  // Keep the focus in the field, so the keyboard stays usable after a click.
  list.addEventListener("pointerdown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => select([...list.children].indexOf(event.target.closest(".option"))));
  list.addEventListener("pointermove", (event) => {
    const index = [...list.children].indexOf(event.target.closest(".option"));
    if (index >= 0 && index !== active) setActive(index);
  });

  return { close, update };
}

export function optionText(title, detail, isCode) {
  const text = document.createElement("div");
  const strong = document.createElement("strong");
  const small = document.createElement("small");
  if (isCode) strong.append(Object.assign(document.createElement("code"), { textContent: title }));
  else strong.textContent = title;
  small.textContent = detail;
  text.append(strong, small);
  return text;
}
