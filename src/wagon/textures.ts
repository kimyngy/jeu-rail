import { AbstractMesh, DynamicTexture, Mesh, StandardMaterial, Texture, VertexBuffer } from "@babylonjs/core";
import { scene } from "./base.ts";
// Les objets à texturer doivent exister avant : ces imports fixent l'ordre de chargement
import "./ground.ts";
import "./island.ts";
import "./wagon.ts";
import "./rails.ts";
import "./wall.ts";
import "./quay.ts";

/*
    Les textures : sable, roche et bois sont dessinés par le code (couleur + relief),
    le métal réutilise les images de fer du cours.
 */

const SIZE = 256;

// Bruit qui se répète sans raccord : "cells" valeurs au hasard sur la largeur de l'image
function noise(cellsX: number, cellsY: number, seed: number): (u: number, v: number) => number {
    const values = Array.from({ length: cellsX * cellsY }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const at = (x: number, y: number) => values[(y % cellsY) * cellsX + (x % cellsX)];
    const smooth = (t: number) => t * t * (3 - 2 * t);
    return (u, v) => {
        const x = u * cellsX, y = v * cellsY;
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const tx = smooth(x - x0), ty = smooth(y - y0);
        const top    = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
        const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
        return top * (1 - ty) + bottom * ty;
    };
}

function draw(name: string, pixel: (i: number) => [number, number, number]): DynamicTexture {
    const texture = new DynamicTexture(name, SIZE, scene);
    const ctx = texture.getContext() as CanvasRenderingContext2D;
    const image = ctx.createImageData(SIZE, SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) image.data.set([...pixel(i), 255], i * 4);
    ctx.putImageData(image, 0, 0);
    texture.update();
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE; // Sinon la texture ne se répète pas
    return texture;
}

// "surface" donne, pour chaque point, la hauteur (relief) et la teinte (entre 0 et 1)
type Surface = (u: number, v: number) => { height: number; shade: number };
function procedural(name: string, surface: Surface, strength: number) {
    const points = Array.from({ length: SIZE * SIZE }, (_, i) => surface((i % SIZE) / SIZE, Math.floor(i / SIZE) / SIZE));
    const height = (x: number, y: number) => points[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)].height;

    // La teinte multiplie la couleur du matériau : chaque objet garde sa couleur
    const color = draw(`textures.${name}`, i => {
        const value = Math.min(points[i].shade, 1) * 255;
        return [value, value, value];
    });
    // La carte de relief se déduit de la pente entre deux points voisins
    const bump = draw(`textures.${name}.normal`, i => {
        const x = i % SIZE, y = Math.floor(i / SIZE);
        const dx = (height(x - 1, y) - height(x + 1, y)) * strength;
        const dy = (height(x, y - 1) - height(x, y + 1)) * strength;
        const length = Math.hypot(dx, dy, 1);
        return [(dx / length + 1) * 127.5, (dy / length + 1) * 127.5, (1 / length + 1) * 127.5];
    });
    return { color, bump };
}

/* SABLE : de petites rides et des grains */
const sandWave = noise(4, 4, 11), sandGrain = noise(128, 128, 23);
const sand = procedural("sand", (u, v) => {
    const ripple = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (v * 7 + sandWave(u, v) * 1.6));
    const grain = sandGrain(u, v);
    return { height: ripple * 0.35 + grain * 0.15, shade: 0.88 + ripple * 0.05 + grain * 0.1 };
}, 1);

/* ROCHE : des bosses et des fissures */
const big = noise(5, 5, 31), medium = noise(14, 14, 47), fine = noise(64, 64, 59), split = noise(7, 7, 71);
const rock = procedural("rock", (u, v) => {
    const relief = big(u, v) * 0.55 + medium(u, v) * 0.3 + fine(u, v) * 0.15;
    const crack = Math.max(1 - Math.abs(split(u, v) + medium(u, v) * 0.15 - 0.58) * 28, 0);
    return { height: relief - crack * 0.35, shade: 0.62 + relief * 0.6 - crack * 0.18 };
}, 3.5);

/* BOIS : des fibres dans le sens de la longueur */
const bend = noise(3, 6, 83), fibre = noise(8, 128, 97);
const wood = procedural("wood", (u, v) => {
    const line = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (v * 8 + bend(u, v) * 0.7));
    const grain = fibre(u, v);
    return { height: line * 0.4 + grain * 0.4, shade: 0.55 + line * 0.3 + grain * 0.3 };
}, 2);

/* HERBE : des taches douces et de petites pointes */
const patch = noise(6, 6, 131);
const grass = procedural("grass", (u, v) => {
    const row = v * 8, column = u * 8 + (Math.floor(row) % 2) * 0.5;
    const x = column % 1 - 0.5, y = row % 1 - 0.5;
    const tuft = y > -0.2 && y < 0.18 && Math.abs(x) < (0.18 - y) * 0.45 ? 1 : 0;
    return { height: 0, shade: 0.9 + patch(u, v) * 0.1 - tuft * 0.09 };
}, 1);

