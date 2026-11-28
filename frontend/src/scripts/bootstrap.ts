import navMenu from "./modules/navMenu";
import burger from "./modules/burger";
import {client, currentUser} from "./api/client";

let pending: Promise<void> | undefined;

export function ready(): Promise<void> {
    return pending ??= initialize();
}

async function initialize() {
    if (document.readyState === "loading") await new Promise<void>(resolve => document.addEventListener("DOMContentLoaded", () => resolve(), {once: true}));
    const profile = document.querySelector<HTMLElement>(".menu__item_profile");
    const login = document.querySelector<HTMLElement>(".menu__item_login");
    try {
        const user = await currentUser();
        if (profile) {
            profile.hidden = false;
            const title = profile.querySelector(".menu__title-link");
            if (title) title.textContent = user.name;
        }
        const name = document.querySelector(".profile__user-name");
        if (name) name.textContent = user.name;
        const nameInput = document.querySelector<HTMLInputElement>(".edit-profile__form #name");
        if (nameInput) nameInput.value = user.name;
        const emailInput = document.querySelector<HTMLInputElement>(".edit-profile__form #email");
        if (emailInput) emailInput.value = user.email;
        if (name) {
            const {data} = await client.get<{
                speed: number;
                accuracy: number
            }>("/api/statistics/summary");
            const values = document.querySelectorAll(".profile__statistic .statistic-item__value");
            if (values[0]) values[0].textContent = String(data.speed);
            if (values[1]) values[1].textContent = String(data.accuracy);
        }
    } catch {
        if (login && profile?.hidden) login.hidden = false;
    }
    navMenu();
    burger();
}
