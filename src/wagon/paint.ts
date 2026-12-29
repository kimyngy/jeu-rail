import { Color3, StandardMaterial } from "@babylonjs/core";
import { scene } from "./base.ts";

// Matériau coloré ; "glow" donne la part de couleur qu'il émet lui-même (fluorescence)
const cache = new Map<string, StandardMaterial>();
// Un "glow" négatif donne une teinte pastel, presque en aplat (style dessin animé)
export function paint(hex: string, glow = 0.3): StandardMaterial {
    const key = `${hex}.${glow}`;
    let material = cache.get(key);
    if (!material) {
        material = new StandardMaterial(`paint.${key}`, scene);
        material.diffuseColor  = Color3.FromHexString(hex);
        material.emissiveColor = material.diffuseColor.scale(glow < 0 ? 0.42 : glow);
        material.specularColor = new Color3(0.1, 0.1, 0.1);
        if (glow < 0) {
            material.diffuseColor  = material.diffuseColor.scale(0.5);
            material.specularColor = Color3.Black();
        }
        cache.set(key, material);
    }
    return material;
}

// Suite pseudo-aléatoire : le décor est identique à chaque partie
export function randomSequence(seed: number): () => number {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
