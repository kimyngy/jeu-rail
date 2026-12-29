import { KeyboardEventTypes, Vector3 } from "@babylonjs/core";
import { scene } from "../base.ts";
import { hooksRenderLoop } from "../controls/refresh.ts";
import { playerOnBoard, playerRoot, rideWith, setOnBoard, setOutBoard } from "../player.ts";
import { startParticles, stopParticles } from "../particles.ts";
import { LEVER, WAGON } from "../config.ts";
import { placeWagon, rollWheels, wagonRoot } from "../wagon.ts";
import { constrainToGround, getTrackTangent, scenicZones, trackLength } from "../track.ts";
import { pushOut } from "../collision.ts";
import { chestRoot, isChestOpen, isNearChest, toggleChest } from "../chest.ts";
import { showEndScreen } from "../end_screen.ts";
import { showAlert, showHint } from "../hud.ts";
import { doorStop, isDoorOpen, ride } from "../wagon_state.ts";

/*
    Le wagonnet : E pour monter ou descendre, Espace pour le démarrer ou l'arrêter,
    ralentissement dans les passages à admirer, arrêt automatique devant la porte
    fermée et au bout des rails.
 */

const { SPEED, SLOW_SPEED, DOWNHILL_BOOST, DOWNHILL_SLOPE, UPHILL_SLOW, ACCELERATION, BRAKING } = WAGON;

let finished = false;

// Cap du wagon (rotation autour de la verticale) à sa position actuelle
function heading(): number {
    const tangent = getTrackTangent(ride.distance);
    return Math.atan2(tangent.x, tangent.z);
}
let lastHeading = heading();

// Le wagon est arrêté à la porte fermée
const isAtDoor = () => !isDoorOpen() && Math.abs(ride.distance - doorStop) < 0.05;
// Le plongeur est assez près du wagon pour monter
const isNearWagon = () =>
    Math.hypot(playerRoot.position.x - wagonRoot.position.x, playerRoot.position.z - wagonRoot.position.z) < WAGON.BOARD_RANGE
    && Math.abs(playerRoot.position.y - wagonRoot.position.y) < 1.5;

function board(): void {
    setOnBoard();
    lastHeading = heading();
    playerRoot.rotation.y = lastHeading; // Le plongeur regarde vers l'avant
}

// Cherche une place libre autour du wagon : à droite, à gauche, derrière, devant
function getOff(): void {
    const forward = wagonRoot.forward;
    const right   = wagonRoot.right;
    const spots: Vector3[] = [right.scale(1.55), right.scale(-1.55), forward.scale(-2.2), forward.scale(2.2)];
    for (const offset of spots) {
        const wanted = wagonRoot.position.add(offset);
        constrainToGround(wanted);
        const free = wanted.clone();
        pushOut(free);
        if (Vector3.Distance(free, wanted) < 0.05) {
            setOutBoard(free);
            return;
        }
    }
    showAlert("Pas assez de place pour descendre ici");
}

scene.onKeyboardObservable.add(({ type, event }) => {
    if (type !== KeyboardEventTypes.KEYDOWN || event.repeat) return;

    if (event.code === "KeyE") {
        if (!playerOnBoard) {
            // Si le wagonnet et l'œuf sont tous deux à portée, on agit sur le plus proche
            const chestFirst = isNearChest(playerRoot.position) && (!isNearWagon()
                || Vector3.Distance(playerRoot.position, chestRoot.position) < Vector3.Distance(playerRoot.position, wagonRoot.position));
            if (chestFirst)         toggleChest();
            else if (isNearWagon()) board();
        }
        else if (ride.speed > 0.05 || ride.running) showAlert("Arrête le wagonnet (Espace) avant de descendre");
        else getOff();
    }
    // Espace : seulement quand le plongeur est à bord
    else if (event.code === "Space" && playerOnBoard && !finished) {
        if (!ride.running && isAtDoor()) showAlert("La porte est fermée : descends (E) et actionne le levier");
        else ride.running = !ride.running;
    }
});

// Message selon la situation
function updateHint(): void {
    if (playerOnBoard) {
        if (ride.running)  showHint("Espace : arrêter le wagonnet");
        else if (finished) showHint("E : descendre");
        else if (isAtDoor()) showHint("Porte fermée · E : descendre et actionner le levier");
        else showHint("Espace : démarrer · E : descendre");
        return;
    }
    const nearLever = Math.hypot(playerRoot.position.x - LEVER.INITIAL_POS.x, playerRoot.position.z - LEVER.INITIAL_POS.z) <= LEVER.USE_RANGE;
    if (nearLever && !isDoorOpen()) showHint("Clique sur le levier pour ouvrir la porte");
    else if (isNearChest(playerRoot.position) && !isNearWagon()) showHint(isChestOpen() ? "E : refermer l'œuf surprise" : "E : ouvrir l'œuf surprise");
    else if (isNearWagon())         showHint("E : monter dans le wagonnet");
    else if (finished)              showHint("Arrivée auprès de la baleine !");
    else showHint("Sors de l'hôtel et suis les panneaux jusqu'au Corail Express · ZQSD ou flèches, cliquer-glisser, V : vue casque");
}

hooksRenderLoop.set('wagon.move', (dt:number) => {
    updateHint();
    if( !playerOnBoard ) {
        ride.speed = 0;
        ride.running = false;
        stopParticles();
        return;
    }
    dt = Math.min(dt, 0.1); // Après un changement d'onglet, le wagon ne saute pas

    // 1. Vitesse visée, puis accélération ou freinage progressif
    const slow   = scenicZones.some(([from, to]) => ride.distance >= from && ride.distance <= to);
    // En descente, le wagonnet prend de la vitesse (d'autant plus que la pente est forte)
    const downhill = Math.min(Math.max(-getTrackTangent(ride.distance).y / DOWNHILL_SLOPE, 0), 1);
    const uphill   = Math.min(Math.max(getTrackTangent(ride.distance).y / DOWNHILL_SLOPE, 0), 1);
    const target   = ride.running ? (slow ? SLOW_SPEED : SPEED) + DOWNHILL_BOOST * downhill - UPHILL_SLOW * uphill : 0;
    ride.speed = target > ride.speed
        ? Math.min(ride.speed + ACCELERATION * dt, target)
        : Math.max(ride.speed - BRAKING * dt, target);

    // 2. Point d'arrêt obligatoire : la porte fermée, sinon le bout des rails
    const stop      = !isDoorOpen() && ride.distance <= doorStop + 0.05 ? doorStop : trackLength;
    const remaining = Math.max(stop - ride.distance, 0);
    ride.speed = Math.min(ride.speed, Math.sqrt(2 * BRAKING * remaining)); // Freine avant le point d'arrêt

    // 3. Avancement
    let step = Math.min(ride.speed * dt, remaining);
    if (ride.running && remaining < 0.05) {
        step         = remaining;
        ride.speed   = 0;
        ride.running = false;
    }
    ride.distance += step;
    placeWagon(ride.distance);
    rollWheels(step);

    // 4. Le plongeur suit le wagon, et la caméra tourne avec lui dans les virages
    const angle = heading();
    playerRoot.rotation.y += Math.atan2(Math.sin(angle - lastHeading), Math.cos(angle - lastHeading));
    lastHeading = angle;
    rideWith();

    if (ride.speed > 0.1) startParticles();
    else                  stopParticles();

    if (!finished && ride.distance >= trackLength) {
        finished = true;
        getOff();
        showEndScreen();
    }
});
