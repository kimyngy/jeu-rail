import { Color3, ImportMeshAsync, MeshBuilder, PBRMaterial, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { scene } from "./base.ts";
import { CHEST } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { createBubbles } from "./particles.ts";
import { paint } from "./paint.ts";

/*
    L'œuf surprise : un modèle GLB importé, posé sur le quai, que le plongeur
    ouvre et referme avec la touche E.
    Modèle : "Crate - Container - The Egg" par re1monsen (Sketchfab), licence CC-BY 4.0.
 */

const { INITIAL_POS, YAW, SCALE, OPEN_FRAME, OPEN_SPEED, USE_RANGE } = CHEST;

/* IMPORT */
const chest = await ImportMeshAsync("/chest.glb", scene);
// Le modèle contient un bout de sol : retiré (il faisait une tache et un obstacle invisible)
chest.meshes.find(mesh => mesh.material?.name === "ground_low")?.dispose();

/* AFFICHAGE */
export const chestRoot = chest.meshes[0];
chestRoot.position = INITIAL_POS.clone();
chestRoot.rotationQuaternion = null; // Sinon la rotation ci-dessous est ignorée
chestRoot.rotation = new Vector3(0, YAW, 0);
chestRoot.scaling.scaleInPlace(SCALE); // Conserve le miroir propre aux fichiers glTF

// Le modèle est sombre : on le fait un peu rayonner pour qu'il se remarque
for (const mesh of chestRoot.getChildMeshes()) {
    if (!(mesh.material instanceof PBRMaterial)) continue;
    mesh.material.emissiveColor    = new Color3(0.14, 0.09, 0.05);
    mesh.material.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE; // Sinon on voit à travers la coque
}
// La surprise : une perle dorée, qui grossit quand l'œuf s'ouvre
const pearl = MeshBuilder.CreateSphere("chest.pearl", { diameter: 0.55 }, scene);
pearl.material   = paint("#ffe27a", 0.95);
pearl.position   = INITIAL_POS.add(new Vector3(0.85, 0.85, 0));
pearl.isPickable = false;
pearl.scaling.setAll(0);

/* ANIMATION */
// On pilote l'animation image par image : on peut ainsi l'inverser à tout moment
const animation = chest.animationGroups[0];
animation.start(false);
animation.pause();
let frame  = 0;
let opened = false;
animation.goToFrame(frame);

// Une gerbe de bulles quand l'œuf s'ouvre
const burst = createBubbles("chest.bubbles", INITIAL_POS.add(new Vector3(0, 1.4, 0)), { rate: 40, size: 0.3, life: 1.8, speed: 1.6, spread: 0.5 });
burst.targetStopDuration = 1.5;

hooksRenderLoop.set("chest.animation", (dt: number) => {
    const target = opened ? OPEN_FRAME : 0;
    if (frame === target) return;
    const step = OPEN_SPEED * dt;
    frame = opened ? Math.min(frame + step, target) : Math.max(frame - step, target);
    animation.goToFrame(frame);
    pearl.scaling.setAll(frame / OPEN_FRAME);
});

/* CONTRÔLES */
export const isChestOpen = () => opened;
export const isNearChest = (position: Vector3) =>
    Math.hypot(position.x - chestRoot.position.x, position.z - chestRoot.position.z) < USE_RANGE
    && Math.abs(position.y - chestRoot.position.y) < 2;

export function toggleChest(): void {
    opened = !opened;
    if (opened) burst.start();
    else        burst.stop();
}
