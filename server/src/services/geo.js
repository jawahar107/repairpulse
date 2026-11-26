import { AVG_SPEED_KMH, PREP_MINUTES } from '../config/index.js';

export function distanceKm(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const pointOf = (doc) => ({ lat: doc.location.coordinates[1], lng: doc.location.coordinates[0] });

/** Rough arrival estimate in minutes from distance. */
export const etaMinutes = (km) => Math.round(PREP_MINUTES + (km / AVG_SPEED_KMH) * 60);
