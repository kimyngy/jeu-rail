import { scene } from "../base.ts";

/*
    La souris reste libre : on maintient le clic gauche et on glisse pour tourner
    la caméra ; un clic simple (sans glisser) sert à actionner les objets.
 */

// Hooks sur les glissements de la souris
export const hooksMouseDrag:Map<string, (dx:number, dy:number) => void> = new Map();
// Hooks sur les clics simples
export const hooksMouseClick:Map<string, () => void> = new Map();

// En dessous de cette distance (pixels), c'est un clic et non un glissement
const CLICK_TOLERANCE = 6;

const canvas = scene.getEngine().getRenderingCanvas()!;
canvas.tabIndex = 1;
canvas.focus(); // Le clavier répond dès l'ouverture de la page

let pressed  = false;
let travel   = 0;
let previousX = 0, previousY = 0;

canvas.addEventListener("pointerdown", event => {
    canvas.focus();
    if (event.button !== 0) return;
    pressed = true;
    travel  = 0;
    previousX = event.clientX;
    previousY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
    if (!pressed) return;
    const dx = event.clientX - previousX;
    const dy = event.clientY - previousY;
    previousX = event.clientX;
    previousY = event.clientY;
    travel += Math.hypot(dx, dy);
    if (travel > CLICK_TOLERANCE) hooksMouseDrag.forEach(hook => hook(dx, dy));
});
canvas.addEventListener("pointerup", event => {
    if (!pressed || event.button !== 0) return;
    pressed = false;
    if (travel <= CLICK_TOLERANCE) hooksMouseClick.forEach(hook => hook());
});
canvas.addEventListener("pointercancel", () => pressed = false);
