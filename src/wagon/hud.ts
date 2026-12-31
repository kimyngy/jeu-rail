/*
    Les textes à l'écran : en haut le nom du lieu, en bas les rappels des touches
    (et, pendant quelques secondes, les messages).
 */

function element(id: string): HTMLDivElement {
    const node = document.createElement("div");
    node.id = id;
    node.hidden = true;
    document.body.appendChild(node);
    return node;
}
const place = element("place");
const box   = element("hud");

let hint      = "";
let alertText = "";
let alertEnd  = 0;
let shown     = "";

function refresh(): void {
    const text = performance.now() < alertEnd ? alertText : hint;
    if (text !== shown) {
        shown = text;
        // Chaque rappel est séparé des autres par un espace
        box.replaceChildren(...text.split(" · ").map(part => {
            const item = document.createElement("span");
            item.textContent = part;
            return item;
        }));
    }
    box.hidden = text === "";
}

// En haut : le lieu où se trouve le plongeur
export function showPlace(name: string): void {
    if (place.textContent !== name) place.textContent = name;
    place.hidden = name === "";
}
// En bas, en permanence : les touches utiles en ce moment
export function showHint(text: string): void {
    hint = text;
    refresh();
}
// Message temporaire : remplace les touches pendant quelques secondes
export function showAlert(text: string, seconds = 2.5): void {
    alertText = text;
    alertEnd  = performance.now() + seconds * 1000;
    refresh();
}
