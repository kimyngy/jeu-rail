import { Matrix, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { hooksMouseClick } from "./controls/mouse.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { playerOnBoard, playerRoot } from "./player.ts";
import { showAlert } from "./hud.ts";
import "./end_screen.ts";

/*
    ESSAI : le photographe sous-marin. Depuis la navette, on clique sur les crabes
    avant qu'ils se cachent. La pellicule est limitée.
 */

const GOAL       = 5;  // Crabes différents à photographier
const FILM       = 12; // Nombre de photos disponibles
const PHOTO_RANGE = 20; // Au-delà, le sujet est trop loin
const AIM_RADIUS  = 60; // Tolérance du clic autour du sujet, en pixels
const ANNOUNCE    = 16; // Distance à laquelle la mission est annoncée

interface Subject { node: TransformNode; visible: () => boolean; taken: boolean; }
const subjects: Subject[] = [];

// Chaque animal photographiable se déclare ici
export function addPhotoSubject(node: TransformNode, visible: () => boolean): void {
    subjects.push({ node, visible, taken: false });
}

let film  = FILM;
let count = 0;
let started = false;

/* AFFICHAGE : le compteur, l'éclair de l'appareil et le résultat à l'arrivée */
const counter = document.createElement("div");
counter.id = "album";
counter.hidden = true;
const flash = document.createElement("div");
flash.id = "flash";
document.body.append(counter, flash);
const result = document.createElement("p");
document.querySelector("#end h1")?.after(result);

function refresh(): void {
    counter.textContent = `📷 Crabes ${count}/${GOAL} · Photos restantes : ${film}`;
    result.textContent  = `Album : ${count} crabe(s) sur ${GOAL}.`;
}
refresh();

// Position du sujet à l'écran (pixels), ou null s'il est derrière la caméra
function onScreen(position: Vector3): { x: number; y: number } | null {
    const canvas = scene.getEngine().getRenderingCanvas()!;
    const point = Vector3.Project(position, Matrix.IdentityReadOnly, scene.getTransformMatrix(),
        scene.activeCamera!.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight));
    return point.z > 0 && point.z < 1 ? point : null;
}

function takePhoto(): void {
    if (!playerOnBoard || !started || count >= GOAL) return;
    if (film === 0) {
        showAlert("Plus de pellicule !");
        return;
    }
    film--;
    flash.classList.remove("on");
    void flash.offsetWidth; // Relance l'animation, même sur deux clics rapprochés
    flash.classList.add("on");

    // Le sujet visible le plus proche du clic
    let best: Subject | null = null;
    let bestGap = AIM_RADIUS;
    for (const subject of subjects) {
        const position = subject.node.position.add(new Vector3(0, 0.35, 0));
        if (!subject.visible() || Vector3.Distance(position, playerRoot.position) > PHOTO_RANGE) continue;
        const point = onScreen(position);
        if (!point) continue;
        const gap = Math.hypot(point.x - scene.pointerX, point.y - scene.pointerY);
        if (gap < bestGap) [best, bestGap] = [subject, gap];
    }

    if (!best) showAlert("Raté !");
    else if (best.taken) showAlert("Ce crabe est déjà dans l'album");
    else {
        best.taken = true;
        count++;
        showAlert(count === GOAL ? "Bravo, l'album des crabes est complet !" : "Clic ! Un crabe de plus dans l'album");
    }
    refresh();
}
hooksMouseClick.set("photo.click", takePhoto);

hooksRenderLoop.set("photo.mission", () => {
    counter.hidden = !started;
    if (started || !playerOnBoard) return;
    if (!subjects.some(s => Vector3.Distance(s.node.position, playerRoot.position) < ANNOUNCE)) return;
    started = true;
    showAlert("Mission photo : clique sur 5 crabes avant qu'ils se cachent !", 5);
});
