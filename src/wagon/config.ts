import { Color3, Vector3 } from "@babylonjs/core";

export const DEBUG      = false;
export const TRACK      = {
    // Points de passage du trajet (les numéros servent aux zones ci-dessous)
    CONTROL_POINTS     : [
        new Vector3(0, 1, -6), // 0 : quai de départ, hors de l'eau
        new Vector3(0, 1, 0),
        new Vector3(0, 1, 10),
        new Vector3(0, -1, 22), // 3 : plongée
        new Vector3(2, -3.6, 36), // 4 à 14 : première spirale
        new Vector3(6.7, -4.4, 47.3),
        new Vector3(18, -5.3, 52),
        new Vector3(29.3, -6.1, 47.3),
        new Vector3(34, -7, 36),
        new Vector3(29.3, -7.8, 24.7),
        new Vector3(18, -8.6, 20),
        new Vector3(6.7, -9.5, 24.7),
        new Vector3(2, -10.3, 36),
        new Vector3(6.7, -11.2, 47.3),
        new Vector3(18, -12, 52),
        new Vector3(34, -12, 55), // 15 : zigzag dans le récif
        new Vector3(48, -10.6, 66),
        new Vector3(46, -9.5, 82),
        new Vector3(30, -11.2, 89),
        new Vector3(10, -13, 90),
        new Vector3(-4, -11, 101),
        new Vector3(-3, -9.5, 114),
        new Vector3(4, -10.8, 126),
        new Vector3(15, -12, 133),
        new Vector3(21, -12, 141),
        new Vector3(22, -12, 149),
        new Vector3(22, -12, 155.5),
        new Vector3(22, -12, 162), // 27 : porte
        new Vector3(22, -12, 170),
        new Vector3(22, -12, 180),
        new Vector3(25, -12.2, 191),
        new Vector3(30, -12, 202), // 31 à 41 : deuxième spirale, vers les profondeurs
        new Vector3(34.7, -12.8, 213.3),
        new Vector3(46, -13.6, 218),
        new Vector3(57.3, -14.4, 213.3),
        new Vector3(62, -15.2, 202),
        new Vector3(57.3, -16, 190.7),
        new Vector3(46, -16.8, 186),
        new Vector3(34.7, -17.6, 190.7),
        new Vector3(30, -18.4, 202),
        new Vector3(34.7, -19.2, 213.3),
        new Vector3(46, -20, 218),
        new Vector3(60, -19.8, 221), // 42 : arrivée au sanctuaire
        new Vector3(74, -18.5, 216),
        new Vector3(86, -17.2, 208),
        new Vector3(100, -17, 206),
    ],
    // Portions suspendues : le sol y est une passerelle, car les rails passent en dessous
    DECK_ZONES         : [[2, 14], [28, 41]],
    DECK_THICKNESS     : 0.6,
    SAMPLES_PER_SEGMENT: 24,
    WALK_HALF_WIDTH    : 6,    // Distance maximale du plongeur par rapport aux rails
    GROUND_HALF_WIDTH  : 7,    // Demi-largeur du banc de sable
    SLOPE_WIDTH        : 3,    // Largeur des pentes sur les côtés
    GROUND_OFFSET      : 0.06, // Le sable passe juste sous les traverses
};
// Les six mondes : portion de rails (numéros des points de passage) et couleur de l'eau
export const ZONES = [
    { id: "plage",   name: "La plage",               from: 0,  to: 3,  waterColor: "#137a92", ambientColor: "#8ff0ff" },
    { id: "foret",   name: "La forêt d'algues",      from: 3,  to: 14, waterColor: "#1c7a48", ambientColor: "#c4ff9a" },
    { id: "village", name: "Le village des crabes",  from: 14, to: 20, waterColor: "#168fa8", ambientColor: "#b4fff0" },
    { id: "grotte",  name: "La grotte aux méduses",  from: 20, to: 27, waterColor: "#3a2270", ambientColor: "#b9a0ff" },
    { id: "volcan",  name: "Le volcan à bulles",     from: 27, to: 38, waterColor: "#241f52", ambientColor: "#ffb48a" },
    { id: "lagon",   name: "Le sanctuaire de la baleine", from: 38, to: 45, waterColor: "#1173a8", ambientColor: "#cdf6ff" },
] as const;
// Centres des deux spirales (vus de dessus)
export const SPIRALS = [{ x: 18, z: 36 }, { x: 46, z: 202 }];
// L'hôtel de départ, derrière le début des rails
export const HOTEL      = {
    X: -28, Z: -22.6,                  // Centre de la pièce, à l'écart des rails
    HALF_WIDTH: 4, HALF_DEPTH: 3.5,
    FLOOR: 0.95, HEIGHT: 4.2,
    DOOR_HALF: 1.5, DOOR_HEIGHT: 3.3,
};
// Le village : zones où l'on peut marcher [x min, x max, z min, z max]
export const VILLAGE    = {
    WALK: [
        [-31.7, -24.3, -25.8, -18.6], // La chambre d'hôtel
        [-36, -20, -19.4, -11],       // Devant l'hôtel
        [-42.2, -19, -13.4, 8.3],     // La place
        [-42.2, -19, 7.5, 16.8],      // La plage
        [-20.5, -3, -8, 6.8],         // La rue de l'embarquement
    ],
    AREA: [-67, -3, -55, 21],     // Terrain plat, sans palmiers au hasard
};
export const ISLAND     = {
    // Contour : la plage du quai, réunie à une grande terre à l'arrière (centre et rayons)
    SHAPES: [
        { x: -20, z: -8,  radiusX: 42, radiusZ: 32 },
        { x: -66, z: -62, radiusX: 76, radiusZ: 64 },
    ],
    // Reliefs : sommet, hauteur et largeur
    HILLS : [
        { x: -76, z: -80, height: 24, size: 16 }, // La montagne
        { x: -108, z: -54, height: 11, size: 11 },
        { x: -36, z: -92, height: 9,  size: 12 },
    ],
    PALM_COUNT: 90,
};
export const SEA        = {
    LEVEL            : 0,     // Hauteur de la surface
    BED_LEVEL        : -26,   // Hauteur du fond marin
    SIZE             : 1200,
    SURFACE_COLOR    : Color3.FromHexString("#2fa9cf"),
    SURFACE_ALPHA    : 0.7,  // Vue de dessous
    SURFACE_ALPHA_ABOVE: 0.95, // Vue de dessus
    WAVE_REPEAT      : 120,
    WAVE_STRENGTH    : 0.3,
    WAVE_SPEED       : 0.018,
    // Ambiance sous l'eau
    FOG_COLOR        : Color3.FromHexString("#137a92"),
    FOG_DENSITY      : 0.014,
    AMBIENT_SKY      : Color3.FromHexString("#8ff0ff"),
    AMBIENT_GROUND   : Color3.FromHexString("#2c6a80"),
    AMBIENT_INTENSITY: 1.3,
    SUN_INTENSITY    : 0.7,
};
export const WAGON      = {
    WIDTH      : 1,    // Largeur du wagon
    HEIGHT     : 1.2,  // Hauteur du wagon
    DEPTH      : 1.6,  // Profondeur du wagon
    THICKNESS  : 0.05, // Épaisseur des bords
    INITIAL_POS: new Vector3(0, 0, 0),
    START_DISTANCE: 8, // Distance du wagon depuis le début des rails
    SPEED      : 5,  // Vitesse normale
    SLOW_SPEED : 3,  // Vitesse dans les passages à admirer
    DOWNHILL_BOOST: 3,    // Vitesse ajoutée dans les descentes
    DOWNHILL_SLOPE: 0.07, // Pente à partir de laquelle tout ce bonus s'applique
    UPHILL_SLOW   : 1,  // Vitesse retirée dans les montées
    ACCELERATION : 3,
    BRAKING      : 4,
    BOARD_RANGE  : 2.9, // Distance maximale pour monter
    DOOR_STOP_GAP: 4,  // Distance d'arrêt avant le centre de la porte
    FLOOR_HEIGHT : 0.55, // Hauteur du plancher au-dessus des rails
    WALL_HEIGHT  : 0.65,
    WHEEL_RADIUS : 0.22,
    BODY_SCALE   : 1.3,  // Agrandissement de la carrosserie
    SEAT_DROP    : 0.3,  // De combien le plongeur s'abaisse en s'asseyant
    // Passages à admirer, en numéros de points de passage (voir TRACK.CONTROL_POINTS)
    SCENIC_ZONES : [[5, 13], [18, 22], [32, 40]],
};
export const DOOR       = {
    INITIAL_POS    : new Vector3(22, -12, 162), // Au sol, au milieu de la paroi
    // Paroi et tunnel
    TUNNEL_RADIUS  : 2.6,
    CENTER_HEIGHT  : 1.8,  // Hauteur du centre du tunnel et de la porte
    WALL_DEPTH     : 4,
    WALL_HALF_WIDTH: 40,
    WALL_TOP       : 11.5, // Juste sous la surface de la mer
    // Porte
    DOOR_RADIUS    : 2.7,
    DOOR_THICKNESS : 0.4,
    LIFT           : 5.6,  // Montée à l'ouverture
};
// La maman et son petit qui nagent au loin pendant la descente
export const WHALE      = {
    CENTER  : new Vector3(96, -11, 238), // Au-delà de la paroi
    RADIUS_X: 40,
    RADIUS_Z: 8,
    PERIOD  : 100, // Secondes pour un tour
};
export const LEVER      = {
    USE_RANGE      : 2.6, // Distance maximale pour l'actionner
    INITIAL_POS    : new Vector3(19, -12, 156),
    // Base circulaire
    BASE_RADIUS    : .6,
    BASE_WIDTH     : .4,
    // Manche
    HANDLE_RADIUS  : .2,
    HANDLE_LENGTH  : 1.6,
    // Poignet
    GRIP_RADIUS    : .25,
    GRIP_LENGTH    : .6,
    // LED
    LED_RADIUS     : .1,
    LED_LIGHT_ON   : new Color3(0, 1, .2),
    LED_LIGHT_OFF  : new Color3(1, .2, 0),
    // Zone de collision
    ZONE_RADIUS    : 4,
    ZONE_SEGMENTS  : 16,
};
export const RAILS      = {
    GAUGE          : .4, // Espace entre les rails en métal
    SLEEPER_SPACING: .5, // Espace entre les traverses
};
export const CHEST      = {
    // L'œuf surprise (modèle GLB), sur le quai de départ
    INITIAL_POS: new Vector3(-3, 0.94, 5),
    YAW        : -Math.PI / 2, // La porte face au départ du joueur
    SCALE      : 1.5,
    OPEN_FRAME : 100, // Image de l'animation où il est ouvert
    OPEN_SPEED : 60,  // Images par seconde
    USE_RANGE  : 2.6, // Distance maximale pour l'actionner
};
export const PLAYER     = {
    // Morphologie
    DIAMETER    : .8,  // Largeur du personnage
    HEIGHT      : 2.1, // Hauteur du personnge
    // Position initiale
    INITIAL_POS : new Vector3(-28, 1, -22.6), // Dans l'hôtel
    INITIAL_YAW : 0, // Tourné vers la porte
    // Caméra
    CAM_DISTANCE: 4,   // Distance de la caméra derrière le personnage
    BOARD_CAM_DISTANCE: 6.5, // À bord : caméra plus reculée
    BOARD_CAM_HEIGHT  : 1.2,
    CAM_HEIGHT  : 2.3, // Hauteur de la caméra par rapport aux pieds du personnage
};
export const ATMOSPHERE = {
    // Ciel
    SKY_SIZE     : 1000, // Diamètre du ciel (en unités)
    SKY_COLORS   : [     // Dégradé du ciel : du zénith vers l'horizon
        "#5aa6e0", // Zénith : bleu franc
        "#74b8e8",
        "#9fd0ee",
        "#d2e6e4",
        "#ffdfb4", // Horizon : pêche, autour du soleil
    ],
    // Soleil
    SUN_DISTANCE : 400,  // Distance du soleil par rapport à l'origine
    SUN_DIR      : new Vector3(-0.6, -0.15, -1).normalize(), // Direction des rayons : soleil bas sur la mer
    SUN_COLOR    : Color3.FromHexString("#ffe6cc"),
    SUN_INTENSITY: 0.75,
    SUN_DISK_SIZE: 40,
    SUN_DISK_GLOW: new Color3(1, 0.85, 0.6).scale(3), // > 1 : le bloom le fera rayonner
    // Lumière ambiante
    AMBIENT_SKY      : Color3.FromHexString("#f1f0ee"),
    AMBIENT_GROUND   : Color3.FromHexString("#c4aa96"),
    AMBIENT_INTENSITY: 1.1,
    // Brouillard
    FOG_COLOR    : Color3.FromHexString("#d8d3c8"), // Proche de la couleur de l'horizon
    FOG_DENSITY  : 0.0016,
    // Post-traitement
    EXPOSURE       : 0.86,
    CONTRAST       : 1.45,
    BLOOM_THRESHOLD: 0.85,
    BLOOM_WEIGHT   : 0.4,
    BLOOM_KERNEL   : 64,
    BLOOM_SCALE    : 0.5,
};
export const CONTROLS   = {
    // Clavier
    MOVE_SPEED       : 3.6, // Marche un peu ralentie sous l'eau
    TURN_SPEED       : 2.2, // Radians par seconde
    // Souris
    MOUSE_SENSITIVITY: 0.005, // Radians par pixel
    PITCH_MIN        : -Math.PI/8,   // Hauteur max, en radians
    PITCH_MAX        : Math.PI/2,    // Hauteur min, en radians
};
