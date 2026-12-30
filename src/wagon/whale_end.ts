import { AnimationGroup, ImportMeshAsync, PBRMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { scene } from "./base.ts";
import { hooksRenderLoop } from "./controls/refresh.ts";
import { getTrackPoint, getTrackTangent, trackLength } from "./track.ts";
import { ride } from "./wagon_state.ts";
import { hideDistantWhale } from "./whale.ts";
import { addPhotoSubject } from "./photo.ts";
import { cameraPivot } from "./player.ts";

/*
    La rencontre finale : une grande baleine nage à la rencontre du joueur au bout des rails.
    Modèle : "Low poly animated Cartoon Whale" par Blue Colossus Studio (Sketchfab), licence CC-BY 4.0.
 */

const SCALE    = 29;  // Le modèle mesure moins d'un mètre
const START_AT = 60;  // Distance restante à partir de laquelle elle arrive
const DURATION = 9;   // Secondes pour arriver

const end     = getTrackPoint(trackLength);
const forward = getTrackTangent(trackLength).multiplyByFloats(1, 0, 1).normalize();
// Elle vient du large, droit devant, et s'arrête juste après la fin des rails
const meeting = end.add(forward.scale(28)).add(new Vector3(0, 0.8, 0));
const origin  = end.add(forward.scale(95)).add(new Vector3(0, 0.8, 0));
// Tournée vers le joueur, de trois quarts pour qu'on la voie bien
const facing  = Math.atan2(-forward.x, -forward.z) + 0.6;

const root = new TransformNode("whaleEnd.root", scene);
root.position.copyFrom(origin);
root.rotation.y = facing;
root.setEnabled(false);

let swim: AnimationGroup | undefined;
let idle: AnimationGroup | undefined;

ImportMeshAsync("/baleine.glb", scene).then(model => {
    const whale = model.meshes[0];
    whale.parent = root;
    whale.scaling.scaleInPlace(SCALE); // Conserve le miroir propre aux fichiers glTF
    for (const mesh of whale.getChildMeshes()) {
        mesh.isPickable = false;
        mesh.alwaysSelectAsActiveMesh = true; // Ses os la font dépasser de sa boîte d'origine
        const material = mesh.material;
        if (!(material instanceof PBRMaterial)) continue;
        material.fogEnabled        = false; // On la voit arriver de loin
        material.metallic          = 0;
        material.roughness         = 0.8;
        material.emissiveTexture   = material.albedoTexture;
        material.emissiveColor.set(0.35, 0.35, 0.35);
    }
    model.animationGroups.forEach(group => group.stop());
    swim = model.animationGroups.find(group => group.name.endsWith("swimming"));
    idle = model.animationGroups.find(group => group.name.endsWith("idle"));
});

addPhotoSubject({
    id: "baleine", radius: 8, range: 110,
    position: () => root.position.add(new Vector3(0, 8, 0)), visible: () => root.isEnabled(),
});

let progress = 0;
let time     = 0;
hooksRenderLoop.set("whaleEnd.arrive", (dt: number) => {
    if (!swim || (ride.distance < trackLength - START_AT && progress === 0)) return;
    if (progress === 0) {
        root.setEnabled(true);
        hideDistantWhale();
        swim.start(true);
    }
    time += dt;
    const before = progress;
    progress = Math.min(progress + dt / DURATION, 1);
    const eased = 1 - (1 - progress) ** 3; // Elle ralentit en arrivant
    Vector3.LerpToRef(origin, meeting, eased, root.position);
    root.position.y += Math.sin(time * 0.8) * 0.5;
    // La caméra se relève doucement pour la voir en entier (le joueur reste libre ensuite)
    if (before < 1) cameraPivot.rotation.x += (-0.1 - cameraPivot.rotation.x) * Math.min(dt * 1.5, 1);
    // Arrivée : elle reste près du joueur en se laissant flotter
    if (before < 1 && progress === 1 && idle) {
        swim.stop();
        idle.start(true);
    }
});
