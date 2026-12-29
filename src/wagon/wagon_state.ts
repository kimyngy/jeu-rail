import { DOOR, PLAYER, WAGON } from "./config.ts";
import { door } from "./door.ts";
import { getDistanceNear } from "./track.ts";

/*
    L'état du trajet, partagé entre le wagon et le levier.
 */

export const ride = {
    distance: WAGON.START_DISTANCE as number, // Position le long des rails
    speed   : 0,                              // Vitesse actuelle
    running : false,                          // Espace : en marche ou arrêté
};

export const doorDistance = getDistanceNear(DOOR.INITIAL_POS);
export const doorStop     = doorDistance - WAGON.DOOR_STOP_GAP;

// La porte est assez levée pour laisser passer le plongeur dans son wagon
export function isDoorOpen(): boolean {
    return door.position.y - DOOR.DOOR_RADIUS >= PLAYER.HEIGHT + WAGON.FLOOR_HEIGHT + 0.2;
}
