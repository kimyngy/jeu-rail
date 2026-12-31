import { LoadAssetContainerAsync, PBRMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { scene } from "./base.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { getTrackPoint, getTrackTangent, trackLength } from "./track.ts";
import { DOOR, SEA, WHALE } from "./config.ts";
import { ride } from "./wagon_state.ts";
import { addPhotoSubject } from "./photo.ts";
import { limitLights } from "./quay.ts";
import { cameraPivot, playerOnBoard, playerRoot } from "./player.ts";

/*
    Les baleines : une maman et son petit nagent au loin pendant la descente, et une grande
    baleine vient avec son bébé à la rencontre du joueur au bout des rails.
    Modèle : "Low poly animated Cartoon Whale" par Blue Colossus Studio (Sketchfab), licence CC-BY 4.0.
 */

const SCALE    = 28;  // Le modèle mesure moins d'un mètre
const CALF     = 0.4; // Taille du bébé par rapport à sa maman
const START_AT = 75;  // Distance restante à partir de laquelle elle arrive : on la voit venir
const DURATION = 10;  // Secondes pour arriver
const HEAD_YAW = Math.PI;   // Correction pour que la tête regarde vers le joueur

const end     = getTrackPoint(trackLength);
const forward = getTrackTangent(trackLength).multiplyByFloats(1, 0, 1).normalize();
// Elle vient du large, droit devant, et s'arrête juste après la fin des rails
const meeting = end.add(forward.scale(26)).add(new Vector3(0, 1.5, 0));
const origin  = end.add(forward.scale(150)).add(new Vector3(0, 1.5, 0));
// Tournée vers le joueur, bien de face
const facing  = Math.atan2(-forward.x, -forward.z) + HEAD_YAW;

const root = new TransformNode("whaleEnd.root", scene);
root.position.copyFrom(origin);
root.rotation.y = facing;
root.setEnabled(false);
// Le bébé nage à côté, à gauche de sa maman et un peu plus près du joueur
const calfRoot = new TransformNode("whaleEnd.calf", scene);
calfRoot.setEnabled(false);
const calfOffset = new Vector3(forward.z, 0, -forward.x).scale(-11).add(forward.scale(-6)).add(new Vector3(0, 6, 0));

// La maman et son petit, visibles au loin pendant la descente
const family = new TransformNode("whaleFar.root", scene);
family.setEnabled(false);
const familyCalf = new TransformNode("whaleFar.calf", scene);
familyCalf.parent = family;
familyCalf.position.set(11, 2, 5);

let swim: (() => void) | undefined; // Lance la nage, une fois le modèle chargé

LoadAssetContainerAsync("/baleine.glb", scene).then(container => {
    const strokes = [[root, SCALE, 1], [calfRoot, SCALE * CALF, 1.3], [family, SCALE * 0.7, 0.8], [familyCalf, SCALE * 0.7 * CALF, 1.2]].map(([parent, scale, speed]) => {
        const copy  = container.instantiateModelsToScene(name => name, false);
        const whale = copy.rootNodes[0] as TransformNode;
        whale.parent = parent as TransformNode;
        whale.scaling.scaleInPlace(scale as number); // Conserve le miroir propre aux fichiers glTF
        for (const mesh of whale.getChildMeshes()) {
            mesh.isPickable = false;
            mesh.alwaysSelectAsActiveMesh = true; // Ses os la font dépasser de sa boîte d'origine
            const material = mesh.material;
            if (!(material instanceof PBRMaterial)) continue;
            material.fogEnabled      = false; // On la voit arriver de loin
            material.metallic        = 0;
            material.roughness       = 0.8;
            material.emissiveTexture = material.albedoTexture;
            material.emissiveColor.set(0.35, 0.35, 0.35);
        }
        copy.animationGroups.forEach(group => group.stop());
        const group = copy.animationGroups.find(g => g.name.includes("swimming"))!;
        return () => group.start(true, speed as number); // Le bébé bat plus vite
    });
    limitLights();
    let swimming = false;
    swim = () => {
        if (swimming) return;
        swimming = true;
        strokes.forEach(start => start());
    };
});

addPhotoSubject({
    id: "baleine", radius: 8, range: 110,
    position: () => root.position.add(new Vector3(0, 8, 0)), visible: () => root.isEnabled(),
});

let progress = 0;
let time     = 0;
let lookTime = 0; // Temps passé à tourner le regard vers elle, une fois arrivé
hooksRenderLoop.set("whaleEnd.arrive", (dt: number) => {
    if (!swim || (ride.distance < trackLength - START_AT && progress === 0)) return;
    if (progress === 0) {
        root.setEnabled(true);
        calfRoot.setEnabled(true);
        swim();
    }
    time += dt;
    const before = progress;
    progress = Math.min(progress + dt / DURATION, 1);
    const eased = 1 - (1 - progress) ** 2; // Elle ralentit en arrivant
    Vector3.LerpToRef(origin, meeting, eased, root.position);
    root.position.y += Math.sin(time * 0.8) * 0.5;
    // Arrivés, ils continuent de nager en tournant doucement sur place
    root.position.x += Math.sin(time * 0.5) * 1.2 * eased;
    root.position.z += Math.cos(time * 0.5) * 1.2 * eased;
    root.position.addToRef(calfOffset, calfRoot.position);
    calfRoot.position.y += Math.sin(time * 1.6) * 0.8;
    // Tout près, elle tourne un peu la tête : on voit alors son œil et son sourire
    const turnHead = Math.max((progress - 0.7) / 0.3, 0);
    root.rotation.y = facing + 0.35 * turnHead * turnHead * (3 - 2 * turnHead);
    calfRoot.rotation.y = root.rotation.y + Math.sin(time * 0.9) * 0.2;
    // Le regard se relève pour la voir venir
    const blend = Math.min(dt * 1.5, 1);
    if (before < 1) cameraPivot.rotation.x += (-0.02 - cameraPivot.rotation.x) * blend;
    // Au bout des rails, le plongeur descend : on le tourne vers elle (il reste libre ensuite)
    if (!playerOnBoard && ride.distance >= trackLength - 0.5 && lookTime < 2) {
        lookTime += dt;
        const turn = Math.atan2(meeting.x - playerRoot.position.x, meeting.z - playerRoot.position.z) - playerRoot.rotation.y;
        playerRoot.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(dt * 2.5, 1);
        cameraPivot.rotation.x += (-0.1 - cameraPivot.rotation.x) * blend;
    }
});

/* LA MAMAN ET SON PETIT : une grande ellipse au loin, puis ils viennent à la rencontre */
const side      = new Vector3(forward.z, 0, -forward.x); // La droite du joueur à l'arrivée
const familyEnd = end.add(forward.scale(46)).add(side.scale(22)).add(new Vector3(0, 4, 0));
const profile   = Math.atan2(-side.x, -side.z);          // De profil, tournés vers le centre
let approach = 0;
let farTime  = 0;
let started  = false;
addPhotoSubject({
    id: "baleine", radius: 6, range: 90,
    position: () => family.position.add(new Vector3(0, 5, 0)), visible: () => family.isEnabled(),
});
hooksRenderLoop.set("whaleFar.swim", (dt: number) => {
    // Invisibles tant qu'on n'a pas franchi la paroi
    const camera  = scene.activeCamera;
    const visible = !!camera && camera.globalPosition.z > DOOR.INITIAL_POS.z - 2 && camera.globalPosition.y < SEA.LEVEL;
    if (family.isEnabled() !== visible) family.setEnabled(visible);
    if (visible && !started && swim) {
        swim();
        started = true;
    }
    farTime += dt;
    const angle = farTime * (Math.PI * 2 / WHALE.PERIOD);
    family.position.set(
        WHALE.CENTER.x + Math.cos(angle) * WHALE.RADIUS_X,
        WHALE.CENTER.y + Math.sin(farTime * 0.4) * 0.5,
        WHALE.CENTER.z + Math.sin(angle) * WHALE.RADIUS_Z
    );
    // La tête du modèle pointe à l'opposé : on ajoute un demi-tour
    let heading = Math.atan2(-Math.sin(angle) * WHALE.RADIUS_X, Math.cos(angle) * WHALE.RADIUS_Z);
    if (ride.distance > trackLength - 60) approach = Math.min(approach + dt / 7, 1);
    if (approach > 0) {
        const t = approach * approach * (3 - 2 * approach);
        Vector3.LerpToRef(family.position, familyEnd.add(new Vector3(0, Math.sin(farTime * 0.6) * 0.5, 0)), t, family.position);
        heading += Math.atan2(Math.sin(profile - heading), Math.cos(profile - heading)) * t;
    }
    family.rotation.y = heading + Math.PI;
});
