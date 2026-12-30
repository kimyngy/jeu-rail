import { Curve3, Path3D, Vector3 } from "@babylonjs/core";
import { TRACK, VILLAGE, WAGON } from "./config.ts";

/*
    Le trajet "Corail Express" : une seule source de vérité, partagée par
    les rails, le sol, le wagon et le personnage.
 */

// Les points de contrôle sont reliés par une courbe lisse (spline de Catmull-Rom)
export const trackPoints: Vector3[] = Curve3.CreateCatmullRomSpline(
    TRACK.CONTROL_POINTS, TRACK.SAMPLES_PER_SEGMENT, false
).getPoints();

const path = new Path3D(trackPoints);
export const trackLength = path.length();

// Distance, depuis le départ, de chaque point de la courbe
const distances = [0];
for (let i = 1; i < trackPoints.length; i++) {
    distances.push(distances[i - 1] + Vector3.Distance(trackPoints[i - 1], trackPoints[i]));
}
// Distance, depuis le départ, d'un point de passage numéroté
export const controlDistance = (index: number) => distances[index * TRACK.SAMPLES_PER_SEGMENT];
// Distance du point des rails le plus proche d'une position
export function getDistanceNear(position: Vector3): number {
    let best = 0;
    trackPoints.forEach((point, i) => {
        if (Vector3.DistanceSquared(point, position) < Vector3.DistanceSquared(trackPoints[best], position)) best = i;
    });
    return distances[best];
}
// Les passages à admirer, convertis en distances [début, fin]
export const scenicZones = WAGON.SCENIC_ZONES.map(zone =>
    zone.map(index => distances[index * TRACK.SAMPLES_PER_SEGMENT])
);

// Position et direction à une distance donnée (en unités) depuis le départ
const ratio = (distance: number) => Math.min(Math.max(distance / trackLength, 0), 1);
export const getTrackPoint   = (distance: number): Vector3 => path.getPointAt(ratio(distance)).clone();
// Au tout dernier point, Path3D renvoie une direction fausse : on la lit juste avant le bout
export const getTrackTangent = (distance: number): Vector3 => path.getTangentAt(ratio(Math.min(distance, trackLength - 0.1)), true).clone();

// Direction "vers la droite", toujours horizontale, au point d'indice i
export function getLateral(i: number): Vector3 {
    const before = trackPoints[Math.max(i - 1, 0)];
    const after  = trackPoints[Math.min(i + 1, trackPoints.length - 1)];
    return Vector3.Cross(Vector3.Up(), after.subtract(before)).normalize();
}

// Le segment i fait-il partie d'une passerelle suspendue ?
export const isDeck = (i: number): boolean => TRACK.DECK_ZONES.some(
    ([from, to]) => i >= from * TRACK.SAMPLES_PER_SEGMENT && i < to * TRACK.SAMPLES_PER_SEGMENT
);

// Position projetée sur le segment i, vue de dessus
function project(i: number, position: Vector3): { x: number; y: number; z: number; distance: number } {
    const a  = trackPoints[i];
    const b  = trackPoints[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = dx * dx + dz * dz;
    const t = length === 0 ? 0 : Math.min(Math.max(((position.x - a.x) * dx + (position.z - a.z) * dz) / length, 0), 1);
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    return { x, y: a.y + (b.y - a.y) * t, z, distance: Math.hypot(position.x - x, position.z - z) };
}

// Garde une position sur le sol praticable : elle est ramenée à moins de
// WALK_HALF_WIDTH du rail le plus proche, et posée à la hauteur du sol.
// La hauteur actuelle départage les niveaux superposés des spirales.
export function constrainToGround(position: Vector3): void {
    // Au niveau du village, ses zones s'ajoutent au couloir des rails
    let villageX = position.x, villageZ = position.z, villageGap = Infinity;
    if (Math.abs(position.y - 1) < 2) {
        for (const [minX, maxX, minZ, maxZ] of VILLAGE.WALK) {
            const x = Math.min(Math.max(position.x, minX), maxX);
            const z = Math.min(Math.max(position.z, minZ), maxZ);
            const gap = Math.hypot(position.x - x, position.z - z);
            if (gap < villageGap) [villageX, villageZ, villageGap] = [x, z, gap];
        }
        if (villageGap === 0) {
            position.y = 1;
            return;
        }
    }
    let bestScore = Infinity;
    let best = project(0, position);
    for (let i = 0; i < trackPoints.length - 1; i++) {
        const candidate = project(i, position);
        const height = (position.y - candidate.y) * 3;
        const score  = candidate.distance * candidate.distance + height * height;
        if (score < bestScore) {
            bestScore = score;
            best = candidate;
        }
    }
    const outside = best.distance - TRACK.WALK_HALF_WIDTH;
    // Hors des deux : on revient vers la zone la plus proche
    if (outside > villageGap) {
        position.set(villageX, 1, villageZ);
        return;
    }
    if (outside > 0) {
        const scale = TRACK.WALK_HALF_WIDTH / best.distance;
        position.x = best.x + (position.x - best.x) * scale;
        position.z = best.z + (position.z - best.z) * scale;
    }
    position.y = best.y;
}

// Un point est-il dans le sol (banc de sable ou passerelle) ? Sert à la caméra
export function isInGround(point: Vector3): boolean {
    for (let i = 0; i < trackPoints.length - 1; i++) {
        const surface = project(i, point);
        if (surface.distance > TRACK.GROUND_HALF_WIDTH || point.y > surface.y + 0.4) continue;
        if (!isDeck(i) || point.y > surface.y - TRACK.DECK_THICKNESS - 0.3) return true;
    }
    return false;
}
