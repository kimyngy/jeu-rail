import { TransformNode, MeshBuilder, Mesh, StandardMaterial, Color3, Vector3 } from "@babylonjs/core";
import { WAGON } from "./config.ts";
import { scene } from "./base.ts";
import { getTrackPoint, getTrackTangent } from "./track.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";

/*
    Le wagonnet : une petite navette ouverte façon sous-marin, posée sur ses roues.
    L'avant est vers +Z ; le sol du cockpit est à FLOOR_HEIGHT au-dessus des rails.
 */

// Configurations
const { START_DISTANCE, FLOOR_HEIGHT, WHEEL_RADIUS, BODY_SCALE } = WAGON;

/* ROOT */
export const wagonRoot = new TransformNode("wagon.root", scene);

// Pose le wagon sur les rails, à une distance donnée du départ
export function placeWagon(distance: number): void {
    wagonRoot.position.copyFrom(getTrackPoint(distance));
    wagonRoot.lookAt(wagonRoot.position.add(getTrackTangent(distance)));
}
placeWagon(START_DISTANCE);

/* CARROSSERIE : tout sauf les roues, agrandie autour du dessous de la coque */
const body = new TransformNode("wagon.body", scene);
body.parent = wagonRoot;
body.scaling.setAll(BODY_SCALE);
body.position.y = (FLOOR_HEIGHT - 0.08) * (1 - BODY_SCALE);

/* MATÉRIAUX */
function paint(name: string, hex: string, glow = 0.2): StandardMaterial {
    const material = new StandardMaterial(`wagon.${name}`, scene);
    material.diffuseColor  = Color3.FromHexString(hex);
    material.emissiveColor = material.diffuseColor.scale(glow); // Garde sa couleur sous l'eau
    material.specularColor = new Color3(0.25, 0.25, 0.25);
    return material;
}
const yellow = paint("yellow", "#ffc400", 0.4);
const orange = paint("orange", "#ff7a1f", 0.4);
const red    = paint("red", "#d8262f", 0.3);
const navy   = paint("navy", "#14305e", 0.3);
const dark   = paint("dark", "#2b2f38", 0.1);
const metal  = paint("metal", "#c3ced9", 0.25);
const white  = paint("white", "#ffffff", 0.5);
const lamp   = paint("lamp", "#fff2a8", 0.95);
const button = paint("button", "#4dff9a", 0.95);
const porthole = paint("porthole", "#7fe8ff", 0.6);
// Le verre de la bulle
const glass = paint("glass", "#aee8ff", 0.12);
glass.alpha = 0.18;
glass.specularPower = 128;
glass.useSpecularOverAlpha = false;

// Attache une pièce au wagon (ou à un sous-groupe)
function add(mesh: Mesh, material: StandardMaterial, x = 0, y = 0, z = 0, parent: TransformNode = body): Mesh {
    mesh.material = material;
    mesh.parent   = parent;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    return mesh;
}
const sphere = (diameter: number) => MeshBuilder.CreateSphere("wagon.sphere", { diameter, segments: 14 }, scene);
const box = (width: number, height: number, depth: number) => MeshBuilder.CreateBox("wagon.box", { width, height, depth }, scene);
const cylinder = (height: number, diameter: number) => MeshBuilder.CreateCylinder("wagon.cylinder", { height, diameter, tessellation: 20 }, scene);
const torus = (diameter: number, thickness: number) => MeshBuilder.CreateTorus("wagon.torus", { diameter, thickness, tessellation: 28 }, scene);
const tube = (path: Vector3[], radius: number) => MeshBuilder.CreateTube("wagon.tube", { path, radius, tessellation: 10, cap: Mesh.CAP_ALL }, scene);
const ribbon = (pathArray: Vector3[][]) => MeshBuilder.CreateRibbon("wagon.ribbon", { pathArray, sideOrientation: Mesh.DOUBLESIDE }, scene);

