import { Color3, Color4, Curve3, DynamicTexture, Mesh, MeshBuilder, ParticleSystem, PointLight, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { addBox } from "./collision.ts";
import { paint, randomSequence } from "./paint.ts";
import { sign } from "./signs.ts";
import { blobShadow } from "./shadow.ts";
import { arc, blob, cord, softBox, softRoof } from "./toon.ts";

// Essai de style "dessin animé" : seuls les objets de la place l'utilisent
const onSquare = (x: number, z: number) => Math.hypot(x + 22, z + 4) < 17;

/*
    Le village de départ : des rues pavées, une place avec sa fontaine, des
    commerces, des maisons, une plage et des habitants, entre l'hôtel et le Corail Express.
 */

const GROUND = 0.94; // Hauteur du sol du village
const random = randomSequence(5);
const batches = new Map<string, Mesh[]>(); // Les objets fixes sont fusionnés par couleur

// Le village est écarté autour de l'entrée du quai : les distances grandissent, pas les objets
const SPREAD = 1.55;
const sx = (x: number) => -5 + (x + 5) * SPREAD;
const sz = (z: number) => -1 + (z + 1) * SPREAD;
// Un ensemble de plusieurs pièces se déplace d'un bloc, avec son point d'ancrage
let ox = 0, oz = 0;
const moveWith = (x: number, z: number) => { ox = sx(x) - x; oz = sz(z) - z; };
const stay = () => { ox = 0; oz = 0; };
const box = (x: number, z: number, halfX: number, halfZ: number, minY: number, maxY: number) =>
    addBox(x + ox, z + oz, halfX, halfZ, minY, maxY);

// Range une pièce fixe, placée dans le monde
function add(mesh: Mesh, hex: string, x: number, y: number, z: number, yaw = 0, glow = 0.3): Mesh {
    mesh.material = paint(hex, glow);
    mesh.position.set(x + ox, y, z + oz);
    mesh.rotation.y = yaw;
    const key = mesh.material.name;
    batches.set(key, [...(batches.get(key) ?? []), mesh]);
    return mesh;
}
const cube = (w: number, h: number, d: number) => MeshBuilder.CreateBox("village.box", { width: w, height: h, depth: d }, scene);
const tube = (h: number, bottom: number, top = bottom, tessellation = 14) =>
    MeshBuilder.CreateCylinder("village.cylinder", { height: h, diameterBottom: bottom, diameterTop: top, tessellation }, scene);
const ball = (d: number) => MeshBuilder.CreateSphere("village.sphere", { diameter: d, segments: 8 }, scene);

// Un repère posé au sol et tourné : +z est le devant de l'objet
function frame(x: number, z: number, yaw: number) {
    x = sx(x);
    z = sz(z);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const at = (lx: number, lz: number): [number, number] => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    const put = (mesh: Mesh, hex: string, lx: number, y: number, lz: number, glow = 0.3) => {
        const [wx, wz] = at(lx, lz);
        return add(mesh, hex, wx, GROUND + y, wz, yaw, glow);
    };
    // Obstacle : les demi-tailles sont échangées si l'objet est tourné d'un quart de tour
    const solid = (lx: number, lz: number, w: number, d: number, height: number) => {
        const [wx, wz] = at(lx, lz);
        const turned = Math.abs(sin) > 0.7;
        addBox(wx, wz, (turned ? d : w) / 2, (turned ? w : d) / 2, GROUND, GROUND + height);
    };
    return { at, put, solid };
}

/* LES MAISONS ET COMMERCES */
interface House { x: number; z: number; yaw: number; width: number; depth: number; height: number; wall: string; roof: string; name?: string; awning?: string; }

function house({ x, z, yaw, width, depth, height, wall, roof, name, awning }: House): void {
    const { at, put, solid } = frame(x, z, yaw);
    put(cube(width, height, depth), wall, 0, height / 2, 0);
    put(cube(width + 0.2, 0.5, depth + 0.2), "#8d8598", 0, 0.25, 0, 0.2); // Soubassement
    solid(0, 0, width, depth, height);
    // Toit à deux pentes, avec ses pignons
    const w = width / 2 + 0.4, d = depth / 2 + 0.5, top = height + depth * 0.32;
    const point = (lx: number, y: number, lz: number) => { const [wx, wz] = at(lx, lz); return new Vector3(wx, GROUND + y, wz); };
    for (const side of [-1, 1]) {
        const slope = MeshBuilder.CreateRibbon("village.roof", {
            pathArray: [[point(-w, height, side * d), point(w, height, side * d)], [point(-w, top, 0), point(w, top, 0)]],
            sideOrientation: Mesh.DOUBLESIDE,
        }, scene);
        add(slope, roof, 0, 0, 0);
        const gable = MeshBuilder.CreateRibbon("village.gable", {
            pathArray: [
                [point(side * width / 2, height, -depth / 2), point(side * width / 2, height, depth / 2)],
                [point(side * width / 2, top - 0.15, 0), point(side * width / 2, top - 0.15, 0.01)],
            ],
            sideOrientation: Mesh.DOUBLESIDE,
        }, scene);
        add(gable, wall, 0, 0, 0);
    }
    put(cube(0.5, 1, 0.5), "#8d8598", width / 4, top - 0.2, -depth / 5); // Cheminée
    // Porte et fenêtres à volets
    const face = depth / 2;
    put(cube(1.1, 2.1, 0.12), "#5a3418", 0, 1.05, face + 0.04);
    put(ball(0.12), "#ffd21f", 0.35, 1.05, face + 0.14, 0.6);
    put(cube(1.5, 0.12, 0.5), "#8d8598", 0, 0.06, face + 0.3); // Marche
    const window = (lx: number, y: number) => {
        put(cube(1.05, 1.05, 0.1), "#ffffff", lx, y, face + 0.02);
        put(cube(0.85, 0.85, 0.1), "#ffd98a", lx, y, face + 0.05, 0.8);
        put(cube(0.08, 0.85, 0.1), "#ffffff", lx, y, face + 0.08);
        for (const side of [-1, 1]) put(cube(0.3, 1.05, 0.08), "#2f9fb5", lx + side * 0.7, y, face + 0.05);
        put(cube(1.1, 0.18, 0.3), "#8a5a3a", lx, y - 0.66, face + 0.14); // Jardinière
        for (let i = -2; i <= 2; i++) put(ball(0.18), i % 2 ? "#ff4f8b" : "#ffd21f", lx + i * 0.2, y - 0.5, face + 0.18, 0.5);
    };
    for (const side of [-1, 1]) {
        window(side * (width / 2 - 1.1), 1.6);
        if (height > 4) window(side * (width / 2 - 1.1), 3.7);
    }
    if (height > 4) window(0, 3.7);
    if (awning) {
        // Store rayé au-dessus de la devanture
        const stripes = Math.round((width - 0.4) / 0.5);
        for (let i = 0; i < stripes; i++) {
            const stripe = put(cube((width - 0.4) / stripes, 0.08, 1.2), i % 2 ? "#ffffff" : awning, (i + 0.5) * (width - 0.4) / stripes - (width - 0.4) / 2, 2.5, face + 0.6);
            stripe.rotation.x = 0.28;
        }
    }
    if (name) {
        const [sx, sz] = at(0, face + 0.12);
        sign(name, Math.min(width - 1, 3.6), new Vector3(sx, GROUND + (awning ? 3.2 : height - 0.5), sz), yaw + Math.PI);
    }
}

function toonHouse({ x, z, yaw, width, depth, height, wall, roof, name, awning }: House): void {
    const { at, put: place, solid } = frame(x, z, yaw);
    const put = (mesh: Mesh, hex: string, lx: number, y: number, lz: number, glow = -1) => place(mesh, hex, lx, y, lz, glow);
    put(softBox(width, height + 0.3, depth, 0.7, 0.1), wall, 0, height / 2, 0);
    put(softBox(width + 0.6, 0.6, depth + 0.6, 0.3), "#b8a6c9", 0, 0.2, 0);
    solid(0, 0, width, depth, height);
    const { tiles, trim, gables } = softRoof(width, depth, height, depth * 0.45);
    tiles.forEach(m => put(m, roof, 0, 0, 0));
    trim.forEach(m => put(m, "#fff3e0", 0, 0, 0));
    gables.forEach(m => put(m, wall, 0, 0, 0));
    const chimney = put(softBox(0.6, 1.4, 0.6, 0.2), "#b8a6c9", width / 4, height + depth * 0.36, -depth / 5);
    chimney.rotation.z = -0.12;
    put(softBox(0.85, 0.25, 0.85, 0.12), "#fff3e0", width / 4 + 0.08, height + depth * 0.36 + 0.75, -depth / 5);
    const face = depth / 2 + 0.12;
    // Porte en arche
    put(softBox(1.3, 1.6, 0.25, 0.1), "#8a5a3a", 0, 0.8, face);
    const top = put(MeshBuilder.CreateCylinder("village.arch", { diameter: 1.3, height: 0.24, tessellation: 40 }, scene), "#8a5a3a", 0, 1.6, face);
    top.rotation.x = Math.PI / 2;
    put(cord([new Vector3(0.72, 0, 0), ...arc(0.72, 1.6, 0), new Vector3(-0.72, 0, 0)], 0.13), "#fff3e0", 0, 0, face + 0.1);
    put(ball(0.18), "#ffd21f", 0.38, 1.05, face + 0.2);
    // Fenêtres rondes, avec leur jardinière
    for (const side of [-1, 1]) {
        const lx = side * (width / 2 - 1.3);
        const glass = put(MeshBuilder.CreateCylinder("village.pane", { diameter: 1.2, height: 0.2, tessellation: 40 }, scene), "#ffe3a0", lx, 1.7, face - 0.02, 0.5);
        glass.rotation.x = Math.PI / 2;
        put(cord(arc(0.64, 0, 0, 0, Math.PI * 2), 0.13), "#fff3e0", lx, 1.7, face + 0.08);
        put(softBox(0.09, 1.2, 0.09, 0.04), "#fff3e0", lx, 1.7, face + 0.1);
        put(softBox(1.5, 0.35, 0.45, 0.17), "#c07a50", lx, 0.9, face + 0.15);
        for (let i = -2; i <= 2; i++) put(blob(0.3, i), i % 2 ? "#ff8fb3" : "#ffe066", lx + i * 0.25, 1.13, face + 0.2);
    }
    if (awning) {
        // Store en festons
        const count = Math.floor((width - 0.6) / 0.6);
        for (let i = 0; i < count; i++) {
            const lx = (i - (count - 1) / 2) * 0.6, hex = i % 2 ? "#fff3e0" : awning;
            put(cord([new Vector3(0, 2.85, 0), new Vector3(0, 2.72, 0.5), new Vector3(0, 2.45, 0.95)], 0.3), hex, lx, 0, face);
            put(ball(0.6), hex, lx, 2.45, face + 0.95);
        }
    }
    if (name) {
        const [sx, sz] = at(0, face + 0.45);
        sign(name, 3.4, new Vector3(sx, GROUND + 3.45, sz), yaw + Math.PI);
    }
}

/* PETIT MOBILIER */
function lampPost(x: number, z: number): void {
    shadowAt(x, z, 1);
    const square = onSquare(x, z);
    x = sx(x);
    z = sz(z);
    if (square) {
        const path = [[0, 0], [0.05, 1.4], [0, 2.6], [0.15, 3.15], [0.5, 3.35], [0.75, 3.15]].map(([px, py]) => new Vector3(px, py, 0));
        add(cord(path, i => 0.13 - i * 0.014), "#5a5f86", x, GROUND, z, 0, -1);
        add(softBox(0.55, 0.3, 0.55, 0.15), "#5a5f86", x + 0.75, GROUND + 3.08, z, 0, -1);
        add(ball(0.45), "#fff2a8", x + 0.75, GROUND + 2.82, z, 0, 0.95);
        addBox(x, z, 0.12, 0.12, GROUND, GROUND + 3);
        return;
    }
    add(tube(3, 0.14), "#33415c", x, GROUND + 1.5, z);
    add(tube(0.3, 0.45, 0.2), "#33415c", x, GROUND + 3.3, z);
    add(ball(0.35), "#fff2a8", x, GROUND + 3.05, z, 0, 0.95);
    addBox(x, z, 0.1, 0.1, GROUND, GROUND + 3);
}
function bench(x: number, z: number, yaw: number): void {
    const { put, solid } = frame(x, z, yaw);
    if (onSquare(x, z)) {
        put(softBox(1.9, 0.22, 0.65, 0.11), "#c58a58", 0, 0.5, 0, -1);
        put(softBox(1.9, 0.5, 0.2, 0.1), "#c58a58", 0, 0.98, -0.28, -1).rotation.x = -0.18;
        for (const side of [-0.75, 0.75]) put(softBox(0.22, 0.55, 0.6, 0.11), "#5a5f86", side, 0.25, 0, -1);
        solid(0, 0, 1.8, 0.6, 1);
        return;
    }
    put(cube(1.8, 0.1, 0.55), "#9b5a32", 0, 0.5, 0, 0.25);
    put(cube(1.8, 0.45, 0.08), "#9b5a32", 0, 0.9, -0.25, 0.25);
    for (const side of [-0.8, 0.8]) put(cube(0.1, 0.5, 0.5), "#33415c", side, 0.25, 0);
    solid(0, 0, 1.8, 0.6, 1);
}
function tree(x: number, z: number, size = 1): void {
    shadowAt(x, z, 2.8 * size);
    const square = onSquare(x, z);
    x = sx(x);
    z = sz(z);
    if (square) {
        const lean = (random() - 0.5) * 0.7;
        const path = Array.from({ length: 7 }, (_, i) => new Vector3(Math.sin(i / 6 * Math.PI) * lean, i / 6 * 2.1 * size, 0));
        add(cord(path, i => (0.3 - i * 0.03 + (i === 0 ? 0.12 : 0)) * size), "#a9744c", x, GROUND, z, 0, -1);
        [[0, 2.75, 0, 2.1], [0.75, 2.25, 0.25, 1.35], [-0.7, 2.35, -0.3, 1.4], [0.1, 3.55, 0.1, 1.2]].forEach(([dx, dy, dz, d], i) =>
            add(blob(d * size, x + i * 2), i % 2 ? "#7cc46a" : "#5cab62", x + dx * size, GROUND + dy * size, z + dz * size, 0, -1));
        addBox(x, z, 0.25, 0.25, GROUND, GROUND + 2);
        return;
    }
    add(tube(1.8 * size, 0.35 * size, 0.22 * size), "#9b6a3c", x, GROUND + 0.9 * size, z);
    [[0, 2.4, 0, 1.8], [0.55, 2.0, 0.2, 1.2], [-0.5, 2.1, -0.25, 1.25]].forEach(([dx, dy, dz, d], i) =>
        add(ball(d * size), i % 2 ? "#3fae5a" : "#2f9e4f", x + dx * size, GROUND + dy * size, z + dz * size));
    addBox(x, z, 0.2, 0.2, GROUND, GROUND + 2);
}
// Une haie fleurie entre deux points : elle marque la limite du village
function hedge(x1: number, z1: number, x2: number, z2: number): void {
    const square = onSquare(x1, z1);
    [x1, z1, x2, z2] = [sx(x1), sz(z1), sx(x2), sz(z2)];
    const count = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.7);
    for (let i = 0; i <= count; i++) {
        const x = x1 + (x2 - x1) * i / count, z = z1 + (z2 - z1) * i / count;
        if (square) add(blob(0.9 + random() * 0.4, i), i % 2 ? "#7cc46a" : "#5cab62", x, GROUND + 0.35, z, 0, -1);
        else add(ball(0.85 + random() * 0.25), "#2f9e4f", x, GROUND + 0.35, z);
        if (i % 3 === 0) add(ball(0.2), ["#ff4f8b", "#ffd21f", "#ffffff"][i % 9 / 3], x, GROUND + 0.8, z, 0, 0.5);
    }
}
function parasol(x: number, z: number, hex: string): void {
    x = sx(x);
    z = sz(z);
    add(tube(2.4, 0.1), "#f4f0e6", x, GROUND + 1.2, z);
    add(tube(0.6, 2.4, 0, 10), hex, x, GROUND + 2.5, z, 0, 0.4);
}

