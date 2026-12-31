import { showAlert } from "./hud.ts";

/*
    La page de présentation : un billet d'embarquement pour le Corail Express, avec
    l'itinéraire, la mission et les commandes. On l'utilise pour commencer à jouer.
    Tant qu'il est affiché, le clavier ne commande pas le jeu.
 */

// Les arrêts du voyage, dans les couleurs des mondes (les mêmes que la liste des photos)
const STOPS = [
    ["Hôtel", "#e0764c"], ["Plage", "#c77700"], ["Forêt d'algues", "#238a3e"], ["Crabes", "#d8432f"],
    ["Méduses", "#8246c8"], ["Volcan", "#c0337a"], ["Baleine", "#1f6fc0"],
];
const KEYS = [
    [["←", "↑", "↓", "→"], "marcher, tourner"], [["E"], "monter, descendre"], [["Espace"], "démarrer, arrêter"],
    [["Clic"], "photo, levier"], [["Glisser"], "regarder"], [["V"], "vue casque"], [["P"], "album"],
] as const;
const PRINTS = ["Crabe à chapeau", "Coquillage", "Baleine"];

const panel = document.createElement("div");
panel.id = "intro";
panel.innerHTML = `
    <div class="bubbles">${Array.from({ length: 18 }, (_, i) => {
        const size = 10 + (i * 7) % 34;
        return `<i style="left:${(i * 37) % 100}%;width:${size}px;height:${size}px;animation-delay:-${(i * 13) % 11}s;animation-duration:${8 + (i % 5) * 2}s"></i>`;
    }).join("")}</div>
    <div class="ticket">
        <div class="main">
            <small>Billet d'embarquement · Aller simple sous la mer</small>
            <h1>${[..."Corail Express"].map((letter, i) => `<span style="animation-delay:${i * 0.09}s">${letter === " " ? "&nbsp;" : letter}</span>`).join("")}</h1>
            <ol>${STOPS.map(([name, color]) => `<li style="--stop:${color}">${name}</li>`).join("")}</ol>
            <div class="keys">${KEYS.map(([keys, action]) => `<div>${keys.map(key => `<kbd>${key}</kbd>`).join("")}<span>${action}</span></div>`).join("")}</div>
        </div>
        <div class="stub">
            <h2>Ta mission</h2>
            <div class="prints">${PRINTS.map(name => `<figure><b>?</b><figcaption>${name}</figcaption></figure>`).join("")}</div>
            <p>Rapporte <strong>10 photos</strong> prises sous l'eau.<br>Et n'oublie pas : une porte barre la route, cherche le levier !</p>
            <button>Utiliser mon billet</button>
        </div>
    </div>`;
document.body.appendChild(panel);

const canvas = document.querySelector<HTMLCanvasElement>("#renderCanvas")!;
const button = panel.querySelector("button")!;

// Les touches restent sur le billet (la touche P n'ouvre pas l'album)
const hold = (event: KeyboardEvent) => event.stopPropagation();
window.addEventListener("keydown", hold, true);
canvas.blur();
button.focus(); // Entrée suffit pour commencer

button.addEventListener("click", () => {
    button.disabled = true;
    panel.classList.add("leaving"); // Le talon se détache, puis le billet s'envole
    setTimeout(() => {
        panel.remove();
        window.removeEventListener("keydown", hold, true);
        canvas.focus();
        showAlert("Sors de l'hôtel et suis le chemin jusqu'au Corail Express", 9);
    }, 900);
});
