import { Matrix, Ray, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { hooksMouseClick } from "./controls/mouse.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { playerOnBoard, playerRoot } from "./player.ts";
import { showAlert } from "./hud.ts";
import { SEA } from "./config.ts";
import { getDistanceNear } from "./track.ts";
import { zoneAt, type ZoneId } from "./zones.ts";
import { setEndAlbum } from "./end_screen.ts";

/*
    Le photographe sous-marin : depuis la navette ou à pied, on clique sur les
    sujets de l'album. Une photo réussie apparaît comme un polaroid.
 */

// La liste des photos à prendre, dans n'importe quel ordre, avec les mondes où les chercher
const ALBUM = [
    { id: "hippocampe",   name: "Un hippocampe",         worlds: ["foret"] },
    { id: "crabeChapeau", name: "Le crabe à chapeau",    worlds: ["village"] },
    { id: "crabeNoeud",   name: "Le crabe à nœud",       worlds: ["village"] },
    { id: "meduse",       name: "Une méduse",            worlds: ["foret", "grotte", "lagon"] },
    { id: "tortue",       name: "Une tortue",            worlds: ["volcan", "lagon"] },
    { id: "raie",         name: "Une raie",              worlds: ["volcan", "lagon"] },
    { id: "poisson",      name: "Un poisson",            worlds: ["foret", "village", "volcan", "lagon"] },
    { id: "baleine",      name: "La baleine",            worlds: ["lagon"] },
    { id: "coquillage",   name: "Le coquillage à perle", worlds: ["grotte"] },
    { id: "etoile",       name: "Une étoile de mer",     worlds: ["village"] },
] as const satisfies readonly { id: string; name: string; worlds: readonly ZoneId[] }[];
type SubjectId = (typeof ALBUM)[number]["id"];

const MIN_AIM    = 45;  // Tolérance minimale du clic autour du sujet, en pixels
const PRINT_SIZE = 400; // Définition de la photo, en pixels
const SHOW_TIME  = 3000;

export interface Subject {
    id      : SubjectId;
    position: () => Vector3;  // Centre du sujet
    radius  : number;         // Taille du sujet, pour viser et cadrer
    range   : number;         // Au-delà, il est trop loin pour la photo
    visible?: () => boolean;
}
const subjects: Subject[] = [];
const taken = new Set<SubjectId>();

// Chaque sujet photographiable se déclare ici
export function addPhotoSubject(subject: Subject): void {
    subjects.push(subject);
}

let started = false;

/* AFFICHAGE : le carnet, l'éclair, le polaroid et le résultat à l'arrivée */
const counter = document.createElement("div");
counter.id = "album";
counter.hidden = true;
const checklist = document.createElement("div");
const here = document.createElement("div"); // Le monde traversé, dans sa couleur
here.className = "here";
counter.append(checklist, here);
const flash = document.createElement("div");
flash.id = "flash";
const polaroid = document.createElement("div");
polaroid.id = "polaroid";
polaroid.hidden = true;
const print = document.createElement("canvas");
print.width = print.height = PRINT_SIZE;
polaroid.append(print);
document.body.append(counter, flash, polaroid);
const result = document.createElement("p");
document.querySelector("#end h1")?.after(result);
let hideTimer = 0;

// Une couleur par monde, lisible sur le fond crème
const COLORS: Record<ZoneId, string> = {
    plage: "#c77700", foret: "#238a3e", village: "#d8432f", grotte: "#8246c8", volcan: "#c0337a", lagon: "#1f6fc0",
};
const rows = new Map<SubjectId, HTMLElement>();
const title = document.createElement("div");
title.className = "title";
checklist.append(title);
for (const entry of ALBUM) {
    const row  = document.createElement("div");
    const mark = document.createElement("span");
    const name = document.createElement("span");
    name.textContent = entry.name;
    name.className   = "subject";
    row.append(mark, name);
    checklist.append(row);
    rows.set(entry.id, row);
}

// Les photos se prennent uniquement sous l'eau
const underwater = () => playerRoot.position.y < SEA.LEVEL - 1;

function refresh(): void {
    const header = `Photos à prendre : ${taken.size}/${ALBUM.length}`;
    if (title.textContent !== header) title.textContent = header;
    // Les sujets à chercher dans ce monde prennent sa couleur
    const zone = zoneAt(getDistanceNear(playerRoot.position));
    const world = "● " + zone.name;
    if (here.textContent !== world) here.textContent = world;
    here.hidden      = !underwater();
    here.style.color = COLORS[zone.id];
    for (const [id, row] of rows) {
        const mark = (taken.has(id) ? "✓ " : "○ ");
        if (row.firstChild!.textContent !== mark) row.firstChild!.textContent = mark;
        const entry  = ALBUM.find(item => item.id === id)!;
        const wanted = underwater() && !taken.has(id) && (entry.worlds as readonly ZoneId[]).includes(zone.id);
        row.style.color      = wanted ? COLORS[zone.id] : "";
        row.style.fontWeight = wanted ? "800" : "";
        row.style.opacity    = wanted || taken.has(id) || !underwater() ? "1" : "0.55";
    }
    const summary = `Album : ${taken.size} photo(s) sur ${ALBUM.length}.`;
    if (result.textContent !== summary) result.textContent = summary;
}

/* L'ALBUM SOUVENIR : touche P, une case par photo de la liste */
const photos = new Map<SubjectId, string>(); // Dernière image prise de chaque sujet
const gallery = document.createElement("div");
gallery.id = "gallery";
gallery.hidden = true;
gallery.innerHTML = `<div><h1>Mon album souvenir</h1><div class="cards"></div><button>Fermer</button></div>`;
document.body.append(gallery);

// Une case par photo de la liste : l'image prise, ou un "?"
function albumCards(): HTMLElement[] {
    return ALBUM.map(entry => {
        const card  = document.createElement("figure");
        const image = photos.get(entry.id);
        const frame = document.createElement(image ? "img" : "span");
        if (image) (frame as HTMLImageElement).src = image;
        else frame.textContent = "?";
        const caption = document.createElement("figcaption");
        const name    = entry.name.replace(/^(Une?|Le|La) /, "");
        caption.textContent = name[0].toUpperCase() + name.slice(1);
        card.append(frame, caption);
        return card;
    });
}
setEndAlbum(albumCards); // L'album est aussi montré sur l'écran de fin

function showGallery(visible: boolean): void {
    gallery.hidden = !visible;
    if (!visible) {
        document.querySelector<HTMLCanvasElement>("#renderCanvas")?.focus();
        return;
    }
    gallery.querySelector(".cards")!.replaceChildren(...albumCards());
}
gallery.querySelector("button")!.addEventListener("click", () => showGallery(false));
window.addEventListener("keydown", event => {
    if (event.repeat) return;
    if (event.code === "KeyP") showGallery(!!gallery.hidden);
    else if (event.code === "Escape" && !gallery.hidden) showGallery(false);
});

// Position à l'écran et taille apparente (pixels), ou null si le sujet est derrière la caméra
function onScreen(position: Vector3, radius: number): { x: number; y: number; size: number } | null {
    const camera = scene.activeCamera!;
    const depth  = Vector3.TransformCoordinates(position, camera.getViewMatrix()).z;
    if (depth <= camera.minZ) return null;
    const canvas = scene.getEngine().getRenderingCanvas()!;
    const point  = Vector3.Project(position, Matrix.IdentityReadOnly, scene.getTransformMatrix(),
        camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight));
    return { x: point.x, y: point.y, size: radius / (depth * Math.tan(camera.fov / 2)) * canvas.clientHeight / 2 };
}

