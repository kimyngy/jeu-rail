import {
    Mesh, MeshBuilder, Scalar, TransformNode, Vector3
} from "@babylonjs/core";
import { scene } from "./base.ts";
import { SEA, SPIRALS } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { playerRoot } from "./player.ts";
import { addObstacle } from "./collision.ts";
import { trackPoints } from "./track.ts";
import { zoneById } from "./zones.ts";
import { frame, group, part, toWorld } from "./place.ts";
import { createBubbles } from "./particles.ts";
import { addPhotoSubject } from "./photo.ts";
import { createShell } from "./shell.ts";
import { seahorse } from "./seahorse.ts";
import { paint, randomSequence } from "./paint.ts";

/*
    Les grands repères et les habitants propres à chaque monde.
 */

const random = randomSequence(77);
let time = 0;
const animations: ((dt: number) => void)[] = [];

const sphere = (diameter: number, segments = 12) => MeshBuilder.CreateSphere("world.sphere", { diameter, segments }, scene);
const cylinder = (height: number, diameterBottom: number, diameterTop = diameterBottom, tessellation = 20) =>
    MeshBuilder.CreateCylinder("world.cylinder", { height, diameterBottom, diameterTop, tessellation }, scene);
const box = (width: number, height: number, depth: number) => MeshBuilder.CreateBox("world.box", { width, height, depth }, scene);
const eyes = (parent: TransformNode, spread: number, y: number, z: number, size: number) => {
    for (const x of [-spread, spread]) {
        part(sphere(size, 8), "#ffffff", 0.7, parent, x, y, z);
        part(sphere(size * 0.45, 6), "#10141c", 0, parent, x, y, z + size * 0.45);
    }
};
// Vrai si aucun rail ne passe à moins de "margin" de ce point (vu de dessus)
const clearOfTrack = (x: number, z: number, margin: number) => trackPoints.every(p => Math.hypot(p.x - x, p.z - z) > margin);

/* ===================== 1. LA PLAGE ===================== */
// Phare rayé, planté dans la mer
const lighthouse = group(new Vector3(26, SEA.BED_LEVEL, -14));
for (let i = 0; i < 9; i++) {
    const height = i === 0 ? -SEA.BED_LEVEL + 1 : 1.6;
    const y = i === 0 ? height / 2 : -SEA.BED_LEVEL + 1 + (i - 1) * 1.6 + 0.8;
    part(cylinder(height, 4.6 - i * 0.22, 4.4 - i * 0.22), i % 2 ? "#e8483a" : "#fff6e8", 0.3, lighthouse, 0, y, 0);
}
const lampY = -SEA.BED_LEVEL + 1 + 8 * 1.6;
part(cylinder(0.3, 4), "#33415c", 0.2, lighthouse, 0, lampY + 0.15, 0);
part(sphere(1.8), "#fff2a8", 0.95, lighthouse, 0, lampY + 1.2, 0);
part(cylinder(1.3, 3, 0), "#e8483a", 0.3, lighthouse, 0, lampY + 2.6, 0);
// Ses deux faisceaux tournent
const beams = group(new Vector3(26, lampY + SEA.BED_LEVEL + 1.2, -14));
const beamMaterial = paint("#fff2a8", 1).clone("world.beam");
beamMaterial.alpha = 0.16;
beamMaterial.disableLighting = true;
for (const side of [-1, 1]) {
    const beam = part(cylinder(16, 4, 0.5, 16), "#fff2a8", 1, beams, side * 8.5, 0, 0);
    beam.rotation.z = side * Math.PI / 2;
    beam.material = beamMaterial;
}
animations.push(dt => beams.rotation.y += dt * 0.7);

