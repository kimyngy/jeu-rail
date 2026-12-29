import { Animation } from "@babylonjs/core/Animations/animation";
import { Color3, MeshBuilder, StandardMaterial, TransformNode } from "@babylonjs/core";
import { DOOR } from "./config.ts";
import { scene } from "./base.ts";
import { createShell } from "./shell.ts";

/*
    La grande porte ronde, décorée de coquillages. Elle monte dans la paroi pour s'ouvrir.
 */

// Configurations
const { INITIAL_POS, CENTER_HEIGHT, DOOR_RADIUS, DOOR_THICKNESS, LIFT } = DOOR;

// Groupe
export const doorRoot = new TransformNode('door.root', scene);
doorRoot.position = INITIAL_POS.clone();

function paint(name: string, hex: string, glow: number): StandardMaterial {
    const material = new StandardMaterial(`door.${name}`, scene);
    material.diffuseColor  = Color3.FromHexString(hex);
    material.emissiveColor = material.diffuseColor.scale(glow);
    return material;
}
const coral = paint("coral", "#ff5d73", 0.3);
const cream = paint("cream", "#ffe3b0", 0.35);

/* GÉNÉRATION DE LA PORTE */
// Le centre de la porte : il porte toutes les décorations et c'est lui qu'on anime
export const door = new TransformNode('door.door', scene);
door.parent     = doorRoot;
door.position.y = CENTER_HEIGHT;

const disc = MeshBuilder.CreateCylinder('door.disc', { diameter: DOOR_RADIUS * 2, height: DOOR_THICKNESS, tessellation: 64 }, scene);
disc.rotation.x = Math.PI / 2; // Le disque est debout
disc.material   = coral;
disc.parent     = door;

const face = -DOOR_THICKNESS / 2; // Côté visible en arrivant
for (const diameter of [DOOR_RADIUS * 1.75, DOOR_RADIUS * 0.95]) {
    const ring = MeshBuilder.CreateTorus('door.ring', { diameter, thickness: 0.14, tessellation: 64 }, scene);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = face;
    ring.material   = cream;
    ring.parent     = door;
}
// Un grand coquillage au centre, entouré de petits
const big = createShell('door.shell.center', 0.95, "#ffd6a0", door);
big.position.set(0, -0.4, face - 0.12);
const colors = ["#7fe3d0", "#c79bff", "#ffb14a", "#8fd0ff"];
for (let i = 0; i < 8; i++) {
    const angle = Math.PI * 2 * i / 8;
    const shell = createShell(`door.shell.${i}`, 0.5, colors[i % colors.length], door);
    shell.position.set(Math.cos(angle) * DOOR_RADIUS * 0.63, Math.sin(angle) * DOOR_RADIUS * 0.63, face - 0.08);
    shell.rotation.z = angle - Math.PI / 2;
}

/* ANIMATIONS */
const DOOR_FRAMERATE = 48;
const DOOR_CLOSED_Y  = CENTER_HEIGHT;
const DOOR_OPEN_Y    = CENTER_HEIGHT + LIFT;
const DOOR_TRANSLATE_ANIMATION = new Animation("door.slide", "position.y", DOOR_FRAMERATE, Animation.ANIMATIONTYPE_FLOAT, Animation.ANIMATIONLOOPMODE_CONSTANT);

/* CONTRÔLES */
// L'animation repart toujours de la hauteur actuelle : on peut l'interrompre à tout moment
function slideTo(height: number): void {
    scene.stopAnimation(door);
    DOOR_TRANSLATE_ANIMATION.setKeys([
        { frame:0,              value:door.position.y },
        { frame:DOOR_FRAMERATE, value:height          }
    ]);
    scene.beginDirectAnimation(door, [DOOR_TRANSLATE_ANIMATION], 0, DOOR_FRAMERATE, false);
}
export function openDoor():void {
    slideTo(DOOR_OPEN_Y);
}
export function closeDoor():void {
    slideTo(DOOR_CLOSED_Y);
}
