import { Vector3 } from "@babylonjs/core";
import { DOOR, LEVER, PLAYER } from "./config.ts";
import { wagonRoot } from "./wagon.ts";
import { chestRoot } from "./chest.ts";
import { isDoorOpen } from "./wagon_state.ts";

/*
    Les obstacles du niveau : des blocs vus de dessus (centre, demi-tailles, rotation)
    avec une hauteur. Le plongeur et la caméra ne peuvent pas les traverser.
 */

export interface Obstacle {
    x: number; z: number;
    halfX: number; halfZ: number;
    yaw: number;
    minY: number; maxY: number;
}

function block(x: number, z: number, halfX: number, halfZ: number, minY: number, maxY: number, yaw = 0): Obstacle {
    return { x, z, halfX, halfZ, yaw, minY, maxY };
}

// Obstacles fixes : la paroi autour du tunnel, le levier et le coffre
const door      = DOOR.INITIAL_POS;
const halfDepth = DOOR.WALL_DEPTH / 2;
const wallTop   = door.y + DOOR.WALL_TOP;
// Demi-largeur du tunnel à hauteur du plongeur
const opening   = 1.87;
const sideHalf  = (DOOR.WALL_HALF_WIDTH - opening) / 2;

const chestBounds = chestRoot.getHierarchyBoundingVectors();

const fixed: Obstacle[] = [
    block(door.x - opening - sideHalf, door.z, sideHalf, halfDepth, door.y - 4, wallTop),
    block(door.x + opening + sideHalf, door.z, sideHalf, halfDepth, door.y - 4, wallTop),
    // La voûte du tunnel (pour la caméra)
    block(door.x, door.z, 1.3, halfDepth, door.y + 4, wallTop),
    block(door.x - 1.6, door.z, 0.3, halfDepth, door.y + 3.4, wallTop),
    block(door.x + 1.6, door.z, 0.3, halfDepth, door.y + 3.4, wallTop),
    block(LEVER.INITIAL_POS.x, LEVER.INITIAL_POS.z, 0.4, 0.4, LEVER.INITIAL_POS.y, LEVER.INITIAL_POS.y + 1),
    block(
        (chestBounds.min.x + chestBounds.max.x) / 2, (chestBounds.min.z + chestBounds.max.z) / 2,
        (chestBounds.max.x - chestBounds.min.x) / 2, (chestBounds.max.z - chestBounds.min.z) / 2,
        chestBounds.min.y, chestBounds.max.y
    ),
];
const doorPanel = block(door.x, door.z, opening, DOOR.DOOR_THICKNESS / 2, door.y - 1, door.y + DOOR.CENTER_HEIGHT + DOOR.TUNNEL_RADIUS);

// Ajoute un obstacle du décor (bloc carré de demi-taille "half")
export function addObstacle(x: number, z: number, half: number, minY: number, maxY: number): void {
    fixed.push(block(x, z, half, half, minY, maxY));
}

// Ajoute un mur ou un meuble (bloc rectangulaire)
export function addBox(x: number, z: number, halfX: number, halfZ: number, minY: number, maxY: number): void {
    fixed.push(block(x, z, halfX, halfZ, minY, maxY));
}

// Les obstacles présents en ce moment : la porte fermée et le wagonnet en font partie
export function getObstacles(includeWagon = true): Obstacle[] {
    const list = fixed.slice();
    if (!isDoorOpen()) list.push(doorPanel);
    if (includeWagon) {
        const forward = wagonRoot.forward;
        const p = wagonRoot.position;
        list.push(block(p.x, p.z, 1, 1.6, p.y, p.y + 1.6, Math.atan2(forward.x, forward.z)));
    }
    return list;
}

// Coordonnées d'un point dans le repère de l'obstacle
function toLocal(o: Obstacle, x: number, z: number): [number, number] {
    const cos = Math.cos(o.yaw), sin = Math.sin(o.yaw);
    return [(x - o.x) * cos - (z - o.z) * sin, (x - o.x) * sin + (z - o.z) * cos];
}

// Repousse le plongeur (un cercle vu de dessus) hors des obstacles
export function pushOut(position: Vector3): void {
    const radius = PLAYER.DIAMETER / 2;
    for (const o of getObstacles()) {
        if (position.y + PLAYER.HEIGHT < o.minY + 0.1 || position.y > o.maxY - 0.1) continue;
        let [x, z] = toLocal(o, position.x, position.z);
        const nearX = Math.min(Math.max(x, -o.halfX), o.halfX);
        const nearZ = Math.min(Math.max(z, -o.halfZ), o.halfZ);
        const distance = Math.hypot(x - nearX, z - nearZ);
        if (distance >= radius) continue;

        if (distance > 0.0001) {
            x = nearX + (x - nearX) * radius / distance;
            z = nearZ + (z - nearZ) * radius / distance;
        }
        // Centre à l'intérieur du bloc : sortie par le côté le plus proche
        else if (o.halfX - Math.abs(x) < o.halfZ - Math.abs(z)) x = (x < 0 ? -1 : 1) * (o.halfX + radius);
        else z = (z < 0 ? -1 : 1) * (o.halfZ + radius);

        const cos = Math.cos(o.yaw), sin = Math.sin(o.yaw);
        position.x = o.x + x * cos + z * sin;
        position.z = o.z - x * sin + z * cos;
    }
}

// Un point (avec une marge) est-il dans un obstacle ? Sert à la caméra
export function isInside(point: Vector3, margin: number, obstacles: Obstacle[]): boolean {
    return obstacles.some(o => {
        if (point.y < o.minY - margin || point.y > o.maxY + margin) return false;
        const [x, z] = toLocal(o, point.x, point.z);
        return Math.abs(x) < o.halfX + margin && Math.abs(z) < o.halfZ + margin;
    });
}