// Parasols au bord du quai
[[3, -6.8, "#ff4f8b"], [3, 6.8, "#38c8ff"], [13, -6.6, "#ffd21f"], [16, 6.6, "#8cff5a"]].forEach(([distance, offset, hex]) => {
    const position = toWorld(frame(distance as number), offset as number, -0.06, 0);
    const node = group(position);
    part(cylinder(2.6, 0.14), "#f4f0e6", 0.3, node, 0, 1.3, 0);
    part(cylinder(0.7, 2.6, 0, 10), hex as string, 0.45, node, 0, 2.8, 0);
    addObstacle(position.x, position.z, 0.15, position.y, position.y + 2.6);
});
// Bouées et barques qui tanguent
[[-70, 18], [-14, 26], [44, 2], [-12, 36], [34, -12]].forEach(([x, z], i) => {
    const node = group(new Vector3(x, SEA.LEVEL, z), random() * 6);
    if (i % 2 === 0) {
        part(MeshBuilder.CreateTorus("world.buoy", { diameter: 1.3, thickness: 0.45 }, scene), "#ff5a36", 0.4, node, 0, 0.15, 0);
        part(sphere(0.35), "#ffffff", 0.5, node, 0, 0.6, 0);
    } else {
        const hull = part(sphere(1, 16), "#b5653a", 0.3, node, 0, 0.1, 0);
        hull.scaling.set(1.8, 0.9, 4);
        part(cylinder(2.6, 0.12), "#6b3f22", 0.2, node, 0, 1.6, 0);
        part(cylinder(1.8, 1.6, 0, 3), "#fff6e8", 0.4, node, 0, 2, 0.1).scaling.z = 0.08;
    }
    animations.push(() => {
        node.position.y = SEA.LEVEL + Math.sin(time * 1.2 + i) * 0.15;
        node.rotation.z = Math.sin(time * 0.9 + i * 2) * 0.08;
    });
});

/* ===================== 2. LA FORÊT D'ALGUES ===================== */
// Un arbre de corail géant au centre de la première spirale
const [forest, volcano] = SPIRALS;
function branch(from: Vector3, direction: Vector3, length: number, radius: number, depth: number, parts: Mesh[]): void {
    const to = from.add(direction.normalizeToNew().scale(length));
    parts.push(MeshBuilder.CreateTube("world.branch", { path: [from, to], radius, tessellation: 8, cap: Mesh.CAP_ALL }, scene));
    if (depth === 0) {
        const tip = sphere(radius * 4.5, 8);
        tip.position.copyFrom(to);
        parts.push(tip);
        return;
    }
    for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2 + depth;
        branch(to, new Vector3(Math.cos(angle) * 0.75, 1, Math.sin(angle) * 0.75), length * 0.72, radius * 0.65, depth - 1, parts);
    }
}
const treeParts: Mesh[] = [];
branch(Vector3.Zero(), Vector3.Up(), 10, 1.3, 3, treeParts);
const tree = Mesh.MergeMeshes(treeParts, true, true)!;
part(tree, "#ff6f91", 0.45, null, forest.x, SEA.BED_LEVEL, forest.z);

