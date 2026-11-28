import { logout } from "../services/services";

export default function navMenu() {
  const account = document.querySelector<HTMLDetailsElement>(".menu__account");
  document.querySelector("#logout")?.addEventListener("click", async () => {
    try {
      await logout();
      window.location.href = "/login#sign-in";
    } catch {
      alert("Unable to sign out. Please try again.");
    }
  });
  document.addEventListener("click", event => {
    if (account && event.target instanceof Node && !account.contains(event.target)) {
      account.open = false;
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && account?.open) {
      account.open = false;
      account.querySelector("summary")?.focus();
    }
  });
}
