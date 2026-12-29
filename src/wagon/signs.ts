import { DynamicTexture, MeshBuilder, StandardMaterial, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";

// Un panneau lisible des deux côtés ; "back" permet d'inverser une flèche au dos
export function sign(text: string, width: number, position: Vector3, yaw: number, back = text): void {
    [text, back].forEach((label, i) => {
        const texture = new DynamicTexture(`sign.${label}`, { width: 1024, height: 256 }, scene);
        const ctx = texture.getContext() as CanvasRenderingContext2D;
        ctx.fillStyle = "#0c4a66";
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = "#ffd21f";
        ctx.lineWidth = 22;
        ctx.strokeRect(14, 14, 996, 228);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 96px system-ui, sans-serif";
        ctx.fillText(label, 512, 132, 940);
        texture.update();

        const material = new StandardMaterial(`sign.material.${label}`, scene);
        material.emissiveTexture = texture;
        material.disableLighting = true;
        const side = yaw + i * Math.PI;
        const panel = MeshBuilder.CreatePlane("sign.panel", { width, height: width / 4 }, scene);
        panel.material = material;
        panel.rotation.y = side;
        panel.position.copyFrom(position).addInPlace(new Vector3(-Math.sin(side), 0, -Math.cos(side)).scale(0.02));
        panel.isPickable = false;
    });
}