// De très grandes algues poussent du fond, tout autour de la spirale
const kelpMaterial = ["#1f9a6a", "#3fbf5f", "#7ac943"].map(hex => paint(hex, 0.4));
const kelps: { mesh: TransformNode; phase: number }[] = [];
for (let i = 0; i < 90; i++) {
    const angle  = random() * Math.PI * 2;
    const radius = 25 + random() * 12;
    const x = forest.x + Math.cos(angle) * radius;
    const z = forest.z + Math.sin(angle) * radius;
    if (!clearOfTrack(x, z, 9)) continue;
    const height = 12 + random() * 11;
    const left: Vector3[] = [], right: Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const wave  = Math.sin(t * 9 + i) * 0.7 * t;
        const width = 0.55 * (1 - t * 0.8);
        left.push(new Vector3(wave - width, t * height, 0));
        right.push(new Vector3(wave + width, t * height, 0));
    }
    const kelp = MeshBuilder.CreateRibbon("world.kelp", { pathArray: [left, right], sideOrientation: Mesh.DOUBLESIDE }, scene);
    kelp.material = kelpMaterial[i % 3];
    kelp.position.set(x, SEA.BED_LEVEL, z);
    kelp.rotation.y = random() * 3;
    kelp.isPickable = false;
    kelps.push({ mesh: kelp, phase: random() * 6 });
}
animations.push(() => kelps.forEach(({ mesh, phase }) => mesh.rotation.z = Math.sin(time * 0.6 + phase) * 0.05));
// Des rais de lumière descendent de la surface
const rayMaterial = paint("#c8ffb0", 1).clone("world.ray");
rayMaterial.alpha = 0.07;
rayMaterial.disableLighting = true;
for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const ray = part(cylinder(22, 4, 1, 12), "#c8ffb0", 1, null, forest.x + Math.cos(angle) * 12, -11, forest.z + Math.sin(angle) * 12);
    ray.material = rayMaterial;
    ray.rotation.z = 0.18;
}
// Des hippocampes flottent autour de l'arbre
for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const y = -12 + (i % 3) * 2.5;
    const horse = seahorse(new Vector3(forest.x + Math.cos(angle) * 8, y, forest.z + Math.sin(angle) * 8), ["#ffb000", "#ff7a3c", "#ffe05a"][i % 3]);
    horse.scaling.setAll(1.3);
    addPhotoSubject({ id: "hippocampe", radius: 1.2, range: 28, position: () => horse.position.add(new Vector3(0, 1.1, 0)) });
    animations.push(() => {
        const a = angle + time * 0.15;
        horse.position.set(forest.x + Math.cos(a) * 8, y + Math.sin(time * 1.5 + i) * 0.5, forest.z + Math.sin(a) * 8);
        horse.rotation.y = -a;
    });
}

