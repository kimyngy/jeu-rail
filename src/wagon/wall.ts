import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { DOOR, SEA } from "./config.ts";
import { createShell } from "./shell.ts";

/*
    La paroi rocheuse qui barre tout le banc de sable, percée d'un tunnel rond.
 */

const { INITIAL_POS, TUNNEL_RADIUS, CENTER_HEIGHT, WALL_DEPTH, WALL_HALF_WIDTH, WALL_TOP } = DOOR;

const wallRoot = new TransformNode("wall.root", scene);
wallRoot.position = INITIAL_POS.clone();

function rockMaterial(name: string, hex: string): StandardMaterial {
    const material = new StandardMaterial(`wall.${name}`, scene);
    material.diffuseColor  = Color3.FromHexString(hex);
    material.specularColor = Color3.Black();
    material.emissiveColor = material.diffuseColor.scale(0.32);
    return material;
}
const rock     = rockMaterial("rock", "#8a70a8");
const darkRock = rockMaterial("darkRock", "#5e4a85");

const bottom = SEA.BED_LEVEL - INITIAL_POS.y; // Le fond marin, dans le repère de la paroi

// Contour du tunnel (cercle) et contour extérieur (rectangle), échantillonnés aux mêmes angles
const angles: number[] = [];
for (let i = 0; i <= 72; i++) angles.push((i / 72) * Math.PI * 2);
// Les quatre coins du rectangle, pour qu'ils soient bien nets
for (const [x, y] of [[1, WALL_TOP], [-1, WALL_TOP], [-1, bottom], [1, bottom]]) {
    const angle = Math.atan2(y - CENTER_HEIGHT, x * WALL_HALF_WIDTH);
    angles.push((angle + Math.PI * 2) % (Math.PI * 2));
}
angles.sort((a, b) => a - b);

const circle = (angle: number, z: number) =>
    new Vector3(Math.cos(angle) * TUNNEL_RADIUS, CENTER_HEIGHT + Math.sin(angle) * TUNNEL_RADIUS, z);
const rectangle = (angle: number, z: number) => {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    // Distance du centre du tunnel jusqu'au bord du rectangle, dans cette direction
    const toSide = Math.abs(cos) > 1e-6 ? WALL_HALF_WIDTH / Math.abs(cos) : Infinity;
    const toEdge = Math.abs(sin) > 1e-6 ? (sin > 0 ? WALL_TOP - CENTER_HEIGHT : CENTER_HEIGHT - bottom) / Math.abs(sin) : Infinity;
    const radius = Math.min(toSide, toEdge);
    return new Vector3(cos * radius, CENTER_HEIGHT + sin * radius, z);
};

function ribbon(name: string, pathArray: Vector3[][], material: StandardMaterial): void {
    const mesh = MeshBuilder.CreateRibbon(`wall.${name}`, { pathArray, sideOrientation: Mesh.DOUBLESIDE }, scene);
    mesh.material = material;
    mesh.parent   = wallRoot;
    mesh.convertToFlatShadedMesh();
}
const front = -WALL_DEPTH / 2;
const back  = WALL_DEPTH / 2;
for (const [name, z] of [["front", front], ["back", back]] as const) {
    ribbon(name, [angles.map(a => circle(a, z)), angles.map(a => rectangle(a, z))], rock);
}
ribbon("tunnel", [angles.map(a => circle(a, front)), angles.map(a => circle(a, back))], darkRock);
ribbon("roof", [angles.map(a => rectangle(a, front)), angles.map(a => rectangle(a, back))], rock);

/* BLOCS DE ROCHE : ils donnent du relief à la paroi, loin du passage */
const boulder = MeshBuilder.CreateIcoSphere("wall.boulder", { radius: 1, subdivisions: 2, flat: true }, scene);
boulder.material  = darkRock;
boulder.isVisible = false;
// Suite pseudo-aléatoire : le décor est identique à chaque partie
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function addBoulder(x: number, y: number, z: number, size: number): void {
    const stone = boulder.createInstance("wall.boulder");
    stone.parent = wallRoot;
    stone.position.set(x, y, z);
    stone.scaling.set(size * (0.8 + random() * 0.5), size * (0.7 + random() * 0.6), size * 0.6);
    stone.rotation.set(random() * 3, random() * 3, random() * 3);
}
for (let x = -WALL_HALF_WIDTH; x <= WALL_HALF_WIDTH; x += 2.6) {
    addBoulder(x, WALL_TOP - random(), 0, 1.4 + random() * 1.4);          // Crête
    for (const z of [front, back]) {
        if (Math.abs(x) > 8.5) addBoulder(x, 0.3 + random(), z, 1 + random()); // Pied
        addBoulder(x + random() * 2, 6.5 + random() * 3, z, 0.7 + random());  // Hauteur
    }
}

/* L'ENTRÉE DE LA FÊTE : un anneau et des coquillages autour du tunnel */
const gold = new StandardMaterial("wall.gold", scene);
gold.diffuseColor  = Color3.FromHexString("#ffb627");
gold.emissiveColor = Color3.FromHexString("#7a4d00");
const arch = MeshBuilder.CreateTorus("wall.arch", { diameter: TUNNEL_RADIUS * 2 + 0.2, thickness: 0.35, tessellation: 64 }, scene);
arch.material = gold;
arch.parent   = wallRoot;
arch.position.set(0, CENTER_HEIGHT, front - 0.05);
arch.rotation.x = Math.PI / 2;

const colors = ["#ff7aa8", "#ffd6a0", "#7fe3d0", "#ff9d5c", "#c79bff"];
for (let i = 0; i <= 6; i++) {
    const angle = Math.PI * i / 6;
    const shell = createShell(`wall.shell.${i}`, i === 3 ? 1.1 : 0.7, colors[i % colors.length], wallRoot);
    shell.position.set(
        Math.cos(angle) * (TUNNEL_RADIUS + 0.5),
        CENTER_HEIGHT + Math.sin(angle) * (TUNNEL_RADIUS + 0.5),
        front - 0.2
    );
    shell.rotation.z = angle - Math.PI / 2; // L'éventail s'ouvre vers l'extérieur
}
