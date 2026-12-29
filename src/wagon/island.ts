import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3, VertexBuffer, VertexData } from "@babylonjs/core";
import { scene } from "./base.ts";
import { ISLAND, SEA, VILLAGE } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { trackPoints } from "./track.ts";
import { group, part } from "./place.ts";
import { randomSequence } from "./paint.ts";

/*
    L'île du départ : une plage, une colline verte, des palmiers et quelques rochers.
    Elle est calculée pour ne jamais recouvrir les rails ni le sol praticable.
 */

const { SHAPES, HILLS, PALM_COUNT } = ISLAND;
// Rectangle qui contient toute l'île, pentes sous-marines comprises
const minX = Math.min(...SHAPES.map(s => s.x - s.radiusX * 1.5));
const maxX = Math.max(...SHAPES.map(s => s.x + s.radiusX * 1.5));
const minZ = Math.min(...SHAPES.map(s => s.z - s.radiusZ * 1.5));
const maxZ = Math.max(...SHAPES.map(s => s.z + s.radiusZ * 1.5));
const random = randomSequence(31);

const smooth = (from: number, to: number, value: number) => {
    const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
    return t * t * (3 - 2 * t);
};

// Hauteur du terrain en un point (vu de dessus)
function heightAt(x: number, z: number): number {
    // Forme de l'île : plate au centre, puis elle plonge jusqu'au fond marin
    const d = Math.min(...SHAPES.map(shape => {
        const angle = Math.atan2(z - shape.z, x - shape.x);
        const coast = 1 + Math.sin(angle * 3) * 0.08 + Math.sin(angle * 7 + 1) * 0.05; // Côte irrégulière
        return Math.hypot((x - shape.x) / shape.radiusX, (z - shape.z) / shape.radiusZ) / coast;
    }));
    let height = 0.9 - smooth(0.82, 1, d) * 2.4 - smooth(1, 1.4, d) * (SEA.LEVEL - SEA.BED_LEVEL);
    // Les reliefs
    for (const hill of HILLS) {
        height += hill.height * Math.exp(-((x - hill.x) ** 2 + (z - hill.z) ** 2) / (2 * hill.size ** 2)) * (1 - smooth(0.85, 1, d));
    }

    // Près des rails, le terrain reste en dessous d'eux
    for (let i = 0; i < trackPoints.length; i += 3) {
        const p = trackPoints[i];
        const distance = Math.hypot(p.x - x, p.z - z);
        if (distance > 14) continue;
        const limit = p.y - 0.4;
        if (height > limit) height = limit + (height - limit) * smooth(9, 14, distance);
    }
    // Le village est bâti sur un terrain plat, raccordé en douceur autour
    const [left, right, near, far] = VILLAGE.AREA;
    const gap = Math.hypot(Math.max(left - x, 0, x - right), Math.max(near - z, 0, z - far));
    const flat = 1 - smooth(0, 6, gap);
    if (flat > 0 && trackPoints.every((p, i) => i % 3 !== 0 || Math.hypot(p.x - x, p.z - z) > 6)) height += (0.93 - height) * flat;
    return Math.max(height, SEA.BED_LEVEL);
}

/* LE TERRAIN */
const centerX = (minX + maxX) / 2, centerZ = (minZ + maxZ) / 2;
const island = MeshBuilder.CreateGround("island.ground", { width: maxX - minX, height: maxZ - minZ, subdivisions: 180, updatable: true }, scene);
island.position.set(centerX, 0, centerZ);
const positions = island.getVerticesData(VertexBuffer.PositionKind)!;
const colors: number[] = [];
const sandColor  = Color3.FromHexString("#e8c98a");
const grassColor = Color3.FromHexString("#8fce62");
const stoneColor = Color3.FromHexString("#9a8578");
for (let i = 0; i < positions.length; i += 3) {
    const y = heightAt(positions[i] + centerX, positions[i + 2] + centerZ);
    positions[i + 1] = y;
    const grass = Color3.Lerp(sandColor, grassColor, smooth(1.3, 2.4, y)); // Sable, herbe, puis roche au sommet
    const color = Color3.Lerp(grass, stoneColor, smooth(14, 19, y));
    colors.push(color.r, color.g, color.b, 1);
}
const normals: number[] = [];
VertexData.ComputeNormals(positions, island.getIndices()!, normals);
island.updateVerticesData(VertexBuffer.PositionKind, positions);
island.updateVerticesData(VertexBuffer.NormalKind, normals);
island.setVerticesData(VertexBuffer.ColorKind, colors);
island.useVertexColors = true;
const material = new StandardMaterial("island.material", scene);
material.specularColor = Color3.Black();
island.material = material;
island.isPickable = false;