/* ===================== 3. LE VILLAGE DES CRABES ===================== */
const village = zoneById("village");
const villageLength = village.end - village.start;
// Maisons-coquillages
for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const node = frame(village.start + villageLength * (i + 0.6) / 8.5);
    const position = toWorld(node, side * 5.6, -0.06, 0);
    const house = group(position, node.rotation.y + side * Math.PI / 2); // La porte face aux rails
    const color = ["#ff8a65", "#ffc75a", "#ff6ab5", "#62d6c0"][i % 4];
    part(sphere(2.6, 16), color, 0.35, house, 0, 0.7, 0).scaling.y = 1.1;
    part(cylinder(1.1, 2.4, 0, 14), "#fff0d8", 0.3, house, 0, 2.5, 0);
    part(cylinder(0.2, 0.9), "#5a3418", 0.2, house, 0, 0.55, -1.26).rotation.x = Math.PI / 2;
    for (const x of [-0.65, 0.65]) part(sphere(0.34), "#fff2a8", 0.95, house, x, 1.15, -1.08);
    createShell("world.houseShell", 0.6, "#fff0d8", house).position.set(0, 1.5, -1.3);
    addObstacle(position.x, position.z, 1.15, position.y, position.y + 3);
}
// Étals du marché
for (let i = 0; i < 4; i++) {
    const side = i % 2 ? -1 : 1;
    const node = frame(village.start + villageLength * (0.14 + i * 0.24));
    const position = toWorld(node, side * 4.4, -0.06, 0);
    const stall = group(position, node.rotation.y);
    part(box(1.2, 0.8, 1.8), "#a5662f", 0.25, stall, 0, 0.4, 0);
    for (const z of [-0.85, 0.85]) part(cylinder(2.1, 0.1), "#6b3f22", 0.2, stall, side * 0.5, 1.05, z);
    for (let k = 0; k < 5; k++) part(box(1.6, 0.08, 0.4), k % 2 ? "#ff4f5a" : "#ffffff", 0.4, stall, 0, 2.15, -0.8 + k * 0.4);
    for (let k = 0; k < 6; k++) part(sphere(0.3, 8), ["#ffd21f", "#ff4f8b", "#8cff5a"][k % 3], 0.5, stall, -0.3 + (k % 2) * 0.55, 0.95, -0.6 + Math.floor(k / 2) * 0.6);
    addObstacle(position.x, position.z, 0.9, position.y, position.y + 2.2);
}
// Des crabes saluent au passage
for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const node = frame(village.start + villageLength * (i + 0.3) / 12);
    const position = toWorld(node, side * 2.4, -0.06, 1.2);
    const crab = group(position, node.rotation.y - side * Math.PI / 2);
    part(sphere(0.8, 12), "#e8412f", 0.4, crab, 0, 0.3, 0).scaling.set(1.2, 0.6, 0.9);
    eyes(crab, 0.16, 0.66, 0.22, 0.2);
    const claws = [-1, 1].map(s => {
        const arm = group(new Vector3(s * 0.45, 0.3, 0.1));
        arm.parent = crab;
        part(box(0.4, 0.12, 0.12), "#c22f22", 0.4, arm, s * 0.2, 0.05, 0);
        part(sphere(0.34, 8), "#ff5a42", 0.4, arm, s * 0.45, 0.12, 0).scaling.y = 1.3;
        for (let leg = 0; leg < 3; leg++) part(box(0.42, 0.06, 0.06), "#c22f22", 0.3, crab, s * 0.55, 0.12, -0.25 + leg * 0.2).rotation.z = -s * 0.5;
        return arm;
    });
    let hidden = 0;
    // Deux crabes se distinguent : l'un porte un chapeau, l'autre un nœud
    if (i === 3) {
        part(cylinder(0.06, 0.7), "#2f7bff", 0.45, crab, 0, 0.76, -0.04);
        part(cylinder(0.36, 0.44, 0.36), "#2f7bff", 0.45, crab, 0, 0.95, -0.04);
        part(cylinder(0.09, 0.45), "#ffd21f", 0.6, crab, 0, 0.83, -0.04);
    }
    if (i === 8) {
        for (const s of [-1, 1]) part(cylinder(0.4, 0.38, 0, 12), "#ff6ab5", 0.6, crab, s * 0.2, 0.84, -0.04).rotation.z = s * Math.PI / 2;
        part(sphere(0.2, 8), "#ffd21f", 0.6, crab, 0, 0.84, -0.04);
    }
    if (i === 3 || i === 8) addPhotoSubject({
        id: i === 3 ? "crabeChapeau" : "crabeNoeud", radius: 0.8, range: 22,
        position: () => crab.position.add(new Vector3(0, 0.5, 0)), visible: () => hidden < 0.5,
    });
    animations.push(dt => {
        const near = Vector3.Distance(playerRoot.position, position) < 4.5 ? 1 : 0;
        hidden += (near - hidden) * Math.min(dt * (near ? 6 : 1.2), 1);
        claws[0].rotation.z = -0.5 - Math.sin(time * 5 + i) * 0.45;
        claws[1].rotation.z = 0.5 + Math.sin(time * 5 + i + 1.5) * 0.45;
        crab.position.y = position.y + Math.abs(Math.sin(time * 4 + i)) * 0.08 * (1 - hidden) - hidden * 0.62;
    });
}

