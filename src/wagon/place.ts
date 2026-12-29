import { Mesh, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { paint } from "./paint.ts";
import { getTrackPoint, getTrackTangent } from "./track.ts";

/*
    Petits outils pour poser les éléments des mondes.
 */

// Repère posé sur les rails : +X vers la droite, +Z dans le sens de la marche
export function frame(distance: number): TransformNode {
    const node = new TransformNode("world.frame", scene);
    const tangent = getTrackTangent(distance);
    node.position = getTrackPoint(distance);
    node.rotation.y = Math.atan2(tangent.x, tangent.z);
    node.computeWorldMatrix(true);
    return node;
}
export const toWorld = (node: TransformNode, x: number, y: number, z: number) =>
    Vector3.TransformCoordinates(new Vector3(x, y, z), node.getWorldMatrix());

// Un groupe vide à une position donnée
export function group(position: Vector3, yaw = 0): TransformNode {
    const node = new TransformNode("world.group", scene);
    node.position.copyFrom(position);
    node.rotation.y = yaw;
    return node;
}
// Colore une forme et la place dans un groupe
export function part(mesh: Mesh, hex: string, glow: number, parent: TransformNode | null, x = 0, y = 0, z = 0): Mesh {
    mesh.material = paint(hex, glow);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    return mesh;
}
