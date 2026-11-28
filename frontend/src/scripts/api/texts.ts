import {client} from "./client";

export async function loadRandomText() {
    const element = document.querySelector<HTMLElement>("#testing-text");
    if (!element) return;
    element.textContent = "Loading...";
    try {
        const {data} = await client.get<{
            text: string
        }>("/api/texts/random", {params: {numberSequences: location.pathname === "/trainer" ? 1 : 2}});
        element.textContent = data.text;
    } catch (error) {
        element.textContent = "";
        throw error;
    }
}