/* ===================== 4. LA GROTTE AUX MÉDUSES ===================== */
const cave = zoneById("grotte");
const caveLength = cave.end - cave.start;
// Arches au-dessus des rails
function arch(distance: number, rockColor: string, tips: string[], a: number): void {
    const node = frame(distance);
    const path = Array.from({ length: 15 }, (_, i) => {
        const angle = Math.PI * i / 14;
        return toWorld(node, Math.cos(angle) * 7.4, Math.sin(angle) * 7 - 0.3, Math.sin(i * 2.3 + a) * 0.35);
    });
    part(MeshBuilder.CreateTube("world.arch", { path, radiusFunction: i => 0.9 + Math.sin(i * 3.1 + a) * 0.3, tessellation: 7 }, scene), rockColor, 0.35, null).convertToFlatShadedMesh();
    path.forEach((p, i) => {
        if (i % 3 !== 1) return;
        part(cylinder(1.2, 0.5, 0, 6), tips[(i >> 1) % tips.length], 0.85, null, p.x, p.y - 1.2, p.z).rotation.x = Math.PI;
    });
    for (const x of [-7.4, 7.4]) {
        const foot = toWorld(node, x, 0, 0);
        addObstacle(foot.x, foot.z, 0.9, foot.y - 1, foot.y + 3);
    }
}
[0.1, 0.34, 0.58].forEach((ratio, a) => arch(cave.start + caveLength * ratio, "#4a3570", ["#46e6ff", "#ff6ad5"], a));
// La perle géante : son huître s'ouvre quand on approche
const oysterNode = frame(cave.start + caveLength * 0.47);
const oysterPosition = toWorld(oysterNode, -5.2, -0.06, 0);
const oyster = group(oysterPosition, oysterNode.rotation.y + Math.PI / 2); // Ouverte vers les rails
const lower = part(sphere(3, 20), "#8b6fc0", 0.35, oyster, 0, 0.3, 0);
lower.scaling.y = 0.3;
const hinge = group(new Vector3(0, 0.55, -1.35));
hinge.parent = oyster;
part(sphere(3, 20), "#a98ad8", 0.35, hinge, 0, 0.1, 1.35).scaling.y = 0.3;
for (let i = 0; i < 5; i++) createShell("world.oysterShell", 0.5, "#d9c2ff", hinge).position.set(-1 + i * 0.5, 0.45, 1.35);
part(sphere(1.2, 24), "#fdf4ff", 0.8, oyster, 0, 0.95, 0.15);
addObstacle(oysterPosition.x, oysterPosition.z, 1.4, oysterPosition.y, oysterPosition.y + 2);
addPhotoSubject({ id: "coquillage", radius: 1.6, range: 25, position: () => oysterPosition.add(new Vector3(0, 1, 0)) });
let opening = 0;
animations.push(dt => {
    const near = Vector3.Distance(playerRoot.position, oysterPosition) < 14;
    opening = Scalar.Lerp(opening, near ? 1 : 0, Math.min(dt * 2, 1));
    hinge.rotation.x = -opening * 1.05;
});

/* ===================== 5. LE VOLCAN À BULLES ===================== */
const height = 13; // Au centre de la deuxième spirale
const mountain = part(cylinder(height, 16, 5, 14), "#7a3328", 0.3, null, volcano.x, SEA.BED_LEVEL + height / 2, volcano.z);
mountain.convertToFlatShadedMesh();
const craterY = SEA.BED_LEVEL + height;
part(MeshBuilder.CreateTorus("world.crater", { diameter: 4.8, thickness: 1, tessellation: 14 }, scene), "#ff7a1f", 0.85, null, volcano.x, craterY, volcano.z);
part(cylinder(0.2, 4.4), "#ffd21f", 0.95, null, volcano.x, craterY, volcano.z);
// Coulées de lave le long des flancs
for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + random();
    const path = Array.from({ length: 8 }, (_, k) => {
        const t = k / 7;
        const radius = 2.55 + 5.5 * t * (0.6 + 0.4 * (i % 2));
        const a = angle + Math.sin(t * 8 + i) * 0.12;
        return new Vector3(volcano.x + Math.cos(a) * radius, craterY - height * t * (0.6 + 0.4 * (i % 2)), volcano.z + Math.sin(a) * radius);
    });
    part(MeshBuilder.CreateTube("world.lava", { path, radiusFunction: k => 0.35 - k * 0.03, tessellation: 6 }, scene), "#ff7a1f", 0.85, null);
}
createBubbles("world.eruption", new Vector3(volcano.x, craterY + 0.5, volcano.z), { rate: 45, size: 0.9, life: 4, speed: 2.2, spread: 1.6 }).start();

