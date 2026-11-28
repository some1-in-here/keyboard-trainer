export default function burger() {
  const navbar = document.querySelector<HTMLElement>(".main-navbar");
  const button = navbar?.querySelector<HTMLButtonElement>(".burger");
  if (!navbar || !button) return;
  button.addEventListener("click", () => {
    const open = navbar.classList.toggle("main-navbar_active");
    button.setAttribute("aria-expanded", String(open));
  });
}
