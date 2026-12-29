import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial } from "@babylonjs/core";
import { scene } from "./base.ts";

/*
    Les ombres "dessin animé" : un petit disque sombre et flou sous les objets.
 */

const texture = new DynamicTexture("shadow.texture", 64, scene);
const ctx = texture.getContext() as CanvasRenderingContext2D;
const gradient = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
gradient.addColorStop(0, "rgba(0,0,0,0.45)");
gradient.addColorStop(1, "rgba(0,0,0,0)");
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 64, 64);
texture.hasAlpha = true;
texture.update();

const material = new StandardMaterial("shadow.material", scene);
material.opacityTexture  = texture;
material.diffuseColor    = Color3.Black();
material.specularColor   = Color3.Black();
material.disableLighting = true;

export function blobShadow(width: number, depth = width): Mesh {
    const shadow = MeshBuilder.CreateGround("shadow.blob", { width, height: depth }, scene);
    shadow.material   = material;
    shadow.isPickable = false;
    return shadow;
}