/* LES HABITANTS : ils se balancent doucement */
const people: { node: TransformNode; phase: number; yaw: number }[] = [];
function person(x: number, z: number, yaw: number, shirt: string, hair: string): void {
    x = sx(x);
    z = sz(z);
    const node = new TransformNode("village.person", scene);
    node.position.set(x, GROUND, z);
    node.rotation.y = yaw;
    const part = (mesh: Mesh, hex: string, px: number, py: number, pz = 0) => {
        mesh.material = paint(hex, -1);
        mesh.parent = node;
        mesh.position.set(px, py, pz);
        mesh.isPickable = false;
        return mesh;
    };
    for (const side of [-1, 1]) {
        part(softBox(0.2, 0.34, 0.22, 0.1), "#5a6fb0", side * 0.13, 0.2);
        part(softBox(0.24, 0.14, 0.32, 0.07), "#6b4423", side * 0.13, 0.07, 0.04);
        const arm = part(softBox(0.16, 0.45, 0.16, 0.08), shirt, side * 0.34, 0.62);
        arm.rotation.z = side * 0.35;
        part(ball(0.17), "#f7c9a0", side * 0.42, 0.4);
        // De grands yeux brillants et des joues roses
        part(ball(0.17), "#2a2030", side * 0.17, 1.33, 0.43).scaling.set(0.8, 1.15, 0.45);
        part(ball(0.055), "#ffffff", side * 0.145, 1.37, 0.475);
        part(ball(0.14), "#ff9aa6", side * 0.3, 1.19, 0.39).scaling.set(1, 0.65, 0.35);
    }
    part(softBox(0.54, 0.55, 0.42, 0.21, 0.25), shirt, 0, 0.62);
    part(ball(1.0), "#f7c9a0", 0, 1.33);
    const cap = part(MeshBuilder.CreateSphere("village.hair", { diameter: 1.07, segments: 18, slice: 0.5, sideOrientation: Mesh.DOUBLESIDE }, scene), hair, 0, 1.38, -0.04);
    cap.rotation.x = -0.45;
    part(ball(0.34), hair, 0, 1.86, -0.12);
    part(cord(arc(0.09, 0, 0, Math.PI * 1.2, Math.PI * 1.8), 0.018), "#8a3a30", 0, 1.21, 0.49);
    const shadow = blobShadow(1.1);
    shadow.parent = node;
    shadow.position.y = 0.04;
    addBox(x, z, 0.35, 0.35, GROUND, GROUND + 1.8);
    people.push({ node, phase: people.length * 1.9, yaw });
}

