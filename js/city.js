/* Compact nocturnal rooftop arena: bases, courtyard, catwalks, AABB collision. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pointInRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function addBox(city, spec) {
    const box = {
      x: spec.x,
      y: spec.y,
      w: spec.w,
      h: spec.h,
      top: spec.top == null ? 4.2 : spec.top,
      kind: spec.kind || "wall",
      team: spec.team || null,
    };
    city.solids.push(box);
    city.colliders.push(box);
    return box;
  }

  function addCrate(city, x, y, s, h) {
    const size = s || 1.5;
    return addBox(city, { x: x, y: y, w: size, h: size, top: h || 1.35, kind: "crate" });
  }

  function addPillar(city, x, y, r) {
    const rad = r || 0.7;
    const c = { type: "circle", x: x, y: y, r: rad, top: 4.6, kind: "pillar" };
    city.pillars.push(c);
    city.colliders.push(c);
    return c;
  }

  function generateCity(seed) {
    const rng = mulberry32(seed || 0x51f15e);
    const city = {
      seed: seed || 0x51f15e,
      solids: [],
      colliders: [],
      pillars: [],
      platforms: [],
      ramps: [],
      pads: [],
      boosts: [],
      portals: [],
      lights: [],
      covers: [],
      skyline: [],
      flags: {
        dobro: { x: 11.2, y: 28 },
        zlo: { x: 78.8, y: 28 },
      },
      spawns: {
        dobro: [
          { x: 13.8, y: 24.2, angle: 0 },
          { x: 13.8, y: 31.8, angle: 0 },
          { x: 15.6, y: 22.4, angle: 0 },
          { x: 15.6, y: 33.6, angle: 0 },
        ],
        zlo: [
          { x: 76.2, y: 24.2, angle: Math.PI },
          { x: 76.2, y: 31.8, angle: Math.PI },
          { x: 74.4, y: 22.4, angle: Math.PI },
          { x: 74.4, y: 33.6, angle: Math.PI },
        ],
      },
      pickups: [
        { id: 1, kind: "medkit", x: 26.5, y: 18.4 },
        { id: 2, kind: "shield", x: 26.5, y: 37.6 },
        { id: 3, kind: "medkit", x: 63.5, y: 37.6 },
        { id: 4, kind: "shield", x: 63.5, y: 18.4 },
        { id: 5, kind: "power", x: 45, y: 28 },
        { id: 6, kind: "overcharge", x: 45, y: 6.15 },
        { id: 7, kind: "overcharge", x: 45, y: 49.85 },
      ],
      layout: 3,
    };

    addBox(city, { x: 0, y: 0, w: WORLD.w, h: 1.35, top: 7.4, kind: "wall" });
    addBox(city, { x: 0, y: WORLD.h - 1.35, w: WORLD.w, h: 1.35, top: 7.4, kind: "wall" });
    addBox(city, { x: 0, y: 0, w: 1.35, h: WORLD.h, top: 7.4, kind: "wall" });
    addBox(city, { x: WORLD.w - 1.35, y: 0, w: 1.35, h: WORLD.h, top: 7.4, kind: "wall" });

    addBox(city, { x: 3.2, y: 17.4, w: 13.4, h: 1.15, top: 4.8, kind: "base", team: "dobro" });
    addBox(city, { x: 3.2, y: 37.45, w: 13.4, h: 1.15, top: 4.8, kind: "base", team: "dobro" });
    addBox(city, { x: 3.2, y: 17.4, w: 1.2, h: 6.2, top: 5.4, kind: "base", team: "dobro" });
    addBox(city, { x: 3.2, y: 32.4, w: 1.2, h: 6.2, top: 5.4, kind: "base", team: "dobro" });
    addPillar(city, 16.4, 20.2, 0.62);
    addPillar(city, 16.4, 35.8, 0.62);

    addBox(city, { x: 73.4, y: 17.4, w: 13.4, h: 1.15, top: 4.8, kind: "base", team: "zlo" });
    addBox(city, { x: 73.4, y: 37.45, w: 13.4, h: 1.15, top: 4.8, kind: "base", team: "zlo" });
    addBox(city, { x: 85.6, y: 17.4, w: 1.2, h: 6.2, top: 5.4, kind: "base", team: "zlo" });
    addBox(city, { x: 85.6, y: 32.4, w: 1.2, h: 6.2, top: 5.4, kind: "base", team: "zlo" });
    addPillar(city, 73.6, 20.2, 0.62);
    addPillar(city, 73.6, 35.8, 0.62);

    city.platforms.push({ x: 40.4, y: 23.4, w: 9.2, h: 9.2, height: 1.42, kind: "center" });
    city.ramps.push({ x: 36.6, y: 25.6, w: 3.8, h: 4.8, axis: "x", h0: 0, h1: 1.42, kind: "ramp" });
    city.ramps.push({ x: 49.6, y: 25.6, w: 3.8, h: 4.8, axis: "x", h0: 1.42, h1: 0, kind: "ramp" });
    addBox(city, { x: 40.4, y: 23.4, w: 9.2, h: 0.38, top: 1.42, kind: "platform" });
    addBox(city, { x: 40.4, y: 32.22, w: 9.2, h: 0.38, top: 1.42, kind: "platform" });
    addBox(city, { x: 40.4, y: 23.4, w: 0.38, h: 2.2, top: 1.42, kind: "platform" });
    addBox(city, { x: 40.4, y: 30.4, w: 0.38, h: 2.2, top: 1.42, kind: "platform" });
    addBox(city, { x: 49.22, y: 23.4, w: 0.38, h: 2.2, top: 1.42, kind: "platform" });
    addBox(city, { x: 49.22, y: 30.4, w: 0.38, h: 2.2, top: 1.42, kind: "platform" });

    city.platforms.push({ x: 22.4, y: 4.6, w: 45.2, h: 3.15, height: 3.35, kind: "catwalk" });
    city.platforms.push({ x: 22.4, y: 48.25, w: 45.2, h: 3.15, height: 3.35, kind: "catwalk" });
    city.ramps.push({ x: 18.2, y: 4.6, w: 4.2, h: 3.15, axis: "x", h0: 0, h1: 3.35, kind: "ramp" });
    city.ramps.push({ x: 67.6, y: 4.6, w: 4.2, h: 3.15, axis: "x", h0: 3.35, h1: 0, kind: "ramp" });
    city.ramps.push({ x: 18.2, y: 48.25, w: 4.2, h: 3.15, axis: "x", h0: 0, h1: 3.35, kind: "ramp" });
    city.ramps.push({ x: 67.6, y: 48.25, w: 4.2, h: 3.15, axis: "x", h0: 3.35, h1: 0, kind: "ramp" });

    addCrate(city, 24.2, 16.6, 1.7, 1.4);
    addCrate(city, 27.4, 16.6, 1.45, 1.15);
    addCrate(city, 24.2, 38.0, 1.7, 1.4);
    addCrate(city, 27.4, 38.2, 1.45, 1.15);
    addCrate(city, 61.2, 16.6, 1.7, 1.4);
    addCrate(city, 64.1, 16.6, 1.45, 1.15);
    addCrate(city, 61.2, 38.0, 1.7, 1.4);
    addCrate(city, 64.1, 38.2, 1.45, 1.15);
    addCrate(city, 33.4, 21.2, 1.55, 1.25);
    addCrate(city, 55.0, 33.4, 1.55, 1.25);
    addCrate(city, 33.4, 33.6, 1.55, 1.25);
    addCrate(city, 55.0, 21.2, 1.55, 1.25);

    addBox(city, { x: 30.6, y: 20.4, w: 2.6, h: 0.55, top: 1.55, kind: "barrier" });
    addBox(city, { x: 56.8, y: 35.05, w: 2.6, h: 0.55, top: 1.55, kind: "barrier" });
    addBox(city, { x: 30.6, y: 35.05, w: 2.6, h: 0.55, top: 1.55, kind: "barrier" });
    addBox(city, { x: 56.8, y: 20.4, w: 2.6, h: 0.55, top: 1.55, kind: "barrier" });

    addPillar(city, 31.8, 28, 0.78);
    addPillar(city, 58.2, 28, 0.78);
    addPillar(city, 45, 16.4, 0.7);
    addPillar(city, 45, 39.6, 0.7);
    addPillar(city, 22.8, 28, 0.66);
    addPillar(city, 67.2, 28, 0.66);

    city.pads.push({ x: 29.2, y: 13.6, r: 1.25, boostX: 1.4, boostY: -7.4, boostZ: 15.4 });
    city.pads.push({ x: 60.8, y: 42.4, r: 1.25, boostX: -1.4, boostY: 7.4, boostZ: 15.4 });
    city.pads.push({ x: 29.2, y: 42.4, r: 1.25, boostX: 1.4, boostY: 7.4, boostZ: 15.4 });
    city.pads.push({ x: 60.8, y: 13.6, r: 1.25, boostX: -1.4, boostY: -7.4, boostZ: 15.4 });
    city.pads.push({ x: 45.0, y: 12.1, r: 1.2, boostX: 0, boostY: -8.4, boostZ: 16.2 });
    city.pads.push({ x: 45.0, y: 43.9, r: 1.2, boostX: 0, boostY: 8.4, boostZ: 16.2 });

    city.boosts.push({ x: 33.4, y: 26.4, w: 5.6, h: 1.35, dx: 1, dy: 0 });
    city.boosts.push({ x: 51.0, y: 28.25, w: 5.6, h: 1.35, dx: -1, dy: 0 });
    city.boosts.push({ x: 37.6, y: 16.4, w: 1.35, h: 4.4, dx: 0, dy: -1 });
    city.boosts.push({ x: 51.05, y: 35.2, w: 1.35, h: 4.4, dx: 0, dy: 1 });

    city.portals.push({
      id: 1, pair: 2, x: 20.6, y: 21.4, z: 0, exitX: 22.4, exitY: 21.4, hue: 0x7af0ff,
    });
    city.portals.push({
      id: 2, pair: 1, x: 69.4, y: 49.85, z: 3.35, exitX: 67.4, exitY: 49.85, hue: 0xc084fc,
    });

    const lampSpots = [
      [18, 10], [36, 10], [54, 10], [72, 10],
      [18, 46], [36, 46], [54, 46], [72, 46],
      [20, 21.5], [70, 34.5], [45, 12.5], [45, 43.5],
      [11.2, 22], [11.2, 34], [78.8, 22], [78.8, 34],
    ];
    lampSpots.forEach(function (p, i) {
      city.lights.push({
        x: p[0],
        y: p[1],
        warm: i % 3 !== 0,
        neon: i % 3 === 0,
      });
    });

    city.covers = [
      { x: 23.2, y: 18.8 }, { x: 23.2, y: 37.2 },
      { x: 66.8, y: 18.8 }, { x: 66.8, y: 37.2 },
      { x: 34.8, y: 22.6 }, { x: 55.2, y: 33.4 },
      { x: 34.8, y: 33.4 }, { x: 55.2, y: 22.6 },
      { x: 31.8, y: 26.2 }, { x: 58.2, y: 29.8 },
      { x: 45, y: 18.2 }, { x: 45, y: 37.8 },
    ];

    for (let i = 0; i < 18; i++) {
      const side = i % 4;
      const t = (i % 5) / 4;
      let x = 0;
      let y = 0;
      if (side === 0) { x = -8 - rng() * 10; y = 4 + t * 48; }
      if (side === 1) { x = WORLD.w + 8 + rng() * 10; y = 4 + t * 48; }
      if (side === 2) { x = 6 + t * 78; y = -8 - rng() * 10; }
      if (side === 3) { x = 6 + t * 78; y = WORLD.h + 8 + rng() * 10; }
      city.skyline.push({
        x: x,
        y: y,
        w: 5 + rng() * 7,
        h: 5 + rng() * 7,
        height: 16 + rng() * 28,
        tint: rng() > 0.5 ? 0x1a2436 : 0x161c28,
      });
    }

    return city;
  }

  function rampHeight(r, x) {
    const t = DVZ.clamp((x - r.x) / r.w, 0, 1);
    return r.h0 + (r.h1 - r.h0) * t;
  }

  function groundHeight(city, x, y, feet) {
    let h = 0;
    const z = feet == null ? 0 : feet;
    for (let i = 0; i < city.ramps.length; i++) {
      const r = city.ramps[i];
      if (pointInRect(x, y, r)) h = Math.max(h, rampHeight(r, x));
    }
    for (let i = 0; i < city.platforms.length; i++) {
      const p = city.platforms[i];
      if (!pointInRect(x, y, p)) continue;
      if (z >= p.height - 0.72) h = Math.max(h, p.height);
    }
    return h;
  }

  function circleHitsAabb(x, y, r, b) {
    const nx = DVZ.clamp(x, b.x, b.x + b.w);
    const ny = DVZ.clamp(y, b.y, b.y + b.h);
    const dx = x - nx;
    const dy = y - ny;
    return dx * dx + dy * dy < r * r;
  }

  function hitsCollider(x, y, r, c) {
    if (c.type === "circle") return Math.hypot(x - c.x, y - c.y) < r + c.r;
    return circleHitsAabb(x, y, r, c);
  }

  function blocked(city, x, y, r) {
    return blocked3(city, x, y, r, 0);
  }

  function blocked3(city, x, y, r, feet) {
    if (x < r + 0.2 || y < r + 0.2 || x > WORLD.w - r - 0.2 || y > WORLD.h - r - 0.2) return true;
    const z = feet || 0;
    for (let i = 0; i < city.colliders.length; i++) {
      const c = city.colliders[i];
      const top = c.top || 4;
      if (z + 0.28 >= top) continue;
      if (hitsCollider(x, y, r, c)) return true;
    }
    for (let i = 0; i < city.platforms.length; i++) {
      const p = city.platforms[i];
      if (p.kind !== "catwalk" && p.kind !== "center") continue;
      if (z + 0.2 >= p.height) continue;
      if (z > 0.35 && z < p.height - 0.15) {
        const inset = { x: p.x + 0.15, y: p.y + 0.15, w: p.w - 0.3, h: p.h - 0.3 };
        if (circleHitsAabb(x, y, r * 0.7, inset) && z + 1.7 > p.height - 0.35 && z < p.height) {
          return true;
        }
      }
    }
    return false;
  }

  function supportHeight(city, x, y, feet) {
    return groundHeight(city, x, y, feet);
  }

  function resolveMove3(city, actor, nx, ny) {
    const r = actor.radius;
    const feet = actor.z || 0;
    if (!blocked3(city, nx, ny, r, feet)) {
      actor.x = nx;
      actor.y = ny;
      return;
    }
    if (!blocked3(city, nx, actor.y, r, feet)) {
      actor.x = nx;
      return;
    }
    if (!blocked3(city, actor.x, ny, r, feet)) {
      actor.y = ny;
    }
  }

  function resolveMove(city, actor, nx, ny) {
    resolveMove3(city, actor, nx, ny);
  }

  function findOpenSpot(city, x, y) {
    if (!blocked(city, x, y, 0.55)) return { x: x, y: y };
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const d = 0.8 + i * 0.28;
      const nx = DVZ.clamp(x + Math.cos(a) * d, 2.2, WORLD.w - 2.2);
      const ny = DVZ.clamp(y + Math.sin(a) * d, 2.2, WORLD.h - 2.2);
      if (!blocked(city, nx, ny, 0.55)) return { x: nx, y: ny };
    }
    return { x: x, y: y };
  }

  function padAt(city, x, y) {
    for (let i = 0; i < city.pads.length; i++) {
      const p = city.pads[i];
      if (Math.hypot(x - p.x, y - p.y) <= p.r) return p;
    }
    return null;
  }

  function boostAt(city, x, y) {
    if (!city.boosts) return null;
    for (let i = 0; i < city.boosts.length; i++) {
      const b = city.boosts[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }

  function portalAt(city, x, y, z) {
    if (!city.portals) return null;
    for (let i = 0; i < city.portals.length; i++) {
      const p = city.portals[i];
      if (Math.hypot(x - p.x, y - p.y) > 1.35) continue;
      if (Math.abs((z || 0) - (p.z || 0)) > 1.55) continue;
      return p;
    }
    return null;
  }

  function portalById(city, id) {
    if (!city.portals) return null;
    for (let i = 0; i < city.portals.length; i++) {
      if (city.portals[i].id === id) return city.portals[i];
    }
    return null;
  }

  function cameraOccluded(city, x, y, z, radius) {
    const r = radius == null ? 0.34 : radius;
    const margin = 1.35 + r + 0.22;
    if (x < margin || y < margin || x > WORLD.w - margin || y > WORLD.h - margin) return true;
    const feet = z == null ? 1.4 : z;
    for (let i = 0; i < city.colliders.length; i++) {
      const c = city.colliders[i];
      const top = c.top || 4;
      if (c.kind === "wall" || c.kind === "base") {
        if (hitsCollider(x, y, r + 0.12, c)) return true;
        continue;
      }
      if (feet - r > top + 0.08) continue;
      if (hitsCollider(x, y, r, c)) return true;
    }
    for (let i = 0; i < city.platforms.length; i++) {
      const p = city.platforms[i];
      if (!pointInRect(x, y, { x: p.x - r, y: p.y - r, w: p.w + r * 2, h: p.h + r * 2 })) continue;
      if (feet + r > p.height - 0.55 && feet - r < p.height + 0.7) return true;
      if (feet < p.height - 0.12 && feet > 0.15) return true;
    }
    return false;
  }

  function resolveCameraArm(city, from, to, radius) {
    const r = radius == null ? 0.34 : radius;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const steps = Math.max(10, Math.ceil(len / 0.22));
    let last = { x: from.x, y: from.y, z: from.z, t: 0 };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + dx * t;
      const y = from.y + dy * t;
      const z = from.z + dz * t;
      if (cameraOccluded(city, x, y, z, r)) {
        const back = Math.max(0, last.t - 0.18 / len);
        return {
          x: from.x + dx * back,
          y: from.y + dy * back,
          z: from.z + dz * back,
          hit: true,
          t: back,
        };
      }
      last = { x: x, y: y, z: z, t: t };
    }
    if (cameraOccluded(city, to.x, to.y, to.z, r)) {
      return { x: last.x, y: last.y, z: last.z, hit: true, t: last.t };
    }
    return { x: to.x, y: to.y, z: to.z, hit: false, t: 1 };
  }

  function hasLos(city, a, b) {
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const z = (a.z || 0) + 1.15 + (((b.z || 0) + 1.15) - ((a.z || 0) + 1.15)) * t;
      if (blocked3(city, x, y, 0.12, z - 1.0)) return false;
    }
    return true;
  }

  DVZ.generateCity = generateCity;
  DVZ.blocked = blocked;
  DVZ.blocked3 = blocked3;
  DVZ.supportHeight = supportHeight;
  DVZ.groundHeight = function (city, x, y) { return groundHeight(city, x, y, 0); };
  DVZ.resolveMove = resolveMove;
  DVZ.resolveMove3 = resolveMove3;
  DVZ.findOpenSpot = findOpenSpot;
  DVZ.padAt = padAt;
  DVZ.boostAt = boostAt;
  DVZ.portalAt = portalAt;
  DVZ.portalById = portalById;
  DVZ.hasLos = hasLos;
  DVZ.cameraOccluded = cameraOccluded;
  DVZ.resolveCameraArm = resolveCameraArm;
  DVZ.mulberry32 = mulberry32;
  DVZ.updateCars = function () {};
  DVZ.inWater = function () { return false; };
  DVZ.onBridge = function () { return false; };
  DVZ.onRoad = function () { return true; };
  DVZ.onSidewalk = function () { return false; };
})(window);
