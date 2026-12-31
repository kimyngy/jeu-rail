import { Color3, MeshBuilder, Mesh, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { WAGON } from "./config.ts";
import { softBox } from "./toon.ts";
import { blobShadow } from "./shadow.ts";

/*
    Le plongeur : un scaphandre rigolo, construit avec des formes simples.
    Hauteur totale d'environ 2,1 ; les pieds sont à l'origine, il regarde vers +Z.
 */

function paint(name: string, hex: string, glow = 0.3): StandardMaterial {
    const material = new StandardMaterial(`diver.${name}`, scene);
    material.diffuseColor  = Color3.FromHexString(hex);
    material.emissiveColor = material.diffuseColor.scale(glow);
    material.specularColor = new Color3(0.25, 0.25, 0.25);
    return material;
}
const orange = paint("orange", "#ff6a1a", 0.35);
const brass  = paint("brass", "#e0a83a");
const red    = paint("red", "#d8262f");
const yellow = paint("yellow", "#ffd21f", 0.45);
const dark   = paint("dark", "#20242c", 0.1);
const white  = paint("white", "#ffffff", 0.5);

export const diverRoot = new TransformNode("diver.root", scene);

function place<T extends Mesh>(mesh: T, material: StandardMaterial, parent: TransformNode, x: number, y: number, z: number): T {
    mesh.material = material;
    mesh.parent   = parent;
    mesh.position.set(x, y, z);
    mesh.isPickable = false; // Le plongeur ne bloque pas les clics
    return mesh;
}
const sphere   = (name: string, diameter: number) => MeshBuilder.CreateSphere(`diver.${name}`, { diameter, segments: 16 }, scene);
const capsule  = (name: string, radius: number, height: number) => MeshBuilder.CreateCapsule(`diver.${name}`, { radius, height }, scene);
const box      = (name: string, width: number, height: number, depth: number) => MeshBuilder.CreateBox(`diver.${name}`, { width, height, depth }, scene);
const cylinder = (name: string, diameter: number, height: number) => MeshBuilder.CreateCylinder(`diver.${name}`, { diameter, height }, scene);

/* BUSTE */
place(softBox(0.56, 0.6, 0.46, 0.22, 0.25), orange, diverRoot, 0, 0.8, 0);
place(cylinder("belt", 0.62, 0.12), dark, diverRoot, 0, 0.64, 0);
place(box("buckle", 0.14, 0.1, 0.06), yellow, diverRoot, 0, 0.64, 0.31);
place(MeshBuilder.CreateTorus("diver.collar", { diameter: 0.5, thickness: 0.13 }, scene), brass, diverRoot, 0, 1.08, 0);

/* TÊTE : la même que celle des habitants du village, très grosse, avec de grands yeux */
const HEAD = 1.52; // Hauteur du centre de la tête
const skin = paint("skin", "#f7c9a0", 0.35);
const hair = paint("hair", "#5a3418", 0.2);
const eye  = paint("eye", "#2a2030", 0.1);
const cheek = paint("cheek", "#ff9aa6", 0.4);
place(sphere("head", 0.96), skin, diverRoot, 0, HEAD, 0);
const cap = place(MeshBuilder.CreateSphere("diver.hair", { diameter: 1.02, segments: 18, slice: 0.5, sideOrientation: Mesh.DOUBLESIDE }, scene), hair, diverRoot, 0, HEAD + 0.05, -0.035);
cap.rotation.x = -0.45;
place(sphere("bun", 0.26), hair, diverRoot, 0, HEAD + 0.46, -0.12);
// De grands yeux brillants et des joues roses
for (const side of [-1, 1]) {
    place(sphere("pupil", 0.165), eye, diverRoot, side * 0.165, HEAD, 0.415).scaling.set(0.8, 1.15, 0.45);
    place(sphere("shine", 0.053), white, diverRoot, side * 0.14, HEAD + 0.04, 0.46);
    place(sphere("cheek", 0.135), cheek, diverRoot, side * 0.29, HEAD - 0.135, 0.37).scaling.set(1, 0.65, 0.35);
}
const smile = place(MeshBuilder.CreateTube("diver.smile", {
    path: [-2, -1, 0, 1, 2].map(i => new Vector3(i * 0.036, 0.008 * i * i, -0.003 * i * i)), radius: 0.016, tessellation: 6,
}, scene), paint("mouth", "#8a3a30", 0.25), diverRoot, 0, HEAD - 0.16, 0.463);
smile.isPickable = false;

/* CASQUE : une bulle de verre, plus visible sur les bords qu'au centre */
// Peu de couleur propre et pas de reflet ajouté à l'opacité : le verre reste clair
const bubble = paint("bubble", "#9fe4ff", 0.1).clone("diver.bubble");
bubble.alpha              = 0.16;
bubble.specularColor      = new Color3(0.5, 0.5, 0.5);
bubble.specularPower      = 128;
bubble.useSpecularOverAlpha = false;
bubble.backFaceCulling    = true;
place(sphere("helmet", 1.34), bubble, diverRoot, 0, HEAD + 0.03, 0);
// Deux reflets sur le verre
place(sphere("glint", 0.1), white, diverRoot, -0.36, HEAD + 0.42, 0.49).scaling.set(1, 1.6, 0.4);
place(sphere("glint", 0.05), white, diverRoot, -0.47, HEAD + 0.22, 0.46);

/* BOUTEILLES */
for (const x of [-0.14, 0.14]) {
    place(capsule("tank", 0.13, 0.56), yellow, diverRoot, x, 0.84, -0.36);
    place(cylinder("tankBand", 0.28, 0.08), red, diverRoot, x, 0.84, -0.36);
}

/* L'APPAREIL PHOTO, porté sur la poitrine avec sa sangle */
const camBody  = paint("camBody", "#2f3550", 0.25);
const camTrim  = paint("camTrim", "#e8eef5", 0.4);
const camGlass = paint("camGlass", "#6fd6ff", 0.6);
const camZ = 0.31;
place(softBox(0.34, 0.23, 0.13, 0.05), camBody, diverRoot, 0, 0.86, camZ);
place(softBox(0.35, 0.06, 0.14, 0.03), camTrim, diverRoot, 0, 0.945, camZ);
// L'objectif, le flash et le déclencheur
place(cylinder("lens", 0.15, 0.08), camTrim, diverRoot, 0, 0.84, camZ + 0.09).rotation.x = Math.PI / 2;
place(cylinder("lensGlass", 0.1, 0.02), camGlass, diverRoot, 0, 0.84, camZ + 0.135).rotation.x = Math.PI / 2;
place(box("flash", 0.07, 0.045, 0.02), yellow, diverRoot, 0.11, 0.945, camZ + 0.07);
place(cylinder("shutter", 0.06, 0.04), red, diverRoot, -0.1, 0.995, camZ);
for (const side of [-1, 1]) { // La sangle remonte vers le col
    const strap = place(box("strap", 0.035, 0.24, 0.025), dark, diverRoot, side * 0.17, 1.05, camZ - 0.04);
    strap.rotation.z = side * 0.3;
}

/* BRAS ET JAMBES : chaque membre tourne autour d'un pivot (épaule ou hanche) */
function limb(name: string, x: number, y: number): TransformNode {
    const pivot = new TransformNode(`diver.${name}`, scene);
    pivot.parent = diverRoot;
    pivot.position.set(x, y, 0);
    return pivot;
}
const arms = [-1, 1].map(side => {
    const pivot = limb("shoulder", side * 0.37, 1);
    place(softBox(0.19, 0.46, 0.19, 0.095), orange, pivot, 0, -0.17, 0);
    place(sphere("glove", 0.22), red, pivot, 0, -0.42, 0);
    pivot.rotation.z = side * 0.18;
    return pivot;
});
const legs = [-1, 1].map(side => {
    const pivot = limb("hip", side * 0.17, 0.5);
    place(capsule("leg", 0.15, 0.42), orange, pivot, 0, -0.17, 0);
    place(softBox(0.3, 0.22, 0.44, 0.1), red, pivot, 0, -0.4, 0.06);
    return pivot;
});

// Son ombre, au sol (masquée quand il est assis dans la navette)
const shadow = blobShadow(1.2);

/* ANIMATION */
let phase = 0;
let swing = 0;
// walking : le plongeur est en train de marcher ; sitting : il est assis dans la navette
export function animateDiver(walking: boolean, dt: number, sitting = false): void {
    shadow.parent = diverRoot.parent;
    shadow.position.y = -0.01;
    shadow.setEnabled(!sitting);
    if (sitting) {
        swing = 0;
        diverRoot.position.y = -WAGON.SEAT_DROP;
        legs.forEach(leg => leg.rotation.x = -1.0); // Pieds sous le tableau de bord
        arms.forEach((arm, i) => arm.rotation.set(-0.65, 0, i === 0 ? 0.08 : -0.08)); // Mains sur les genoux
        return;
    }
    arms.forEach((arm, i) => arm.rotation.z = i === 0 ? -0.18 : 0.18);
    phase += dt * 6;
    swing += ((walking ? 1 : 0) - swing) * Math.min(dt * 8, 1); // Départ et arrêt en douceur
    const angle = Math.sin(phase) * 0.55 * swing;
    legs[0].rotation.x = angle;
    legs[1].rotation.x = -angle;
    arms[0].rotation.x = -angle * 0.8;
    arms[1].rotation.x = angle * 0.8;
    diverRoot.position.y = Math.abs(Math.cos(phase)) * 0.07 * swing; // Petits bonds sous l'eau
}