/* LA COQUE, arrondie aux deux bouts */
const STERN = -0.95, BOW = 1.15, HALF_WIDTH = 0.72, DEPTH_BELOW = 0.1, RIM = 0.56;
const SECTIONS = 28;
const zAt = (t: number) => STERN + (BOW - STERN) * t;
const halfWidth = (t: number) => Math.max(HALF_WIDTH * (1 - Math.abs(2 * t - 1) ** 3.2) ** 0.45, 0.04);
const rimY = FLOOR_HEIGHT + RIM;
// Coupe en U : du bord gauche au bord droit en passant par le fond
function section(t: number, scale: number): Vector3[] {
    const w = halfWidth(t) * scale;
    const roundness = 0.35 + 0.65 * halfWidth(t) / HALF_WIDTH; // Le fond remonte aux extrémités
    return Array.from({ length: 17 }, (_, i) => {
        const angle = Math.PI + Math.PI * i / 16;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        return new Vector3(
            Math.sign(cos) * Math.abs(cos) ** 0.6 * w,
            rimY - Math.abs(sin) ** 0.6 * (RIM + DEPTH_BELOW) * roundness * (scale < 1 ? 0.92 : 1),
            zAt(t)
        );
    });
}
const outside = Array.from({ length: SECTIONS + 1 }, (_, i) => section(i / SECTIONS, 1));
const inside  = Array.from({ length: SECTIONS + 1 }, (_, i) => section(i / SECTIONS, 0.92));
add(ribbon(outside), yellow);
add(ribbon(inside), navy); // L'intérieur bleu foncé
add(ribbon([-1, 1].map(side => Array.from({ length: SECTIONS - 3 }, (_, i) => {
    const t = (i + 2) / SECTIONS;
    return new Vector3(side * halfWidth(t) * 0.88, FLOOR_HEIGHT, zAt(t));
}))), navy);
// Rebord épais, tout autour
const rim = [...outside.map(s => s[0]), ...outside.map(s => s[16]).reverse()];
rim.push(rim[0]);
add(tube(rim, 0.085), orange);

/* HUBLOTS cerclés de métal */
for (const side of [-1, 1]) {
    for (const t of [0.34, 0.64]) {
        const x = side * (halfWidth(t) * 0.99);
        add(torus(0.25, 0.06), metal, x, FLOOR_HEIGHT + 0.24, zAt(t)).rotation.z = Math.PI / 2;
        const pane = add(sphere(0.2), porthole, x - side * 0.01, FLOOR_HEIGHT + 0.24, zAt(t));
        pane.scaling.x = 0.3;
    }
}
/* DEUX PHARES à l'avant */
for (const side of [-1, 1]) {
    add(torus(0.22, 0.06), metal, side * 0.27, FLOOR_HEIGHT + 0.27, BOW - 0.03).rotation.x = Math.PI / 2;
    add(sphere(0.18), lamp, side * 0.27, FLOOR_HEIGHT + 0.27, BOW - 0.04);
}
/* AILERONS orange : deux sur les côtés, une dérive à l'arrière */
function fin(points: [number, number, number][], inner: [number, number, number][]): void {
    add(ribbon([points.map(p => new Vector3(...p)), inner.map(p => new Vector3(...p))]), orange);
}
for (const side of [-1, 1]) {
    fin(
        [[side * 0.66, FLOOR_HEIGHT + 0.16, -0.15], [side * 1.02, FLOOR_HEIGHT + 0.1, -0.62], [side * 0.98, FLOOR_HEIGHT + 0.1, -0.82]],
        [[side * 0.66, FLOOR_HEIGHT + 0.16, -0.3], [side * 0.62, FLOOR_HEIGHT + 0.16, -0.5], [side * 0.55, FLOOR_HEIGHT + 0.16, -0.72]]
    );
}
fin(
    [[0, FLOOR_HEIGHT + 0.42, -0.86], [0, FLOOR_HEIGHT + 0.62, -1.25], [0, FLOOR_HEIGHT + 0.42, -1.3]],
    [[0, FLOOR_HEIGHT + 0.3, -0.92], [0, FLOOR_HEIGHT + 0.3, -1.0], [0, FLOOR_HEIGHT + 0.3, -1.08]]
);
/* L'HÉLICE, à l'arrière */
add(cylinder(0.24, 0.12), metal, 0, FLOOR_HEIGHT + 0.14, STERN - 0.08).rotation.x = Math.PI / 2;
const propeller = new TransformNode("wagon.propeller", scene);
propeller.parent = body;
propeller.position.set(0, FLOOR_HEIGHT + 0.14, STERN - 0.2);
add(sphere(0.13), orange, 0, 0, 0, propeller);
for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const blade = add(sphere(1), metal, Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, 0, propeller);
    blade.scaling.set(0.28, 0.13, 0.04);
    blade.rotation.set(0.45, 0, angle);
}

/* LE SIÈGE rouge rembourré */
add(sphere(1), red, 0, FLOOR_HEIGHT + 0.24, -0.14).scaling.set(0.7, 0.2, 0.52);
add(box(0.4, 0.22, 0.34), dark, 0, FLOOR_HEIGHT + 0.11, -0.16);

