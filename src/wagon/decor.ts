import { InstancedMesh, Mesh, Vector3 } from "@babylonjs/core";
import { DOOR, LEVER, SEA } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { getTrackPoint, getTrackTangent, trackLength } from "./track.ts";
import { addObstacle } from "./collision.ts";
import { branchCoral, brainCoral, crystal, rock, seaweed, starfish, tubeCoral } from "./models.ts";
import { randomSequence } from "./paint.ts";
import { zoneAt, type ZoneId } from "./zones.ts";
import { addPhotoSubject } from "./photo.ts";

/*
    Le petit décor posé le long des rails : chaque monde a ses propres formes et couleurs.
 */

const random = randomSequence(2024);
const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];

interface Model { mesh: Mesh; radius: number; height: number; }
const solid = (mesh: Mesh, radius: number, height: number): Model => ({ mesh, radius, height });
const branches = (colors: string[]) => colors.map(c => solid(branchCoral(c), 0.55, 1.8));
const tubes    = (colors: string[]) => colors.map(c => solid(tubeCoral(c), 0.45, 1.3));
const brains   = (colors: string[]) => colors.map(c => solid(brainCoral(c), 0.55, 0.85));
const rocks    = (colors: string[]) => colors.map(c => solid(rock(c), 0.85, 0.9));
const crystals = (colors: string[]) => colors.map(c => solid(crystal(c), 0.45, 1.5));

// Par monde : les éléments solides, les plantes du bord, et l'espace entre deux éléments
interface World { solids: Model[]; edges: Mesh[]; gap: number; }
const stars = (colors: string[]) => colors.map(starfish);
const weeds = (colors: string[]) => colors.map(seaweed);
const worlds: Record<ZoneId, World> = {
    plage  : { solids: [], edges: stars(["#ff7a3c", "#ffd21f"]), gap: 6 },
    foret  : { solids: brains(["#2e9e5b", "#8fd14f"]), edges: weeds(["#2fbf71", "#5fd35f", "#1f9a6a"]), gap: 7 },
    village: { solids: [...tubes(["#ff9d3c", "#ffd21f"]), ...rocks(["#c9a27a"])], edges: stars(["#ff5d3c", "#ff6ab5"]), gap: 11 },
    grotte : { solids: [...crystals(["#b56bff", "#46e6ff", "#ff6ad5"]), ...rocks(["#3d2f63"])], edges: crystals(["#b56bff", "#46e6ff"]).map(m => m.mesh), gap: 5 },
    volcan : { solids: [...rocks(["#8a2f25", "#3b2530"]), ...crystals(["#ff7a1f"])], edges: rocks(["#5a2a2a"]).map(m => m.mesh), gap: 6 },
    lagon  : { solids: [...branches(["#ff6f91", "#ff9d5c", "#b48bff"]), ...brains(["#ffd06a", "#62d6c0"])], edges: weeds(["#2fbf9a", "#5fd3a0"]), gap: 6 },
};

const sways: { mesh: InstancedMesh; phase: number }[] = [];
let count = 0;

function instance(model: Mesh, position: Vector3, scale: number): InstancedMesh {
    const copy = model.createInstance(`decor.${count++}`);
    copy.position.copyFrom(position);
    copy.scaling.setAll(scale);
    copy.rotation.y = random() * Math.PI * 2;
    copy.isPickable = false;
    // Les étoiles de mer font partie de la liste des photos
    if (model.name.startsWith("model.starfish")) addPhotoSubject({ id: "etoile", radius: 0.55 * scale, range: 20, position: () => copy.position.add(new Vector3(0, 0.15, 0)) });
    return copy;
}

// Position au bord des rails, ou null si la place est réservée (porte, levier)
function beside(distance: number, offset: number): Vector3 | null {
    const right = Vector3.Cross(Vector3.Up(), getTrackTangent(distance)).normalize();
    const position = getTrackPoint(distance).add(right.scale(offset));
    if (Math.abs(position.z - DOOR.INITIAL_POS.z) < 7 && Math.abs(position.x - DOOR.INITIAL_POS.x) < 12) return null;
    if (Vector3.Distance(position, LEVER.INITIAL_POS) < 4) return null;
    position.y -= 0.08;
    return position;
}

// Éléments solides : en retrait des rails, des deux côtés
for (let distance = 24; distance < trackLength - 6;) {
    const world = worlds[zoneAt(distance).id];
    for (const side of [-1, 1]) {
        if (world.solids.length === 0 || random() < 0.25) continue;
        const position = beside(distance + random() * 2, side * (3.4 + random() * 2.2));
        if (!position || position.y > SEA.LEVEL - 3) continue; // Assez d'eau au-dessus
        const model = pick(world.solids);
        const scale = 0.75 + random() * 0.45;
        instance(model.mesh, position, scale);
        addObstacle(position.x, position.z, model.radius * scale * 0.8, position.y, position.y + model.height * scale);
    }
    distance += world.gap * 0.7;
}
// Bord du banc de sable, hors d'atteinte
for (let distance = 14; distance < trackLength - 2; distance += 2.1) {
    const zone = zoneAt(distance).id;
    for (const side of [-1, 1]) {
        const position = beside(distance + random(), side * (6.55 + random() * 0.35));
        if (!position) continue;
        if (zone === "foret") {
            if (position.y < SEA.LEVEL - 4.5) sways.push({ mesh: instance(pick(worlds.foret.edges), position, 0.9 + random() * 0.8), phase: random() * 6 });
        }
        else if (random() < 0.65) instance(pick(worlds[zone].edges), position, 0.7 + random() * 0.6);
    }
}

// Les algues se balancent avec le courant
let time = 0;
hooksRenderLoop.set("decor.sway", (dt: number) => {
    time += dt;
    for (const { mesh, phase } of sways) {
        mesh.rotation.z = Math.sin(time * 1.3 + phase) * 0.13;
        mesh.rotation.x = Math.cos(time * 0.9 + phase) * 0.08;
    }
});