/* BARDAGE : de larges lames horizontales, pour les murs */
const siding = procedural("siding", (_, v) => {
    const row = v * 6 % 1;
    const gap = row < 0.07 ? 1 : 0;
    return { height: gap ? 0 : 0.3 + row * 0.2, shade: gap ? 0.82 : 0.95 + row * 0.05 };
}, 2);

/* TUILES : des écailles rondes décalées d'un rang à l'autre */
const scales = procedural("scales", (u, v) => {
    const row = Math.floor(v * 6), x = (u * 6 + (row % 2) * 0.5) % 1 - 0.5, y = v * 6 % 1;
    const inside = Math.hypot(x, y * 0.55) < 0.5 ? 1 : 0;
    return { height: inside * (1 - y) * 0.6, shade: inside ? 1 - y * 0.16 : 0.74 };
}, 2.5);

/* GALETS : de petits cailloux ronds semés sur les chemins */
const stones = noise(12, 12, 151), stoneTone = noise(48, 48, 163);
const pebbles = procedural("pebbles", (u, v) => {
    const spot = stones(u, v) > 0.68 ? 1 : 0;
    return { height: spot * 0.1, shade: 0.94 + stoneTone(u, v) * 0.04 + spot * 0.04 };
}, 1);

// Coordonnées de texture en mètres, projetées selon l'orientation de chaque face : rien n'est étiré
function worldUV(mesh: AbstractMesh, scale = 1): void {
    if (!(mesh instanceof Mesh)) return; // Les instances partagent la géométrie du modèle
    mesh.computeWorldMatrix(true);
    const matrix = mesh.getWorldMatrix();
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!;
    const normals = mesh.getVerticesData(VertexBuffer.NormalKind)!;
    const uvs: number[] = [];
    const m = matrix.m;
    for (let i = 0; i < positions.length; i += 3) {
        const [px, py, pz] = [positions[i], positions[i + 1], positions[i + 2]];
        const x = px * m[0] + py * m[4] + pz * m[8] + m[12];
        const y = px * m[1] + py * m[5] + pz * m[9] + m[13];
        const z = px * m[2] + py * m[6] + pz * m[10] + m[14];
        const nx = Math.abs(normals[i]), ny = Math.abs(normals[i + 1]), nz = Math.abs(normals[i + 2]);
        const [u, v] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
        uvs.push(u * scale, v * scale);
    }
    mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}

// Applique une texture à un matériau ; "tile" est sa taille en mètres
function apply(materialName: string, texture: { color: DynamicTexture; bump: DynamicTexture }, tile?: number): void {
    const material = scene.getMaterialByName(materialName) as StandardMaterial | null;
    if (!material) return;
    // Sans "tile", le mesh garde ses propres coordonnées (planches et traverses)
    if (tile) for (const mesh of scene.meshes) if (mesh.material === material) worldUV(mesh, 1 / tile);
    material.diffuseTexture = texture.color;
    material.bumpTexture    = texture.bump;
}

// Les teintes pastel sont presque en aplat : on leur rend du relief pour que le dessin se voie
function applyPastel(hex: string, texture: ReturnType<typeof procedural>, tile: number): void {
    const material = scene.getMaterialByName(`paint.${hex}.-1`) as StandardMaterial | null;
    if (!material) return;
    const color = material.diffuseColor.scale(2);
    material.diffuseColor  = color.scale(0.72);
    material.emissiveColor = color.scale(0.22);
    apply(material.name, texture, tile);
}
for (const hex of ["#f2c98a", "#b9e2c8", "#f7c3cc", "#bfdcef", "#f8cba8", "#dcc9ee", "#f6d99a"]) applyPastel(hex, siding, 3);
for (const hex of ["#d9705f", "#5b93b8", "#e0925a", "#6aa884", "#9a79b5"]) applyPastel(hex, scales, 2.4);
applyPastel("#e2c99c", pebbles, 2.5);
applyPastel("#abdb8a", grass, 6);
apply("ground.sand", sand, 5);
apply("ground.seabed", sand, 14);
apply("wall.rock", rock, 7);
apply("wall.darkRock", rock, 4);
apply("rails.wood", wood);
for (const name of ["paint.#b5763f.0.15", "paint.#a5662f.0.25", "paint.#9b5a32.0.25"]) apply(name, wood);

/* MÉTAL : relief et reflets des images de fer du cours (rails et hublots) */
const ironBump     = new Texture("/textures/iron/normal.png", scene);
ironBump.level = 0.5; // Relief discret : sinon les reflets scintillent
const ironSpecular = new Texture("/textures/iron/specular.png", scene);
for (const name of ["rails.metal", "wagon.metal"]) {
    const material = scene.getMaterialByName(name) as StandardMaterial;
    material.bumpTexture     = ironBump;
    material.specularTexture = ironSpecular;
    material.specularPower   = 96;
}
// Les rails sont très longs : la texture se répète tous les 40 cm
for (const mesh of scene.meshes) if (mesh.material?.name === "rails.metal") worldUV(mesh, 1 / 0.4);