const E = Math.PI / 2, W = -Math.PI / 2, S = Math.PI; // Orientation des façades (0 = vers +z)

/* L'HERBE, aux bords arrondis, et ses chemins de terre sinueux */
const lawn = (x: number, z: number, w: number, d: number, lift = 0) =>
    add(softBox(w * SPREAD, 0.08, d * SPREAD, 0.04), "#8fce62", sx(x), GROUND - 0.02 + lift, sz(z), 0, -1);
lawn(-22, -11, 10, 6);
lawn(-21.5, -2, 17, 15, 0.001);
lawn(-10.5, -1, 9, 11, 0.002);
for (let i = 0; i < 110; i++) { // Des touffes rondes adoucissent les bords
    const angle = random() * Math.PI * 2;
    add(tube(1, 1, 1, 20), "#8fce62", sx(-21) + Math.cos(angle) * (8 + random() * 2) * SPREAD, GROUND + 0.012 + i * 0.00002, sz(-2) + Math.sin(angle) * (8 + random()) * SPREAD, 0, -1)
        .scaling.set(2 + random() * 2, 0.012, 2 + random() * 2);
}
const paths: Vector3[] = [];
function path(points: [number, number][]): void {
    const curve = Curve3.CreateCatmullRomSpline(points.map(([x, z]) => new Vector3(sx(x), 0, sz(z))), 12, false).getPoints();
    curve.forEach((p, i) => {
        if (i % 2 !== 0) return;
        paths.push(p);
        const size = 1.9 + random() * 0.6;
        add(tube(1, 1, 1, 20), "#dcbd85", p.x + (random() - 0.5) * 0.3, GROUND + 0.026 + random() * 0.002, p.z + (random() - 0.5) * 0.3, random() * 3, -1)
            .scaling.set(size, 0.012, size * (0.85 + random() * 0.2));
    });
}
path([[-19.8, -11.5], [-22.4, -9.5], [-19.2, -6.6], [-18.4, -2.5], [-16, -0.4], [-11.5, -1.4], [-5, 0]]);
path([[-22.4, -9.5], [-25.4, -7.2], [-26, -2.8], [-27.8, -2.6]]);
path([[-18.4, -2.5], [-19.8, 2], [-22.5, 4.5], [-22, 7]]);
// Des bouquets de fleurs dans l'herbe, hors des chemins
for (let i = 0; i < 45; i++) {
    const x = sx(-29 + random() * 23), z = sz(-13 + random() * 18);
    if (paths.some(p => Math.hypot(p.x - x, p.z - z) < 1.7) || Math.hypot(x - sx(-22), z - sz(-3)) < 2.8) continue;
    const hex = ["#ffffff", "#ff8fb3", "#ffe066", "#c9a6ff"][i % 4];
    for (let k = 0; k < 3; k++) {
        const fx = x + Math.cos(k * 2.1) * 0.22, fz = z + Math.sin(k * 2.1) * 0.22;
        add(ball(0.17), hex, fx, GROUND + 0.13, fz, 0, -1);
        add(ball(0.07), "#ffb627", fx, GROUND + 0.22, fz, 0, -1);
    }
}
/* LES OMBRES sous le mobilier et les arbres */
function shadowAt(x: number, z: number, width: number, depth = width): void {
    const shadow = blobShadow(width, depth);
    shadow.position.set(sx(x), GROUND + 0.04, sz(z));
}
shadowAt(-22, -3, 6.4);
shadowAt(-32, -3, 8.5, 11);
for (const z of [-6, -1]) shadowAt(-27.6, z, 3.2);
for (const [x, z] of [[-22, 1.2], [-25.8, -3], [-18.2, -3]]) shadowAt(x, z, 2.4);

