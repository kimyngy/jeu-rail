import { Color3 } from "@babylonjs/core";
import { ZONES } from "./config.ts";
import { controlDistance } from "./track.ts";

/*
    Les six mondes traversés : chacun a sa portion de rails et sa couleur d'eau.
 */

export const zones = ZONES.map(zone => ({
    ...zone,
    start: controlDistance(zone.from),
    end  : controlDistance(zone.to),
    water  : Color3.FromHexString(zone.waterColor),
    ambient: Color3.FromHexString(zone.ambientColor),
}));

export type ZoneId = (typeof ZONES)[number]["id"];

export const zoneById = (id: ZoneId) => zones.find(zone => zone.id === id)!;
export const zoneAt   = (distance: number) => zones.find(zone => distance < zone.end) ?? zones[zones.length - 1];
