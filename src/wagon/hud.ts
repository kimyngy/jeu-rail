/*
    Les messages affichés à l'écran.
 */

const box = document.createElement("div");
box.id = "hud";
document.body.appendChild(box);

let hint      = "";
let alertText = "";
let alertEnd  = 0;

function refresh(): void {
    const text = performance.now() < alertEnd ? alertText : hint;
    if (box.textContent !== text) box.textContent = text;
    box.hidden = text === "";
}

// Message permanent : l'action possible en ce moment
export function showHint(text: string): void {
    hint = text;
    refresh();
}
// Message temporaire : remplace le précédent pendant quelques secondes
export function showAlert(text: string, seconds = 2.5): void {
    alertText = text;
    alertEnd  = performance.now() + seconds * 1000;
    refresh();
}
