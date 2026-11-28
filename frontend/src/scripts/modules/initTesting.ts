import keyboard from "./keyboard";
import initModal from "./modal";
import initTraining from "./initTraining";
import { getTypingStartAction } from "./typingStart";
import type { TypingKey } from "./typingStart";
import type { IStatisticWithText } from "../types";

function initTesting(next: (statisticWithText?: IStatisticWithText) => void) {
  const modalStartPrint = document.querySelector<HTMLElement>(".modal_start-print");
  const testingText = document.querySelector<HTMLElement>("#testing-text");
  const startPrintBtn = modalStartPrint?.querySelector<HTMLButtonElement>(".modal__start-print-btn");
  if (!modalStartPrint || !testingText || !startPrintBtn) return;

  keyboard();
  initModal({
    modalSelector: ".modal_start-print",
    activeClass: "modal_active",
    triggerCloseSelector: ".modal__close-trigger",
  });

  let started = false;

  function start(initialKey?: TypingKey) {
    if (started || !testingText.textContent.trim()) return;
    started = true;
    modalStartPrint.dispatchEvent(new CustomEvent("closeModal"));
    startPrintBtn.removeEventListener("click", handleClick);
    window.removeEventListener("keydown", handleKeyDown);

    // The first correct keystroke is passed directly to the new training session.
    initTraining(next, undefined, initialKey);
  }

  function handleClick() {
    if (!testingText.textContent.trim()) {
      alert("There is no testing text yet");
      return;
    }
    start();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented) return;
    const target = event.target;
    if (target instanceof Element && target.closest("input, textarea, select, button, a, summary, [contenteditable]:not([contenteditable='false'])")) return;

    const action = getTypingStartAction(testingText.textContent, event);
    if (!action) return;

    event.preventDefault();
    if (action === "first-key") {
      start({ key: event.key, code: event.code });
    } else {
      start();
    }
  }

  startPrintBtn.addEventListener("click", handleClick);
  window.addEventListener("keydown", handleKeyDown);
}

export default initTesting;