/* LA FONTAINE, au milieu de la place */
moveWith(-22, -3);
const lathe = (profile: [number, number][]) => MeshBuilder.CreateLathe("village.lathe", {
    shape: profile.map(([r, y]) => new Vector3(r, y, 0)), tessellation: 48, sideOrientation: Mesh.DOUBLESIDE,
}, scene);
add(lathe([[1.7, 0], [2.15, 0.1], [2.3, 0.35], [2.1, 0.62], [2.25, 0.75], [2.1, 0.86], [1.85, 0.75], [1.75, 0.45]]), "#c9b8da", -22, GROUND, -3, 0, -1);
add(tube(0.08, 3.7, 3.7, 48), "#7fd8f0", -22, GROUND + 0.6, -3, 0, 0.5);
add(lathe([[0.5, 0.4], [0.28, 0.9], [0.22, 1.5], [0.4, 1.9], [1.05, 2.1], [1.15, 2.3], [0.95, 2.25], [0.2, 2.1]]), "#e6dcef", -22, GROUND, -3, 0, -1);
add(blob(0.65, 3), "#ffd666", -22, GROUND + 2.5, -3, 0, -1);
box(-22, -3, 1.9, 1.9, GROUND, GROUND + 1);

/* L'eau qui coule : des gouttes jaillissent du sommet et débordent de la vasque */
const drop = new DynamicTexture("village.drop", 32, scene);
const pen = drop.getContext() as CanvasRenderingContext2D;
pen.fillStyle = "#ffffff";
pen.beginPath();
pen.arc(16, 16, 14, 0, Math.PI * 2);
pen.fill();
drop.update();
drop.hasAlpha = true;

