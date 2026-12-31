// Home page: search an exercise and see its animation, its photos and the real response.
import { colorJson } from "./code.js";
import { createCombobox, optionText } from "./combobox.js";

const demo = document.querySelector("[data-demo]");
const input = document.getElementById("demo-input");
const results = demo.querySelector(".demo-results");
const frames = [...demo.querySelectorAll("[data-frame]")];
const lang = document.documentElement.lang;
const animation = demo.querySelector("[data-demo-animation]");
const photo = (id, frame) => `${demo.dataset.server}/api/exercises/${id}/${frame}.jpg`;

function showExercise(exercise) {
  const { id } = exercise;
  demo.querySelector("[data-demo-name]").textContent = exercise.name;
  demo.querySelector("[data-demo-request]").textContent = `/api/exercises/${id}?lang=${lang}`;
  demo.querySelector("[data-demo-json]").replaceChildren(colorJson(exercise));
  // Not every exercise has an animation: without one, the photos take the whole space.
  animation.hidden = !exercise.animation;
  if (exercise.animation) {
    const image = animation.querySelector("img");
    image.src = `${demo.dataset.server}/api/exercises/${exercise.animation.path}`;
    image.alt = `${exercise.name}, ${image.dataset.alt}`;
  }
  frames.forEach((frame) => {
    frame.src = photo(id, frame.dataset.frame);
    frame.alt = `${exercise.name}, ${frame.dataset.alt}`;
  });
}

const combobox = createCombobox({
  input,
  list: document.getElementById("demo-options"),
  message: results.querySelector(".options-message"),
  delay: 200,
  loadingText: demo.dataset.searching,
  async getOptions(query, signal) {
    try {
      const parameters = new URLSearchParams({ lang, query, limit: 6 });
      const response = await fetch(`${demo.dataset.server}/api/exercises/search?${parameters}`, { signal });
      if (!response.ok) throw new Error(String(response.status));
      const { exercises = [] } = await response.json();
      return exercises.length ? exercises : demo.dataset.empty;
    } catch {
      return demo.dataset.failed;
    }
  },
  renderOption({ id, name, primaryMuscles }) {
    const image = new Image(72, 48);
    image.alt = "";
    image.src = photo(id, 0);
    return [image, optionText(name, primaryMuscles.join(", "))];
  },
  onToggle(isOpen) { results.hidden = !isOpen; },
  // The search already brought the whole exercise, so it shows at once.
  onSelect(exercise, option) {
    const change = () => {
      combobox.close();
      input.value = "";
      showExercise(exercise);
    };
    if (!document.startViewTransition) return change();

    // The small photo of the option grows into the first photo.
    const thumbnail = option.querySelector("img");
    thumbnail.style.viewTransitionName = "photo";
    const transition = document.startViewTransition(() => {
      thumbnail.style.viewTransitionName = "";
      change();
      frames[0].style.viewTransitionName = "photo";
    });
    transition.finished.finally(() => { frames[0].style.viewTransitionName = ""; });
  },
});

document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".demo-search")) combobox.close();
});
input.addEventListener("focus", combobox.update);

// Suggestions under the search field.
const chips = demo.querySelector("[data-demo-chips]");
chips.append(...chips.dataset.demoChips.split(", ").map((text) => {
  const button = Object.assign(document.createElement("button"), { type: "button", textContent: text });
  button.addEventListener("click", () => {
    input.value = text;
    input.focus();
    combobox.update();
  });
  return button;
}));
