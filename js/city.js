/* Compact night metropolis: districts, roads, sidewalks, AABB collision, landmarks. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;
  const SIDEWALK_HEIGHT = DVZ.SIDEWALK_HEIGHT;
  const BRIDGE_HEIGHT = DVZ.BRIDGE_HEIGHT;
  const ROAD_W = 16;
  const SIDEWALK_W = 3.4;
  const CURB_W = 0.28;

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

  function rectsOverlap(a, b, pad) {
    const p = pad || 0;
    return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
  }

  function pointInRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function generateCity(seed) {
    const rng = mulberry32(seed || 0x51f15e);
    const city = {
      seed: seed || 0x51f15e,
      roadW: ROAD_W,
      sidewalkW: SIDEWALK_W,
      curbW: CURB_W,
      vRoads: [40, 280, 520, 760, 1000, 1240, 1480, 1720, 1960, 2200, 2440],
      hRoads: [40, 220, 400, 580, 760, 940, 1180, 1360, 1540, 1720],
      roads: [],
      sidewalks: [],
      buildings: [],
      waters: [],
      bridges: [],
      parks: [],
      plazas: [],
      props: [],
      lights: [],
      cars: [],
      colliders: [],
      searchlights: [],
      landmarks: [],
      waypoints: [],
      hash: null,
    };

    city.waters.push({ x: 0, y: 1000, w: WORLD.w, h: 140, kind: "river" });
    city.waters.push({ x: 0, y: 1740, w: 1760, h: 150, kind: "harbor" });
    city.waters.push({ x: 1720, y: 1760, w: 280, h: 130, kind: "basin" });

    city.vRoads.forEach(function (x) {
      city.roads.push({ x: x, y: 0, w: ROAD_W, h: 1000, axis: "v" });
      city.roads.push({ x: x, y: 1140, w: ROAD_W, h: 600, axis: "v" });
    });
    city.hRoads.forEach(function (y) {
      if (y > 960 && y < 1160) return;
      city.roads.push({ x: 0, y: y, w: WORLD.w, h: ROAD_W, axis: "h" });
    });
    city.roads.push({ x: 0, y: 1140, w: WORLD.w, h: 14, axis: "h" });
    city.roads.push({ x: 0, y: 1688, w: 1760, h: 14, axis: "h" });

    [280, 1000, 1720, 2200].forEach(function (x) {
      city.bridges.push({ x: x - 2, y: 992, w: ROAD_W + 4, h: 156, name: "Most" });
    });
    city.bridges.push({ x: 760, y: 1732, w: 22, h: 158, name: "Mólový most" });

    city.parks.push({ x: 1736, y: 64, w: 740, h: 490, kind: "park" });
    city.plazas.push({ x: 1760, y: 612, w: 680, h: 300, kind: "namestie" });

    addLandmark(city, { id: "elektraren", district: "priemysel", x: 78, y: 78, w: 176, h: 118, kind: "plant" });
    addLandmark(city, { id: "stanica", district: "policia", x: 86, y: 628, w: 156, h: 108, kind: "police" });
    addLandmark(city, { id: "nemocnica", district: "nemocnica", x: 1968, y: 1288, w: 196, h: 132, kind: "hospital" });
    addLandmark(city, { id: "radnica", district: "namestie", x: 2048, y: 668, w: 148, h: 108, kind: "hall" });
    addLandmark(city, { id: "vez", district: "centrum", x: 1148, y: 268, w: 86, h: 108, kind: "tower" });

    fillBlocks(city, rng);
    scatterPark(city, rng);
    scatterPlaza(city, rng);
    scatterHarbor(city, rng);
    scatterIndustrial(city, rng);
    buildSidewalks(city);
    placeStreetlights(city);
    placeCars(city, rng);
    placeSearchlights(city);
    buildWaypoints(city);
    buildColliders(city);
    city.hash = buildHash(city);
    return city;
  }

  function addLandmark(city, lm) {
    city.landmarks.push(lm);
    city.buildings.push({
      x: lm.x,
      y: lm.y,
      w: lm.w,
      h: lm.h,
      kind: lm.kind,
      district: lm.district,
      landmark: true,
      id: lm.id,
      roof: roofFor(lm.kind, lm.district),
      neon: lm.kind === "tower" || lm.kind === "hall",
      height: heightFor(lm.kind, lm.district, 1),
      tiers: lm.kind === "tower" ? 3 : 2,
    });
  }

  function heightFor(kind, district, t) {
    if (kind === "tower") return 78;
    if (kind === "plant") return 22;
    if (kind === "police" || kind === "hospital" || kind === "hall") return 18;
    if (kind === "warehouse") return 10 + t * 6;
    if (kind === "factory") return 12 + t * 8;
    if (district === "centrum") return 22 + t * 36;
    if (district === "pristav") return 9 + t * 6;
    if (district === "priemysel") return 11 + t * 8;
    return 12 + t * 12;
  }

  function roofFor(kind, district) {
    if (kind === "plant") return "#3a2c18";
    if (kind === "police") return "#1c3148";
    if (kind === "hospital") return "#2a3a48";
    if (kind === "hall") return "#32283a";
    if (kind === "tower") return "#1c2a44";
    if (kind === "warehouse") return "#243038";
    if (kind === "factory") return "#322818";
    if (district === "centrum") return "#1a2740";
    if (district === "pristav") return "#1c2830";
    if (district === "priemysel") return "#2c2618";
    return "#1a2230";
  }

  function overlapsAny(city, rect, pad) {
    for (let i = 0; i < city.buildings.length; i++) {
      if (rectsOverlap(rect, city.buildings[i], pad || 4)) return true;
    }
    for (let i = 0; i < city.waters.length; i++) {
      if (rectsOverlap(rect, city.waters[i], 2)) return true;
    }
    for (let i = 0; i < city.landmarks.length; i++) {
      if (rectsOverlap(rect, city.landmarks[i], 6)) return true;
    }
    return false;
  }

  function fillBlocks(city, rng) {
    const roadW = city.roadW;
    const inset = city.sidewalkW + 1.2;
    const xs = [0].concat(city.vRoads.map(function (x) { return x + roadW; }));
    const xe = city.vRoads.concat([WORLD.w]);
    const ys = [0].concat(city.hRoads.map(function (y) { return y + roadW; }));
    const ye = city.hRoads.concat([WORLD.h]);

    for (let ix = 0; ix < xs.length; ix++) {
      for (let iy = 0; iy < ys.length; iy++) {
        const x0 = xs[ix] + inset;
        const y0 = ys[iy] + inset;
        const x1 = xe[ix] - inset;
        const y1 = ye[iy] - inset;
        if (x1 - x0 < 28 || y1 - y0 < 28) continue;
        const cx = (x0 + x1) * 0.5;
        const cy = (y0 + y1) * 0.5;
        if (cy > 988 && cy < 1152) continue;
        if (cy > 1728 && cx < 1760) continue;
        const d = DVZ.districtAt(cx, cy);
        if (d.id === "park" || d.id === "namestie") {
          if (rng() < 0.62) continue;
        }
        placeBlockBuildings(city, rng, x0, y0, x1, y1, d.id);
      }
    }
  }

  function placeBlockBuildings(city, rng, x0, y0, x1, y1, district) {
    const alley = district === "centrum" && rng() < 0.55;
    const gap = alley ? 8 : 4.5;
    let x = x0;
    while (x < x1 - 18) {
      const maxW = Math.min(district === "priemysel" || district === "pristav" ? 72 : 52, x1 - x);
      const w = 18 + rng() * Math.max(4, maxW - 18);
      let y = y0;
      while (y < y1 - 18) {
        const maxH = Math.min(district === "centrum" ? 58 : 46, y1 - y);
        const h = 16 + rng() * Math.max(4, maxH - 16);
        const rect = { x: x, y: y, w: w, h: h };
        if (!overlapsAny(city, rect, 2.4) && rng() > 0.1) {
          const kind =
            district === "priemysel" ? "factory" :
            district === "pristav" ? "warehouse" :
            district === "centrum" ? "towerlet" : "block";
          const height = heightFor(kind, district, rng());
          city.buildings.push({
            x: x,
            y: y,
            w: w,
            h: h,
            kind: kind,
            district: district,
            roof: roofFor(kind, district),
            neon: district === "centrum" && rng() < 0.42,
            alley: alley,
            height: height,
            tiers: height > 34 ? 3 : height > 20 ? 2 : 1,
          });
        }
        y += h + gap + rng() * 3;
      }
      x += w + gap + rng() * 3.5;
    }
  }

  function scatterPark(city, rng) {
    const p = city.parks[0];
    for (let i = 0; i < 42; i++) {
      city.props.push({
        type: "tree",
        x: p.x + 12 + rng() * (p.w - 24),
        y: p.y + 12 + rng() * (p.h - 24),
        r: 1.6 + rng() * 1.4,
      });
    }
    city.props.push({ type: "fountain", x: p.x + p.w * 0.5, y: p.y + p.h * 0.48, r: 6.5 });
    city.props.push({ type: "path", x: p.x + 18, y: p.y + p.h * 0.48 - 2.2, w: p.w - 36, h: 4.4 });
    city.props.push({ type: "path", x: p.x + p.w * 0.5 - 2.2, y: p.y + 18, w: 4.4, h: p.h - 36 });
  }

  function scatterPlaza(city, rng) {
    const p = city.plazas[0];
    city.props.push({ type: "statue", x: p.x + p.w * 0.42, y: p.y + p.h * 0.5, r: 3.4 });
    for (let i = 0; i < 8; i++) {
      city.props.push({
        type: "bench",
        x: p.x + 28 + rng() * (p.w - 56),
        y: p.y + 24 + rng() * (p.h - 48),
        w: 3.2,
        h: 1.1,
      });
    }
    for (let i = 0; i < 8; i++) {
      city.lights.push({
        x: p.x + 36 + (i % 4) * 150,
        y: p.y + 36 + Math.floor(i / 4) * 210,
        warm: true,
        neon: i % 2 === 0,
      });
    }
  }

  function scatterHarbor(city, rng) {
    for (let i = 0; i < 22; i++) {
      const x = 48 + rng() * 1580;
      const y = 1220 + rng() * 430;
      if (overlapsAny(city, { x: x, y: y, w: 12, h: 5.4 }, 2)) continue;
      city.props.push({
        type: "container",
        x: x,
        y: y,
        w: 12,
        h: 5.4,
        color: ["#7a2a2a", "#2a4a6a", "#6a5a22", "#2f5a3a", "#4a2a5a"][Math.floor(rng() * 5)],
      });
    }
    for (let i = 0; i < 5; i++) {
      city.props.push({ type: "crane", x: 120 + i * 300, y: 1710, h: 28 });
    }
    city.props.push({ type: "pier", x: 140, y: 1736, w: 18, h: 110 });
    city.props.push({ type: "pier", x: 620, y: 1736, w: 18, h: 110 });
    city.props.push({ type: "pier", x: 1120, y: 1736, w: 18, h: 110 });
  }

  function scatterIndustrial(city, rng) {
    city.props.push({ type: "stack", x: 118, y: 108, r: 4.4 });
    city.props.push({ type: "stack", x: 148, y: 114, r: 3.6 });
    city.props.push({ type: "stack", x: 176, y: 110, r: 4.0 });
    for (let i = 0; i < 7; i++) {
      city.props.push({ type: "pylon", x: 280 + i * 28, y: 96 + (i % 2) * 16 });
    }
    for (let i = 0; i < 5; i++) {
      city.props.push({
        type: "tank",
        x: 90 + rng() * 520,
        y: 250 + rng() * 280,
        r: 5.2 + rng() * 2.2,
      });
    }
  }

  function onRoadRect(city, x, y, pad) {
    const p = pad || 0;
    for (let i = 0; i < city.roads.length; i++) {
      const r = city.roads[i];
      if (x >= r.x - p && x <= r.x + r.w + p && y >= r.y - p && y <= r.y + r.h + p) return true;
    }
    return false;
  }

  function buildSidewalks(city) {
    const sw = city.sidewalkW;
    city.roads.forEach(function (r) {
      if (r.axis === "v") {
        city.sidewalks.push({ x: r.x - sw, y: r.y, w: sw, h: r.h, axis: "v" });
        city.sidewalks.push({ x: r.x + r.w, y: r.y, w: sw, h: r.h, axis: "v" });
      } else {
        city.sidewalks.push({ x: r.x, y: r.y - sw, w: r.w, h: sw, axis: "h" });
        city.sidewalks.push({ x: r.x, y: r.y + r.h, w: r.w, h: sw, axis: "h" });
      }
    });
  }

  function placeStreetlights(city) {
    city.vRoads.forEach(function (x) {
      for (let y = 28; y < WORLD.h; y += 42) {
        if (y > 1000 && y < 1140) continue;
        city.lights.push({ x: x + ROAD_W + 1.6, y: y, warm: true, neon: false });
        city.lights.push({ x: x - 1.6, y: y + 18, warm: true, neon: y % 168 < 42 });
      }
    });
    city.hRoads.forEach(function (y) {
      if (y > 960 && y < 1160) return;
      for (let x = 28; x < WORLD.w; x += 46) {
        city.lights.push({ x: x, y: y - 1.6, warm: true, neon: false });
        city.lights.push({ x: x + 20, y: y + ROAD_W + 1.6, warm: true, neon: false });
      }
    });
    city.bridges.forEach(function (b) {
      city.lights.push({ x: b.x + 2.2, y: b.y + 18, warm: false, neon: true });
      city.lights.push({ x: b.x + b.w - 2.2, y: b.y + b.h - 18, warm: false, neon: true });
    });
  }

  function placeCars(city, rng) {
    city.roads.forEach(function (r, i) {
      if (r.axis !== "v") return;
      for (let y = r.y + 28; y < r.y + r.h - 28; y += 54) {
        if (onBridge(city, r.x + 4, y)) continue;
        city.cars.push({
          x: r.x + 2.4,
          y: y,
          w: 2.1,
          h: 4.4,
          axis: "v",
          moving: false,
          color: i % 2,
        });
      }
    });
    city.roads.filter(function (r) { return r.axis === "h"; }).slice(0, 8).forEach(function (r, i) {
      city.cars.push({
        x: r.x + 40 + i * 90,
        y: r.y + 5.2,
        w: 4.4,
        h: 2.1,
        axis: "h",
        moving: true,
        dir: 1,
        speed: 7.5 + i * 0.4,
        min: r.x + 12,
        max: r.x + r.w - 12,
        color: 1,
      });
    });
    for (let i = 0; i < 10; i++) {
      const road = city.roads[Math.floor(rng() * city.roads.length)];
      if (!road || road.axis !== "h") continue;
      city.cars.push({
        x: road.x + 30 + rng() * Math.max(10, road.w - 60),
        y: road.y + road.h - 4.4,
        w: 4.4,
        h: 2.1,
        axis: "h",
        moving: false,
        color: 0,
      });
    }
  }

  function placeSearchlights(city) {
    city.searchlights.push({ x: 160, y: 680, angle: 0.4, speed: 0.35, reach: 180, color: "rgba(120,190,255,0.09)" });
    city.searchlights.push({ x: 1190, y: 320, angle: 2.1, speed: -0.22, reach: 160, color: "rgba(255,220,140,0.07)" });
    city.searchlights.push({ x: 140, y: 140, angle: 1.2, speed: 0.18, reach: 150, color: "rgba(255,170,70,0.08)" });
    city.searchlights.push({ x: 240, y: 1710, angle: -0.6, speed: 0.28, reach: 140, color: "rgba(180,220,255,0.08)" });
    city.searchlights.push({ x: 2060, y: 1360, angle: 0.9, speed: -0.2, reach: 130, color: "rgba(160,255,210,0.07)" });
  }

  function buildWaypoints(city) {
    city.vRoads.forEach(function (x) {
      city.hRoads.forEach(function (y) {
        if (y > 960 && y < 1160) return;
        city.waypoints.push({ x: x + ROAD_W * 0.5, y: y + ROAD_W * 0.5 });
      });
      city.waypoints.push({ x: x + ROAD_W * 0.5, y: 1070 });
      city.waypoints.push({ x: x + ROAD_W * 0.5, y: 1200 });
    });
  }

  function addAabb(city, x, y, w, h, kind) {
    city.colliders.push({ type: "aabb", x: x, y: y, w: w, h: h, kind: kind });
  }

  function addCircle(city, x, y, r, kind) {
    city.colliders.push({ type: "circle", x: x, y: y, r: r, kind: kind });
  }

  function buildColliders(city) {
    city.colliders = [];
    city.buildings.forEach(function (b) {
      city.colliders.push({ type: "aabb", x: b.x, y: b.y, w: b.w, h: b.h, kind: "building", top: b.height || 14 });
    });
    city.lights.forEach(function (L) {
      addAabb(city, L.x - 0.22, L.y - 0.22, 0.44, 0.44, "lamp");
    });
    city.cars.forEach(function (c) {
      if (c.moving) return;
      c.colliderI = city.colliders.length;
      addAabb(city, c.x, c.y, c.w, c.h, "car");
    });
    city.props.forEach(function (p) {
      if (p.type === "container") addAabb(city, p.x, p.y, p.w, p.h, "prop");
      else if (p.type === "bench") addAabb(city, p.x, p.y, p.w, p.h, "prop");
      else if (p.type === "tank" || p.type === "fountain" || p.type === "statue" || p.type === "tree" || p.type === "stack") {
        addCircle(city, p.x, p.y, p.r, "prop");
      } else if (p.type === "crane") addAabb(city, p.x - 1.2, p.y - 1.2, 2.4, 2.4, "prop");
      else if (p.type === "pylon") addAabb(city, p.x - 0.7, p.y - 0.7, 1.4, 1.4, "prop");
    });
  }

  function syncCarColliders(city) {
    city.cars.forEach(function (c) {
      if (c.colliderI == null) return;
      const col = city.colliders[c.colliderI];
      if (!col) return;
      col.x = c.x;
      col.y = c.y;
      col.w = c.w;
      col.h = c.h;
    });
  }

  function updateCars(city, dt) {
    city.cars.forEach(function (c) {
      if (!c.moving) return;
      c.x += c.dir * c.speed * dt;
      if (c.x > c.max || c.x < c.min) c.dir *= -1;
    });
    syncCarColliders(city);
  }

  function buildHash(city) {
    const cell = 36;
    const cols = Math.ceil(WORLD.w / cell);
    const rows = Math.ceil(WORLD.h / cell);
    const buckets = new Array(cols * rows);
    for (let i = 0; i < buckets.length; i++) buckets[i] = [];
    city.colliders.forEach(function (c, idx) {
      let x0, y0, x1, y1;
      if (c.type === "circle") {
        x0 = Math.max(0, Math.floor((c.x - c.r) / cell));
        y0 = Math.max(0, Math.floor((c.y - c.r) / cell));
        x1 = Math.min(cols - 1, Math.floor((c.x + c.r) / cell));
        y1 = Math.min(rows - 1, Math.floor((c.y + c.r) / cell));
      } else {
        x0 = Math.max(0, Math.floor(c.x / cell));
        y0 = Math.max(0, Math.floor(c.y / cell));
        x1 = Math.min(cols - 1, Math.floor((c.x + c.w) / cell));
        y1 = Math.min(rows - 1, Math.floor((c.y + c.h) / cell));
      }
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) buckets[y * cols + x].push(idx);
      }
    });
    return { cell: cell, cols: cols, rows: rows, buckets: buckets };
  }

  function nearbyColliders(city, x, y, r) {
    const h = city.hash;
    const x0 = Math.max(0, Math.floor((x - r) / h.cell));
    const y0 = Math.max(0, Math.floor((y - r) / h.cell));
    const x1 = Math.min(h.cols - 1, Math.floor((x + r) / h.cell));
    const y1 = Math.min(h.rows - 1, Math.floor((y + r) / h.cell));
    const seen = {};
    const out = [];
    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
        const bucket = h.buckets[yy * h.cols + xx];
        for (let i = 0; i < bucket.length; i++) {
          const id = bucket[i];
          if (!seen[id]) {
            seen[id] = true;
            out.push(city.colliders[id]);
          }
        }
      }
    }
    return out;
  }

  function onBridge(city, x, y) {
    for (let i = 0; i < city.bridges.length; i++) {
      if (pointInRect(x, y, city.bridges[i])) return true;
    }
    for (let i = 0; i < city.props.length; i++) {
      const p = city.props[i];
      if (p.type === "pier" && pointInRect(x, y, p)) return true;
    }
    return false;
  }

  function inWater(city, x, y) {
    if (onBridge(city, x, y)) return false;
    for (let i = 0; i < city.waters.length; i++) {
      if (pointInRect(x, y, city.waters[i])) return true;
    }
    return false;
  }

  function onRoad(city, x, y) {
    if (onBridge(city, x, y)) return true;
    return onRoadRect(city, x, y, 0);
  }

  function onSidewalk(city, x, y) {
    if (onRoad(city, x, y)) return false;
    for (let i = 0; i < city.sidewalks.length; i++) {
      if (pointInRect(x, y, city.sidewalks[i])) return true;
    }
    for (let i = 0; i < city.plazas.length; i++) {
      if (pointInRect(x, y, city.plazas[i])) return true;
    }
    return false;
  }

  function groundHeight(city, x, y) {
    if (onBridge(city, x, y)) return BRIDGE_HEIGHT;
    if (onRoad(city, x, y)) return 0;
    if (onSidewalk(city, x, y)) return SIDEWALK_HEIGHT;
    for (let i = 0; i < city.parks.length; i++) {
      if (pointInRect(x, y, city.parks[i])) return 0.04;
    }
    return 0;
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
    if (x < r + 4 || y < r + 4 || x > WORLD.w - r - 4 || y > WORLD.h - r - 4) return true;
    if (inWater(city, x, y)) return true;
    for (let i = 0; i < city.cars.length; i++) {
      const car = city.cars[i];
      if (car.moving && circleHitsAabb(x, y, r, car)) return true;
    }
    const near = nearbyColliders(city, x, y, r + 2);
    for (let i = 0; i < near.length; i++) {
      if (hitsCollider(x, y, r, near[i])) return true;
    }
    return false;
  }

  function supportHeight(city, x, y, feet) {
    let h = groundHeight(city, x, y);
    const z = feet || 0;
    for (let i = 0; i < city.buildings.length; i++) {
      const b = city.buildings[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        const roof = b.height || 0;
        if (z >= roof - 1.2) h = Math.max(h, roof);
      }
    }
    return h;
  }

  function blocked3(city, x, y, r, feet) {
    if (x < r + 4 || y < r + 4 || x > WORLD.w - r - 4 || y > WORLD.h - r - 4) return true;
    if (inWater(city, x, y) && feet < BRIDGE_HEIGHT - 0.02) return true;
    for (let i = 0; i < city.cars.length; i++) {
      const car = city.cars[i];
      if (car.moving && feet < 1.6 && circleHitsAabb(x, y, r, car)) return true;
    }
    const near = nearbyColliders(city, x, y, r + 2);
    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      if (c.kind === "building") {
        const top = c.top || 20;
        if (feet + 0.35 < top && hitsCollider(x, y, r, c)) return true;
      } else if (hitsCollider(x, y, r, c)) {
        const maxFeet = c.kind === "car" ? 1.6 : c.kind === "lamp" ? 4.2 : 3.2;
        if (feet < maxFeet) return true;
      }
    }
    return false;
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

  function findOpenSpot(city, x, y, rng) {
    for (let i = 0; i < 48; i++) {
      const a = (rng ? rng() : Math.random()) * Math.PI * 2;
      const d = 4 + i * 2.4;
      const nx = DVZ.clamp(x + Math.cos(a) * d, 16, WORLD.w - 16);
      const ny = DVZ.clamp(y + Math.sin(a) * d, 16, WORLD.h - 16);
      if (!blocked(city, nx, ny, 0.7)) return { x: nx, y: ny };
    }
    return { x: x, y: y };
  }

  function randomRoadPoint(city, rng, districtId) {
    const pts = city.waypoints.filter(function (p) {
      if (!districtId) return true;
      return DVZ.districtAt(p.x, p.y).id === districtId;
    });
    const pool = pts.length ? pts : city.waypoints;
    return pool[Math.floor((rng ? rng() : Math.random()) * pool.length)];
  }

  DVZ.generateCity = generateCity;
  DVZ.blocked = blocked;
  DVZ.blocked3 = blocked3;
  DVZ.supportHeight = supportHeight;
  DVZ.groundHeight = groundHeight;
  DVZ.resolveMove = resolveMove;
  DVZ.resolveMove3 = resolveMove3;
  DVZ.findOpenSpot = findOpenSpot;
  DVZ.randomRoadPoint = randomRoadPoint;
  DVZ.inWater = inWater;
  DVZ.onBridge = onBridge;
  DVZ.onRoad = onRoad;
  DVZ.onSidewalk = onSidewalk;
  DVZ.updateCars = updateCars;
  DVZ.mulberry32 = mulberry32;
})(window);
