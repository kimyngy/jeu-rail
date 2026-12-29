import { Mesh, MeshBuilder, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { paint } from "./paint.ts";

/*
    Les modèles du décor, construits avec des formes simples. Chaque modèle est une
    mesh unique (base à l'origine), invisible : le décor en affiche des instances.
 */

function finish(name: string, parts: Mesh[], hex: string, glow: number): Mesh {
    const mesh = Mesh.MergeMeshes(parts, true, true)!;
    mesh.name     = name;
    mesh.material = paint(hex, glow);
    mesh.isVisible  = false;
    mesh.isPickable = false;
    return mesh;
}
// Un segment cylindrique entre deux points
function branch(from: Vector3, to: Vector3, radius: number): Mesh {
    return MeshBuilder.CreateTube("branch", { path: [from, to], radius, tessellation: 7, cap: Mesh.CAP_ALL }, scene);
}
const ball = (diameter: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): Mesh => {
    const mesh = MeshBuilder.CreateSphere("ball", { diameter, segments: 8 }, scene);
    mesh.position.set(x, y, z);
    mesh.scaling.set(sx, sy, sz);
    return mesh;
};

// Corail en branches
export function branchCoral(hex: string): Mesh {
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const segments: [Vector3, Vector3, number][] = [
        [v(0, 0, 0), v(0, 0.6, 0), 0.14],
        [v(0, 0.5, 0), v(-0.45, 1.1, 0.1), 0.1],
        [v(0, 0.55, 0), v(0.4, 1.3, -0.15), 0.1],
        [v(-0.45, 1.1, 0.1), v(-0.6, 1.6, 0.05), 0.08],
        [v(-0.45, 1.1, 0.1), v(-0.15, 1.5, 0.3), 0.08],
        [v(0.4, 1.3, -0.15), v(0.65, 1.75, -0.1), 0.08],
        [v(0.4, 1.3, -0.15), v(0.15, 1.8, -0.3), 0.08],
    ];
    const parts = segments.map(([a, b, r]) => branch(a, b, r));
    segments.slice(3).forEach(([, b]) => parts.push(ball(0.22, b.x, b.y, b.z)));
    return finish(`model.branchCoral.${hex}`, parts, hex, 0.5);
}
// Corail en tuyaux d'orgue
export function tubeCoral(hex: string): Mesh {
    const parts: Mesh[] = [];
    for (const [x, z, height] of [[0, 0, 1.3], [0.32, 0.1, 0.9], [-0.3, 0.14, 1], [0.05, -0.32, 0.7], [-0.15, 0.36, 0.55]]) {
        const tube = MeshBuilder.CreateCylinder("tube", { height, diameterBottom: 0.2, diameterTop: 0.3, tessellation: 10 }, scene);
        tube.position.set(x, height / 2, z);
        const rim = MeshBuilder.CreateTorus("rim", { diameter: 0.3, thickness: 0.07, tessellation: 12 }, scene);
        rim.position.set(x, height, z);
        parts.push(tube, rim);
    }
    return finish(`model.tubeCoral.${hex}`, parts, hex, 0.5);
}
// Corail boule
export function brainCoral(hex: string): Mesh {
    const parts = [ball(1.1, 0, 0.35, 0, 1, 0.75, 1)];
    for (const [y, diameter] of [[0.35, 1.1], [0.55, 0.95], [0.72, 0.6]]) {
        const ring = MeshBuilder.CreateTorus("ring", { diameter, thickness: 0.09, tessellation: 24 }, scene);
        ring.position.y = y;
        parts.push(ring);
    }
    return finish(`model.brainCoral.${hex}`, parts, hex, 0.4);
}
// Rocher à facettes
export function rock(hex: string): Mesh {
    const stone = MeshBuilder.CreateIcoSphere("stone", { radius: 0.7, subdivisions: 2, flat: true }, scene);
    stone.scaling.set(1.2, 0.8, 1);
    stone.position.y = 0.35;
    const small = MeshBuilder.CreateIcoSphere("small", { radius: 0.35, subdivisions: 1, flat: true }, scene);
    small.position.set(0.75, 0.18, 0.2);
    return finish(`model.rock.${hex}`, [stone, small], hex, 0.15);
}
// Algue : trois rubans ondulés (elle se balance, voir decor.ts)
export function seaweed(hex: string): Mesh {
    const parts = [[0, 0, 2.6], [0.25, 0.15, 1.9], [-0.2, 0.2, 1.5]].map(([x, z, height], blade) => {
        const left: Vector3[] = [], right: Vector3[] = [];
        for (let i = 0; i <= 10; i++) {
            const t = i / 10;
            const wave  = Math.sin(t * 7 + blade * 2) * 0.14 * t;
            const width = 0.14 * (1 - t * 0.85);
            left.push(new Vector3(x + wave - width, t * height, z));
            right.push(new Vector3(x + wave + width, t * height, z));
        }
        return MeshBuilder.CreateRibbon("blade", { pathArray: [left, right], sideOrientation: Mesh.DOUBLESIDE }, scene);
    });
    return finish(`model.seaweed.${hex}`, parts, hex, 0.45);
}
// Étoile de mer (posée à plat)
export function starfish(hex: string): Mesh {
    const parts = [ball(0.34, 0, 0.08, 0, 1, 0.55, 1)];
    for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const arm = MeshBuilder.CreateCylinder("arm", { height: 0.5, diameterBottom: 0.22, diameterTop: 0.05, tessellation: 8 }, scene);
        arm.rotation.set(Math.PI / 2, angle, 0);
        arm.position.set(Math.sin(angle) * 0.3, 0.08, Math.cos(angle) * 0.3);
        parts.push(arm);
    }
    return finish(`model.starfish.${hex}`, parts, hex, 0.5);
}
// Cristaux : des prismes pointus
export function crystal(hex: string): Mesh {
    const parts = [[0, 0, 1.6, 0], [0.3, 0.1, 1, -0.4], [-0.28, 0.12, 0.85, 0.45], [0.05, -0.3, 0.7, 0.15]].map(([x, z, height, lean]) => {
        const prism = MeshBuilder.CreateCylinder("prism", { height, diameterBottom: 0.34, diameterTop: 0, tessellation: 6 }, scene);
        prism.position.set(x, height / 2 - 0.05, z);
        prism.rotation.z = lean;
        return prism;
    });
    return finish(`model.crystal.${hex}`, parts, hex, 0.75);
}