// radius et height : point de départ ; out et up : vitesse vers l'extérieur et vers le haut
function water(rate: number, radius: number, height: number, out: number, up: number, life: number): void {
    const system = new ParticleSystem("village.water", Math.ceil(rate * life * 1.5), scene);
    system.particleTexture = drop;
    system.emitter     = new Vector3(sx(-22), GROUND + height, sz(-3));
    system.updateSpeed = 1 / 60; // Les durées sont en secondes
    system.emitRate    = rate;
    system.minLifeTime = life * 0.95;
    system.maxLifeTime = life;
    system.minSize     = 0.09;
    system.maxSize     = 0.18;
    system.color1      = new Color4(0.75, 0.93, 1, 0.95);
    system.color2      = new Color4(0.5, 0.82, 0.98, 0.9);
    system.colorDead   = new Color4(0.6, 0.88, 1, 0.3);
    system.blendMode   = ParticleSystem.BLENDMODE_STANDARD;
    system.gravity     = new Vector3(0, -7, 0);
    system.minEmitPower = system.maxEmitPower = 1;
    let angle = 0;
    system.startPositionFunction = (_world, position) => {
        angle = Math.random() * Math.PI * 2;
        position.set(sx(-22) + Math.cos(angle) * radius, GROUND + height, sz(-3) + Math.sin(angle) * radius);
    };
    system.startDirectionFunction = (_world, direction) => {
        const speed = out * (0.92 + Math.random() * 0.16);
        direction.set(Math.cos(angle) * speed, up * (0.9 + Math.random() * 0.2), Math.sin(angle) * speed);
    };
    system.preWarmCycles = 120; // L'eau coule déjà à l'ouverture de la page
    system.preWarmStepOffset = 1;
    system.start();
}
water(420, 0,    2.85, 1.4, 2.2, 1.18);  // Le jet du sommet, qui retombe dans le bassin
water(240, 1.15, 2.28, 0.6, 0,   0.68); // Le débordement de la vasque
stay();

