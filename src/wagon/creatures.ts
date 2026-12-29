import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { playerRoot } from "./player.ts";
import { scene } from "./base.ts";
import { SEA } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { zoneById, type ZoneId } from "./zones.ts";
import { getTrackPoint, getTrackTangent } from "./track.ts";
import { paint, randomSequence } from "./paint.ts";
import { addPhotoSubject } from "./photo.ts";

/*
    Les habitants : bancs de poissons et méduses (le reste du décor vivant).
 */

const random = randomSequence(99);

// Un point à côté des rails, à la hauteur voulue
function spot(distance: number, offset: number, height: number): Vector3 {
    const right = Vector3.Cross(Vector3.Up(), getTrackTangent(distance)).normalize();
    return getTrackPoint(distance).add(right.scale(offset)).add(new Vector3(0, height, 0));
}
function part(mesh: Mesh, hex: string, glow: number): Mesh {
    mesh.material = paint(hex, glow);
    return mesh;
}

/* MODÈLE DE POISSON (tête vers +Z) */
function fishModel(hex: string): Mesh {
    const body = part(MeshBuilder.CreateSphere("body", { diameter: 0.6, segments: 8 }, scene), hex, 0.45);
    body.scaling.set(0.45, 0.8, 1.3);
    const tail = part(MeshBuilder.CreateCylinder("tail", { height: 0.3, diameterBottom: 0.4, diameterTop: 0, tessellation: 4 }, scene), hex, 0.45);
    tail.rotation.x = Math.PI / 2;
    tail.scaling.x  = 0.2;
    tail.position.z = -0.48;
    const eyes = [-0.13, 0.13].map(x => {
        const eye = part(MeshBuilder.CreateSphere("eye", { diameter: 0.09, segments: 6 }, scene), "#10141c", 0);
        eye.position.set(x, 0.07, 0.24);
        return eye;
    });
    // Une seule mesh, qui garde ses deux couleurs
    const fish = Mesh.MergeMeshes([body, tail, ...eyes], true, true, undefined, false, true)!;
    fish.isVisible  = false;
    fish.isPickable = false;
    return fish;
}
const fishModels = ["#ffb000", "#ff4f8b", "#38e0ff", "#b6ff2b"].map(fishModel);

/* BANCS : chaque poisson tourne autour du centre de son banc */
const swimmers: { mesh: TransformNode; center: Vector3; radius: number; speed: number; phase: number; lift: number; fear: number }[] = [];
const schools: [ZoneId, number, number, number, number][] = [ // monde, position, côté, hauteur, couleur
    ["foret", 0.55, -6, 3.5, 3], ["foret", 0.85, 6, 3.5, 3], ["village", 0.3, -5, 4, 0], ["village", 0.75, 6, 4.5, 2],
    ["volcan", 0.4, -6, 3.5, 0], ["volcan", 0.6, 5, 4, 0], ["volcan", 0.85, -5, 4, 1], ["lagon", 0.2, -7, 6, 1], ["lagon", 0.45, 6, 5, 2], ["lagon", 0.7, -6, 7, 0], ["lagon", 0.88, 5, 4.5, 3],
];
const along = (id: ZoneId, part: number) => zoneById(id).start + (zoneById(id).end - zoneById(id).start) * part;
schools.forEach(([id, position, offset, height, color], school) => {
    const center = spot(along(id, position), offset, height);
    center.y = Math.min(center.y, SEA.LEVEL - 2.5);
    const speed  = (school % 2 ? 1 : -1) * (0.35 + random() * 0.25);
    for (let i = 0; i < 9; i++) {
        const fish = fishModels[color].createInstance(`fish.${school}.${i}`);
        fish.scaling.setAll(0.7 + random() * 0.4);
        fish.isPickable = false;
        if (id === "lagon") addPhotoSubject({ id: "poisson", radius: 0.5, range: 25, position: () => fish.position });
        swimmers.push({ mesh: fish, center, speed, radius: 1.6 + random() * 1.6, phase: i * 0.45 + random() * 0.3, lift: random() * 1.6 - 0.8, fear: 0 });
    }
});

