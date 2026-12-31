import { showAlert } from "./hud.ts";

/*
    La page de présentation : l'histoire, la mission et les commandes, avant de jouer.
    Tant qu'elle est affichée, le clavier ne commande pas le jeu.
 */

const COMMANDS = [
    ["ZQSD ou flèches", "marcher, tourner"], ["Cliquer-glisser", "regarder autour de soi"],
    ["E", "monter, descendre"], ["Espace", "démarrer, arrêter la navette"],
    ["Clic", "photographier, actionner le levier"], ["V", "vue depuis le casque"], ["P", "voir l'album"],
];

const panel = document.createElement("div");
panel.id = "intro";
panel.innerHTML = `
    <h1>Corail Express</h1>
    <p>Sors de ton hôtel, monte dans la navette jaune, plonge sous la mer<br>et va à la rencontre de la grande baleine.</p>
    <div class="columns">
        <section>
            <h2>Ta mission</h2>
            <ul>
                <li>Remplis ton album avec <b>10 photos</b> des merveilles de l'océan.</li>
                <li>Les photos se prennent sous l'eau : clique sur ce que tu vois.</li>
                <li>Certains se cachent : approche doucement !</li>
                <li>Une porte barre la route : descends et actionne le levier.</li>
            </ul>
        </section>
        <section>
            <h2>Les commandes</h2>
            <dl>${COMMANDS.map(([key, action]) => `<dt>${key}</dt><dd>${action}</dd>`).join("")}</dl>
        </section>
    </div>
    <button>Commencer</button>`;
document.body.appendChild(panel);

const canvas = document.querySelector<HTMLCanvasElement>("#renderCanvas")!;
const button = panel.querySelector("button")!;

// Les touches restent sur la page de présentation (la touche P n'ouvre pas l'album)
const hold = (event: KeyboardEvent) => event.stopPropagation();
window.addEventListener("keydown", hold, true);
canvas.blur();
button.focus(); // Entrée suffit pour commencer

button.addEventListener("click", () => {
    panel.remove();
    window.removeEventListener("keydown", hold, true);
    canvas.focus();
    showAlert("Sors de l'hôtel et suis le chemin jusqu'au Corail Express", 9);
});