/* ===================== 6. LE SANCTUAIRE DE LA BALEINE ===================== */
const lagoon = zoneById("lagon");
const lagoonLength = lagoon.end - lagoon.start;

// Arche de corail : on passe dessous en arrivant auprès de la baleine
arch(lagoon.start + lagoonLength * 0.62, "#e8637a", ["#ffb14a", "#62d6c0", "#c99bff", "#ffd6a0"], 2);

// Anémones : une couronne de tentacules qui ondulent
["#ff7aa8", "#ff9d5c", "#b48bff"].forEach((hex, color) => {
    for (let i = 0; i < 5; i++) {
        const side = (i + color) % 2 ? 1 : -1;
        const node = frame(lagoon.start + lagoonLength * (0.06 + (i * 3 + color) / 16));
        const position = toWorld(node, side * (5 + random()), -0.08, 0);
        const anemone = group(position);
        part(cylinder(0.6, 1.2, 0.9), "#8a4a6a", 0.3, anemone, 0, 0.3, 0);
        const tentacles = Array.from({ length: 14 }, (_, k) => {
            const angle = (k / 14) * Math.PI * 2;
            const reach = k % 2 ? 0.75 : 0.4;
            const path = [0, 0.33, 0.66, 1].map(t => new Vector3(Math.cos(angle) * (0.3 + reach * t * t), 0.55 + t * 0.9, Math.sin(angle) * (0.3 + reach * t * t)));
            return MeshBuilder.CreateTube("world.anemone", { path, radiusFunction: j => 0.11 - j * 0.02, tessellation: 6, cap: Mesh.CAP_ALL }, scene);
        });
        const crown = Mesh.MergeMeshes(tentacles, true, true)!;
        part(crown, hex, 0.55, anemone);
        addObstacle(position.x, position.z, 0.7, position.y, position.y + 1.4);
        animations.push(() => {
            crown.rotation.y = Math.sin(time * 0.8 + i + color) * 0.25;
            crown.scaling.y  = 1 + Math.sin(time * 1.6 + i * 2) * 0.08;
        });
    }
});

// Tortues : elles nagent en rond au-dessus du récif en battant des nageoires
[0.15, 0.34, 0.5, 0.72, 0.9].forEach((ratio, i) => {
    const side = i % 2 ? 1 : -1;
    const center = toWorld(frame(lagoon.start + lagoonLength * ratio), side * 5.5, 3.6 + (i % 3), 0);
    const turtle = group(center);
    part(sphere(1.6, 16), "#3f8f4a", 0.35, turtle).scaling.set(1, 0.45, 1.25);
    part(sphere(1.45, 16), "#e8d28a", 0.35, turtle, 0, -0.14, 0).scaling.set(1, 0.32, 1.2);
    for (const [x, z] of [[0, 0], [0.38, 0.45], [-0.38, 0.45], [0.38, -0.45], [-0.38, -0.45]]) {
        part(sphere(0.45, 8), "#8fbf4f", 0.35, turtle, x, 0.3 - Math.abs(x) * 0.15, z).scaling.y = 0.35;
    }
    part(sphere(0.62, 12), "#7fc86a", 0.4, turtle, 0, 0.08, 1.2);
    eyes(turtle, 0.19, 0.2, 1.42, 0.16);
    const flippers = [[-1, 0.55], [1, 0.55], [-1, -0.65], [1, -0.65]].map(([s, z]) => {
        const pivot = group(new Vector3(s * 0.65, -0.05, z));
        pivot.parent = turtle;
        const size = z > 0 ? 1 : 0.65;
        const flipper = part(sphere(1, 10), "#7fc86a", 0.4, pivot, s * 0.5 * size, 0, -0.1);
        flipper.scaling.set(1.1 * size, 0.1, 0.45 * size);
        flipper.rotation.y = s * 0.5;
        return { pivot, s };
    });
    addPhotoSubject({ id: "tortue", radius: 1.5, range: 30, position: () => turtle.position });
    const speed = side * 0.25;
    animations.push(() => {
        const a = time * speed + i * 2;
        turtle.position.set(center.x + Math.cos(a) * 3, center.y + Math.sin(time * 0.8 + i) * 0.4, center.z + Math.sin(a) * 3);
        turtle.rotation.y = Math.atan2(-Math.sin(a) * speed, Math.cos(a) * speed);
        flippers.forEach(({ pivot, s }) => pivot.rotation.z = s * Math.sin(time * 2.5 + i) * 0.45);
    });
});

