/*
    Les textes à l'écran : en haut le nom du lieu, en bas toutes les commandes,
    et juste au-dessus d'elles les messages.
 */

const COMMANDS = [
    "ZQSD ou flèches : marcher", "Glisser : regarder", "E : monter / descendre", "Espace : démarrer / arrêter",
    "Clic : photo / levier", "V : vue casque", "P : album",
];

function element(id: string): HTMLDivElement {
    const node = document.createElement("div");
    node.id = id;
    node.hidden = true;
    document.body.appendChild(node);
    return node;
}
const place   = element("place");
const message = element("hud");

// La barre des commandes reste toujours affichée
const bar = element("commands");
bar.append(...COMMANDS.map(command => {
    const item = document.createElement("span");
    item.textContent = command;
    return item;
}));
bar.hidden = false;

let hint      = "";
let alertText = "";
let alertEnd  = 0;

function refresh(): void {
    const text = performance.now() < alertEnd ? alertText : hint;
    if (message.textContent !== text) message.textContent = text;
    message.hidden = text === "";
}

// En haut : le lieu où se trouve le plongeur
export function showPlace(name: string): void {
    if (place.textContent !== name) place.textContent = name;
    place.hidden = name === "";
}
// Message permanent : ce qu'il faut faire en ce moment (vide la plupart du temps)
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
