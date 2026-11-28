export default function loginFormTab() {
  const container = document.getElementById("container");
  if (!container) return;

  const signIn = container.querySelector<HTMLElement>(".sign-in-container");
  const signUp = container.querySelector<HTMLElement>(".sign-up-container");
  const overlayRight = container.querySelector<HTMLElement>(".overlay-right");
  const overlayLeft = container.querySelector<HTMLElement>(".overlay-left");
  if (!signIn || !signUp || !overlayRight || !overlayLeft) return;

  function render(moveFocus = false) {
    const register = window.location.hash === "#register";
    const previousFocus = document.activeElement;
    const outgoing = register ? [signIn, overlayRight] : [signUp, overlayLeft];

    container.classList.toggle("active-right", register);
    container.classList.toggle("active-left", !register);
    signIn.inert = register;
    overlayRight.inert = register;
    signUp.inert = !register;
    overlayLeft.inert = !register;

    if (moveFocus && outgoing.some(panel => panel.contains(previousFocus))) {
      (register ? signUp : signIn).querySelector("h1")?.focus({ preventScroll: true });
    }
  }

  render();
  requestAnimationFrame(() => requestAnimationFrame(() => container.classList.add("auth-ready")));

  document.addEventListener("click", event => {
    if (!(event.target instanceof Element) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname && link.pathname !== location.pathname.replace(/\/$/, "")) return;
    if (link.hash !== "#register" && link.hash !== "#sign-in") return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    render(true);
  });
  window.addEventListener("hashchange", () => render(true));
  window.addEventListener("popstate", () => render(true));
}
