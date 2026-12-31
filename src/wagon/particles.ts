import { Color4, DynamicTexture, Mesh, ParticleSystem, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { DOOR, SEA } from "./config.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { wagonRoot } from "./wagon.ts";
import { playerOnBoard, playerRoot } from "./player.ts";
import { getTrackPoint, getTrackTangent, trackLength } from "./track.ts";

/*
    Les bulles : au fil du récif, derrière le wagonnet et près du casque du plongeur.
 */

// Texture : un cercle avec un reflet, dessiné dans un canvas
const texture = new DynamicTexture("bubbles.texture", 64, scene);
const ctx = texture.getContext() as CanvasRenderingContext2D;
ctx.fillStyle = "rgba(210,245,255,0.4)";
ctx.beginPath();
ctx.arc(32, 32, 26, 0, Math.PI * 2);
ctx.fill();
// Un contour bleu sous un liseré blanc : la bulle se détache sur le sable clair comme sur l'eau
ctx.strokeStyle = "rgba(10,90,160,0.95)";
ctx.lineWidth = 10;
ctx.stroke();
ctx.strokeStyle = "rgba(255,255,255,1)";
ctx.lineWidth = 4;
ctx.stroke();
ctx.fillStyle = "white";
ctx.beginPath();
ctx.arc(22, 21, 6, 0, Math.PI * 2);
ctx.fill();
texture.update();
texture.hasAlpha = true;

interface Options { rate: number; size: number; life: number; speed: number; spread: number; }

export function createBubbles(name: string, emitter: Mesh | Vector3, o: Options): ParticleSystem {
    const system = new ParticleSystem(name, Math.ceil(o.rate * o.life * 1.5), scene);
    system.particleTexture = texture;
    system.emitter    = emitter;
    system.minEmitBox = new Vector3(-o.spread, 0, -o.spread);
    system.maxEmitBox = new Vector3(o.spread, 0, o.spread);
    system.color1     = new Color4(1, 1, 1, 0.9);
    system.color2     = new Color4(0.85, 0.97, 1, 0.95);
    system.colorDead  = new Color4(0.8, 0.95, 1, 0);
    system.minSize    = o.size * 0.4;
    system.maxSize    = o.size;
    system.minLifeTime = o.life * 0.6;
    system.maxLifeTime = o.life;
    system.emitRate   = o.rate;
    system.direction1 = new Vector3(-0.15, 1, -0.15); // Les bulles montent
    system.direction2 = new Vector3(0.15, 1, 0.15);
    system.minEmitPower = o.speed * 0.6;
    system.maxEmitPower = o.speed;
    system.gravity    = Vector3.Zero();
    system.blendMode  = ParticleSystem.BLENDMODE_STANDARD;
    return system;
}

// Sources de bulles sur le fond, seulement là où les rails sont sous l'eau
for (let distance = 45, i = 0; distance < trackLength; distance += 17, i++) {
    const right = Vector3.Cross(Vector3.Up(), getTrackTangent(distance)).normalize();
    const position = getTrackPoint(distance).add(right.scale(i % 2 ? 4.8 : -4.8));
    if (Math.abs(position.z - DOOR.INITIAL_POS.z) < 5 || position.y > SEA.LEVEL - 7) continue;
    createBubbles(`bubbles.ground.${i}`, position, { rate: 7, size: 0.36, life: 4.5, speed: 1.3, spread: 0.3 }).start();
}

// Derrière le wagonnet
const wagonEmitter = new Mesh("bubbles.wagonEmitter", scene);
wagonEmitter.parent = wagonRoot;
wagonEmitter.position.set(0, 0.6, -1.6);
const wagonBubbles = createBubbles("bubbles.wagon", wagonEmitter, { rate: 35, size: 0.21, life: 1.2, speed: 0.9, spread: 0.45 });

// La respiration du plongeur : quelques petites bulles par bouffée, au-dessus du casque
const BREATH = 3.2, PUFF = 0.7; // Secondes entre deux respirations, et durée d'une bouffée
const helmetEmitter = new Mesh("bubbles.helmetEmitter", scene);
helmetEmitter.parent = playerRoot;
const helmetBubbles = createBubbles("bubbles.helmet", helmetEmitter, { rate: 9, size: 0.13, life: 1.8, speed: 0.8, spread: 0.07 });

let moving = false;
export function startParticles(): void { moving = true; }
export function stopParticles(): void { moving = false; }

// Pas de bulles à l'air libre : on règle le débit selon la situation
wagonBubbles.start();
helmetBubbles.start();
let breath = 0;
hooksRenderLoop.set("bubbles.follow", (dt: number) => {
    const underwater = playerRoot.position.y + 2 < SEA.LEVEL - 1;
    wagonBubbles.emitRate = moving && underwater ? 35 : 0;
    // Une bouffée à chaque expiration ; assis, le casque est un peu plus bas
    breath = (breath + dt) % BREATH;
    helmetEmitter.position.set(0, playerOnBoard ? 2.1 : 2.4, 0);
    helmetBubbles.emitRate = underwater && breath < PUFF ? 9 : 0;
});