/* LE TABLEAU DE BORD : deux cadrans et un gros bouton lumineux */
const dashboard = new TransformNode("wagon.dashboard", scene);
dashboard.parent = body;
dashboard.position.set(0, FLOOR_HEIGHT + 0.52, 0.72);
dashboard.rotation.x = 0.55; // Cadrans tournés vers le haut, face au plongeur
add(box(0.9, 0.34, 0.1), dark, 0, 0, 0, dashboard);
for (const x of [-0.27, 0.27]) {
    add(cylinder(0.03, 0.22), white, x, 0, -0.06, dashboard).rotation.x = Math.PI / 2;
    add(torus(0.23, 0.035), metal, x, 0, -0.07, dashboard).rotation.x = Math.PI / 2;
    const needle = add(box(0.018, 0.09, 0.012), red, x + (x < 0 ? 0.02 : -0.02), 0.02, -0.085, dashboard);
    needle.rotation.z = x < 0 ? -0.6 : 0.6;
}
add(sphere(0.16), button, 0, 0.02, -0.06, dashboard);

/* LA BULLE VITRÉE : ouverte (basculée vers l'arrière) ou fermée sur le plongeur */
const CANOPY_HEIGHT = 1.08, CANOPY_OPEN = -1.95, CANOPY_SPEED = 3.5; // radians par seconde
const canopy = new TransformNode("wagon.canopy", scene);
canopy.parent = body;
canopy.position.set(0, rimY + 0.04, STERN); // La charnière, à l'arrière
canopy.rotation.x = CANOPY_OPEN;
// Le couvercle suit exactement le contour de la coque : à chaque coupe, un arc d'un bord à l'autre
const lid = Array.from({ length: SECTIONS + 1 }, (_, i) => {
    const t = i / SECTIONS;
    const height = CANOPY_HEIGHT * Math.max(1 - Math.abs(2 * t - 1) ** 2.6, 0) ** 0.5;
    return Array.from({ length: 17 }, (_, k) => {
        const angle = Math.PI * k / 16;
        return new Vector3(Math.cos(angle) * halfWidth(t), Math.sin(angle) * height, zAt(t) - STERN);
    });
});
add(ribbon(lid), glass, 0, 0, 0, canopy);
// Son cadre métallique, posé sur le rebord
const frame = [...lid.map(arc => arc[0]), ...lid.map(arc => arc[16]).reverse()];
frame.push(frame[0]);
add(tube(frame, 0.035), metal, 0, 0, 0, canopy);
add(cylinder(0.5, 0.1), metal, 0, rimY + 0.05, STERN - 0.02).rotation.z = Math.PI / 2;

let canopyTarget = CANOPY_OPEN;
export function closeCanopy(closed: boolean): void {
    canopyTarget = closed ? 0 : CANOPY_OPEN;
}
hooksRenderLoop.set("wagon.canopy", (dt: number) => {
    const step = CANOPY_SPEED * Math.min(dt, 0.1);
    canopy.rotation.x += Math.min(Math.max(canopyTarget - canopy.rotation.x, -step), step);
});

/* ROUES, bien visibles sous la coque */
const wheels: TransformNode[] = [];
for (const z of [-0.68, 0.75]) {
    add(cylinder(0.84, 0.08), dark, 0, 0.09 + WHEEL_RADIUS, z, wagonRoot).rotation.z = Math.PI / 2; // L'essieu
    add(box(0.1, 0.2, 0.1), dark, 0, FLOOR_HEIGHT - 0.14, z, wagonRoot);
    for (const x of [-0.42, 0.42]) {
        const axle = new TransformNode(`wagon.axle.${x}.${z}`, scene);
        axle.position.set(x, 0.09 + WHEEL_RADIUS, z); // Le bas de la roue touche le rail
        axle.parent = wagonRoot;
        add(cylinder(0.11, WHEEL_RADIUS * 2), dark, 0, 0, 0, axle).rotation.z = Math.PI / 2;
        add(cylinder(0.14, 0.13), orange, 0, 0, 0, axle).rotation.z = Math.PI / 2;
        // Deux rayons clairs : ils montrent que la roue tourne
        for (const angle of [0, Math.PI / 2]) {
            add(box(0.125, WHEEL_RADIUS * 1.7, 0.045), metal, 0, 0, 0, axle).rotation.x = angle;
        }
        wheels.push(axle);
    }
}
// Fait tourner les roues et l'hélice selon la distance parcourue
export function rollWheels(distance: number): void {
    wheels.forEach(wheel => wheel.rotation.x += distance / WHEEL_RADIUS);
    propeller.rotation.z += distance * 6;
}
