import { ColorCurves, Color3, DynamicTexture, MeshBuilder, Scalar, StandardMaterial, Texture } from "@babylonjs/core";
import { scene, light } from "./base.ts";
import { ATMOSPHERE, HOTEL, SEA } from "./config.ts";
import { pipeline, sky, sun, sunDisk } from "./atmosphere.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { playerRoot } from "./player.ts";
import { getDistanceNear } from "./track.ts";
import { zoneAt, zones } from "./zones.ts";
import { showPlace } from "./hud.ts";

/*
    La mer : sa surface sous le ciel, et l'ambiance turquoise
    qui s'installe quand la caméra passe sous l'eau.
 */

/* VAGUES */
// Carte de relief (normal map) dessinée par le code : des vaguelettes qui se répètent sans raccord
const SIZE   = 256;
const waves  = new DynamicTexture("sea.waves", SIZE, scene);
const ctx    = waves.getContext() as CanvasRenderingContext2D;
const pixels = ctx.createImageData(SIZE, SIZE);
for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
        const u = (x / SIZE) * Math.PI * 2;
        const v = (y / SIZE) * Math.PI * 2;
        const slopeX = Math.cos(u * 3 + v * 2) * 0.5 + Math.cos(u * 7 - v * 3) * 0.3;
        const slopeY = Math.cos(v * 4 - u) * 0.5 + Math.cos(v * 6 + u * 5) * 0.3;
        const i = (y * SIZE + x) * 4;
        pixels.data[i]     = 128 + slopeX * 90;
        pixels.data[i + 1] = 128 + slopeY * 90;
        pixels.data[i + 2] = 255;
        pixels.data[i + 3] = 255;
    }
}
ctx.putImageData(pixels, 0, 0);
waves.update();
waves.wrapU = waves.wrapV = Texture.WRAP_ADDRESSMODE; // Sinon les vaguelettes ne se répètent pas
waves.uScale = waves.vScale = SEA.WAVE_REPEAT;
waves.level  = SEA.WAVE_STRENGTH;

/* SURFACE */
const water = new StandardMaterial("sea.material", scene);
water.diffuseColor    = SEA.SURFACE_COLOR.clone(); // Copie : la couleur change avec la profondeur
water.emissiveColor   = SEA.SURFACE_COLOR.scale(0.25);
water.specularColor   = Color3.FromHexString("#ffd9a0"); // Reflets dorés du soleil
water.specularPower   = 96;
water.bumpTexture     = waves;
water.alpha           = SEA.SURFACE_ALPHA;
water.backFaceCulling = false; // Visible aussi d'en dessous

const surface = MeshBuilder.CreateGround("sea.surface", { width: SEA.SIZE, height: SEA.SIZE }, scene);
surface.position.y = SEA.LEVEL;
surface.material   = water;
surface.isPickable = false; // Ne bloque pas les clics

/* FOND SOUS-MARIN */
// Un grand dôme entièrement noyé dans le brouillard : au loin, tout a la même couleur
const backdropMaterial = new StandardMaterial("sea.backdropMaterial", scene);
backdropMaterial.disableLighting = true;
backdropMaterial.backFaceCulling = false;
const backdrop = MeshBuilder.CreateSphere("sea.backdrop", { diameter: ATMOSPHERE.SKY_SIZE, segments: 16 }, scene);
backdrop.material         = backdropMaterial;
backdrop.infiniteDistance = true;
backdrop.isPickable       = false;

/* AMBIANCE */
// Copies : on modifie les couleurs de la scène sans toucher à la configuration
scene.fogColor    = ATMOSPHERE.FOG_COLOR.clone();
light.diffuse     = ATMOSPHERE.AMBIENT_SKY.clone();
light.groundColor = ATMOSPHERE.AMBIENT_GROUND.clone();

// Couleurs de l'eau : elles glissent doucement vers celles du monde traversé
const waterColor   = zones[0].water.clone();
const waterAmbient = zones[0].ambient.clone();

