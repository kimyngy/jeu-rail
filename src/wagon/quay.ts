import { Color3, Mesh, MeshBuilder, PointLight, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { zoneById } from "./zones.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { getTrackPoint, getTrackTangent } from "./track.ts";
import { addObstacle } from "./collision.ts";
import { paint } from "./paint.ts";
import { HOTEL } from "./config.ts";
import { sign } from "./signs.ts";
import "./village.ts";
import "./hotel.ts"; // Construit avant le réglage des lumières, en bas de ce fichier

/*
    Le quai de départ (panneau, guirlandes, lampes) et les lumières douces du sanctuaire.
 */

const COLORS = ["#ff4f8b", "#ffd21f", "#38e0ff", "#8cff5a", "#c46bff"];

// Repère posé au bord des rails : +X vers la droite, +Z dans le sens de la marche
function frame(distance: number): TransformNode {
    const node = new TransformNode("quay.frame", scene);
    const tangent = getTrackTangent(distance);
    node.position = getTrackPoint(distance);
    node.rotation.y = Math.atan2(tangent.x, tangent.z);
    node.computeWorldMatrix(true);
    return node;
}
const toWorld = (node: TransformNode, x: number, y: number, z: number) =>
    Vector3.TransformCoordinates(new Vector3(x, y, z), node.getWorldMatrix());

const batches = new Map<string, Mesh[]>();
function fixed(shape: Mesh): void {
    const key = shape.material!.name;
    batches.set(key, [...(batches.get(key) ?? []), shape]);
}
function mesh(shape: Mesh, hex: string, glow: number, position: Vector3): Mesh {
    shape.material = paint(hex, glow);
    shape.position.copyFrom(position);
    shape.isPickable = false;
    return shape;
}

/* LAMPIONS */
let lanterns = 0;
function lantern(position: Vector3): void {
    const hex = COLORS[lanterns++ % COLORS.length];
    const globe = mesh(MeshBuilder.CreateSphere("quay.lantern", { diameter: 0.42, segments: 10 }, scene), hex, 0.75, position);
    globe.scaling.y = 1.25;
    fixed(globe);
    fixed(mesh(MeshBuilder.CreateCylinder("quay.cap", { diameter: 0.2, height: 0.1 }, scene), "#3a2a20", 0.2, position.add(new Vector3(0, 0.3, 0))));
}
// Un mât solide
function post(position: Vector3, height: number): Vector3 {
    fixed(mesh(MeshBuilder.CreateCylinder("quay.post", { diameter: 0.22, height }, scene), "#9b5a32", 0.25, position.add(new Vector3(0, height / 2, 0))));
    addObstacle(position.x, position.z, 0.15, position.y, position.y + height);
    return position.add(new Vector3(0, height, 0));
}
// Une guirlande qui pend entre deux points
function garland(from: Vector3, to: Vector3, count: number): void {
    const points = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const p = Vector3.Lerp(from, to, t);
        p.y -= Math.sin(t * Math.PI) * 0.7;
        return p;
    });
    fixed(mesh(MeshBuilder.CreateTube("quay.string", { path: points, radius: 0.025, tessellation: 5 }, scene), "#2a2030", 0.2, Vector3.Zero()));
    for (let i = 1; i <= count; i++) lantern(points[Math.round(i * 12 / (count + 1))].add(new Vector3(0, -0.3, 0)));
}

/* LAMPES COLORÉES */
const lamps: { light: PointLight; base: number; phase: number }[] = [];
function lamp(position: Vector3, hex: string, intensity: number): void {
    const light = new PointLight(`quay.light.${lamps.length}`, position, scene);
    light.diffuse   = Color3.FromHexString(hex);
    light.specular  = Color3.Black();
    light.intensity = intensity;
    light.range     = 16;
    lamps.push({ light, base: intensity, phase: lamps.length * 1.7 });
}

/* QUAI DE DÉPART */
const quay = frame(8);
// Plancher en bois, des deux côtés des rails
for (let z = -7; z <= 5; z += 0.6) {
    for (const x of [-2.6, 2.6]) {
        const plank = mesh(MeshBuilder.CreateBox("quay.plank", { width: 3.6, height: 0.04, depth: 0.52 }, scene), z % 1.2 ? "#b5763f" : "#a5662f", 0.15, toWorld(quay, x, -0.045, z));
        plank.rotation.y = quay.rotation.y;
        fixed(plank);
    }
}
// La guirlande, côté mer seulement : côté village, les panneaux restent dégagés
const [first, last] = [-5, 4].map(z => post(toWorld(quay, 4.6, -0.06, z), 5));
garland(first, last, 5);
// Deux panneaux sur pieds, de part et d'autre de la navette
for (const [text, z] of [["Embarquement", 4], ["Corail Express", -4]] as const) {
    const base = toWorld(quay, -4.6, 0, z);
    for (const side of [-1.1, 1.1]) post(base.add(new Vector3(0, -0.06, side)), 2.2);
    sign(text, 3, base.add(new Vector3(0, 2.4, 0)), -Math.PI / 2);
}
lamp(toWorld(quay, -3, 3, 0), "#ffb46b", 0.45);
lamp(toWorld(quay, 3, 3, 2), "#ff6fae", 0.4);

// L'enseigne de l'hôtel, au-dessus de sa porte
sign("Hôtel Corail", 3.6, new Vector3(HOTEL.X, HOTEL.FLOOR + HOTEL.HEIGHT - 0.35, HOTEL.Z + HOTEL.HALF_DEPTH + 0.95), 0);

/* LUMIÈRES DU SANCTUAIRE */
const lagoon = zoneById("lagon");
[["#8ff0ff", 0.15, 4], ["#ffc4e0", 0.4, -4], ["#c8ffd8", 0.65, 4], ["#b8d0ff", 0.9, -3]].forEach(([hex, ratio, x]) => {
    const distance = lagoon.start + (lagoon.end - lagoon.start) * (ratio as number);
    lamp(toWorld(frame(distance), x as number, 4, 0), hex as string, 0.6);
});

for (const [name, parts] of batches) {
    const merged = Mesh.MergeMeshes(parts, true, true)!;
    merged.name       = `quay.batch.${name}`;
    merged.isPickable = false;
}

/* ANIMATION : les lampes respirent doucement */
let time = 0;
hooksRenderLoop.set("quay.lamps", (dt: number) => {
    time += dt;
    for (const { light, base, phase } of lamps) light.intensity = base * (0.9 + 0.1 * Math.sin(time * 1.5 + phase));
});

// Chaque matériau accepte 8 lampes (4 par défaut). Au-delà, certaines cartes graphiques
// n'arrivent plus à dessiner les objets. À refaire après chaque chargement de modèle :
// le chargeur GLB remonte la limite au nombre total de lampes
export function limitLights(): void {
    scene.materials.forEach(material => {
        if ("maxSimultaneousLights" in material) (material as StandardMaterial).maxSimultaneousLights = 8;
    });
}
limitLights();
