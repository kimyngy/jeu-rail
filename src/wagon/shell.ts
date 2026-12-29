import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";

/*
    Un coquillage (coquille Saint-Jacques) : un éventail strié, construit avec un ruban.
    Il est debout dans le plan XY, sa charnière à l'origine, son bombé vers -Z.
 */

const materials = new Map<string, StandardMaterial>();
function material(hex: string): StandardMaterial {
    let result = materials.get(hex);
    if (!result) {
        result = new StandardMaterial(`shell.${hex}`, scene);
        result.diffuseColor  = Color3.FromHexString(hex);
        result.emissiveColor = result.diffuseColor.scale(0.35);
        materials.set(hex, result);
    }
    return result;
}

export function createShell(name: string, size: number, hex: string, parent: TransformNode): Mesh {
    const points = 36;
    const hinge: Vector3[]  = [];
    const middle: Vector3[] = [];
    const edge: Vector3[]   = [];
    for (let i = 0; i <= points; i++) {
        const angle  = Math.PI * (0.08 + 0.84 * i / points);
        const ridge  = i % 4 === 2 ? 1 : i % 2 === 0 ? 0.9 : 0.96; // Les stries
        const radius = size * ridge;
        const bulge  = i % 4 === 2 ? 0.06 : 0;
        hinge.push(Vector3.Zero());
        middle.push(new Vector3(Math.cos(angle) * radius * 0.55, Math.sin(angle) * radius * 0.55, -size * (0.2 + bulge)));
        edge.push(new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, -size * bulge));
    }
    const shell = MeshBuilder.CreateRibbon(name, { pathArray: [hinge, middle, edge], sideOrientation: Mesh.DOUBLESIDE }, scene);
    shell.material = material(hex);
    shell.parent   = parent;
    return shell;
}