/* MÉDUSES : un dôme translucide et ses filaments, qui montent et descendent */
function jellyModel(hex: string): Mesh {
    const dome = MeshBuilder.CreateSphere("dome", { diameter: 1, segments: 12, slice: 0.5, sideOrientation: Mesh.DOUBLESIDE }, scene);
    const tentacles = Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 7) * Math.PI * 2;
        const path = Array.from({ length: 7 }, (_, k) => new Vector3(
            Math.cos(angle) * 0.3 + Math.sin(k * 1.4 + i) * 0.06, -k * 0.17, Math.sin(angle) * 0.3
        ));
        return MeshBuilder.CreateTube("tentacle", { path, radius: 0.025, tessellation: 5, sideOrientation: Mesh.DOUBLESIDE }, scene);
    });
    const jelly = Mesh.MergeMeshes([dome, ...tentacles], true, true)!;
    const material = paint(hex, 0.75).clone(`jelly.${hex}`);
    material.alpha = 0.7;
    jelly.material   = material;
    jelly.alphaIndex = 1; // Ordre de dessin par rapport à la mer (sea.ts)
    jelly.isVisible  = false;
    jelly.isPickable = false;
    return jelly;
}
const jellyModels = ["#ff8ad8", "#8ad8ff", "#c9a0ff"].map(jellyModel);
const floaters: { mesh: Mesh; material: StandardMaterial; color: Color3; y: number; phase: number; glow: number }[] = [];
// Beaucoup de méduses dans la grotte, quelques-unes dans la forêt et le sanctuaire
const jellySpots: [ZoneId, number][] = [
    ...[0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8].map(p => ["grotte", p] as [ZoneId, number]),
    ["foret", 0.7], ["lagon", 0.5],
];
jellySpots.forEach(([id, position], i) => {
    const distance = along(id, position);
    for (let k = 0; k < (id === "grotte" ? 4 : 2); k++) {
        // Chaque méduse a son propre matériau : elle peut s'illuminer seule
        const model = jellyModels[(i + k) % jellyModels.length];
        const jelly = model.clone(`jelly.${i}.${k}`);
        const material = (model.material as StandardMaterial).clone(`jellyGlow.${i}.${k}`);
        jelly.material   = material;
        jelly.alphaIndex = 1;
        jelly.isVisible  = true;
        jelly.position.copyFrom(spot(distance + k * 2, (i + k) % 2 ? 4 + k * 1.5 : -4 - k * 1.5, 4.5 + random() * 2));
        jelly.position.y = Math.min(jelly.position.y, SEA.LEVEL - 2.5);
        jelly.scaling.setAll(0.8 + random() * 0.8);
        jelly.isPickable = false;
        if (id === "grotte") addPhotoSubject({ id: "meduse", radius: 0.9, range: 25, position: () => jelly.position });
        floaters.push({ mesh: jelly, material, color: material.emissiveColor.clone(), y: jelly.position.y, phase: random() * 6, glow: 0 });
    }
});

/* ANIMATION */
let time = 0;
hooksRenderLoop.set("creatures.swim", (dt: number) => {
    time += dt;
    for (const s of swimmers) {
        // Le banc s'écarte quand le plongeur approche, puis revient
        const near = Vector3.Distance(playerRoot.position, s.center) < 11 ? 1 : 0;
        s.fear += (near - s.fear) * Math.min(dt * (near ? 4 : 0.8), 1);
        s.phase += dt * s.fear * s.speed * 4;
        const angle  = time * s.speed + s.phase;
        const radius = s.radius * (1 + s.fear * 2);
        s.mesh.position.set(
            s.center.x + Math.cos(angle) * radius,
            Math.min(s.center.y + s.lift + s.fear * 1.2 + Math.sin(angle * 3) * 0.15, SEA.LEVEL - 0.8),
            s.center.z + Math.sin(angle) * radius
        );
        // La tête dans le sens de la nage
        s.mesh.rotation.y = Math.atan2(-Math.sin(angle) * s.speed, Math.cos(angle) * s.speed);
    }
    for (const f of floaters) {
        f.mesh.position.y = f.y + Math.sin(time * 0.7 + f.phase) * 0.6;
        f.mesh.scaling.y  = f.mesh.scaling.x * (1 + Math.sin(time * 2.2 + f.phase) * 0.12);
        // La méduse s'illumine à l'approche du plongeur
        const near = Vector3.Distance(playerRoot.position, f.mesh.position) < 10 ? 1 : 0;
        f.glow += (near - f.glow) * Math.min(dt * 2.5, 1);
        Color3.LerpToRef(f.color, Color3.White(), f.glow * 0.75, f.material.emissiveColor);
        f.material.alpha = 0.7 + f.glow * 0.3;
    }
});
