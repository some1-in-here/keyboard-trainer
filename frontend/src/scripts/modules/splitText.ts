export default function splitText(element: HTMLElement): string {
    const text = (element.textContent ?? "").replace(/ +/g, " ").replace(/\r\n?/g, "\n").replace(/\n+/g, "\n");
    const fragment = document.createDocumentFragment();
    for (const char of text.split("")) {
        const span = document.createElement("span");
        span.className = "text__char";
        if (char === "\n") {
            span.classList.add("line-break");
            span.textContent = "↵";
            span.append(document.createElement("br"));
        } else span.textContent = char;
        fragment.append(span);
    }
    element.replaceChildren(fragment);
    return text;
}