// Découpe la scène autour du sujet et affiche le polaroid
function develop(id: SubjectId, x: number, y: number, size: number): void {
    // Juste après le rendu, l'image de la scène est encore disponible
    scene.onAfterRenderObservable.addOnce(() => {
        const canvas = scene.getEngine().getRenderingCanvas()!;
        const scale  = canvas.width / canvas.clientWidth;
        const side   = Math.min(Math.max(size * 3, 200), canvas.clientWidth, canvas.clientHeight);
        const left   = Math.min(Math.max(x - side / 2, 0), canvas.clientWidth - side);
        const top    = Math.min(Math.max(y - side / 2, 0), canvas.clientHeight - side);
        print.getContext("2d")!.drawImage(canvas, left * scale, top * scale, side * scale, side * scale, 0, 0, PRINT_SIZE, PRINT_SIZE);
        photos.set(id, print.toDataURL("image/jpeg", 0.9));
        if (!gallery.hidden) showGallery(true);
        polaroid.hidden = true;
        void polaroid.offsetWidth; // Relance l'animation
        polaroid.hidden = false;
        clearTimeout(hideTimer);
        hideTimer = window.setTimeout(() => polaroid.hidden = true, SHOW_TIME);
    });
}

// Un clic sur le levier sert à l'actionner, pas à prendre une photo
const isOnLever = () => !!scene.pick(scene.pointerX, scene.pointerY,
    mesh => mesh.name.startsWith("lever.") && mesh.name !== "lever.zone")?.hit;