/* LES BÂTIMENTS */
toonHouse({ x: -32, z: -3, yaw: E, width: 8, depth: 5, height: 3.6, wall: "#f2c98a", roof: "#d9705f", name: "CAFÉ DU LAGON", awning: "#e8867a" });
house({ x: -10, z: -8.6, yaw: 0, width: 6, depth: 5, height: 3.6, wall: "#9fe0d0", roof: "#2f6fb5", name: "PLONGÉE", awning: "#2f9fb5" });
house({ x: -10.5, z: 7.4, yaw: S, width: 5, depth: 4, height: 3.2, wall: "#ffc2d4", roof: "#8a4ab0", name: "GLACES", awning: "#ff4f8b" });
house({ x: -31, z: -17, yaw: E, width: 7, depth: 5, height: 5,   wall: "#bfe3ff", roof: "#d8632f" });
house({ x: -12.5, z: -19, yaw: W, width: 7, depth: 5, height: 5, wall: "#ffc7a0", roof: "#2f8f6f" });
house({ x: -32, z: 7,   yaw: E, width: 5.5, depth: 4.5, height: 3.4, wall: "#e8c8ff", roof: "#b5432f" });
// L'arrière-plan : des maisons derrière l'hôtel, pour que le village continue
const walls = ["#ffd98a", "#ffc2d4", "#bfe3ff", "#9fe0d0", "#ffc7a0"];
const roofs = ["#d8432f", "#2f6fb5", "#d8632f", "#2f8f6f", "#8a4ab0"];
[[-38, -28], [-29, -31], [-20, -29], [-11, -31], [-38, -12]].forEach(([x, z], i) =>
    house({ x, z, yaw: i < 4 ? 0 : E, width: 6, depth: 5, height: i % 2 ? 5 : 3.6, wall: walls[i % 5], roof: roofs[(i + 2) % 5] }));

