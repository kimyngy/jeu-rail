import { Mesh, MeshBuilder, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { group, part } from "./place.ts";

// Un hippocampe (environ 1,8 de haut), tête vers +Z
export function seahorse(position: Vector3, hex: string, yaw = 0): TransformNode {
    const node = group(position, yaw);
    const spine = [[0, 1.45, 0.1], [0, 1.2, -0.05], [0, 0.85, 0.12], [0, 0.5, 0.08], [0, 0.2, -0.12], [0, 0.05, 0.02], [0, 0.18, 0.14]]
        .map(([x, y, z]) => new Vector3(x, y, z));
    part(MeshBuilder.CreateTube("seahorse.body", {
        path: spine, tessellation: 8, cap: Mesh.CAP_ALL,
        radiusFunction: i => [0.16, 0.2, 0.26, 0.17, 0.1, 0.07, 0.04][i],
    }, scene), hex, 0.5, node);
    part(MeshBuilder.CreateSphere("seahorse.head", { diameter: 0.44, segments: 10 }, scene), hex, 0.5, node, 0, 1.55, 0.12);
    const snout = part(MeshBuilder.CreateCylinder("seahorse.snout", { height: 0.42, diameterTop: 0.1, diameterBottom: 0.16 }, scene), hex, 0.5, node, 0, 1.5, 0.44);
    snout.rotation.x = Math.PI / 2;
    part(MeshBuilder.CreateDisc("seahorse.fin", { radius: 0.25, arc: 0.5, sideOrientation: Mesh.DOUBLESIDE }, scene), "#fff0a0", 0.6, node, 0, 0.9, -0.2).rotation.set(0, Math.PI / 2, Math.PI / 2);
    for (const x of [-0.18, 0.18]) {
        part(MeshBuilder.CreateSphere("seahorse.eye", { diameter: 0.14, segments: 8 }, scene), "#ffffff", 0.8, node, x, 1.62, 0.22);
        part(MeshBuilder.CreateSphere("seahorse.pupil", { diameter: 0.07, segments: 6 }, scene), "#10141c", 0, node, x * 1.3, 1.62, 0.24);
    }
    return node;
}