// Le décor opaque cache-t-il le sujet ? Il suffit qu'une partie dépasse pour le photographier
function isHidden(position: Vector3, radius: number): boolean {
    const from = scene.activeCamera!.globalPosition;
    const side = scene.activeCamera!.getDirection(Vector3.Right()).scale(radius * 0.6);
    const up   = new Vector3(0, radius * 0.6, 0);
    // On tire un rayon vers le centre, puis le haut, le bas et les côtés du sujet
    return [Vector3.Zero(), up, up.scale(-1), side, side.scale(-1)].every(offset => {
        const way  = position.add(offset).subtract(from);
        const free = way.length() - radius * 1.5; // Les surfaces plus proches que cela sont devant le sujet
        if (free <= 0) return false;
        const ray = new Ray(from, way.normalize(), free);
        return !!scene.pickWithRay(ray, mesh => mesh.isVisible && mesh.isEnabled() && (mesh.material?.alpha ?? 0) >= 1)?.hit;
    });
}

function takePhoto(): void {
    if (!started || !underwater() || taken.size === ALBUM.length || isOnLever()) return;
    flash.classList.remove("on");
    void flash.offsetWidth; // Relance l'animation, même sur deux clics rapprochés
    flash.classList.add("on");

    // Le sujet le mieux visé, en préférant ceux qui manquent à l'album
    let best: { id: SubjectId; x: number; y: number; size: number } | null = null;
    let bestScore = Infinity;
    for (const subject of subjects) {
        const position = subject.position();
        if (subject.visible?.() === false || Vector3.Distance(position, playerRoot.position) > subject.range) continue;
        const point = onScreen(position, subject.radius);
        if (!point) continue;
        const gap = Math.hypot(point.x - scene.pointerX, point.y - scene.pointerY) / Math.max(point.size, MIN_AIM);
        const score = gap + (taken.has(subject.id) ? 1 : 0);
        if (gap <= 1 && score < bestScore && !isHidden(position, subject.radius)) [best, bestScore] = [{ id: subject.id, ...point }, score];
    }

    if (!best) {
        showAlert("Raté !");
        return;
    }
    develop(best.id, best.x, best.y, best.size);
    taken.add(best.id);
    if (taken.size === ALBUM.length) showAlert("Bravo, ton album est complet !", 4);
}
hooksMouseClick.set("photo.click", takePhoto);

// La mission commence à la première montée à bord
hooksRenderLoop.set("photo.mission", () => {
    if (!started && playerOnBoard) {
        started = true;
                showAlert("Mission photo : remplis ton album en cliquant sur ce que tu vois !", 5);
    }
    counter.hidden = !started;
    refresh();
});
