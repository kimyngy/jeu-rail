import { Color4, DynamicTexture, ParticleSystem, Scalar, StandardMaterial, Texture, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { SEA } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { pipeline } from "./atmosphere.ts";
import { playerRoot } from "./player.ts";
import { createBubbles } from "./particles.ts";

/*
    La sensation d'être sous l'eau : reflets ondulants sur le sable, poussières en
    suspension, bords de l'écran assombris et éclaboussures à la plongée.
 */

/* LES REFLETS (caustiques) : un réseau de lignes claires, qui se répète sans raccord */
const SIZE = 256;
const caustics = new DynamicTexture("effects.caustics", SIZE, scene);
const ctx = caustics.getContext() as CanvasRenderingContext2D;
const pixels = ctx.createImageData(SIZE, SIZE);
for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
        const u = (x / SIZE) * Math.PI * 2;
        const v = (y / SIZE) * Math.PI * 2;
        const a = Math.sin(u * 3 + Math.sin(v * 2) * 1.6) + Math.sin(v * 3 + Math.sin(u * 2) * 1.6);
        const line = Math.pow(Math.max(1 - Math.abs(a), 0), 5);
        const i = (y * SIZE + x) * 4;
        pixels.data[i]     = line * 200;
        pixels.data[i + 1] = line * 255;
        pixels.data[i + 2] = line * 240;
        pixels.data[i + 3] = 255;
    }
}
ctx.putImageData(pixels, 0, 0);
caustics.update();
caustics.wrapU = caustics.wrapV = Texture.WRAP_ADDRESSMODE; // Sinon la texture ne se répète pas

// Les coordonnées du sable sont en multiples de 5 m (textures.ts) : un reflet tous les 9 m
caustics.uScale = caustics.vScale = 5 / 9;
const sand = scene.getMaterialByName("ground.sand") as StandardMaterial;
sand.emissiveTexture = caustics;
sand.useEmissiveAsIllumination = true; // Ajouté après l'éclairage : reste visible sur un sable clair

/* LES POUSSIÈRES en suspension, autour de la caméra */
const dot = new DynamicTexture("effects.dot", 32, scene);
const dotCtx = dot.getContext() as CanvasRenderingContext2D;
const gradient = dotCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
gradient.addColorStop(0, "rgba(255,255,255,1)");
gradient.addColorStop(1, "rgba(255,255,255,0)");
dotCtx.fillStyle = gradient;
dotCtx.fillRect(0, 0, 32, 32);
dot.update();

const snowCenter = new Vector3();
const snow = new ParticleSystem("effects.snow", 500, scene);
snow.particleTexture = dot;
snow.emitter = snowCenter;
snow.minEmitBox = new Vector3(-11, -4, -11);
snow.maxEmitBox = new Vector3(11, 5, 11);
snow.color1 = new Color4(0.85, 0.95, 1, 0.55);
snow.color2 = new Color4(1, 1, 0.85, 0.35);
snow.colorDead = new Color4(1, 1, 1, 0);
snow.minSize = 0.03;
snow.maxSize = 0.09;
snow.minLifeTime = 3;
snow.maxLifeTime = 6;
snow.emitRate = 90;
snow.direction1 = new Vector3(-0.3, -0.15, -0.3);
snow.direction2 = new Vector3(0.3, 0.05, 0.3);
snow.minEmitPower = 0.2;
snow.maxEmitPower = 0.6;
snow.blendMode = ParticleSystem.BLENDMODE_STANDARD;

/* LES ÉCLABOUSSURES à la plongée */
const splashPosition = new Vector3();
const splash = createBubbles("effects.splash", splashPosition, { rate: 500, size: 0.5, life: 0.9, speed: 6, spread: 0.9 });
splash.direction1 = new Vector3(-0.8, 1, -0.8);
splash.direction2 = new Vector3(0.8, 1.6, 0.8);
splash.gravity = new Vector3(0, -12, 0);
splash.targetStopDuration = 0.35;

pipeline.imageProcessing.vignetteEnabled = true;
pipeline.imageProcessing.vignetteColor = new Color4(0, 0.06, 0.16, 0);

let wasAbove = true;
hooksRenderLoop.set("effects.underwater", (dt: number) => {
    const camera = scene.activeCamera;
    if (!camera) return;
    const depth = Scalar.Clamp(SEA.LEVEL + 0.5 - camera.globalPosition.y, 0, 1);

    caustics.level = 0.12 * depth;
    caustics.uOffset += dt * 0.014;
    caustics.vOffset += dt * 0.01;
    pipeline.imageProcessing.vignetteWeight = 3.5 * depth;

    snowCenter.copyFrom(camera.globalPosition);
    if (depth > 0.5 && !snow.isStarted()) snow.start();
    else if (depth <= 0.5 && snow.isStarted()) snow.stop();

    // Le plongeur vient de passer sous la surface
    const above = playerRoot.position.y + 1 > SEA.LEVEL;
    if (wasAbove && !above) {
        splashPosition.set(playerRoot.position.x, SEA.LEVEL, playerRoot.position.z);
        splash.reset();
        splash.start();
    }
    wasAbove = above;
});