const CALM_SEA = Color3.FromHexString("#569cb8");
const grading  = new ColorCurves();
// Exposition et contraste restent fixes (config.ts) : les changer en route oblige à revoir
// tous les matériaux de la scène à chaque image, et la plongée saccade
pipeline.imageProcessing.colorCurvesEnabled = true;
pipeline.imageProcessing.colorCurves        = grading;

hooksRenderLoop.set("sea.ambience", (dt: number) => {
    const zone = zoneAt(getDistanceNear(playerRoot.position));
    // Sous l'eau : le monde traversé ; à terre : l'hôtel ou le village
    const p = playerRoot.position;
    const inHotel = Math.abs(p.x - HOTEL.X) < HOTEL.HALF_WIDTH && Math.abs(p.z - HOTEL.Z) < HOTEL.HALF_DEPTH;
    showPlace(p.y < SEA.LEVEL - 1 ? zone.name : inHotel ? "Hôtel Corail" : "Le village");
    const blend = Math.min(dt * 1.5, 1);
    Color3.LerpToRef(waterColor, zone.water, blend, waterColor);
    Color3.LerpToRef(waterAmbient, zone.ambient, blend, waterAmbient);
    waves.uOffset += dt * SEA.WAVE_SPEED;
    waves.vOffset += dt * SEA.WAVE_SPEED * 0.6;

    const camera = scene.activeCamera;
    if (!camera) return;
    // 0 = à l'air libre, 1 = sous l'eau, avec un fondu autour de la surface
    const depth = Scalar.Clamp(SEA.LEVEL + 0.5 - camera.globalPosition.y, 0, 1);

    Color3.LerpToRef(ATMOSPHERE.FOG_COLOR, waterColor, depth, scene.fogColor);
    Color3.LerpToRef(ATMOSPHERE.AMBIENT_SKY, waterAmbient, depth, light.diffuse);
    Color3.LerpToRef(ATMOSPHERE.AMBIENT_GROUND, SEA.AMBIENT_GROUND, depth, light.groundColor);
    scene.fogDensity = Scalar.Lerp(ATMOSPHERE.FOG_DENSITY, SEA.FOG_DENSITY, depth);
    scene.clearColor.set(scene.fogColor.r, scene.fogColor.g, scene.fogColor.b, 1);
    light.intensity = Scalar.Lerp(ATMOSPHERE.AMBIENT_INTENSITY, SEA.AMBIENT_INTENSITY, depth);
    sun.intensity   = Scalar.Lerp(ATMOSPHERE.SUN_INTENSITY, SEA.SUN_INTENSITY, depth);
    // À l'air libre, des couleurs mates et douces ; sous l'eau, les couleurs restent vives
    grading.globalSaturation          = 10;
    pipeline.bloomWeight              = Scalar.Lerp(0.12, ATMOSPHERE.BLOOM_WEIGHT, depth);
    Color3.LerpToRef(CALM_SEA, SEA.SURFACE_COLOR, depth, water.diffuseColor);
    water.diffuseColor.scaleToRef(0.25, water.emissiveColor);
    waves.level = Scalar.Lerp(SEA.WAVE_STRENGTH * 0.4, SEA.WAVE_STRENGTH, depth);
    // Vue d'en haut, la mer cache presque le fond et se dessine par-dessus les méduses ;
    // vue d'en dessous, elle reste claire et se dessine derrière elles
    // Quand le plongeur s'enfonce alors que la caméra est encore à l'air, la surface devient
    // transparente : on ne le perd jamais de vue
    const sunk  = Scalar.Clamp((SEA.LEVEL + 1 - playerRoot.position.y) / 1.5, 0, 1);
    const above = Scalar.Lerp(SEA.SURFACE_ALPHA_ABOVE, 0.3, sunk);
    water.alpha        = Scalar.Lerp(above, SEA.SURFACE_ALPHA, depth);
    surface.alphaIndex = depth < 0.5 ? 2 : 0; // Les méduses sont à 1 (creatures.ts)
    // Le ciel et le soleil ne se voient pas depuis le fond
    sky.setEnabled(depth < 0.5);
    sunDisk.setEnabled(depth < 0.5);
    backdrop.setEnabled(depth >= 0.5);
});
