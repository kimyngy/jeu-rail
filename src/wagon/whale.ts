import { Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { DOOR, SEA, WHALE } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { paint } from "./paint.ts";
import { addPhotoSubject } from "./photo.ts";
import { createBubbles } from "./particles.ts";
import { getTrackPoint, getTrackTangent, trackLength } from "./track.ts";
import { ride } from "./wagon_state.ts";

/*
    La grande baleine joyeuse, qui nage lentement au loin, derrière la paroi.
    Ses couleurs ignorent le brouillard : on la distingue de loin.
 */

const whaleRoot = new TransformNode("whale.root", scene);
const body = new TransformNode("whale.body", scene);
body.parent = whaleRoot;

function material(hex: string, glow: number): StandardMaterial {
    const result = paint(hex, glow).clone(`whale.${hex}`);
    result.fogEnabled = false;
    return result;
}
const blue  = material("#2f79c9", 0.35);
const belly = material("#bfe6ff", 0.35);
const white = material("#ffffff", 0.7);
const dark  = material("#0c1830", 0.05);
const pink  = material("#ff86a8", 0.5);

function shape(mesh: Mesh, color: StandardMaterial, parent: TransformNode, x: number, y: number, z: number): Mesh {
    mesh.material = color;
    mesh.parent   = parent;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    return mesh;
}
const ellipsoid = (color: StandardMaterial, parent: TransformNode, w: number, h: number, l: number, x: number, y: number, z: number) => {
    const mesh = shape(MeshBuilder.CreateSphere("whale.part", { diameter: 1, segments: 24 }, scene), color, parent, x, y, z);
    mesh.scaling.set(w, h, l);
    return mesh;
};

// Corps (tête vers +Z) et ventre clair
ellipsoid(blue, body, 9, 8, 20, 0, 0, 0);
ellipsoid(belly, body, 8.4, 5, 17, 0, -1.8, 0.8);
// Queue : elle pivote pour battre
const tail = new TransformNode("whale.tail", scene);
tail.parent = body;
tail.position.z = -8;
ellipsoid(blue, tail, 3.6, 3, 9, 0, 0.3, -3);
for (const side of [-1, 1]) {
    const fluke = ellipsoid(blue, tail, 5.5, 0.6, 2.6, side * 2.4, 0.4, -7.6);
    fluke.rotation.y = side * 0.4;
    const fin = ellipsoid(blue, body, 6, 0.6, 2.6, side * 5.2, -2, 2);
    fin.rotation.z = -side * 0.45;
    // Visage : grands yeux, joues roses, sourire
    ellipsoid(white, body, 1, 1.7, 1.7, side * 3.75, 0.9, 6);
    ellipsoid(dark, body, 0.6, 0.9, 0.9, side * 4.15, 0.85, 6.2);
    ellipsoid(white, body, 0.2, 0.3, 0.3, side * 4.45, 1.1, 6.4);
    ellipsoid(pink, body, 0.5, 0.8, 1.4, side * 3.9, -0.6, 5.2);
    const smile = [0, 1, 2, 3, 4, 5, 6].map(i => {
        const t = i / 6;
        return new Vector3(side * (4.35 - t * t * 1.9), -1.1 - Math.sin(t * Math.PI) * 0.8, 4.2 + t * 4.6);
    });
    shape(MeshBuilder.CreateTube("whale.smile", { path: smile, radius: 0.18, tessellation: 8, cap: Mesh.CAP_ALL }, scene), dark, body, 0, 0, 0);
}
// Le jet de bulles sur le dos
const blowhole = new Mesh("whale.blowhole", scene);
blowhole.parent = body;
blowhole.position.set(0, 4, 4);
const spout = createBubbles("whale.spout", blowhole, { rate: 30, size: 0.7, life: 0.8, speed: 1.6, spread: 0.6 });
spout.start();

// Son baleineau : une copie en petit, qui nage à ses côtés
const calf = whaleRoot.instantiateHierarchy(null)!;
calf.name = "whale.calf";
calf.parent = whaleRoot;
calf.position.set(-11, -2.5, -5);
calf.scaling.setAll(0.34);

addPhotoSubject({ id: "baleine", radius: 8, range: 90, position: () => whaleRoot.position, visible: () => whaleRoot.isEnabled() });

// Elle décrit lentement une grande ellipse
// À la rencontre, la mère et son petit se placent devant, à droite de la grande baleine
const ahead   = getTrackTangent(trackLength).multiplyByFloats(1, 0, 1).normalize();
const right   = new Vector3(ahead.z, 0, -ahead.x);
const meeting = getTrackPoint(trackLength).add(ahead.scale(46)).add(right.scale(22)).add(new Vector3(0, 9, 0));
const profile = Math.atan2(-right.x, -right.z); // De profil, tournées vers le centre
let approach = 0;
let time = 0;
hooksRenderLoop.set("whale.swim", (dt: number) => {
    time += dt;
    const angle = time * (Math.PI * 2 / WHALE.PERIOD);
    whaleRoot.position.set(
        WHALE.CENTER.x + Math.cos(angle) * WHALE.RADIUS_X,
        WHALE.CENTER.y + Math.sin(time * 0.4) * 0.5,
        WHALE.CENTER.z + Math.sin(angle) * WHALE.RADIUS_Z
    );
    whaleRoot.rotation.y = Math.atan2(-Math.sin(angle) * WHALE.RADIUS_X, Math.cos(angle) * WHALE.RADIUS_Z);
    tail.rotation.x = Math.sin(time * 1.6) * 0.16;

    // En fin de trajet, elle quitte sa ronde et vient se placer le long de la voie, de profil
    if (ride.distance > trackLength - 60) approach = Math.min(approach + dt / 7, 1);
    if (approach > 0) {
        const t = approach * approach * (3 - 2 * approach);
        Vector3.LerpToRef(whaleRoot.position, meeting.add(new Vector3(0, Math.sin(time * 0.6) * 0.5, 0)), t, whaleRoot.position);
        const turn = Math.atan2(Math.sin(profile - whaleRoot.rotation.y), Math.cos(profile - whaleRoot.rotation.y));
        whaleRoot.rotation.y += turn * t;
    }

    // Invisible tant qu'on n'a pas franchi la paroi
    const camera = scene.activeCamera;
    const visible = !!camera && camera.globalPosition.z > DOOR.INITIAL_POS.z - 2 && camera.globalPosition.y < SEA.LEVEL;
    if (whaleRoot.isEnabled() !== visible) {
        whaleRoot.setEnabled(visible);
        if (visible) spout.start();
        else spout.stop();
    }
});