// Raies mantas : de grandes ailes qui planent
[0.3, 0.6, 0.85].forEach((ratio, i) => {
    const center = toWorld(frame(lagoon.start + lagoonLength * ratio), i % 2 ? -9 : 9, 8 + i, 0);
    const manta = group(center);
    part(sphere(1.4, 16), "#3d4f8f", 0.35, manta).scaling.set(1, 0.35, 1.5);
    eyes(manta, 0.34, 0.12, 0.95, 0.18);
    const tail = [new Vector3(0, 0, -0.9), new Vector3(0, 0, -2), new Vector3(0.15, 0, -3.2)];
    part(MeshBuilder.CreateTube("world.mantaTail", { path: tail, radius: 0.06, tessellation: 6 }, scene), "#3d4f8f", 0.35, manta);
    const wings = [-1, 1].map(s => {
        const pivot = group(new Vector3(s * 0.4, 0, 0));
        pivot.parent = manta;
        const front = [new Vector3(0, 0, 0.9), new Vector3(s * 1.4, 0, 0.45), new Vector3(s * 2.8, 0, -0.45)];
        const back  = [new Vector3(0, 0, -0.9), new Vector3(s * 1.4, 0, -0.55), new Vector3(s * 2.8, 0, -0.5)];
        part(MeshBuilder.CreateRibbon("world.wing", { pathArray: [front, back], sideOrientation: Mesh.DOUBLESIDE }, scene), "#4a63a8", 0.4, pivot);
        return { pivot, s };
    });
    addPhotoSubject({ id: "raie", radius: 2.6, range: 38, position: () => manta.position });
    animations.push(() => {
        const a = time * 0.14 + i * 2.1;
        manta.position.set(center.x + Math.cos(a) * 6, center.y + Math.sin(time * 0.6 + i) * 0.7, center.z + Math.sin(a) * 6);
        manta.rotation.y = -a;
        wings.forEach(({ pivot, s }) => pivot.rotation.z = s * Math.sin(time * 1.8 + i) * 0.4);
    });
});

// Le soleil traverse l'eau, et le plancton scintille
const lagoonRay = paint("#d8f8ff", 1).clone("world.lagoonRay");
lagoonRay.alpha = 0.06;
lagoonRay.disableLighting = true;
for (let i = 0; i < 6; i++) {
    const top = toWorld(frame(lagoon.start + lagoonLength * (0.1 + i * 0.16)), i % 2 ? 9 : -9, 0, 0);
    const ray = part(cylinder(-top.y + 2, 4.5, 1.2, 12), "#d8f8ff", 1, null, top.x, top.y / 2, top.z);
    ray.material = lagoonRay;
    ray.rotation.z = 0.16;
}
for (let i = 0; i < 3; i++) {
    const center = toWorld(frame(lagoon.start + lagoonLength * (0.2 + i * 0.3)), 0, 3, 0);
    createBubbles(`world.plankton.${i}`, center, { rate: 14, size: 0.12, life: 5, speed: 0.25, spread: 7 }).start();
}

hooksRenderLoop.set("worlds.animate", (dt: number) => {
    time += dt;
    animations.forEach(animate => animate(dt));
});
