import {
    Color3, HighlightLayer, Material, MeshBuilder, PointerEventTypes, StandardMaterial, TransformNode
} from "@babylonjs/core";
import { scene } from "./base.ts";
import { DOOR, LEVER } from "./config.ts";
import { openDoor, closeDoor } from "./door.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { playerOnBoard, playerRoot } from "./player.ts";
import { doorDistance, ride } from "./wagon_state.ts";
import { showAlert } from "./hud.ts";
import { hooksMouseClick } from "./controls/mouse.ts";

// La porte ne doit pas se refermer sur le wagon (ou juste devant) ni sur le plongeur
function isPassageBusy(): boolean {
    const wagonNear  = ride.distance > doorDistance - 8 && ride.distance < doorDistance + 4;
    const playerNear = Math.abs(playerRoot.position.x - DOOR.INITIAL_POS.x) < 2.5 && Math.abs(playerRoot.position.z - DOOR.INITIAL_POS.z) < 3;
    return wagonNear || playerNear;
}

const LEVER_LENGTH     = 1; // Longueur du manche
const MANCHE_DIAMETER  = 0.1; // Épaisseur du manche
const BASE_HEIGHT      = 0.4; // Hauteur du socle
const BASE_DIAMETER    = 0.8; // Largeur du socle
const POIGNEE_DIAMETER = 0.34; // Largeur de la poignée
const POIGNEE_HEIGHT   = 0.28; // Longueur de la poignée
const ZONE_RADIUS      = LEVER.USE_RANGE; // Distance d'utilisation
const DEBUG_ZONE       = false; // Affiche la zone de proximité pour le debug
const ANGLE_OFF        = -Math.PI / 4; // Inclinaison quand le levier est désactivé
const ANGLE_ON         =  Math.PI / 4; // Inclinaison quand le levier est activé
const TILT_SPEED       = 6; // Vitesse de rotation, en radians par seconde

const leverRoot = new TransformNode("lever.root", scene); // Racine qui regroupe toutes les pièces du levier
leverRoot.position = LEVER.INITIAL_POS.clone(); // Copie la position configurée sans modifier la configuration

const base = MeshBuilder.CreateCylinder("lever.base", { diameter: BASE_DIAMETER, height: BASE_HEIGHT }, scene);
base.position.y = BASE_HEIGHT / 2; // Centre le socle pour que sa base repose au sol
base.parent = leverRoot; // Le socle est placé au sol

const pivot = new TransformNode("lever.pivot", scene);
pivot.position.y = BASE_HEIGHT; // Place l'axe au sommet du socle
pivot.rotation.z = ANGLE_OFF; // Position initiale du levier : désactivé
pivot.parent = leverRoot; // Le pivot sert d'axe pour basculer le manche

const manche = MeshBuilder.CreateCylinder("lever.manche", { diameter: MANCHE_DIAMETER, height: LEVER_LENGTH }, scene);
manche.position.y = LEVER_LENGTH / 2; // Le centre du manche est à mi-longueur du pivot
manche.parent = pivot;

const poignee = MeshBuilder.CreateCylinder("lever.poignee", {
    diameter: POIGNEE_DIAMETER,
    height: POIGNEE_HEIGHT
}, scene);
poignee.position.y = LEVER_LENGTH + POIGNEE_HEIGHT / 2; // Place la poignée au bout du manche
poignee.parent = pivot;

// Couleurs vives : socle bleu, manche blanc, poignée rouge et anneau jaune
function paint(name: string, hex: string): StandardMaterial {
    const material = new StandardMaterial(`lever.${name}`, scene);
    material.diffuseColor  = Color3.FromHexString(hex);
    material.emissiveColor = material.diffuseColor.scale(0.4);
    return material;
}
base.material    = paint("blue", "#2f7bff");
manche.material  = paint("white", "#ffffff");
poignee.material = paint("red", "#ff3b4e");
const ring = MeshBuilder.CreateTorus("lever.ring", { diameter: BASE_DIAMETER, thickness: 0.12 }, scene);
ring.position.y = BASE_HEIGHT;
ring.parent     = leverRoot;
ring.material   = paint("yellow", "#ffd21f");

const led = MeshBuilder.CreateSphere("lever.led", { diameter: 0.1 }, scene); // LED qui indique l'état du levier
led.position.y = LEVER_LENGTH + POIGNEE_HEIGHT + 0.05; // Place la LED juste au-dessus de la poignée
led.parent = pivot;

const ledMaterial = new StandardMaterial("lever.ledMaterial", scene);
led.material = ledMaterial; // Le matériau permet de changer la couleur de la LED

const collisionZone = MeshBuilder.CreateCylinder("lever.zone", {
    diameter: ZONE_RADIUS * 2, // Le diamètre vaut deux fois le rayon de détection
    height: 0.1,
    tessellation: 32
}, scene);
collisionZone.position.y = 0.05;
collisionZone.parent = leverRoot;
collisionZone.isPickable = false; // La zone visible ne gêne pas la sélection des objets
collisionZone.isVisible = DEBUG_ZONE; // Zone de proximité affichée en debug

