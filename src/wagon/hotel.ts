import { Color3, Mesh, MeshBuilder, PointLight, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { HOTEL } from "./config.ts";
import { addBox } from "./collision.ts";
import { paint } from "./paint.ts";
import { blob, softBox, softRoof } from "./toon.ts";

/*
    L'hôtel de départ : une grande pièce ouverte sur le quai par une porte.
 */

const { X, Z, HALF_WIDTH, HALF_DEPTH, FLOOR, HEIGHT, DOOR_HALF, DOOR_HEIGHT } = HOTEL;
const WALL = 0.4;
const front = Z + HALF_DEPTH, back = Z - HALF_DEPTH;

function place(mesh: Mesh, hex: string, glow: number, x: number, y: number, z: number): Mesh {
    mesh.material = paint(hex, glow);
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    return mesh;
}
// Un bloc posé à partir de sa base ; "solid" : ni le plongeur ni la caméra ne le traversent
function block(hex: string, x: number, bottom: number, z: number, width: number, height: number, depth: number, solid = false, radius = 0.12): Mesh {
    const mesh = place(softBox(width, height, depth, radius), hex, -1, x, bottom + height / 2, z);
    if (solid) addBox(x, z, width / 2, depth / 2, bottom, bottom + height);
    return mesh;
}

/* LA MAISON */
block("#e9d3b0", X, FLOOR - 0.6, Z, HALF_WIDTH * 2 + WALL, 0.6, HALF_DEPTH * 2 + WALL); // Le plancher
block("#ffd9c2", X, FLOOR, back, HALF_WIDTH * 2, HEIGHT, WALL, true);
for (const side of [-1, 1]) {
    block("#ffc7b0", X + side * HALF_WIDTH, FLOOR, Z, WALL, HEIGHT, HALF_DEPTH * 2 + WALL, true);
    // De chaque côté de la porte
    const width = HALF_WIDTH - DOOR_HALF;
    block("#ff9f8a", X + side * (DOOR_HALF + width / 2), FLOOR, front, width, HEIGHT, WALL, true);
    block("#2f9fb5", X + side * DOOR_HALF, FLOOR, front, 0.18, DOOR_HEIGHT, WALL + 0.08); // Encadrement
}
block("#ff9f8a", X, FLOOR + DOOR_HEIGHT, front, DOOR_HALF * 2, HEIGHT - DOOR_HEIGHT, WALL, true);
block("#2f9fb5", X, FLOOR + HEIGHT, Z, HALF_WIDTH * 2 + 1, 0.35, HALF_DEPTH * 2 + 1, true); // Le toit
block("#ffffff", X, FLOOR + HEIGHT + 0.35, Z, HALF_WIDTH * 2 - 1, 0.25, HALF_DEPTH * 2 - 1);

// L'étage arrondi, ses fenêtres en ogive et son balcon
const UP = FLOOR + HEIGHT + 0.2;
block("#f6cdb4", X, UP, Z, HALF_WIDTH * 2, 3, HALF_DEPTH * 2, false, 0.8);
const roof = softRoof(HALF_WIDTH * 2, HALF_DEPTH * 2, UP + 2.9, 2.4);
roof.tiles.forEach(m => place(m, "#d9705f", -1, X, 0, Z));
roof.trim.forEach(m => place(m, "#fff3e0", -1, X, 0, Z));
roof.gables.forEach(m => place(m, "#f6cdb4", -1, X, 0, Z));
for (const dx of [-2.5, 0, 2.5]) {
    block("#fff3e0", X + dx, UP + 0.45, front - 0.05, 1.45, 1.95, 0.25, false, 0.7);
    block("#ffe3a0", X + dx, UP + 0.6, front + 0.03, 1.1, 1.65, 0.2, false, 0.55);
}
block("#e9d3b0", X, UP - 0.1, front + 0.45, HALF_WIDTH * 2 + 0.2, 0.3, 1.1, false, 0.15);
block("#fff3e0", X, UP + 0.95, front + 0.86, HALF_WIDTH * 2, 0.18, 0.18, false, 0.09);
for (let dx = -HALF_WIDTH + 0.2; dx <= HALF_WIDTH; dx += 0.55) {
    const post = place(blob(0.22, 0), "#fff3e0", -1, X + dx, UP + 0.55, front + 0.86);
    post.scaling.y = 3.6;
}

/* L'INTÉRIEUR : un lit, un comptoir, un tapis, une plante */
block("#2f9fb5", X, FLOOR, Z, 2.4, 0.02, 4.4); // Tapis vers la sortie
// Le lit
block("#8a5a3a", X - 2.7, FLOOR, back + 1.7, 1.9, 0.45, 2.8, true);
block("#7fd8e8", X - 2.7, FLOOR + 0.45, back + 1.9, 1.75, 0.2, 2.3);
block("#ffffff", X - 2.7, FLOOR + 0.45, back + 0.6, 1.3, 0.25, 0.5);
// Le comptoir de l'accueil et sa sonnette
block("#8a5a3a", X + 2.7, FLOOR, back + 1.4, 2, 1.1, 0.7, true);
block("#ffd21f", X + 2.7, FLOOR + 1.1, back + 1.4, 2.2, 0.08, 0.9);
place(MeshBuilder.CreateSphere("hotel.bell", { diameter: 0.25, slice: 0.5 }, scene), "#ffe27a", 0.6, X + 2.3, FLOOR + 1.18, back + 1.4);
// La plante
block("#d8432f", X + 3.2, FLOOR, front - 0.8, 0.6, 0.6, 0.6, true);
const bush = place(blob(1.1, 2), "#5cab62", -1, X + 3.2, FLOOR + 1.1, front - 0.8);
bush.scaling.y = 1.4;
// Deux hublots au mur du fond
for (const side of [-1, 1]) {
    const x = X + side * 1.2, y = FLOOR + 2.6, z = back + WALL / 2;
    place(MeshBuilder.CreateTorus("hotel.frame", { diameter: 1.1, thickness: 0.14, tessellation: 32 }, scene), "#2f9fb5", 0.4, x, y, z).rotation.x = Math.PI / 2;
    const glass = MeshBuilder.CreateDisc("hotel.porthole", { radius: 0.52, tessellation: 32, sideOrientation: Mesh.DOUBLESIDE }, scene);
    place(glass, "#38a8e0", 0.7, x, y, z + 0.01);
}

/* LA LUMIÈRE du plafonnier */
place(MeshBuilder.CreateSphere("hotel.lamp", { diameter: 0.5 }, scene), "#fff2c0", 0.95, X, FLOOR + HEIGHT - 0.15, Z);
const light = new PointLight("hotel.light", new Vector3(X, FLOOR + HEIGHT - 0.8, Z), scene);
light.diffuse   = Color3.FromHexString("#ffe0b0");
light.specular  = Color3.Black();
light.intensity = 0.45;
light.range     = 9;
