/*
    Le message de fin, avec le bouton pour recommencer.
 */

const panel = document.createElement("div");
panel.id = "end";
panel.hidden = true;
panel.innerHTML = `
    <div>
        <h1>Tu as rejoint la baleine !</h1>
        <p>La grande baleine et son bébé sont ravis de te voir.</p>
        <button data-action="restart">Recommencer</button>
        <button data-action="explore">Continuer à explorer</button>
    </div>`;
document.body.appendChild(panel);

panel.addEventListener("click", event => {
    const action = (event.target as HTMLElement).dataset.action;
    if (action === "restart") window.location.reload();
    if (action === "explore") {
        panel.hidden = true;
        document.querySelector<HTMLCanvasElement>("#renderCanvas")?.focus();
    }
});

export function showEndScreen(): void {
    setTimeout(() => panel.hidden = false, 6000); // Le temps d'admirer la baleine
}