const zoneMaterial = new StandardMaterial("lever.zoneMaterial", scene);
zoneMaterial.diffuseColor = new Color3(0.2, 0.8, 1);
zoneMaterial.emissiveColor = new Color3(0.05, 0.2, 0.25);
zoneMaterial.alpha = 0.12; // Faible opacité pour voir le décor au travers
zoneMaterial.transparencyMode = Material.MATERIAL_ALPHABLEND;
collisionZone.material = zoneMaterial;

const highlight = new HighlightLayer("lever.highlight", scene); // Contour lumineux du levier

function isPlayerInZone(): boolean {
    if (playerOnBoard) return false; // Il faut être descendu du wagonnet
    const dx = playerRoot.position.x - leverRoot.position.x;
    const dz = playerRoot.position.z - leverRoot.position.z;
    return Math.hypot(dx, dz) <= ZONE_RADIUS; // La zone est au sol, donc seule la distance horizontale compte
}

function setHighlighted(active: boolean): void {
    if (active) { // Ajoute le contour lumineux
        highlight.addMesh(base, Color3.Yellow()); // Le socle, le manche et la poignée sont éclairés ensemble
        highlight.addMesh(manche, Color3.Yellow());
        highlight.addMesh(poignee, Color3.Yellow());
    } else { // Retire le contour lumineux
        highlight.removeMesh(base);
        highlight.removeMesh(manche);
        highlight.removeMesh(poignee);
    }
}

function isPointerOnLever(): boolean {
    const hit = scene.pick( // Lance un rayon depuis le curseur pour savoir quelle pièce il vise
        scene.pointerX,
        scene.pointerY,
        (mesh) => mesh === base || mesh === manche || mesh === poignee
    );
    return Boolean(hit?.hit); // Vrai si le curseur touche une pièce du levier
}

let isOn = false; // Mémorise si le levier est activé
let startAngle = ANGLE_OFF; // Angle au début du mouvement actuel
let targetAngle = ANGLE_OFF; // Angle vers lequel le manche doit tourner
let midpointTriggered = false; // Empêche de répéter l'action au milieu du mouvement
let isPointerHoveringLever = false; // Mémorise si la souris survole le levier

function updateLed(active: boolean): void {
    const color = active ? new Color3(0.1, 1, 0.25) : new Color3(1, 0.15, 0.15); // Vert = activé, rouge = désactivé
    ledMaterial.diffuseColor = color; // Couleur visible sous la lumière de la scène
    ledMaterial.emissiveColor = color; // La LED produit aussi sa propre lumière
}

updateLed(false); // Au démarrage, le levier est désactivé

function onAnimationHalfway(): void {
    if (isOn) openDoor(); // À mi-course, la porte suit l'état du levier
    else      closeDoor(); // Si le levier est désactivé, la porte se ferme
}

export function toggleLever(): void {
    if (isOn && isPassageBusy()) {
        showAlert("Le passage est occupé : la porte reste ouverte");
        return;
    }
    isOn = !isOn; // Inverse l'état du levier
    startAngle = pivot.rotation.z; // Repart de l'angle actuel, même si le levier bouge déjà
    targetAngle = isOn ? ANGLE_ON : ANGLE_OFF; // Choisit l'angle correspondant au nouvel état
    midpointTriggered = false; // Autorise l'événement de mi-course pour ce mouvement
    updateLed(isOn);
}

hooksRenderLoop.set("lever.tilt", (dt: number) => {
    setHighlighted(isPlayerInZone() || isPointerHoveringLever);

    const diff = targetAngle - pivot.rotation.z; // L'écart donne le sens et la distance restante
    if (Math.abs(diff) < 0.001) {
        pivot.rotation.z = targetAngle;
        return;
    }

    const step = Math.sign(diff) * Math.min(Math.abs(diff), TILT_SPEED * dt); // dt règle la vitesse; min évite de dépasser la cible
    pivot.rotation.z += step;

    const totalDelta = targetAngle - startAngle; // Distance angulaire totale de ce mouvement
    if (!midpointTriggered && Math.abs(totalDelta) > 0.0001) {
        const currentDelta = pivot.rotation.z - startAngle; // Distance déjà parcourue depuis le départ
        if (Math.abs(currentDelta) >= Math.abs(totalDelta) / 2) {
            midpointTriggered = true; // Empêche de déclencher l'action plusieurs fois
            onAnimationHalfway();
        }
    }
});

scene.onPointerObservable.add((pointerInfo) => {
    if (pointerInfo.type === PointerEventTypes.POINTERMOVE) { // Survol : met à jour la surbrillance.
        isPointerHoveringLever = isPointerOnLever(); // Le survol inclut aussi le socle.
        setHighlighted(isPointerHoveringLever || isPlayerInZone());
    }
});

hooksMouseClick.set("lever.click", () => { // Clic sur le levier.
    if (!isPointerOnLever()) return;
    if (!isPlayerInZone()) showAlert("Approche-toi du levier, à pied, pour l'actionner");
    else toggleLever();
});

export { leverRoot };