/* LES PALMIERS */
// Un modèle de tronc et un modèle de feuillage, répétés partout sur l'île
const TRUNK_HEIGHT = 6, TRUNK_LEAN = 1.5;
const trunk = MeshBuilder.CreateTube("island.trunk", {
    path: Array.from({ length: 8 }, (_, i) => new Vector3(TRUNK_LEAN * (i / 7) ** 2, TRUNK_HEIGHT * i / 7, 0)),
    radiusFunction: i => 0.34 - i * 0.025 + (i % 2) * 0.04, tessellation: 8,
}, scene);
part(trunk, "#9b6a3c", 0.25, null);

const leaves = Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * Math.PI * 2;
    const left: Vector3[] = [], right: Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const reach = t * 3.2;
        const drop  = Math.sin(t * Math.PI * 0.8) * 0.9 - t * t * 1.5; // La palme retombe
        const half  = Math.sin(Math.min(t + 0.08, 1) * Math.PI) * 0.5;
        const along = new Vector3(Math.cos(angle) * reach, drop, Math.sin(angle) * reach);
        const side  = new Vector3(-Math.sin(angle) * half, -half * 0.25, Math.cos(angle) * half);
        left.push(along.add(side));
        right.push(along.subtract(side));
    }
    return MeshBuilder.CreateRibbon("island.leaf", { pathArray: [left, right], sideOrientation: Mesh.DOUBLESIDE }, scene);
});
const foliage = Mesh.MergeMeshes(leaves, true, true)!;
part(foliage, "#48b84c", 0.35, null);
const coconuts = Mesh.MergeMeshes([0, 1, 2].map(i => {
    const nut = MeshBuilder.CreateSphere("island.coconut", { diameter: 0.45, segments: 8 }, scene);
    nut.position.set(Math.cos(i * 2.1) * 0.35, -0.3, Math.sin(i * 2.1) * 0.35);
    return nut;
}), true, true)!;
part(coconuts, "#6b4423", 0.3, null);
for (const model of [trunk, foliage, coconuts]) model.isVisible = false;

const crowns: { node: TransformNode; phase: number }[] = [];
function palm(x: number, y: number, z: number, scale: number): void {
    const base = group(new Vector3(x, y - 0.2, z), random() * Math.PI * 2);
    base.scaling.setAll(scale);
    trunk.createInstance("island.palmTrunk").parent = base;
    const crown = group(new Vector3(TRUNK_LEAN, TRUNK_HEIGHT, 0));
    crown.parent = base;
    for (const model of [foliage, coconuts]) model.createInstance("island.palmTop").parent = crown;
    crowns.push({ node: crown, phase: random() * 6 });
}

// Vrai si le point est loin des rails
const awayFromTrack = (x: number, z: number, margin: number) => trackPoints.every(p => Math.hypot(p.x - x, p.z - z) > margin);
// Un point au hasard sur la terre ferme
function landPoint(maxHeight: number): { x: number; y: number; z: number } {
    for (;;) {
        const x = minX + random() * (maxX - minX);
        const z = minZ + random() * (maxZ - minZ);
        const y = heightAt(x, z);
        const [left, right, near, far] = VILLAGE.AREA;
        const inVillage = x > left - 2 && x < right + 2 && z > near - 2 && z < far + 2;
        if (y > 0.6 && y < maxHeight && !inVillage && awayFromTrack(x, z, 10)) return { x, y, z };
    }
}
const trees: { x: number; z: number }[] = [];
for (let tries = 0; trees.length < PALM_COUNT && tries < PALM_COUNT * 8; tries++) {
    const spot = landPoint(13);
    if (trees.some(t => Math.hypot(t.x - spot.x, t.z - spot.z) < 8)) continue;
    trees.push(spot);
    palm(spot.x, spot.y, spot.z, 0.7 + random() * 0.6);
}

/* ROCHERS ET FLEURS */
const boulder = MeshBuilder.CreateIcoSphere("island.rock", { radius: 0.6, subdivisions: 1, flat: true }, scene);
part(boulder, "#8d8598", 0.2, null).isVisible = false;
const flowers = ["#ff4f8b", "#ffd21f", "#ffffff"].map(hex => {
    const flower = MeshBuilder.CreateSphere("island.flower", { diameter: 0.45, segments: 6 }, scene);
    part(flower, hex, 0.6, null).isVisible = false;
    return flower;
});
for (let i = 0; i < 45; i++) {
    const { x, y, z } = landPoint(15);
    if (y > 1.8) {
        flowers[i % 3].createInstance("island.bloom").position.set(x, y + 0.15, z);
    } else {
        const rock = boulder.createInstance("island.stone");
        rock.position.set(x, y + 0.1, z);
        rock.scaling.setAll(0.5 + random());
        rock.rotation.set(random() * 3, random() * 3, 0);
    }
}

// Les palmes bougent avec le vent
let time = 0;
hooksRenderLoop.set("island.wind", (dt: number) => {
    time += dt;
    for (const { node, phase } of crowns) {
        node.rotation.z = Math.sin(time * 1.1 + phase) * 0.06;
        node.rotation.x = Math.cos(time * 0.8 + phase) * 0.04;
    }
});

// Couleur d'ambiance : garde l'île lisible à contre-jour
material.emissiveColor = new Color3(0.12, 0.1, 0.08);
