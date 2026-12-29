import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { SEA, TRACK } from "./config.ts";
import { getLateral, isDeck, trackPoints } from "./track.ts";

/*
    Le sol : un banc de sable qui suit les rails en hauteur, posé sur le fond marin.
 */

const sand = new StandardMaterial("ground.sand", scene);
sand.diffuseColor  = Color3.FromHexString("#e8c98a");
sand.specularColor = Color3.Black();

const seabedMaterial = new StandardMaterial("ground.seabed", scene);
seabedMaterial.diffuseColor  = Color3.FromHexString("#8f8a6a");
seabedMaterial.specularColor = Color3.Black();

// Coupe en travers : un banc de sable qui descend au fond, ou une passerelle mince
function section(i: number, deck: boolean): Vector3[] {
    const point   = trackPoints[i];
    const lateral = getLateral(i);
    const at = (offset: number, y: number) => {
        const p = point.add(lateral.scale(offset));
        p.y = y;
        return p;
    };
    const top  = point.y - TRACK.GROUND_OFFSET;
    const half = TRACK.GROUND_HALF_WIDTH;
    if (deck) {
        const under = top - TRACK.DECK_THICKNESS;
        return [at(-half, under), at(-half, top), at(half, top), at(half, under), at(-half, under)];
    }
    return [
        at(-half - TRACK.SLOPE_WIDTH, SEA.BED_LEVEL),
        at(-half, top),
        at(half, top),
        at(half + TRACK.SLOPE_WIDTH, SEA.BED_LEVEL),
    ];
}
// Un ruban par portion continue de même type
let start = 0;
for (let i = 1; i < trackPoints.length; i++) {
    const deck = isDeck(start);
    if (i < trackPoints.length - 1 && isDeck(i) === deck) continue;
    const pathArray: Vector3[][] = [];
    for (let k = start; k <= i; k++) pathArray.push(section(k, deck));
    const part = MeshBuilder.CreateRibbon(`ground.part.${start}`, { pathArray, sideOrientation: Mesh.DOUBLESIDE }, scene);
    part.material = sand;
    part.convertToFlatShadedMesh(); // Arêtes nettes entre le dessus et les côtés
    start = i;
}

// Piliers des passerelles, sur les côtés, jamais au milieu d'un autre niveau
const pillar = MeshBuilder.CreateCylinder("ground.pillar", { height: 1, diameter: 0.9, tessellation: 10 }, scene);
pillar.material  = seabedMaterial;
pillar.isVisible = false;
for (let i = 0; i < trackPoints.length - 1; i += 10) {
    if (!isDeck(i)) continue;
    for (const side of [-1, 1]) {
        const position = trackPoints[i].add(getLateral(i).scale(side * (TRACK.GROUND_HALF_WIDTH + 0.3)));
        if (trackPoints.some(p => Math.hypot(p.x - position.x, p.z - position.z) < TRACK.GROUND_HALF_WIDTH)) continue;
        const height = position.y - SEA.BED_LEVEL;
        const copy = pillar.createInstance(`ground.pillar.${i}.${side}`);
        copy.position.set(position.x, SEA.BED_LEVEL + height / 2, position.z);
        copy.scaling.y = height;
    }
}

// Les deux extrémités arrondies du banc de sable
for (const point of [trackPoints[0], trackPoints[trackPoints.length - 1]]) {
    const top    = point.y - TRACK.GROUND_OFFSET - 0.01;
    const height = top - SEA.BED_LEVEL;
    const end = MeshBuilder.CreateCylinder("ground.end", {
        height,
        diameterTop   : TRACK.GROUND_HALF_WIDTH * 2,
        diameterBottom: (TRACK.GROUND_HALF_WIDTH + TRACK.SLOPE_WIDTH) * 2,
        tessellation  : 48,
    }, scene);
    end.position = new Vector3(point.x, SEA.BED_LEVEL + height / 2, point.z);
    end.material = sand;
}

// Le fond marin
const seabed = MeshBuilder.CreateGround("ground.seabed", { width: SEA.SIZE, height: SEA.SIZE }, scene);
seabed.position.y = SEA.BED_LEVEL;
seabed.material   = seabedMaterial;
