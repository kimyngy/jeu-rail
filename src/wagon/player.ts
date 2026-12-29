import { scene } from "./base.ts";
import { Scalar, TransformNode, UniversalCamera, Vector3 } from "@babylonjs/core";
import { CONTROLS, PLAYER, WAGON } from "./config.ts";
import { hooksMouseDrag } from "./controls/mouse.ts";
import { hooksKeyboard, type Keys } from "./controls/keyboard.ts";
import { closeCanopy, wagonRoot } from "./wagon.ts";
import { constrainToGround } from "./track.ts";
import { animateDiver, diverRoot } from "./diver.ts";

/* VARIABLES */
// Configurations
const { MOUSE_SENSITIVITY, PITCH_MIN, PITCH_MAX, MOVE_SPEED, TURN_SPEED } = CONTROLS;
const { INITIAL_POS, INITIAL_YAW, CAM_HEIGHT } = PLAYER;
// États
export let playerOnBoard = false;

// Root
export const playerRoot = new TransformNode('player.root', scene);
playerRoot.position = INITIAL_POS.clone();
playerRoot.rotation.y = INITIAL_YAW;
diverRoot.parent = playerRoot;

/* CAMÉRA */
// L'inclinaison de la caméra (haut / bas) ; sa rotation gauche / droite est celle du plongeur
export const cameraPivot      = new TransformNode("player.cameraPivot", scene);
cameraPivot.parent     = playerRoot;
cameraPivot.position.y = CAM_HEIGHT;
cameraPivot.rotation.x = 0.15;
// La caméra est placée à chaque image par camera_follow.ts
export const playerCamera = new UniversalCamera("player.camera", new Vector3(0, CAM_HEIGHT, 0), scene);
playerCamera.minZ = 0.1;
scene.activeCamera = playerCamera;

/* DÉPLACEMENTS */
// Obstacles : branchés par le module de collision, une fois le niveau chargé
let collide: (position: Vector3) => void = () => {};
export function setCollider(collider: (position: Vector3) => void): void {
    collide = collider;
}

function movePlayer(keys:Keys, dt:number):void {
    dt = Math.min(dt, 0.05); // Une image très longue ne fait pas traverser les obstacles
    let move = 0;
    if( !playerOnBoard ) {
        // Tourner : Q / D (touches physiques A / D) ou flèches gauche et droite
        let turn = 0;
        if (keys["KeyD"] || keys["ArrowRight"]) turn += 1;
        if (keys["KeyA"] || keys["ArrowLeft"])  turn -= 1;
        playerRoot.rotation.y += turn * TURN_SPEED * dt;

        // Avancer / reculer : Z / S (touches physiques W / S) ou flèches
        if (keys["KeyW"] || keys["ArrowUp"])   move += 1;
        if (keys["KeyS"] || keys["ArrowDown"]) move -= 1;
        if (move !== 0) {
            const yaw = playerRoot.rotation.y;
            playerRoot.position.x += Math.sin(yaw) * move * MOVE_SPEED * dt;
            playerRoot.position.z += Math.cos(yaw) * move * MOVE_SPEED * dt;
        }
        collide(playerRoot.position);
        constrainToGround(playerRoot.position); // Reste sur le sol, sans sortir de la carte
    }
    animateDiver(move !== 0, dt, playerOnBoard);
}
// Glisser la souris : tourner la caméra
function pivotCamera(dx:number, dy:number):void {
    playerRoot.rotation.y += dx * MOUSE_SENSITIVITY;
    cameraPivot.rotation.x = Scalar.Clamp(cameraPivot.rotation.x + dy * MOUSE_SENSITIVITY, PITCH_MIN, PITCH_MAX);
}
// Gestion des événements
hooksKeyboard.set('player.move', movePlayer);
hooksMouseDrag.set('player.pivotCamera', pivotCamera);

/* CONTRÔLES */
export function setOnBoard() {
    closeCanopy(true);
    playerOnBoard          = true;
    cameraPivot.rotation.x = 0.38; // Vue un peu plongeante, pour voir le wagonnet
    rideWith();
}
// À bord : les pieds sur le plancher du wagon
export function rideWith() {
    playerRoot.position.copyFrom(wagonRoot.position);
    playerRoot.position.y += WAGON.FLOOR_HEIGHT;
}
// Descendre du wagon, à une position déjà vérifiée
export function setOutBoard(position: Vector3) {
    closeCanopy(false);
    playerOnBoard = false;
    playerRoot.position.copyFrom(position);
}
