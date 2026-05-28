import { describe, expect, it } from "vitest";

import {
  haversineDistance,
  initialBearing,
  type Coordinates,
} from "./bearing";

const MADRID: Coordinates = { lat: 40.4168, lon: -3.7038 };
const BARCELONA: Coordinates = { lat: 41.3874, lon: 2.1686 };

const CARDINAL_STEP_DEGREES = 0.01;

describe("haversineDistance", () => {
  it("returns ~505 km between Madrid and Barcelona", () => {
    const meters = haversineDistance(MADRID, BARCELONA);
    expect(meters).toBeGreaterThan(504_500);
    expect(meters).toBeLessThan(505_500);
  });

  it("returns 0 for identical points", () => {
    expect(haversineDistance(MADRID, MADRID)).toBe(0);
  });

  it("takes the short way across the antimeridian", () => {
    const east: Coordinates = { lat: 0, lon: 179 };
    const west: Coordinates = { lat: 0, lon: -179 };
    const meters = haversineDistance(east, west);
    expect(meters).toBeGreaterThan(222_300);
    expect(meters).toBeLessThan(222_500);
  });
});

describe("initialBearing", () => {
  it("returns 0° when the destination is directly north", () => {
    const north: Coordinates = {
      lat: MADRID.lat + CARDINAL_STEP_DEGREES,
      lon: MADRID.lon,
    };
    expect(initialBearing(MADRID, north)).toBe(0);
  });

  it("returns 180° when the destination is directly south", () => {
    const south: Coordinates = {
      lat: MADRID.lat - CARDINAL_STEP_DEGREES,
      lon: MADRID.lon,
    };
    expect(initialBearing(MADRID, south)).toBe(180);
  });

  it("returns ~90° when the destination is directly east", () => {
    const east: Coordinates = {
      lat: MADRID.lat,
      lon: MADRID.lon + CARDINAL_STEP_DEGREES,
    };
    expect(initialBearing(MADRID, east)).toBeCloseTo(90, 1);
  });

  it("returns ~270° when the destination is directly west", () => {
    const west: Coordinates = {
      lat: MADRID.lat,
      lon: MADRID.lon - CARDINAL_STEP_DEGREES,
    };
    expect(initialBearing(MADRID, west)).toBeCloseTo(270, 1);
  });

  it("returns ~90° crossing the antimeridian going east", () => {
    const from: Coordinates = { lat: 0, lon: 179 };
    const to: Coordinates = { lat: 0, lon: -179 };
    expect(initialBearing(from, to)).toBeCloseTo(90, 1);
  });
});