/* LA TERRASSE DU CAFÉ */
for (const [z, hex] of [[-6, "#f2c94c"], [-1, "#6cc5dc"]] as const) {
    moveWith(-27.6, z);
    add(cord([new Vector3(0, 0, 0), new Vector3(0, 0.75, 0)], 0.09), "#5a5f86", -27.6, GROUND, z, 0, -1);
    add(softBox(1.25, 0.16, 1.25, 0.08), "#f4e6d4", -27.6, GROUND + 0.8, z, 0, -1);
    add(blob(0.22, 1), "#e8867a", -27.4, GROUND + 0.97, z + 0.2, 0, -1);
    add(cord([new Vector3(0, 0, 0), new Vector3(0.05, 1.3, 0), new Vector3(0, 2.4, 0)], 0.05), "#f4e6d4", -27.6, GROUND, z, 0, -1);
    // La toile bombée, ses festons et son pompon
    const dome = add(MeshBuilder.CreateSphere("village.dome", { diameter: 2.6, segments: 20, slice: 0.5, sideOrientation: Mesh.DOUBLESIDE }, scene), hex, -27.6, GROUND + 2.05, z, 0, -1);
    dome.scaling.y = 0.55;
    for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        add(ball(0.34), i % 2 ? "#fff3e0" : hex, -27.6 + Math.cos(angle) * 1.22, GROUND + 2.05, z + Math.sin(angle) * 1.22, 0, -1);
    }
    add(ball(0.24), "#fff3e0", -27.6, GROUND + 2.8, z, 0, -1);
    for (const side of [-1, 1]) {
        add(softBox(0.6, 0.18, 0.6, 0.09), "#c58a58", -27.6, GROUND + 0.45, z + side, 0, -1);
        add(softBox(0.6, 0.7, 0.16, 0.08), "#c58a58", -27.6, GROUND + 0.82, z + side * 1.28, 0, -1);
        add(cord([new Vector3(0, 0, 0), new Vector3(0, 0.45, 0)], 0.09), "#5a5f86", -27.6, GROUND, z + side, 0, -1);
    }
    box(-27.6, z, 0.4, 1.3, GROUND, GROUND + 0.9);
}
stay();

