import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector3 } from "@babylonjs/core";
import { scene } from "./base.ts";
import { DEBUG, RAILS, TRACK } from "./config.ts";
import { getLateral, getTrackPoint, getTrackTangent, trackLength, trackPoints } from "./track.ts";

// Chargement des configurations
const { GAUGE, SLEEPER_SPACING } = RAILS;

// Debug : affichage des points de passage.
if( DEBUG ) {
    TRACK.CONTROL_POINTS.forEach((point, i) => {
        const marker = MeshBuilder.CreateSphere(`rails.debug.${i}`, {segments:1, diameter:.4}, scene);
        marker.position = point.clone();
    });
}

/* RAILS */
const metal = new StandardMaterial("rails.metal", scene);
metal.diffuseColor  = Color3.FromHexString("#b8c4d0");
metal.specularColor = Color3.White();
metal.emissiveColor = Color3.FromHexString("#1c242c"); // Reste lisible dans l'eau

// Profil d'extrusion : un carré centré
const shape = [
    new Vector3(-0.05, -0.05, 0),
    new Vector3(0.05, -0.05, 0),
    new Vector3(0.05, 0.05, 0),
    new Vector3(-0.05, 0.05, 0),
    new Vector3(-0.05, -0.05, 0),
];
// Génération des deux barres en extrudant le profil le long du trajet
for (const side of [-1, 1]) {
    const path = trackPoints.map((point, i) => {
        const p = point.add(getLateral(i).scale(side * GAUGE));
        p.y += 0.04;
        return p;
    });
    const rail = MeshBuilder.ExtrudeShape(`rails.rail.${side}`, { shape, path, cap: Mesh.CAP_ALL }, scene);
    rail.material = metal;
    rail.convertToFlatShadedMesh();
}

/* TRAVERSES */
const wood = new StandardMaterial("rails.wood", scene);
wood.diffuseColor  = Color3.FromHexString("#7a4a2a");
wood.specularColor = Color3.Black();

// Le modèle de traverse, invisible : il ne sert qu'à créer les instances
const sleeperModel     = MeshBuilder.CreateBox("sleeperModel", { width:1.2, height:0.06, depth:0.2 }, scene);
sleeperModel.material  = wood;
sleeperModel.isVisible = false;
const sleeperCount = Math.floor(trackLength / SLEEPER_SPACING);
for (let i = 0; i <= sleeperCount; i++) {
    const distance = i * SLEEPER_SPACING;
    const position = getTrackPoint(distance);
    const sleeper  = sleeperModel.createInstance(`rails.sleeper.${i}`);
    sleeper.position.copyFrom(position);
    sleeper.position.y -= 0.03; // sous les rails
    sleeper.lookAt(sleeper.position.add(getTrackTangent(distance))); // suit le sens du rail, y compris en pente
}
