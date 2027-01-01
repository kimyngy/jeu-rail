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
        <div class="cards"></div>
        <button data-action="restart">Recommencer</button>
    </div>`;
document.body.appendChild(panel);

panel.addEventListener("click", event => {
    if ((event.target as HTMLElement).dataset.action === "restart") window.location.reload();
});

// L'album est fourni par photo.ts au moment d'afficher l'écran
let albumCards: () => Node[] = () => [];
export function setEndAlbum(cards: () => Node[]): void {
    albumCards = cards;
}

export function showEndScreen(): void {
    setTimeout(() => {
        panel.querySelector(".cards")!.replaceChildren(...albumCards());
        panel.hidden = false;
    }, 8000); // Le temps d'admirer les baleines
}
