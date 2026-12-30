import { DynamicTexture, MeshBuilder, StandardMaterial, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";

// Un panneau lisible des deux côtés ; "back" permet d'inverser une flèche au dos
export function sign(text: string, width: number, position: Vector3, yaw: number, back = text): void {
    [text, back].forEach((label, i) => {
        const texture = new DynamicTexture(`sign.${label}`, { width: 1024, height: 256 }, scene);
        const ctx = texture.getContext() as CanvasRenderingContext2D;
        // Une planche crème aux coins ronds, dans un cadre rouge brique
        const panelShape = (margin: number, radius: number, color: string) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(margin, margin, 1024 - margin * 2, 256 - margin * 2, radius);
            ctx.fill();
        };
        panelShape(0, 70, "#b5553c");
        panelShape(26, 48, "#fff4da");
        ctx.fillStyle = "#3f3a6b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 100px ui-rounded, 'Trebuchet MS', system-ui, sans-serif";
        ctx.fillText(label, 512, 136, 920);
        texture.hasAlpha = true;
        texture.update();

        const material = new StandardMaterial(`sign.material.${label}`, scene);
        material.emissiveTexture = texture;
        material.opacityTexture  = texture; // Les coins arrondis restent transparents
        material.disableLighting = true;
        const side = yaw + i * Math.PI;
        const panel = MeshBuilder.CreatePlane("sign.panel", { width, height: width / 4 }, scene);
        panel.material = material;
        panel.rotation.y = side;
        panel.position.copyFrom(position).addInPlace(new Vector3(-Math.sin(side), 0, -Math.cos(side)).scale(0.02));
        panel.isPickable = false;
    });
}
