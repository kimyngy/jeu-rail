import { Engine, HemisphericLight, Scene, Vector3 } from "@babylonjs/core";

// Zone de rendu
const canvas = document.querySelector<HTMLCanvasElement>('#renderCanvas');
// Moteur 3D
const engine = new Engine(canvas, true);
// Scene
export const scene  = new Scene(engine);
// Lumière
export const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
light.intensity = 0.7;

// Démarrage du rendu
engine.runRenderLoop(() => scene.render());
// Resize
window.addEventListener("resize", () => engine.resize());