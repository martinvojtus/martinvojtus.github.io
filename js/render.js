/* Lightweight Three.js night city with shared canvas textures and instanced props. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;

  let renderer = null;
  let scene = null;
  let camera = null;
  let cityRoot = null;
  let actorRoot = null;
  let fxRoot = null;
  let beaconRoot = null;
  let builtSeed = null;
  let actorMeshes = {};
  let beaconMeshes = {};
  let searchNodes = [];
  let movingCars = [];
  let lampLights = [];
  let lampIndex = [];
  let minimap = null;
  let miniCtx = null;
  const tex = {};
  const mats = {};

  function ensure(canvas) {
    if (renderer) return;
    const THREE = global.THREE;
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0x0a1220, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x101828, 0.00034);
    scene.background = new THREE.Color(0x0a1220);
    camera = new THREE.PerspectiveCamera(62, 1, 1, 5600);
    scene.add(new THREE.HemisphereLight(0x9ec4f0, 0x3a2a1c, 1.05));
    scene.add(new THREE.AmbientLight(0x4a5d7a, 0.72));
    const moon = new THREE.DirectionalLight(0xc5dcff, 0.82);
    moon.position.set(-280, 520, 160);
    scene.add(moon);
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffc078, 2.4, 110, 1.6);
      pl.position.set(0, 18, 0);
      scene.add(pl);
      lampLights.push(pl);
    }
    cityRoot = new THREE.Group();
    actorRoot = new THREE.Group();
    fxRoot = new THREE.Group();
    beaconRoot = new THREE.Group();
    scene.add(cityRoot);
    scene.add(actorRoot);
    scene.add(fxRoot);
    scene.add(beaconRoot);
    minimap = document.getElementById("minimap");
    miniCtx = minimap.getContext("2d");
    buildTextures();
  }

  function resize(canvas) {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function canvasTex(draw, w, h) {
    const THREE = global.THREE;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 1;
    return t;
  }

  function buildTextures() {
    const THREE = global.THREE;
    tex.asphalt = canvasTex(function (g, w, h) {
      g.fillStyle = "#1a212c";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        g.fillStyle = "rgba(255,255,255," + (0.015 + Math.random() * 0.03) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      g.fillStyle = "rgba(180,200,220,0.08)";
      g.fillRect(0, 0, w, 3);
      g.fillRect(0, h - 3, w, 3);
      g.fillStyle = "#d8c27a";
      for (let y = 8; y < h; y += 28) g.fillRect(w * 0.5 - 3, y, 6, 16);
      g.fillStyle = "#c9b56a";
      g.fillRect(8, 0, 3, h);
      g.fillRect(w - 11, 0, 3, h);
      g.fillStyle = "#2a3038";
      g.beginPath();
      g.arc(w * 0.28, h * 0.62, 7, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#4a5564";
      g.stroke();
    }, 128, 128);

    tex.sidewalk = canvasTex(function (g, w, h) {
      g.fillStyle = "#6a7180";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#555c68";
      for (let y = 0; y < h; y += 16) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      for (let x = 0; x < w; x += 16) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      g.fillStyle = "#8a909c";
      g.fillRect(0, 0, w, 4);
      g.fillStyle = "#3a404a";
      g.fillRect(18, 40, 10, 4);
    }, 64, 64);

    tex.crosswalk = canvasTex(function (g, w, h) {
      g.fillStyle = "#1c2430";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#e8e2d2";
      for (let x = 6; x < w - 6; x += 14) g.fillRect(x, 8, 8, h - 16);
    }, 64, 64);

    tex.glass = canvasTex(function (g, w, h) {
      g.fillStyle = "#1a283c";
      g.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 8; y += 18) {
        for (let x = 5; x < w - 6; x += 14) {
          const lit = Math.random() > 0.32;
          g.fillStyle = lit ? (Math.random() > 0.45 ? "#ffd089" : "#9fd4ff") : "#0c1420";
          g.fillRect(x, y, 10, 12);
          g.fillStyle = "rgba(255,255,255,0.08)";
          g.fillRect(x, y, 10, 2);
        }
      }
    }, 128, 256);

    tex.brick = canvasTex(function (g, w, h) {
      g.fillStyle = "#4a342c";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#3a2822";
      for (let y = 0; y < h; y += 10) {
        const off = (y / 10) % 2 === 0 ? 0 : 8;
        for (let x = -8; x < w; x += 16) g.strokeRect(x + off, y, 16, 10);
      }
      g.fillStyle = "#2a221c";
      g.fillRect(0, 0, w, 10);
      g.fillRect(0, h - 28, w, 28);
      for (let x = 8; x < w - 8; x += 28) {
        g.fillStyle = Math.random() > 0.3 ? "#ffcc7a" : "#1a1410";
        g.fillRect(x, h - 24, 18, 16);
        g.fillStyle = Math.random() > 0.4 ? "#ffe0a0" : "#241810";
        g.fillRect(x + 4, 22, 12, 14);
        g.fillRect(x + 4, 48, 12, 14);
      }
    }, 128, 128);

    tex.industrial = canvasTex(function (g, w, h) {
      g.fillStyle = "#3a3d42";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#2c2f34";
      for (let y = 0; y < h; y += 12) g.fillRect(0, y, w, 2);
      g.fillStyle = "#4a4030";
      g.fillRect(10, h - 36, 36, 28);
      g.fillStyle = "#c9a24a";
      g.fillRect(14, h - 32, 8, 8);
      for (let x = 16; x < w - 10; x += 22) {
        g.fillStyle = Math.random() > 0.5 ? "#d7b56a" : "#1a1c20";
        g.fillRect(x, 18, 12, 10);
      }
    }, 128, 128);

    tex.pool = canvasTex(function (g, w, h) {
      const grd = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      grd.addColorStop(0, "rgba(255,186,92,0.42)");
      grd.addColorStop(0.4, "rgba(255,150,60,0.16)");
      grd.addColorStop(1, "rgba(255,140,40,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    }, 64, 64);
    tex.pool.wrapS = THREE.ClampToEdgeWrapping;
    tex.pool.wrapT = THREE.ClampToEdgeWrapping;

    mats.asphalt = new THREE.MeshPhongMaterial({ map: tex.asphalt, shininess: 22, specular: 0x334455 });
    mats.sidewalk = new THREE.MeshLambertMaterial({ map: tex.sidewalk });
    mats.crosswalk = new THREE.MeshLambertMaterial({ map: tex.crosswalk });
    mats.glass = new THREE.MeshLambertMaterial({ map: tex.glass, emissive: 0x2a2214, emissiveMap: tex.glass, emissiveIntensity: 0.55 });
    mats.brick = new THREE.MeshLambertMaterial({ map: tex.brick, emissive: 0x2a1c10, emissiveMap: tex.brick, emissiveIntensity: 0.42 });
    mats.industrial = new THREE.MeshLambertMaterial({ map: tex.industrial, emissive: 0x241c10, emissiveMap: tex.industrial, emissiveIntensity: 0.35 });
    mats.pool = new THREE.MeshBasicMaterial({
      map: tex.pool,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  function tileBoxUVs(geo, sx, sy, sz, tile) {
    const uv = geo.attributes.uv;
    const faces = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) {
      const ru = Math.max(1, faces[f][0] / tile);
      const rv = Math.max(1, faces[f][1] / tile);
      for (let i = 0; i < 4; i++) {
        const idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * ru, uv.getY(idx) * rv);
      }
    }
    uv.needsUpdate = true;
  }

  function facadeFor(b) {
    if (b.district === "centrum" || b.kind === "tower") return mats.glass;
    if (b.district === "priemysel" || b.district === "pristav" || b.kind === "factory" || b.kind === "warehouse" || b.kind === "plant") {
      return mats.industrial;
    }
    return mats.brick;
  }

  function addInstanced(geo, mat, items, yFn) {
    const THREE = global.THREE;
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const dummy = new THREE.Object3D();
    items.forEach(function (it, i) {
      dummy.position.set(it.x, yFn ? yFn(it) : it.y || 0, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    cityRoot.add(mesh);
    return mesh;
  }

  function buildCity(city) {
    const THREE = global.THREE;
    while (cityRoot.children.length) cityRoot.remove(cityRoot.children[0]);
    searchNodes = [];
    movingCars = [];
    lampIndex = city.lights.slice();

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w, WORLD.h),
      new THREE.MeshLambertMaterial({ color: 0x1a2430 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(WORLD.w * 0.5, 0, WORLD.h * 0.5);
    cityRoot.add(ground);

    city.waters.forEach(function (w) {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(w.w, w.h),
        new THREE.MeshPhongMaterial({ color: 0x14506a, emissive: 0x0a3044, emissiveIntensity: 0.35, shininess: 40 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(w.x + w.w * 0.5, 0.6, w.y + w.h * 0.5);
      cityRoot.add(water);
    });

    city.parks.forEach(function (p) {
      const park = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshLambertMaterial({ color: 0x1c4a2c }));
      park.rotation.x = -Math.PI / 2;
      park.position.set(p.x + p.w * 0.5, 0.8, p.y + p.h * 0.5);
      cityRoot.add(park);
    });
    city.plazas.forEach(function (p) {
      const plaza = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), mats.sidewalk);
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.set(p.x + p.w * 0.5, 0.85, p.y + p.h * 0.5);
      cityRoot.add(plaza);
    });

    city.roads.forEach(function (r) {
      const geo = new THREE.BoxGeometry(r.w, 1.4, r.h);
      tileBoxUVs(geo, r.w, 1.4, r.h, 64);
      const road = new THREE.Mesh(geo, mats.asphalt);
      road.position.set(r.x + r.w * 0.5, 0.8, r.y + r.h * 0.5);
      cityRoot.add(road);
      const sw = 10;
      if (r.axis === "v") {
        addSidewalk(r.x - sw, r.y, sw, r.h);
        addSidewalk(r.x + r.w, r.y, sw, r.h);
      } else {
        addSidewalk(r.x, r.y - sw, r.w, sw);
        addSidewalk(r.x, r.y + r.h, r.w, sw);
      }
    });

    addCrosswalks(city);
    addBridges(city);

    city.buildings.forEach(function (b) {
      const h = b.height || 36;
      const geo = new THREE.BoxGeometry(b.w, h, b.h);
      tileBoxUVs(geo, b.w, h, b.h, b.district === "centrum" ? 42 : 36);
      const mesh = new THREE.Mesh(geo, facadeFor(b));
      mesh.position.set(b.x + b.w * 0.5, h * 0.5, b.y + b.h * 0.5);
      cityRoot.add(mesh);
      if (b.landmark) {
        const sign = makeLabel(b.name, "#f4e6be");
        sign.position.set(b.x + b.w * 0.5, h + 16, b.y + b.h * 0.5);
        cityRoot.add(sign);
      }
    });

    addRooftopProps(city);
    addStreetProps(city);
    addLamps(city);
    addHarborProps(city);

    city.searchlights.forEach(function (s) {
      const pivot = new THREE.Group();
      pivot.position.set(s.x, 36, s.y);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(28, s.reach, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xb8d8ff,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.z = s.reach * 0.5;
      pivot.add(cone);
      cityRoot.add(pivot);
      searchNodes.push({ pivot: pivot, speed: s.speed, angle: s.angle });
    });

    DVZ.DISTRICTS.forEach(function (d) {
      const label = makeLabel(d.name, "#f4d27a");
      label.position.set(d.x + d.w * 0.5, 96, d.y + 40);
      label.scale.set(70, 18, 1);
      cityRoot.add(label);
    });

    builtSeed = city.seed;
  }

  function addSidewalk(x, y, w, h) {
    const THREE = global.THREE;
    const geo = new THREE.BoxGeometry(w, 2.2, h);
    tileBoxUVs(geo, w, 2.2, h, 32);
    const mesh = new THREE.Mesh(geo, mats.sidewalk);
    mesh.position.set(x + w * 0.5, 1.2, y + h * 0.5);
    cityRoot.add(mesh);
  }

  function addCrosswalks(city) {
    const THREE = global.THREE;
    const v = city.roads.filter(function (r) { return r.axis === "v"; });
    const h = city.roads.filter(function (r) { return r.axis === "h"; });
    v.forEach(function (vr) {
      h.forEach(function (hr) {
        if (vr.x < hr.x + hr.w && vr.x + vr.w > hr.x && vr.y < hr.y + hr.h && vr.y + vr.h > hr.y) {
          const mark = new THREE.Mesh(new THREE.PlaneGeometry(vr.w - 8, 16), mats.crosswalk);
          mark.rotation.x = -Math.PI / 2;
          mark.position.set(vr.x + vr.w * 0.5, 1.55, hr.y - 10);
          cityRoot.add(mark);
        }
      });
    });
  }

  function addBridges(city) {
    const THREE = global.THREE;
    city.bridges.forEach(function (b) {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, 6, b.h),
        mats.asphalt
      );
      deck.position.set(b.x + b.w * 0.5, 3, b.y + b.h * 0.5);
      cityRoot.add(deck);
      const railMat = new THREE.MeshLambertMaterial({ color: 0x8aa0b8, emissive: 0x1a3044, emissiveIntensity: 0.25 });
      [-1, 1].forEach(function (side) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8, b.h), railMat);
        rail.position.set(b.x + (side < 0 ? 2 : b.w - 2), 8, b.y + b.h * 0.5);
        cityRoot.add(rail);
      });
    });
  }

  function addRooftopProps(city) {
    const THREE = global.THREE;
    const ac = [];
    const tanks = [];
    const signs = [];
    city.buildings.forEach(function (b, i) {
      const h = b.height || 36;
      if (i % 2 === 0) ac.push({ x: b.x + b.w * 0.35, z: b.y + b.h * 0.4, y: h + 2.2 });
      if (b.district === "centrum" && i % 5 === 0) tanks.push({ x: b.x + b.w * 0.7, z: b.y + b.h * 0.65, y: h + 8 });
      if ((b.neon || b.district === "centrum") && i % 3 === 0) {
        signs.push({ x: b.x + b.w * 0.5, z: b.y - 1.2, y: Math.min(h - 8, 22), ry: 0 });
      }
    });
    addInstanced(new THREE.BoxGeometry(8, 4, 6), new THREE.MeshLambertMaterial({ color: 0x6a7380 }), ac);
    addInstanced(new THREE.CylinderGeometry(4, 4.5, 10, 7), new THREE.MeshLambertMaterial({ color: 0x5a4634 }), tanks);
    addInstanced(
      new THREE.BoxGeometry(18, 5, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xff4fd8 }),
      signs
    );
    const hospital = city.buildings.find(function (b) { return b.kind === "hospital"; });
    if (hospital) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(16, 16, 0.6, 16),
        new THREE.MeshLambertMaterial({ color: 0x2a3340, emissive: 0x224433, emissiveIntensity: 0.3 })
      );
      pad.position.set(hospital.x + hospital.w * 0.5, (hospital.height || 54) + 0.4, hospital.y + hospital.h * 0.5);
      cityRoot.add(pad);
    }
  }

  function addStreetProps(city) {
    const THREE = global.THREE;
    const trees = [];
    const benches = [];
    const parked = [];
    const lights = [];
    city.props.forEach(function (p) {
      if (p.type === "tree") trees.push({ x: p.x, z: p.y, y: 0, s: p.r });
      if (p.type === "bench") benches.push({ x: p.x, z: p.y, y: 2 });
    });
    city.roads.forEach(function (r, i) {
      if (r.axis === "v") {
        for (let y = r.y + 40; y < r.y + r.h - 40; y += 120) {
          parked.push({ x: r.x + 14, z: y, y: 3, ry: 0, color: i % 2 });
          if (y % 240 < 120) trees.push({ x: r.x - 16, z: y + 20, y: 0, s: 8 });
        }
      }
    });
    const v = [70, 400, 730, 1060, 1390, 1720, 2050, 2380, 2710, 3040, 3370];
    const h = [70, 370, 670, 970, 1270, 1870, 2170, 2470];
    v.forEach(function (x) {
      h.forEach(function (y) {
        lights.push({ x: x + 70, z: y - 8, y: 0 });
      });
    });

    const trunkMesh = addInstanced(new THREE.CylinderGeometry(1.3, 1.7, 10, 5), new THREE.MeshLambertMaterial({ color: 0x3a2a1c }), trees, function () { return 5; });
    trees.forEach(function (t, i) {
      if (!trunkMesh) return;
    });
    addInstanced(new THREE.ConeGeometry(7, 14, 6), new THREE.MeshLambertMaterial({ color: 0x1f5a34 }), trees, function () { return 14; });
    addInstanced(new THREE.BoxGeometry(10, 2, 3), new THREE.MeshLambertMaterial({ color: 0x4a3828 }), benches);

    const carBody = new THREE.BoxGeometry(8, 4, 16);
    const carMesh = new THREE.InstancedMesh(carBody, new THREE.MeshLambertMaterial({ color: 0x3a4a62 }), Math.max(1, parked.length));
    const dummy = new THREE.Object3D();
    parked.forEach(function (c, i) {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.ry, 0);
      dummy.updateMatrix();
      carMesh.setMatrixAt(i, dummy.matrix);
    });
    carMesh.instanceMatrix.needsUpdate = true;
    cityRoot.add(carMesh);

    parked.slice(0, 40).forEach(function (c) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }));
      head.position.set(c.x - 2, 3.4, c.z + 8);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 0.6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
      tail.position.set(c.x + 2, 3.4, c.z - 8);
      cityRoot.add(head);
      cityRoot.add(tail);
    });

    addInstanced(new THREE.CylinderGeometry(0.6, 0.7, 14, 5), new THREE.MeshLambertMaterial({ color: 0x2a3038 }), lights, function () { return 7; });
    lights.forEach(function (L, i) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.2, 2.2),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0x3dff7a : 0xff4d4d })
      );
      lamp.position.set(L.x, 14.5, L.z);
      cityRoot.add(lamp);
    });

    city.roads.filter(function (r) { return r.axis === "h"; }).slice(0, 8).forEach(function (r, i) {
      movingCars.push({
        x: r.x + 80 + i * 200,
        z: r.y + 24,
        dir: 1,
        speed: 46 + i * 4,
        min: r.x + 20,
        max: r.x + r.w - 20,
        mesh: null,
      });
    });
    movingCars.forEach(function (c) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 16), new THREE.MeshLambertMaterial({ color: 0x8a3030 }));
      body.position.y = 3;
      const head = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff4cc }));
      head.position.set(0, 3.2, 8);
      g.add(body);
      g.add(head);
      g.position.set(c.x, 0, c.z);
      cityRoot.add(g);
      c.mesh = g;
    });
  }

  function addLamps(city) {
    const THREE = global.THREE;
    const poles = [];
    const heads = [];
    const pools = [];
    city.lights.forEach(function (L) {
      poles.push({ x: L.x, z: L.y, y: 9 });
      heads.push({ x: L.x, z: L.y, y: 18.2 });
      pools.push({ x: L.x, z: L.y });
    });
    addInstanced(new THREE.CylinderGeometry(0.55, 0.8, 18, 5), new THREE.MeshLambertMaterial({ color: 0x2c333c }), poles);
    addInstanced(
      new THREE.SphereGeometry(2.4, 7, 7),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0 }),
      heads
    );
    const poolMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(11, 12), mats.pool, pools.length);
    const dummy = new THREE.Object3D();
    pools.forEach(function (p, i) {
      dummy.position.set(p.x, 1.7, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      poolMesh.setMatrixAt(i, dummy.matrix);
    });
    poolMesh.instanceMatrix.needsUpdate = true;
    cityRoot.add(poolMesh);
  }

  function addHarborProps(city) {
    const THREE = global.THREE;
    city.props.forEach(function (p) {
      if (p.type === "container") {
        const box = new THREE.Mesh(new THREE.BoxGeometry(p.w, 16, p.h), new THREE.MeshLambertMaterial({ color: new THREE.Color(p.color) }));
        box.position.set(p.x + p.w * 0.5, 8, p.y + p.h * 0.5);
        cityRoot.add(box);
      } else if (p.type === "crane") {
        const mast = new THREE.Mesh(new THREE.BoxGeometry(4, 70, 4), new THREE.MeshLambertMaterial({ color: 0x8a7340 }));
        mast.position.set(p.x, 35, p.y);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(64, 3, 3), new THREE.MeshLambertMaterial({ color: 0xc9a24a }));
        arm.position.set(p.x + 28, 68, p.y);
        cityRoot.add(mast);
        cityRoot.add(arm);
      } else if (p.type === "stack") {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.7, p.r, 54, 8), new THREE.MeshLambertMaterial({ color: 0x3a3228 }));
        stack.position.set(p.x, 27, p.y);
        cityRoot.add(stack);
      } else if (p.type === "tank") {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 28, 8), new THREE.MeshLambertMaterial({ color: 0x3a444c }));
        tank.position.set(p.x, 14, p.y);
        cityRoot.add(tank);
      } else if (p.type === "fountain") {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 4, 12), new THREE.MeshLambertMaterial({ color: 0x2a6080, emissive: 0x0a3048, emissiveIntensity: 0.4 }));
        f.position.set(p.x, 2, p.y);
        cityRoot.add(f);
      } else if (p.type === "pier") {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(p.w, 4, p.h), new THREE.MeshLambertMaterial({ color: 0x3a4048 }));
        pier.position.set(p.x + p.w * 0.5, 2, p.y + p.h * 0.5);
        cityRoot.add(pier);
      }
    });
  }

  function makeLabel(text, color) {
    const THREE = global.THREE;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 96);
    g.font = "700 42px Rajdhani, sans-serif";
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(text, 256, 60);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(90, 18, 1);
    return spr;
  }

  function makeActor(a) {
    const THREE = global.THREE;
    const team = DVZ.TEAMS[a.team];
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(5.2, 10, 3, 6),
      new THREE.MeshLambertMaterial({
        color: new THREE.Color(team.color),
        emissive: new THREE.Color(team.color),
        emissiveIntensity: a.isPlayer ? 0.35 : 0.18,
      })
    );
    body.position.y = 11;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 8), new THREE.MeshLambertMaterial({ color: 0x1a1410 }));
    head.position.y = 20;
    g.add(head);
    if (a.team === "dobro") {
      const cape = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 18),
        new THREE.MeshLambertMaterial({ color: 0x1d4e6e, side: THREE.DoubleSide, emissive: 0x2a7aa0, emissiveIntensity: 0.45 })
      );
      cape.position.set(0, 12, -7);
      cape.rotation.x = 0.18;
      g.add(cape);
      g.userData.cape = cape;
    } else {
      const hood = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 6, 6),
        new THREE.MeshLambertMaterial({ color: 0x6b2140, emissive: 0x3a1028, emissiveIntensity: 0.3 })
      );
      hood.position.y = 22;
      g.add(hood);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(8, 0.6, 6, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(team.accent) })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.2;
    g.add(ring);
    actorRoot.add(g);
    return g;
  }

  function syncActors(state) {
    const seen = {};
    state.actors.forEach(function (a) {
      seen[a.id] = true;
      if (!actorMeshes[a.id]) actorMeshes[a.id] = makeActor(a);
      const m = actorMeshes[a.id];
      m.visible = !a.captured;
      m.position.set(a.x, a.z || 0, a.y);
      m.rotation.y = a.angle;
      if (m.userData.cape) m.userData.cape.rotation.x = 0.25 + Math.sin(state.time * 6) * 0.08;
    });
    Object.keys(actorMeshes).forEach(function (id) {
      if (!seen[id]) actorMeshes[id].visible = false;
    });
  }

  function syncBeacons(state) {
    const THREE = global.THREE;
    const seen = {};
    state.objectives.forEach(function (o) {
      seen[o.id] = true;
      if (!beaconMeshes[o.id]) {
        const color = o.type === "beacon" ? 0xff4d6d : o.type === "vault" ? 0xf4d27a : o.type === "zone" ? 0x5ce1ff : 0xc084fc;
        const g = new THREE.Group();
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(6, 10, 420, 8, 1, true),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
        );
        beam.position.y = 210;
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(2.2, 2.2, 420, 6),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.85 })
        );
        core.position.y = 210;
        g.add(beam);
        g.add(core);
        beaconRoot.add(g);
        beaconMeshes[o.id] = g;
      }
      beaconMeshes[o.id].position.set(o.x, 0, o.y);
    });
    Object.keys(beaconMeshes).forEach(function (id) {
      if (!seen[id]) {
        beaconRoot.remove(beaconMeshes[id]);
        delete beaconMeshes[id];
      }
    });
  }

  function syncFx(state) {
    const THREE = global.THREE;
    while (fxRoot.children.length) fxRoot.remove(fxRoot.children[0]);
    state.pulses.forEach(function (p) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.r, 1.4, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0x5ce1ff, transparent: true, opacity: Math.max(0.1, p.life * 1.6) })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 3, p.y);
      fxRoot.add(ring);
    });
    state.smokes.forEach(function (s) {
      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(s.r * 0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xb9a6d4, transparent: true, opacity: 0.22 })
      );
      cloud.position.set(s.x, 16, s.y);
      fxRoot.add(cloud);
    });
  }

  function updateCars(dt) {
    movingCars.forEach(function (c) {
      c.x += c.dir * c.speed * dt;
      if (c.x > c.max || c.x < c.min) c.dir *= -1;
      if (c.mesh) {
        c.mesh.position.x = c.x;
        c.mesh.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    });
  }

  function updateLampLights(state) {
    const px = state.phase === "play" ? DVZ.Sim.getPlayer(state).x : state.camera.x;
    const pz = state.phase === "play" ? DVZ.Sim.getPlayer(state).y : state.camera.y;
    const ranked = lampIndex
      .map(function (L) { return { L: L, d: (L.x - px) * (L.x - px) + (L.y - pz) * (L.y - pz) }; })
      .sort(function (a, b) { return a.d - b.d; })
      .slice(0, lampLights.length);
    lampLights.forEach(function (pl, i) {
      const hit = ranked[i];
      if (!hit) return;
      pl.position.set(hit.L.x, 18, hit.L.y);
      pl.intensity = 2.6;
    });
  }

  function placeCamera(state) {
    const cam = state.camera;
    let dist = state.phase === "menu" ? (cam.dist || 420) : 156;
    const pitch = cam.pitch || 0.42;
    const yaw = cam.yaw || 0;
    const targetY = state.phase === "play" ? ((DVZ.Sim.getPlayer(state).z || 0) + 18) : 70;
    if (state.city && state.phase === "play") {
      for (let d = dist; d > 48; d -= 12) {
        const tx = cam.x - Math.sin(yaw) * Math.cos(pitch) * d;
        const tz = cam.y - Math.cos(yaw) * Math.cos(pitch) * d;
        if (!DVZ.blocked3(state.city, tx, tz, 8, 10)) {
          dist = d;
          break;
        }
      }
    }
    const cx = cam.x - Math.sin(yaw) * Math.cos(pitch) * dist;
    const cz = cam.y - Math.cos(yaw) * Math.cos(pitch) * dist;
    const cy = targetY + Math.sin(pitch) * dist;
    camera.position.set(cx, cy, cz);
    camera.lookAt(cam.x, targetY, cam.y);
  }

  function drawMinimap(state) {
    if (!miniCtx || state.phase !== "play") {
      if (minimap) minimap.style.display = "none";
      return;
    }
    minimap.style.display = "block";
    const mw = minimap.width;
    const mh = minimap.height;
    miniCtx.fillStyle = "rgba(6,10,16,0.82)";
    miniCtx.fillRect(0, 0, mw, mh);
    const sx = mw / WORLD.w;
    const sy = mh / WORLD.h;
    DVZ.DISTRICTS.forEach(function (d) {
      miniCtx.fillStyle = d.tint;
      miniCtx.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy);
    });
    miniCtx.fillStyle = "#0a3348";
    state.city.waters.forEach(function (w) {
      miniCtx.fillRect(w.x * sx, w.y * sy, w.w * sx, Math.max(2, w.h * sy));
    });
    state.objectives.forEach(function (o) {
      miniCtx.fillStyle = o.type === "beacon" ? "#ff4d6d" : o.type === "vault" ? "#f4d27a" : "#c084fc";
      miniCtx.fillRect(o.x * sx - 1.5, o.y * sy - 1.5, 3, 3);
    });
    state.actors.forEach(function (a) {
      if (a.captured) return;
      miniCtx.fillStyle = DVZ.TEAMS[a.team].color;
      miniCtx.beginPath();
      miniCtx.arc(a.x * sx, a.y * sy, a.isPlayer ? 3 : 2, 0, Math.PI * 2);
      miniCtx.fill();
    });
    state._minimap = {
      x: minimap.offsetLeft,
      y: minimap.offsetTop,
      w: minimap.clientWidth,
      h: minimap.clientHeight,
      sx: minimap.clientWidth / WORLD.w,
      sy: minimap.clientHeight / WORLD.h,
    };
  }

  let lastDraw = 0;
  function draw(canvas, state) {
    if (!global.THREE) return;
    ensure(canvas);
    resize(canvas);
    if (state.city && builtSeed !== state.city.seed) buildCity(state.city);
    const now = state.time;
    const dt = lastDraw ? Math.min(0.05, Math.max(0, now - lastDraw)) : 0.016;
    lastDraw = now;
    searchNodes.forEach(function (s) {
      s.pivot.rotation.y = s.angle + state.time * s.speed;
    });
    updateCars(dt);
    updateLampLights(state);
    if (state.phase === "play") {
      syncActors(state);
      syncBeacons(state);
      syncFx(state);
      actorRoot.visible = true;
    } else {
      actorRoot.visible = false;
    }
    placeCamera(state);
    renderer.render(scene, camera);
    drawMinimap(state);
  }

  function minimapHit(state, x, y) {
    const m = state._minimap;
    if (!m) return null;
    if (x < m.x || y < m.y || x > m.x + m.w || y > m.y + m.h) return null;
    return { x: (x - m.x) / m.sx, y: (y - m.y) / m.sy };
  }

  DVZ.Render = { draw: draw, minimapHit: minimapHit };
})(window);