/* L'ÉTAL DU MARCHÉ */
moveWith(-17, 3.4);
add(cube(2.6, 0.9, 1), "#9b5a32", -17, GROUND + 0.45, 3.4, 0, 0.25);
box(-17, 3.4, 1.3, 0.5, GROUND, GROUND + 1);
for (let i = 0; i < 24; i++) add(ball(0.24), ["#ff5a36", "#ffd21f", "#8cff5a"][Math.floor(i / 8)], -18.1 + (i % 8) * 0.31, GROUND + 1, 3.1 + (i % 3) * 0.25, 0, 0.4);
for (const x of [-18.3, -15.7]) add(tube(2.4, 0.1), "#f4f0e6", x, GROUND + 1.2, 3.9);
for (let i = 0; i < 6; i++) add(cube(0.47, 0.08, 1.5), i % 2 ? "#ffffff" : "#2f9e4f", -18.18 + i * 0.47, GROUND + 2.4, 3.6);
stay();

/* MOBILIER, VÉGÉTATION, LIMITES */
[[-25.5, -10], [-18.5, -10.5], [-27.5, 4], [-9, 2]].forEach(([x, z]) => lampPost(x, z));
bench(-22, 1.2, S);
bench(-25.8, -3, E);
bench(-18.2, -3, W);
// Planches de surf contre la boutique de plongée
["#ff4f8b", "#ffd21f", "#38e0ff"].forEach((hex, i) => {
    moveWith(-12.3, -5.9);
    const board = add(ball(1), hex, -12.3 + i * 0.6, GROUND + 1.1, -5.9, 0, 0.45);
    board.scaling.set(0.42, 2.2, 0.1);
    stay();
});
hedge(-29.5, -9.2, -26.6, -13);
hedge(-16.6, -13, -14, -9.4);
hedge(-29.6, 2.2, -29.6, 5);
[[-28, -11.5], [-15, -11.5], [-30, 12], [-16, -25], [-27, -24],
 [-37, -4], [-34, -23], [-8, -24], [-42, -20]].forEach(([x, z], i) => tree(x, z, 0.9 + (i % 3) * 0.2));

/* LA PLAGE, au nord de la place */
[[-27, "#ff4f8b"], [-17, "#38c8ff"]].forEach(([x, hex]) => {
    const lx = x as number;
    parasol(lx, 8.6, hex as string);
    moveWith(lx, 8.4);
    for (const side of [-0.9, 0.9]) {
        add(cube(0.7, 0.15, 1.7), "#f4f0e6", lx + side, GROUND + 0.3, 8.4);
        add(cube(0.7, 0.12, 0.7), "#f4f0e6", lx + side, GROUND + 0.55, 7.55).rotation.x = 0.8; // Dossier relevé du côté de la tête
    }
    add(cube(0.8, 0.02, 1.6), hex as string, lx + 0.9, GROUND + 0.4, 8.4, 0, 0.4);
    box(lx, 8.4, 1.3, 1, GROUND, GROUND + 0.6);
    stay();
});
add(ball(0.5), "#ff5a36", sx(-20.5), GROUND + 0.25, sz(7.6), 0, 0.5);

/* LES HABITANTS */
person(-27.2, -3.6, E, "#38c8ff", "#3a2a20");
person(-17, 4.6, S, "#ff9d3c", "#10141c");
person(-19.6, -0.4, W, "#ff4f8b", "#c98a3c");
person(-8.2, -5.2, 0, "#c46bff", "#10141c");

/* DEUX LUMIÈRES CHAUDES */
for (const [x, z] of [[-22, -3], [-9, -1]]) {
    const light = new PointLight("village.light", new Vector3(sx(x), 5, sz(z)), scene);
    light.diffuse   = Color3.FromHexString("#ffc890");
    light.specular  = Color3.Black();
    light.intensity = 0.35;
    light.range     = 22;
}

for (const [name, parts] of batches) {
    const merged = Mesh.MergeMeshes(parts, true, true)!;
    merged.name       = `village.batch.${name}`;
    merged.isPickable = false;
}

let time = 0;
hooksRenderLoop.set("village.people", (dt: number) => {
    time += dt;
    for (const { node, phase, yaw } of people) {
        node.rotation.y = yaw + Math.sin(time * 0.6 + phase) * 0.25;
        node.position.y = GROUND + Math.abs(Math.sin(time * 1.4 + phase)) * 0.03;
    }
});
