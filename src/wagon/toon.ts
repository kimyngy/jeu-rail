import { Mesh, MeshBuilder, Vector3, VertexData } from "@babylonjs/core";
import { scene } from "./base.ts";

/*
    Les formes "dessin animé" : coins arrondis, ventres, toits courbes et boules irrégulières.
    Les pièces sont créées autour de l'origine ; c'est l'appelant qui les place.
 */

// Une boîte aux coins arrondis ; "belly" l'évase vers le bas
export function softBox(width: number, height: number, depth: number, radius: number, belly = 0): Mesh {
    const half = [width / 2, height / 2, depth / 2];
    const r = Math.min(radius, ...half);
    const N = 4;
    const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
    // Chaque face est une grille ; ses bords sont repliés sur l'arrondi
    for (let axis = 0; axis < 3; axis++) {
        const u = (axis + 1) % 3, v = (axis + 2) % 3;
        for (const side of [-1, 1]) {
            const start = positions.length / 3;
            // Les points sont resserrés près des bords, là où la courbe se trouve
            const steps = (size: number) => {
                const list: number[] = [];
                for (let i = 0; i <= 3; i++) list.push(-size + r * i / 3, size - r * i / 3);
                for (let i = 1; i < N; i++) list.push(-size + r + (2 * size - 2 * r) * i / N);
                return list.sort((a, b) => a - b);
            };
            const us = steps(half[u]), vs = steps(half[v]);
            for (const b of vs) {
                for (const a of us) {
                    const p = [0, 0, 0];
                    p[axis] = side * half[axis]; p[u] = a; p[v] = b;
                    const core = p.map((value, k) => Math.min(Math.max(value, r - half[k]), half[k] - r));
                    const normal = new Vector3(p[0] - core[0], p[1] - core[1], p[2] - core[2]).normalize();
                    const point = [core[0] + normal.x * r, core[1] + normal.y * r, core[2] + normal.z * r];
                    const swell = 1 + belly * (0.5 - point[1] / height);
                    positions.push(point[0] * swell, point[1], point[2] * swell);
                    normals.push(normal.x, normal.y, normal.z);
                    uvs.push((a + half[u]) / (2 * half[u]), (b + half[v]) / (2 * half[v]));
                }
            }
            for (let j = 0; j < vs.length - 1; j++) {
                for (let i = 0; i < us.length - 1; i++) {
                    const a = start + j * us.length + i, b = a + 1, c = a + us.length, d = c + 1;
                    if (side > 0) indices.push(a, c, b, b, c, d);
                    else indices.push(a, b, c, b, d, c);
                }
            }
        }
    }
    const mesh = new Mesh("toon.box", scene);
    const data = new VertexData();
    Object.assign(data, { positions, normals, uvs, indices });
    data.applyToMesh(mesh);
    return mesh;
}

// Un gros boudin qui suit un chemin : bordures de toit, encadrements, troncs
export function cord(path: Vector3[], radius: number | ((i: number) => number)): Mesh {
    return MeshBuilder.CreateTube("toon.cord", {
        path, cap: Mesh.CAP_ALL, tessellation: 8,
        ...(typeof radius === "number" ? { radius } : { radiusFunction: radius }),
    }, scene);
}
// Un arc de cercle vertical (portes et fenêtres arrondies)
export const arc = (radius: number, y: number, z: number, from = 0, to = Math.PI) =>
    Array.from({ length: 21 }, (_, i) => {
        const angle = from + (to - from) * i / 20;
        return new Vector3(Math.cos(angle) * radius, y + Math.sin(angle) * radius, z);
    });

// Une boule cabossée : feuillages et haies
export function blob(diameter: number, seed: number): Mesh {
    const mesh = MeshBuilder.CreateSphere("toon.blob", { diameter, segments: diameter > 0.8 ? 12 : 5, updatable: true }, scene);
    const positions = mesh.getVerticesData("position")!;
    for (let i = 0; i < positions.length; i += 3) {
        const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]].map(v => v / diameter * 2);
        const bump = 1 + 0.11 * (Math.sin(x * 5 + seed) * Math.sin(y * 5 + seed * 2) + Math.sin(z * 5 + seed * 3) * Math.sin(x * 4 - seed));
        positions[i] *= bump; positions[i + 1] *= bump; positions[i + 2] *= bump;
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, mesh.getIndices()!, normals);
    mesh.updateVerticesData("position", positions);
    mesh.updateVerticesData("normal", normals);
    return mesh;
}

// Un toit courbe qui déborde, avec faîtière creusée et bords retroussés
export function softRoof(width: number, depth: number, base: number, rise: number) {
    const w = width / 2 + 0.55, d = depth / 2 + 0.7;
    const height = (x: number, t: number) => {
        const a = Math.min(Math.abs(t), 1);
        return base - 0.05 + rise * (1 - a ** 1.7) ** 1.1 + 0.4 * (x / w) ** 2 * (1 - a * 0.5) + Math.max(a - 0.8, 0) * 1.1;
    };
    const xs = Array.from({ length: 13 }, (_, i) => -w + 2 * w * i / 12);
    const ts = Array.from({ length: 25 }, (_, i) => -1 + i / 12);
    const surface = MeshBuilder.CreateRibbon("toon.roof", {
        pathArray: xs.map(x => ts.map(t => new Vector3(x, height(x, t), t * d))),
        sideOrientation: Mesh.DOUBLESIDE,
    }, scene);
    const trim = [
        ...[-w, w].map(x => cord(ts.map(t => new Vector3(x, height(x, t), t * d)), 0.17)),
        ...[-1, 0, 1].map(t => cord(xs.map(x => new Vector3(x, height(x, t), t * d)), t ? 0.13 : 0.2)),
    ];
    // Les pignons ferment les côtés, sous la courbe
    const gables = [-width / 2, width / 2].map(x => {
        const zs = Array.from({ length: 17 }, (_, i) => -depth / 2 + depth * i / 16);
        return MeshBuilder.CreateRibbon("toon.gable", {
            pathArray: [zs.map(z => new Vector3(x, base - 0.3, z)), zs.map(z => new Vector3(x, height(x, z / d) - 0.06, z))],
            sideOrientation: Mesh.DOUBLESIDE,
        }, scene);
    });
    return { tiles: [surface], trim, gables };
}

// Un toit bombé à base carrée arrondie : une demi-sphère "gonflée" vers un cube
export function softDome(width: number, height: number, depth: number): Mesh {
    const mesh = MeshBuilder.CreateSphere("toon.dome", { diameter: 1, segments: 24, slice: 0.5, sideOrientation: Mesh.DOUBLESIDE, updatable: true }, scene);
    const positions = mesh.getVerticesData("position")!;
    const square = (value: number, exponent: number) => Math.sign(value) * Math.min(1, Math.abs(value)) ** exponent;
    for (let i = 0; i < positions.length; i += 3) {
        positions[i]     = square(positions[i] * 2, 0.4) * width / 2;
        positions[i + 1] = square(positions[i + 1] * 2, 0.9) * height;
        positions[i + 2] = square(positions[i + 2] * 2, 0.4) * depth / 2;
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, mesh.getIndices()!, normals);
    mesh.updateVerticesData("position", positions);
    mesh.updateVerticesData("normal", normals);
    return mesh;
}
