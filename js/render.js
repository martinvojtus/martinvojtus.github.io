/* Lightweight Three.js night city, third-person camera, and 2D radar. */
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
  let lampGlow = [];
  let minimap = null;
  let miniCtx = null;
  const clock = { t: 0 };

  function ensure(canvas) {
    if (renderer) return;
    const THREE = global.THREE;
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0x05070d, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x070b14, 0.00072);
    scene.background = new THREE.Color(0x05070d);
    camera = new THREE.PerspectiveCamera(62, 1, 1, 5200);
    scene.add(new THREE.HemisphereLight(0x6f88b8, 0x1a120c, 0.55));
    scene.add(new THREE.AmbientLight(0x243044, 0.55));
    const moon = new THREE.DirectionalLight(0x9bb6d8, 0.35);
    moon.position.set(-200, 400, 120);
    scene.add(moon);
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

  function makeWindowTexture(base, warm) {
    const THREE = global.THREE;
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = base;
    g.fillRect(0, 0, 64, 128);
    for (let y = 8; y < 120; y += 16) {
      for (let x = 6; x < 56; x += 14) {
        const lit = Math.random() > 0.34;
        if (!lit) g.fillStyle = "#0b121c";
        else if (Math.random() < 0.14) g.fillStyle = Math.random() < 0.5 ? "#ff4fd8" : "#5ce1ff";
        else g.fillStyle = warm ? "#ffc46e" : "#9fd4ff";
        g.fillRect(x, y, 8, 9);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function facadeMaterial(color, warm, neon) {
    const THREE = global.THREE;
    const tex = makeWindowTexture(color, warm);
    tex.repeat.set(1, 1);
    return new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: tex,
      emissive: neon ? 0x331428 : 0x22180c,
      emissiveMap: tex,
      emissiveIntensity: neon ? 0.85 : 0.55,
    });
  }

  function buildCity(city) {
    const THREE = global.THREE;
    while (cityRoot.children.length) cityRoot.remove(cityRoot.children[0]);
    searchNodes = [];
    lampGlow = [];

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w, WORLD.h),
      new THREE.MeshLambertMaterial({ color: 0x141b28 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(WORLD.w * 0.5, 0, WORLD.h * 0.5);
    cityRoot.add(ground);

    DVZ.DISTRICTS.forEach(function (d) {
      const tint = new THREE.Mesh(
        new THREE.PlaneGeometry(d.w, d.h),
        new THREE.MeshLambertMaterial({ color: new THREE.Color(d.tint), transparent: true, opacity: 0.55 })
      );
      tint.rotation.x = -Math.PI / 2;
      tint.position.set(d.x + d.w * 0.5, 0.4, d.y + d.h * 0.5);
      cityRoot.add(tint);
    });

    city.waters.forEach(function (w) {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(w.w, w.h),
        new THREE.MeshLambertMaterial({ color: 0x0c3348, emissive: 0x062030, emissiveIntensity: 0.4 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(w.x + w.w * 0.5, 0.6, w.y + w.h * 0.5);
      cityRoot.add(water);
    });

    city.roads.forEach(function (r) {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(r.w, 1.2, r.h),
        new THREE.MeshLambertMaterial({ color: 0x2a3344 })
      );
      road.position.set(r.x + r.w * 0.5, 0.7, r.y + r.h * 0.5);
      cityRoot.add(road);
    });

    city.bridges.forEach(function (b) {
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, 6, b.h),
        new THREE.MeshLambertMaterial({ color: 0x2a3344, emissive: 0x123044, emissiveIntensity: 0.25 })
      );
      deck.position.set(b.x + b.w * 0.5, 3, b.y + b.h * 0.5);
      cityRoot.add(deck);
    });

    city.parks.forEach(function (p) {
      const park = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshLambertMaterial({ color: 0x12301c })
      );
      park.rotation.x = -Math.PI / 2;
      park.position.set(p.x + p.w * 0.5, 0.8, p.y + p.h * 0.5);
      cityRoot.add(park);
    });

    city.plazas.forEach(function (p) {
      const plaza = new THREE.Mesh(
        new THREE.PlaneGeometry(p.w, p.h),
        new THREE.MeshLambertMaterial({ color: 0x222838 })
      );
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.set(p.x + p.w * 0.5, 0.8, p.y + p.h * 0.5);
      cityRoot.add(plaza);
    });

    const mats = {
      centrum: facadeMaterial("#1a2740", false, true),
      pristav: facadeMaterial("#1c2830", true, false),
      priemysel: facadeMaterial("#2c2618", true, false),
      policia: facadeMaterial("#1a2a3c", false, false),
      nemocnica: facadeMaterial("#243240", false, false),
      park: facadeMaterial("#1a2230", true, false),
      namestie: facadeMaterial("#2a2430", true, true),
      default: facadeMaterial("#1a2230", true, false),
    };

    city.buildings.forEach(function (b) {
      const h = b.height || 36;
      const mat = mats[b.district] || mats.default;
      const face = mat.clone();
      face.map = mat.map.clone();
      face.emissiveMap = face.map;
      face.map.repeat.set(Math.max(1, b.w / 48), Math.max(1, h / 64));
      face.map.needsUpdate = true;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), face);
      mesh.position.set(b.x + b.w * 0.5, h * 0.5, b.y + b.h * 0.5);
      cityRoot.add(mesh);
      if (b.neon || b.landmark) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(b.w * 0.7, 48), 3, 2),
          new THREE.MeshBasicMaterial({ color: b.district === "centrum" ? 0xff4fd8 : 0x5ce1ff })
        );
        strip.position.set(b.x + b.w * 0.5, Math.min(h - 6, 18), b.y - 1);
        cityRoot.add(strip);
      }
      if (b.landmark) {
        const sign = makeLabel(b.name, "#f4e6be");
        sign.position.set(b.x + b.w * 0.5, h + 16, b.y + b.h * 0.5);
        cityRoot.add(sign);
      }
    });

    city.props.forEach(function (p) {
      if (p.type === "tree") {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 10, 5), new THREE.MeshLambertMaterial({ color: 0x3a2a1c }));
        trunk.position.set(p.x, 5, p.y);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(p.r * 0.9, p.r * 1.6, 6), new THREE.MeshLambertMaterial({ color: 0x1b4a2c }));
        crown.position.set(p.x, 12 + p.r * 0.4, p.y);
        cityRoot.add(trunk);
        cityRoot.add(crown);
      } else if (p.type === "container") {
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
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 28, 8), new THREE.MeshLambertMaterial({ color: 0x2a3034 }));
        tank.position.set(p.x, 14, p.y);
        cityRoot.add(tank);
      } else if (p.type === "fountain") {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 4, 12), new THREE.MeshLambertMaterial({ color: 0x1a4058, emissive: 0x0a3048, emissiveIntensity: 0.4 }));
        f.position.set(p.x, 2, p.y);
        cityRoot.add(f);
      } else if (p.type === "pier") {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(p.w, 4, p.h), new THREE.MeshLambertMaterial({ color: 0x2a3038 }));
        pier.position.set(p.x + p.w * 0.5, 2, p.y + p.h * 0.5);
        cityRoot.add(pier);
      }
    });

    const poleGeo = new THREE.CylinderGeometry(0.7, 0.9, 16, 5);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x2a3038 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, city.lights.length);
    const dummy = new THREE.Object3D();
    city.lights.forEach(function (L, i) {
      dummy.position.set(L.x, 8, L.y);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 6, 6),
        new THREE.MeshBasicMaterial({ color: L.neon ? 0x9af0ff : 0xffd59a })
      );
      bulb.position.set(L.x, 16.5, L.y);
      cityRoot.add(bulb);
    });
    poles.instanceMatrix.needsUpdate = true;
    cityRoot.add(poles);

    city.searchlights.forEach(function (s) {
      const pivot = new THREE.Group();
      pivot.position.set(s.x, 28, s.y);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(28, s.reach, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xb8d8ff,
          transparent: true,
          opacity: 0.08,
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
      label.position.set(d.x + d.w * 0.5, 86, d.y + 40);
      label.scale.set(70, 18, 1);
      cityRoot.add(label);
    });

    builtSeed = city.seed;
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
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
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
        emissiveIntensity: a.isPlayer ? 0.45 : 0.22,
      })
    );
    body.position.y = 11;
    g.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 8, 8),
      new THREE.MeshLambertMaterial({ color: 0x1a1410 })
    );
    head.position.y = 20;
    g.add(head);
    if (a.team === "dobro") {
      const cape = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 18),
        new THREE.MeshLambertMaterial({ color: 0x1d4e6e, side: THREE.DoubleSide, emissive: 0x2a7aa0, emissiveIntensity: 0.55 })
      );
      cape.position.set(0, 12, -7);
      cape.rotation.x = 0.18;
      g.add(cape);
      g.userData.cape = cape;
    } else {
      const hood = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 6, 6),
        new THREE.MeshLambertMaterial({ color: 0x6b2140, emissive: 0x3a1028, emissiveIntensity: 0.35 })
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
      beaconMeshes[o.id].visible = true;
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
    state.actors.forEach(function (a) {
      if (a.dashT > 0) {
        const trail = new THREE.Mesh(
          new THREE.SphereGeometry(4, 6, 6),
          new THREE.MeshBasicMaterial({ color: a.team === "dobro" ? 0x5ce1ff : 0xff4d6d, transparent: true, opacity: 0.35 })
        );
        trail.position.set(a.x - Math.sin(a.angle) * 10, (a.z || 0) + 10, a.y - Math.cos(a.angle) * 10);
        fxRoot.add(trail);
      }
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
    if (state.ping) {
      miniCtx.strokeStyle = "#f4d27a";
      miniCtx.beginPath();
      miniCtx.arc(state.ping.x * sx, state.ping.y * sy, 5, 0, Math.PI * 2);
      miniCtx.stroke();
    }
    state._minimap = {
      x: minimap.offsetLeft,
      y: minimap.offsetTop,
      w: minimap.clientWidth,
      h: minimap.clientHeight,
      sx: minimap.clientWidth / WORLD.w,
      sy: minimap.clientHeight / WORLD.h,
    };
  }

  function draw(canvas, state) {
    if (!global.THREE) return;
    ensure(canvas);
    resize(canvas);
    if (state.city && builtSeed !== state.city.seed) buildCity(state.city);
    clock.t = state.time;
    searchNodes.forEach(function (s) {
      s.pivot.rotation.y = s.angle + state.time * s.speed;
    });
    if (state.phase === "play") {
      syncActors(state);
      syncBeacons(state);
      syncFx(state);
    } else {
      actorRoot.visible = false;
    }
    if (state.phase === "play") actorRoot.visible = true;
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
