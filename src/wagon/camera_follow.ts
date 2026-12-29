import { scene } from "./base.ts";
import { KeyboardEventTypes } from "@babylonjs/core";
import { diverRoot } from "./diver.ts";
import { Vector3 } from "@babylonjs/core";
import { PLAYER, WAGON } from "./config.ts";
import { cameraPivot, playerCamera, playerOnBoard, playerRoot, setCollider } from "./player.ts";
import { getObstacles, isInside, pushOut } from "./collision.ts";
import { isInGround } from "./track.ts";

/*
    La caméra à la troisième personne : derrière le plongeur, et rapprochée
    dès qu'un élément du décor se trouve entre elle et lui.
 */

setCollider(pushOut);

const STEPS = 30;

// La caméra est-elle dans le sol ou dans un obstacle à cet endroit ?
function isBlocked(point: Vector3, obstacles: ReturnType<typeof getObstacles>): boolean {
    return isInGround(point) || isInside(point, 0.2, obstacles);
}

let zoom = 1; // Part de la distance normale réellement utilisée

// Touche V : passer de la troisième personne à la vue depuis le casque
let firstPerson = false;
const visor = document.createElement("div");
visor.id = "helmet";
visor.hidden = true;
document.body.appendChild(visor);
scene.onKeyboardObservable.add(({ type, event }) => {
    if (type !== KeyboardEventTypes.KEYDOWN || event.code !== "KeyV" || event.repeat) return;
    firstPerson = !firstPerson;
    visor.hidden = !firstPerson;
    diverRoot.setEnabled(!firstPerson); // On ne voit pas son propre casque de l'intérieur
    playerCamera.fov = firstPerson ? 1.05 : 0.8;
});

scene.onBeforeRenderObservable.add(() => {
    const dt       = scene.getEngine().getDeltaTime() / 1000;
    const distance = playerOnBoard ? PLAYER.BOARD_CAM_DISTANCE : PLAYER.CAM_DISTANCE;
    const height   = playerOnBoard ? PLAYER.BOARD_CAM_HEIGHT : PLAYER.CAM_HEIGHT;
    const yaw      = playerRoot.rotation.y;
    const pitch    = cameraPivot.rotation.x;

    if (firstPerson) {
        playerCamera.position.set(
            playerRoot.position.x + Math.sin(yaw) * 0.25,
            playerRoot.position.y + 1.6 - (playerOnBoard ? WAGON.SEAT_DROP : 0),
            playerRoot.position.z + Math.cos(yaw) * 0.25
        );
        playerCamera.rotation.set(pitch - 0.1, yaw, 0);
        return;
    }

    // Point regardé, au-dessus du plongeur, et position idéale de la caméra derrière lui
    const focus = playerRoot.position.add(new Vector3(0, height, 0));
    const back  = new Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const head  = playerRoot.position.add(new Vector3(0, 1.8, 0));
    const ideal = focus.add(back.scale(distance));

    // On avance de la tête vers la position idéale tant que la place est libre
    const obstacles = getObstacles(!playerOnBoard);
    let free = 0;
    for (let i = 1; i <= STEPS; i++) {
        if (isBlocked(Vector3.Lerp(head, ideal, i / STEPS), obstacles)) break;
        free = i / STEPS;
    }
    free = Math.max(free, 0.05);
    // Rapprochement immédiat, éloignement progressif (pas de à-coups)
    zoom = free < zoom ? free : Math.min(free, zoom + dt * 1.5);

    playerCamera.position.copyFrom(Vector3.Lerp(head, ideal, zoom));
    playerCamera.rotation.set(pitch, yaw, 0);
});
