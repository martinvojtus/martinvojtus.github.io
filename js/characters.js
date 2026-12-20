/* Lightweight stylized-realistic humanoid rigs. Local y = 0 is the boot soles. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const RIG_SCALE = 0.74;

  function mat(color, extras) {
    const THREE = global.THREE;
    return new THREE.MeshLambertMaterial(Object.assign({
      color: color,
      emissive: color,
      emissiveIntensity: 0.48,
    }, extras || {}));
  }

  function glow(color) {
    const THREE = global.THREE;
    return new THREE.MeshBasicMaterial({ color: color });
  }

  function mesh(geo, material, x, y, z) {
    const THREE = global.THREE;
    const m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }

  function limb(parent, geo, material, x, y, z) {
    const part = mesh(geo, material, x, y, z);
    parent.add(part);
    return part;
  }

  function makeArm(side, suit, armor, accent) {
    const THREE = global.THREE;
    const root = new THREE.Group();
    root.position.set(side * 0.72, 1.18, 0);
    const upper = limb(root, new THREE.CapsuleGeometry(0.16, 0.42, 2, 6), suit, 0, -0.28, 0);
    const pad = limb(root, new THREE.SphereGeometry(0.22, 6, 6), armor, side * 0.04, 0.02, 0);
    pad.scale.set(1.15, 0.7, 1);
    const fore = new THREE.Group();
    fore.position.set(0, -0.62, 0);
    limb(fore, new THREE.CapsuleGeometry(0.13, 0.38, 2, 6), armor, 0, -0.24, 0);
    limb(fore, new THREE.BoxGeometry(0.22, 0.16, 0.28), accent, 0, -0.18, 0.02);
    const hand = limb(fore, new THREE.BoxGeometry(0.16, 0.18, 0.12), suit, 0, -0.52, 0.02);
    root.add(fore);
    root.userData.fore = fore;
    root.userData.hand = hand;
    root.userData.upper = upper;
    return root;
  }

  function makeLeg(side, suit, boot) {
    const THREE = global.THREE;
    const root = new THREE.Group();
    root.position.set(side * 0.28, 0.92, 0);
    limb(root, new THREE.CapsuleGeometry(0.18, 0.5, 2, 6), suit, 0, -0.34, 0);
    const shin = new THREE.Group();
    shin.position.set(0, -0.72, 0);
    limb(shin, new THREE.CapsuleGeometry(0.14, 0.46, 2, 6), suit, 0, -0.3, 0);
    limb(shin, new THREE.BoxGeometry(0.28, 0.22, 0.46), boot, 0, -0.62, 0.08);
    root.add(shin);
    root.userData.shin = shin;
    return root;
  }

  function makeCape(color) {
    const THREE = global.THREE;
    const root = new THREE.Group();
    root.position.set(0, 1.42, -0.22);
    let parent = root;
    const segs = [];
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      const cloth = mesh(
        new THREE.PlaneGeometry(1.15 - i * 0.08, 0.42),
        mat(color, { side: THREE.DoubleSide }),
        0,
        -0.2,
        0
      );
      seg.add(cloth);
      seg.position.y = i === 0 ? 0 : -0.4;
      parent.add(seg);
      segs.push(seg);
      parent = seg;
    }
    root.userData.segs = segs;
    return root;
  }

  function makeDobro() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const suit = mat(0x3d4a5c);
    const armor = mat(0x5a6b80);
    const gold = mat(0xc9a24a, { emissive: 0x5a4310, emissiveIntensity: 0.25 });
    const cyan = glow(0x8be7ff);
    const dark = mat(0x14181f);

    const hips = mesh(new THREE.BoxGeometry(0.62, 0.28, 0.36), suit, 0, 0.98, 0);
    g.add(hips);
    const torso = new THREE.Group();
    torso.position.set(0, 1.18, 0);
    limb(torso, new THREE.CapsuleGeometry(0.34, 0.62, 3, 8), suit, 0, 0.42, 0);
    limb(torso, new THREE.BoxGeometry(0.62, 0.42, 0.28), armor, 0, 0.5, 0.12);
    limb(torso, new THREE.BoxGeometry(0.18, 0.18, 0.06), gold, 0, 0.52, 0.28);
    limb(torso, new THREE.BoxGeometry(0.7, 0.1, 0.4), gold, 0, 0.08, 0);
    limb(torso, new THREE.BoxGeometry(0.16, 0.12, 0.12), dark, -0.22, 0.08, 0.16);
    limb(torso, new THREE.BoxGeometry(0.16, 0.12, 0.12), dark, 0.22, 0.08, 0.16);
    g.add(torso);

    const neck = mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 6), suit, 0, 1.92, 0);
    g.add(neck);
    const head = new THREE.Group();
    head.position.set(0, 2.12, 0);
    limb(head, new THREE.SphereGeometry(0.28, 8, 8), dark, 0, 0.08, 0);
    limb(head, new THREE.BoxGeometry(0.34, 0.16, 0.22), dark, 0, -0.08, 0.08);
    const earL = limb(head, new THREE.ConeGeometry(0.07, 0.28, 5), dark, -0.16, 0.32, -0.02);
    const earR = limb(head, new THREE.ConeGeometry(0.07, 0.28, 5), dark, 0.16, 0.32, -0.02);
    earL.rotation.z = 0.25;
    earR.rotation.z = -0.25;
    limb(head, new THREE.BoxGeometry(0.1, 0.05, 0.04), cyan, -0.09, 0.08, 0.24);
    limb(head, new THREE.BoxGeometry(0.1, 0.05, 0.04), cyan, 0.09, 0.08, 0.24);
    g.add(head);

    const armL = makeArm(-1, suit, armor, gold);
    const armR = makeArm(1, suit, armor, gold);
    g.add(armL);
    g.add(armR);
    const legL = makeLeg(-1, suit, dark);
    const legR = makeLeg(1, suit, dark);
    g.add(legL);
    g.add(legR);

    const cape = makeCape(0x12161d);
    g.add(cape);

    g.userData.rig = { torso: torso, head: head, armL: armL, armR: armR, legL: legL, legR: legR, cape: cape, team: "dobro" };
    return g;
  }

  function makeZlo() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const coat = mat(0x3a3140);
    const armor = mat(0x534656);
    const crimson = mat(0x7a2030, { emissive: 0x4a1018, emissiveIntensity: 0.3 });
    const violet = glow(0xb48cff);
    const eyes = glow(0xff3b4e);
    const dark = mat(0x101014);

    const hips = mesh(new THREE.BoxGeometry(0.66, 0.3, 0.4), coat, 0, 0.98, 0);
    g.add(hips);
    const torso = new THREE.Group();
    torso.position.set(0, 1.18, 0);
    limb(torso, new THREE.CapsuleGeometry(0.36, 0.66, 3, 8), coat, 0, 0.42, 0);
    limb(torso, new THREE.BoxGeometry(0.78, 0.7, 0.22), coat, 0, 0.28, -0.16);
    limb(torso, new THREE.BoxGeometry(0.7, 0.18, 0.34), armor, 0, 0.78, 0.02);
    limb(torso, new THREE.BoxGeometry(0.12, 0.7, 0.08), crimson, -0.16, 0.4, 0.2);
    limb(torso, new THREE.BoxGeometry(0.12, 0.7, 0.08), crimson, 0.16, 0.4, 0.2);
    limb(torso, new THREE.BoxGeometry(0.72, 0.1, 0.42), dark, 0, 0.06, 0);
    limb(torso, new THREE.BoxGeometry(0.34, 0.28, 0.18), armor, 0, 0.42, -0.28);
    limb(torso, new THREE.BoxGeometry(0.1, 0.08, 0.04), violet, 0, 0.5, -0.38);
    g.add(torso);

    const neck = mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.14, 6), coat, 0, 1.92, 0);
    g.add(neck);
    const head = new THREE.Group();
    head.position.set(0, 2.12, 0);
    limb(head, new THREE.SphereGeometry(0.27, 8, 8), dark, 0, 0.06, 0);
    const hood = limb(head, new THREE.SphereGeometry(0.34, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), coat, 0, 0.1, -0.04);
    hood.rotation.x = 0.2;
    limb(head, new THREE.BoxGeometry(0.42, 0.16, 0.18), coat, 0, -0.02, -0.16);
    limb(head, new THREE.BoxGeometry(0.36, 0.1, 0.08), crimson, 0, 0.08, 0.22);
    limb(head, new THREE.BoxGeometry(0.1, 0.045, 0.04), eyes, -0.09, 0.08, 0.27);
    limb(head, new THREE.BoxGeometry(0.1, 0.045, 0.04), eyes, 0.09, 0.08, 0.27);
    g.add(head);

    const armL = makeArm(-1, coat, armor, crimson);
    const armR = makeArm(1, coat, armor, crimson);
    g.add(armL);
    g.add(armR);
    const legL = makeLeg(-1, coat, dark);
    const legR = makeLeg(1, coat, dark);
    g.add(legL);
    g.add(legR);

    const tails = makeCape(0x17181f);
    tails.scale.set(1.05, 0.85, 1);
    g.add(tails);

    g.userData.rig = { torso: torso, head: head, armL: armL, armR: armR, legL: legL, legR: legR, cape: tails, team: "zlo" };
    return g;
  }

  function plantFeet(g) {
    const THREE = global.THREE;
    const cape = g.userData.rig && g.userData.rig.cape;
    if (cape) cape.visible = false;
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const dy = -box.min.y;
    if (cape) cape.visible = true;
    if (!isFinite(dy)) return 0;
    for (let i = 0; i < g.children.length; i++) {
      g.children[i].position.y += dy;
    }
    g.userData.footLift = dy;
    return dy;
  }

  function create(actor) {
    const g = actor.team === "dobro" ? makeDobro() : makeZlo();
    plantFeet(g);
    g.scale.setScalar(RIG_SCALE);
    const THREE = global.THREE;
    const ring = mesh(
      new THREE.TorusGeometry(0.42, 0.028, 6, 16),
      glow(actor.team === "dobro" ? 0xf4d27a : 0xc084fc),
      0,
      0.03,
      0
    );
    ring.rotation.x = Math.PI / 2;
    if (!actor.isPlayer) ring.visible = false;
    g.add(ring);
    g.userData.ring = ring;
    const flag = new THREE.Group();
    const pole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), mat(0x8899aa), 0, 1.55, -0.28);
    const cloth = mesh(
      new THREE.PlaneGeometry(0.7, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
      0.36,
      2.05,
      -0.28
    );
    flag.add(pole);
    flag.add(cloth);
    flag.visible = false;
    g.add(flag);
    g.userData.flag = flag;
    g.userData.flagCloth = cloth;
    g.userData.phase = Math.random() * 10;
    g.userData.scale = RIG_SCALE;
    return g;
  }

  function setFlag(mesh, team) {
    const flag = mesh.userData.flag;
    if (!flag) return;
    flag.visible = !!team;
    if (team && mesh.userData.flagCloth) {
      mesh.userData.flagCloth.material.color.set(team === "dobro" ? 0x5ce1ff : 0xff4d6d);
    }
  }

  function animate(mesh, actor, time) {
    const rig = mesh.userData.rig;
    if (!rig) return;
    const speed = Math.hypot(actor.vx || 0, actor.vy || 0);
    const moving = speed > 0.35;
    const sprint = actor.dashT > 0 || speed > 8.2;
    const air = !actor.grounded || actor.jumpT > 0;
    const acting = !!actor.acting;
    mesh.userData.phase += moving ? 0.22 + speed * 0.04 : 0.04;
    const p = mesh.userData.phase;
    const swing = moving ? Math.sin(p) * (sprint ? 0.85 : 0.62) : Math.sin(time * 1.6) * 0.06;
    const breath = Math.sin(time * 2.1) * 0.015;
    const lift = mesh.userData.footLift || 0;

    rig.torso.position.y = 1.18 + lift + breath;
    rig.torso.rotation.x = air ? -0.12 : sprint ? 0.28 : moving ? 0.14 : 0.02;
    rig.head.rotation.x = air ? -0.08 : sprint ? 0.1 : 0;

    if (air) {
      rig.legL.rotation.x = -0.7;
      rig.legR.rotation.x = 0.35;
      rig.legL.userData.shin.rotation.x = 0.8;
      rig.legR.userData.shin.rotation.x = 0.45;
      rig.armL.rotation.x = -0.9;
      rig.armR.rotation.x = -0.55;
    } else {
      rig.legL.rotation.x = swing;
      rig.legR.rotation.x = -swing;
      rig.legL.userData.shin.rotation.x = Math.max(0, -swing) * 0.7;
      rig.legR.userData.shin.rotation.x = Math.max(0, swing) * 0.7;
      rig.armL.rotation.x = -swing * 0.9;
      rig.armR.rotation.x = swing * 0.9;
    }
    rig.armL.rotation.z = 0.12;
    rig.armR.rotation.z = -0.12;
    rig.armL.userData.fore.rotation.x = moving ? -0.35 : -0.15;
    rig.armR.userData.fore.rotation.x = moving ? -0.35 : -0.15;

    if (actor.hitT > 0) {
      const punch = Math.sin((1 - actor.hitT / 0.26) * Math.PI);
      rig.armR.rotation.x = -1.55 * punch;
      rig.armR.userData.fore.rotation.x = -0.15;
      rig.torso.rotation.y = -0.35 * punch;
      rig.torso.rotation.x = 0.18;
    } else     if (acting) {
      rig.armR.rotation.x = -1.35;
      rig.armR.userData.fore.rotation.x = -0.05;
      rig.armL.rotation.x = -0.55;
    } else {
      rig.torso.rotation.y = 0;
    }
    if (actor.dashT > 0) {
      rig.armL.rotation.x = 0.7;
      rig.armR.rotation.x = 0.7;
      rig.torso.rotation.x = 0.4;
    }

    if (rig.cape && rig.cape.userData.segs) {
      const billow = air ? 0.7 : sprint ? 0.85 : moving ? 0.55 : 0.18;
      rig.cape.userData.segs.forEach(function (seg, i) {
        seg.rotation.x = billow + Math.sin(time * 6 + i * 0.7) * 0.08;
        seg.rotation.z = Math.sin(time * 3.2 + i) * 0.05;
      });
    }
  }

  function soleY(mesh) {
    const THREE = global.THREE;
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    return box.min.y;
  }

  DVZ.Characters = { create: create, animate: animate, soleY: soleY, setFlag: setFlag, RIG_SCALE: RIG_SCALE };
})(window);
