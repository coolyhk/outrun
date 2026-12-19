// Sculpted 3D Vehicle, Character, Vegetation, Landmark & Gantry Builders (Three.js)
// Convention: local -Z = forward, +X = right, +Y = up, tire bottoms sit cleanly at y = 0.

function createWheel(THREE, radius = 0.34, width = 0.28, rimColor = 0xdbe2eb, hasCaliper = true) {
  const g = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    roughness: 0.86,
    metalness: 0.08,
  });
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  g.add(tire);

  // Outer alloy rim disc + beveled lip
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: 0.86,
    roughness: 0.22,
  });
  const rimGeo = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.02, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(rim);

  // Dark inner barrel so spokes pop cleanly
  const hubBgMat = new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.6, metalness: 0.5 });
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.03, 14);
  barrelGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(barrelGeo, hubBgMat));

  // 5-spoke Ferrari star pattern on outer faces
  const spokeGeo = new THREE.BoxGeometry(width + 0.04, radius * 0.96, radius * 0.13);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.rotation.x = (i * Math.PI * 2) / 5;
    g.add(sp);
  }

  // Center yellow/gold lug cap
  const capGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.055, 12);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xf4c430, metalness: 0.7, roughness: 0.25 }));
  g.add(cap);

  if (hasCaliper) {
    const calGeo = new THREE.BoxGeometry(width * 0.45, radius * 0.34, radius * 0.26);
    const cal = new THREE.Mesh(calGeo, new THREE.MeshStandardMaterial({ color: 0xd91a22, roughness: 0.35, metalness: 0.3 }));
    cal.position.set(0, radius * 0.18, radius * 0.22);
    g.add(cal);
  }

  return g;
}

function createContactShadow(THREE, textures, width, length, opacity = 0.62) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x050810,
    map: textures.glow,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  return mesh;
}

// ============================================================================
// HERO PLAYER CAR: 1986 Ferrari Testarossa Spider Convertible
// ============================================================================
export function createPlayerCar(THREE, textures) {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  // Soft ground contact shadow staying flat on road plane
  group.add(createContactShadow(THREE, textures, 2.7, 5.15, 0.74));

  // Signature Rosso Corsa clearcoat paint (low metalness & envMapIntensity so blue sky never tints it mauve)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xee1618,
    metalness: 0.12,
    roughness: 0.20,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.42,
    emissive: 0x260200,
    emissiveIntensity: 0.22,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.72, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf5, metalness: 0.94, roughness: 0.14 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0xb87344, roughness: 0.72, metalness: 0.05 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7ec9ee,
    metalness: 0.15,
    roughness: 0.06,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  // Main low-slung wedge side profile extruded across width (x = -0.94..+0.94)
  // Shape uses (z_local, y_local); after rotateY(Math.PI/2) local X -> -Z
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.15, 0.24);   // rear lower bumper
  sideShape.lineTo(-2.22, 0.62);   // rear transom vertical
  sideShape.lineTo(-2.12, 0.84);   // rear deck corner
  sideShape.lineTo(-0.55, 0.88);   // rear engine deck & tonneau
  sideShape.lineTo(-0.20, 0.72);   // drop into open cockpit
  sideShape.lineTo(0.82, 0.76);    // dashboard cowl
  sideShape.lineTo(1.78, 0.56);    // sloping wedge hood
  sideShape.lineTo(2.22, 0.36);    // nose tip
  sideShape.lineTo(2.14, 0.20);    // front splitter edge
  sideShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.06,
    bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -0.86);
  bodyGeo.rotateY(-Math.PI / 2); // Shape +X becomes +Z (front? wait: rotateY(-PI/2): (x,y,0) -> (0,y,x) so +2.22 nose goes to +Z, flip!)
  bodyGeo.rotateY(Math.PI);      // Now nose (+2.22) is at -Z (forward!), rear (-2.22) is at +Z (toward camera)!

  const mainBody = new THREE.Mesh(bodyGeo, paintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  chassisGroup.add(mainBody);

  // Flared wide rear haunches (iconic Testarossa wide hips, flush to rear transom!)
  const haunchGeo = new THREE.BoxGeometry(0.46, 0.44, 2.04);
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(haunchGeo, paintMat);
    haunch.position.set(side * 0.84, 0.58, 1.21);
    haunch.castShadow = true;
    chassisGroup.add(haunch);

    // Signature Testarossa side-intake dark recess + 4 sleek red horizontal louver strakes
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 1.32), trimMat);
    intake.position.set(side * 1.04, 0.50, 0.46);
    chassisGroup.add(intake);

    for (let s = 0; s < 4; s++) {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 1.38), paintMat);
      strake.position.set(side * 1.05, 0.37 + s * 0.085, 0.46);
      chassisGroup.add(strake);
    }

    // Front flared fender arch
    const fFender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.34), paintMat);
    fFender.position.set(side * 0.84, 0.50, -1.24);
    fFender.castShadow = true;
    chassisGroup.add(fFender);

    // Sculpted side wing mirrors
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.05), paintMat);
    stalk.position.set(side * 0.96, 0.86, -0.58);
    chassisGroup.add(stalk);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.11), paintMat);
    mirror.position.set(side * 1.06, 0.90, -0.58);
    chassisGroup.add(mirror);
  }

  // Rear engine deck cooling louver vents
  for (let v = 0; v < 5; v++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.025, 0.09), trimMat);
    vent.position.set(0, 0.92, 0.96 + v * 0.18);
    chassisGroup.add(vent);
  }

  // Subtle integrated rear lip spoiler for heroic 3/4 silhouette
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.22), paintMat);
  lip.position.set(0, 0.88, 2.08);
  lip.castShadow = true;
  chassisGroup.add(lip);

  // Recessed dark rear Testarossa grille panel (+Z end, facing chase camera!)
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.32, 0.08), trimMat);
  rearPanel.position.set(0, 0.62, 2.20);
  chassisGroup.add(rearPanel);

  // Rear horizontal grille slats across taillights (classic Testarossa signature)
  for (let r = 0; r < 3; r++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.022, 0.09), paintMat);
    slat.position.set(0, 0.52 + r * 0.10, 2.25);
    chassisGroup.add(slat);
  }

  // Quad glowing ruby taillights + amber outer blinkers + additive bloom halos
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2626,
    emissive: 0xff1616,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.28,
    roughness: 0.25,
  });
  const brakeHalos = [];
  const tlXs = [-0.76, -0.54, 0.54, 0.76];
  for (const lx of tlXs) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.06), Math.abs(lx) > 0.65 ? amberMat : brakeLightMat);
    tl.position.set(lx, 0.62, 2.24);
    chassisGroup.add(tl);

    if (Math.abs(lx) < 0.65) {
      const hMat = new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xff2e2e,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(hMat);
      halo.position.set(lx, 0.62, 2.34);
      halo.scale.set(0.68, 0.48, 1);
      chassisGroup.add(halo);
      brakeHalos.push(halo);
    }
  }

  // Centered iconic `OUT 86` license plate (lit MeshStandardMaterial so it never blows out white!)
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.21),
    new THREE.MeshStandardMaterial({ map: textures.makePlateTexture('OUT 86'), color: 0xe6e0d4, roughness: 0.65, metalness: 0.1 })
  );
  plate.position.set(0, 0.59, 2.265);
  chassisGroup.add(plate);

  // Lower rear diffuser with vertical aero fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.20, 0.24), trimMat);
  diffuser.position.set(0, 0.28, 2.15);
  chassisGroup.add(diffuser);
  for (const fx of [-0.62, -0.22, 0.22, 0.62]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.22), trimMat);
    fin.position.set(fx, 0.26, 2.21);
    chassisGroup.add(fin);
  }

  // Quad chrome exhaust tips + twin additive cyan-gold Turbo Boost flame cones
  const exGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.22, 12);
  exGeo.rotateX(Math.PI / 2);
  for (const ex of [-0.68, -0.52, 0.52, 0.68]) {
    const pipe = new THREE.Mesh(exGeo, chromeMat);
    pipe.position.set(ex, 0.27, 2.28);
    chassisGroup.add(pipe);
  }

  const flames = [];
  for (const fx of [-0.60, 0.60]) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, 0.27, 2.38);

    const outerGeo = new THREE.ConeGeometry(0.14, 0.95, 10);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, 0.48);
    const outer = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22d5ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const coreGeo = new THREE.ConeGeometry(0.085, 0.62, 10);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 0.31);
    const core = new THREE.Mesh(
      coreGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff1a0,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    fGroup.add(outer, core);
    fGroup.visible = false;
    chassisGroup.add(fGroup);
    flames.push(fGroup);
  }

  // Front grille, gold badge & sleek front headlight pods (-Z end)
  const fGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.08), trimMat);
  fGrille.position.set(0, 0.30, -2.23);
  chassisGroup.add(fGrille);
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.10, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffd23f, metalness: 0.7, roughness: 0.2 })
  );
  badge.position.set(0, 0.48, -2.18);
  chassisGroup.add(badge);
  for (const hx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, 0.10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5d6, emissiveIntensity: 0.9 })
    );
    hl.position.set(hx, 0.44, -2.16);
    chassisGroup.add(hl);
  }

  // Open-top tan leather cockpit tub
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 1.18), trimMat);
  tub.position.set(0, 0.64, -0.02);
  chassisGroup.add(tub);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.20, 0.32), trimMat);
  dash.position.set(0, 0.80, -0.60);
  chassisGroup.add(dash);

  // Twin tan leather bucket seats with bolstered headrests
  for (const sx of [-0.36, 0.36]) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.14), leatherMat);
    back.position.set(sx, 0.88, 0.32);
    back.rotation.x = -0.18;
    chassisGroup.add(back);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.12), leatherMat);
    head.position.set(sx, 1.12, 0.36);
    chassisGroup.add(head);

    // Chrome roll hoop behind each seat
    const hoopGeo = new THREE.TorusGeometry(0.18, 0.025, 8, 16, Math.PI);
    const hoop = new THREE.Mesh(hoopGeo, chromeMat);
    hoop.position.set(sx, 0.94, 0.56);
    chassisGroup.add(hoop);
  }

  // Articulated 3-spoke steering wheel (driver sits left: x = -0.36)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.36, 0.86, -0.38);
  steeringWheel.rotation.x = -0.32;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 18), trimMat);
  steeringWheel.add(swRim);
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.028, 0.02), chromeMat);
  steeringWheel.add(swSpoke);
  chassisGroup.add(steeringWheel);

  // Raked tinted glass windshield + A-pillars + top frame
  const wsPane = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.56), glassMat);
  wsPane.position.set(0, 1.01, -0.58);
  wsPane.rotation.x = -0.78;
  chassisGroup.add(wsPane);

  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.06), paintMat);
  headerBar.position.set(0, 1.20, -0.38);
  chassisGroup.add(headerBar);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.06), paintMat);
    pillar.position.set(side * 0.74, 1.00, -0.58);
    pillar.rotation.x = -0.78;
    pillar.rotation.z = side * 0.06;
    chassisGroup.add(pillar);
  }

  // Driver (left) — white/red retro polo, dark hair & sunglasses
  const driverTorso = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.20),
    new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.75 })
  );
  driverTorso.position.set(-0.36, 0.96, 0.14);
  chassisGroup.add(driverTorso);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.33, 0.07, 0.21),
    new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.75 })
  );
  stripe.position.set(-0.36, 0.97, 0.14);
  chassisGroup.add(stripe);
  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xebc09a, roughness: 0.65 })
  );
  driverHead.position.set(-0.36, 1.18, 0.14);
  chassisGroup.add(driverHead);
  const driverHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
    new THREE.MeshStandardMaterial({ color: 0x2a1d17, roughness: 0.85 })
  );
  driverHair.position.set(-0.36, 1.20, 0.16);
  chassisGroup.add(driverHair);

  // Blonde Passenger (right) + 5-segment articulated 3D fluttering coral scarf
  const passTorso = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.26, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.7 })
  );
  passTorso.position.set(0.36, 0.94, 0.15);
  chassisGroup.add(passTorso);
  const passHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xf2c9a5, roughness: 0.6 })
  );
  passHead.position.set(0.36, 1.16, 0.15);
  chassisGroup.add(passHead);
  const blondeMat = new THREE.MeshStandardMaterial({ color: 0xffd25a, roughness: 0.55 });
  const passHair = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), blondeMat);
  passHair.position.set(0.36, 1.18, 0.18);
  passHair.scale.set(1.06, 1.0, 1.18);
  chassisGroup.add(passHair);
  const hairTail = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 10), blondeMat);
  hairTail.position.set(0.39, 1.12, 0.30);
  hairTail.rotation.x = 1.25;
  hairTail.rotation.z = -0.18;
  chassisGroup.add(hairTail);

  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xff4d7e,
    emissive: 0x44081a,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const scarfSegments = [];
  let parentNode = chassisGroup;
  for (let i = 0; i < 5; i++) {
    const segGroup = new THREE.Group();
    if (i === 0) {
      segGroup.position.set(0.42, 1.07, 0.22);
    } else {
      segGroup.position.set(0.10, 0.0, 0.16);
    }
    const segMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12 - i * 0.012, 0.025, 0.18), scarfMat);
    segMesh.position.set(0.04, 0, 0.08);
    segGroup.add(segMesh);
    parentNode.add(segGroup);
    scarfSegments.push(segGroup);
    parentNode = segGroup;
  }

  // 4 Articulated 3D Wheels (bottoms cleanly at y = 0!)
  const wheelRadius = 0.34;
  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-0.90, wheelRadius, -1.26);
  const flWheel = createWheel(THREE, wheelRadius, 0.26);
  frontLeftPivot.add(flWheel);
  group.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(0.90, wheelRadius, -1.26);
  const frWheel = createWheel(THREE, wheelRadius, 0.26);
  frontRightPivot.add(frWheel);
  group.add(frontRightPivot);

  const rlWheel = createWheel(THREE, wheelRadius + 0.02, 0.34);
  rlWheel.position.set(-0.92, wheelRadius + 0.02, 1.18);
  group.add(rlWheel);

  const rrWheel = createWheel(THREE, wheelRadius + 0.02, 0.34);
  rrWheel.position.set(0.92, wheelRadius + 0.02, 1.18);
  group.add(rrWheel);

  const wheels = [flWheel, frWheel, rlWheel, rrWheel];

  const update = (dt, state) => {
    const {
      speed = 0,
      steer = 0,
      braking = false,
      boosting = false,
      drifting = false,
      driftDir = 0,
      pitch = 0,
      time = 0,
      damageFlash = 0,
      accelFactor = 0,
    } = state;

    const speedRatio = Math.min(1.3, speed / 82);

    // Wheel spin (forward = -Z, so rotate.x negative rolls forward!)
    const spinDelta = -(speed / wheelRadius) * dt;
    for (const w of wheels) w.rotation.x += spinDelta;

    // Physical front-wheel steer angle (visibly counter-steers into OutRun 2006 powerslide!) + cockpit steering wheel turn
    const targetFrontYaw = drifting
      ? driftDir * 0.52 - steer * 0.10
      : -steer * 0.42;
    frontLeftPivot.rotation.y += (targetFrontYaw - frontLeftPivot.rotation.y) * Math.min(1, dt * 14);
    frontRightPivot.rotation.y += (targetFrontYaw - frontRightPivot.rotation.y) * Math.min(1, dt * 14);
    steeringWheel.rotation.z = drifting ? driftDir * 0.9 - steer * 0.4 : -steer * 1.15;

    // Dynamic chassis suspension roll & pitch (noticeable weight transfer even during normal fast steering)
    const rollTarget = steer * 0.078 + (drifting ? driftDir * 0.092 : 0);
    const pitchTarget = (braking ? -0.042 : accelFactor * 0.024) + pitch * 0.14;
    chassisGroup.rotation.z += (rollTarget - chassisGroup.rotation.z) * Math.min(1, dt * 10);
    chassisGroup.rotation.x += (pitchTarget - chassisGroup.rotation.x) * Math.min(1, dt * 9);
    chassisGroup.position.y = Math.sin(time * (14 + speedRatio * 18)) * (speed > 6 ? 0.008 : 0.0);

    // Taillight glow bloom
    const glowInt = braking ? 3.8 : boosting ? 2.4 : 1.15;
    brakeLightMat.emissiveIntensity = glowInt;
    const hOpacity = braking ? 0.92 : boosting ? 0.65 : 0.36;
    const hScale = braking ? 1.05 : boosting ? 0.85 : 0.62;
    for (const halo of brakeHalos) {
      halo.material.opacity = hOpacity;
      halo.scale.set(hScale, hScale * 0.72, 1);
    }

    // Turbo boost twin flickering flames
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.visible = boosting;
      if (boosting) {
        const flick = 0.85 + 0.35 * Math.sin(time * 52 + i * 2.1);
        f.scale.set(1, 1, flick * (0.9 + speedRatio * 0.25));
      }
    }

    // Articulated 3D scarf flutter driven by speed, wind & steer
    const waveAmp = 0.16 + speedRatio * 0.38;
    const waveFreq = 8 + speedRatio * 14;
    for (let i = 0; i < scarfSegments.length; i++) {
      const seg = scarfSegments[i];
      seg.rotation.y = Math.sin(time * waveFreq - i * 0.85) * waveAmp - steer * 0.12;
      seg.rotation.x = Math.cos(time * waveFreq * 0.8 - i * 0.9) * (waveAmp * 0.45);
    }

    // Subtle damage red pulse (never a boxy rectangle!)
    if (damageFlash > 0.02) {
      paintMat.emissive.setHex(0xff5233);
      paintMat.emissiveIntensity = damageFlash * 0.9;
    } else {
      paintMat.emissive.setHex(0x180000);
      paintMat.emissiveIntensity = 0.14;
    }
  };

  return {
    group,
    chassisGroup,
    frontLeftPivot,
    frontRightPivot,
    wheels,
    brakeLightMat,
    brakeHalos,
    flames,
    scarfSegments,
    steeringWheel,
    update,
  };
}

// ============================================================================
// 5 SCULPTED 3D TRAFFIC VEHICLES
// ============================================================================
const TRAFFIC_PLATES = ['PCH 84', 'LAX 92', 'SUN 86', 'C2C 06', 'BAY 88'];

export function createTrafficCar(THREE, textures, variant = 'sedan', paintHex = 0x2a88d8, idx = 0) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.28,
    roughness: 0.24,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2e40, roughness: 0.14, metalness: 0.6 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.88, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2828, emissive: 0xd91818, emissiveIntensity: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c2, emissiveIntensity: 0.55 });

  let len = 4.3;
  let wid = 1.88;
  let wheelBaseHalf = 1.32;
  let wheelR = 0.31;

  if (variant === 'van') {
    len = 4.8;
    wid = 2.02;
    wheelBaseHalf = 1.5;
    wheelR = 0.34;
    const body = new THREE.Mesh(new THREE.BoxGeometry(wid, 1.48, len), bodyMat);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    g.add(body);
    // Two-tone white camper roof stripe
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.08, 0.28, len - 0.12), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 }));
    roof.position.set(0, 1.76, 0.04);
    g.add(roof);
    const rWin = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.36, 0.52, 0.08), glassMat);
    rWin.position.set(0, 1.32, len / 2 + 0.02);
    g.add(rWin);
    const fWin = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.24, 0.52, 0.08), glassMat);
    fWin.position.set(0, 1.30, -len / 2 - 0.01);
    g.add(fWin);
  } else if (variant === 'pickup') {
    len = 4.75;
    wid = 1.96;
    wheelBaseHalf = 1.52;
    wheelR = 0.35;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.66, len), bodyMat);
    bed.position.set(0, 0.72, 0);
    bed.castShadow = true;
    g.add(bed);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.14, 0.68, 1.92), bodyMat);
    cab.position.set(0, 1.34, -0.45);
    cab.castShadow = true;
    g.add(cab);
    const liner = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, 0.12, 1.88), new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.9 }));
    liner.position.set(0, 1.04, 1.25);
    g.add(liner);
    const rWin = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.34, 0.44, 0.08), glassMat);
    rWin.position.set(0, 1.38, 0.52);
    g.add(rWin);
  } else if (variant === 'convertible') {
    len = 4.25;
    wid = 1.92;
    wheelBaseHalf = 1.32;
    const base = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.58, len), bodyMat);
    base.position.set(0, 0.58, 0);
    base.castShadow = true;
    g.add(base);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, 0.40, 0.08), glassMat);
    ws.position.set(0, 1.00, -0.55);
    ws.rotation.x = -0.62;
    g.add(ws);
    for (const sx of [-0.42, 0.42]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.18), new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.75 }));
      seat.position.set(sx, 0.96, 0.32);
      g.add(seat);
    }
  } else if (variant === 'coupe') {
    len = 4.35;
    wid = 1.92;
    const base = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.56, len), bodyMat);
    base.position.set(0, 0.58, 0);
    base.castShadow = true;
    g.add(base);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, 0.46, 2.0), bodyMat);
    cab.position.set(0, 1.06, 0.10);
    cab.castShadow = true;
    g.add(cab);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.30, 0.34, 2.08), glassMat);
    glass.position.set(0, 1.05, 0.10);
    g.add(glass);
  } else {
    // Classic 80s sedan
    len = 4.45;
    wid = 1.88;
    const base = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.60, len), bodyMat);
    base.position.set(0, 0.60, 0);
    base.castShadow = true;
    g.add(base);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.22, 0.52, 2.15), bodyMat);
    cab.position.set(0, 1.12, 0.05);
    cab.castShadow = true;
    g.add(cab);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, 0.38, 2.22), glassMat);
    glass.position.set(0, 1.12, 0.05);
    g.add(glass);
  }

  // Contact shadow
  g.add(createContactShadow(THREE, textures, wid + 0.6, len + 0.7, 0.62));

  // Chrome bumpers
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.13, 0.16), chromeMat);
  rBump.position.set(0, 0.38, len / 2 + 0.03);
  g.add(rBump);
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.13, 0.16), chromeMat);
  fBump.position.set(0, 0.38, -len / 2 - 0.03);
  g.add(fBump);

  // Rear taillights + license plate
  for (const tx of [-wid * 0.36, wid * 0.36]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), tailMat);
    tl.position.set(tx, 0.64, len / 2 + 0.02);
    g.add(tl);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.06), headMat);
    hl.position.set(tx, 0.58, -len / 2 - 0.02);
    g.add(hl);
  }
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.18),
    new THREE.MeshBasicMaterial({ map: textures.makePlateTexture(TRAFFIC_PLATES[idx % TRAFFIC_PLATES.length]) })
  );
  plate.position.set(0, 0.58, len / 2 + 0.04);
  g.add(plate);

  // 4 Spinning 3D wheels
  const wheels = [];
  for (const wx of [-wid * 0.48, wid * 0.48]) {
    for (const wz of [-wheelBaseHalf, wheelBaseHalf]) {
      const w = createWheel(THREE, wheelR, 0.24, 0xc8d2de, false);
      w.position.set(wx, wheelR, wz);
      g.add(w);
      wheels.push(w);
    }
  }

  return { group: g, wheels, wheelR };
}

// ============================================================================
// 3D VEGETATION, LANDMARKS, SIGNS & OVERHEAD GANTRIES
// ============================================================================
export function createPalmTree(THREE, neon = false, heightScale = 1) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: neon ? 0xff3b7d : 0x8b5a34,
    emissive: neon ? 0x660b2c : 0x000000,
    roughness: 0.85,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    color: neon ? 0x26f0e0 : 0x2ea84b,
    emissive: neon ? 0x084f4a : 0x000000,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  // Curved segmented trunk
  const segs = 7;
  const lean = 1.4;
  let py = 0;
  let px = 0;
  for (let i = 0; i < segs; i++) {
    const rBot = (0.34 - i * 0.028) * heightScale;
    const rTop = (0.31 - i * 0.028) * heightScale;
    const segH = 1.45 * heightScale;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 7), trunkMat);
    const nx = Math.pow(i / segs, 1.6) * lean * heightScale;
    seg.position.set(nx, py + segH * 0.5, 0);
    seg.rotation.z = -((nx - px) / segH) * 0.85;
    seg.castShadow = true;
    g.add(seg);
    py += segH * 0.94;
    px = nx;
  }

  // Crown of 8 arched drooping palm fronds
  const crown = new THREE.Group();
  crown.position.set(px, py, 0);
  for (let f = 0; f < 8; f++) {
    const fWrap = new THREE.Group();
    fWrap.rotation.y = (f * Math.PI * 2) / 8;
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0);
    fShape.quadraticCurveTo(1.8, 0.72, 4.2, -0.85);
    fShape.quadraticCurveTo(2.0, 0.12, 0, -0.18);
    fShape.closePath();
    const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.08, bevelEnabled: false });
    fGeo.rotateY(0.1);
    const frond = new THREE.Mesh(fGeo, frondMat);
    frond.scale.set(heightScale * 0.92, heightScale * 0.92, 1.4);
    frond.rotation.x = (f % 2 === 0 ? 0.18 : -0.12);
    frond.castShadow = true;
    fWrap.add(frond);
    crown.add(fWrap);
  }
  g.add(crown);

  // Coconuts
  if (!neon) {
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.9 });
    for (let c = 0; c < 3; c++) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.22 * heightScale, 7, 6), cocoMat);
      const a = (c * Math.PI * 2) / 3;
      coco.position.set(px + Math.cos(a) * 0.34 * heightScale, py - 0.18 * heightScale, Math.sin(a) * 0.34 * heightScale);
      g.add(coco);
    }
  }
  return g;
}

export function createPineTree(THREE, scale = 1, tint = 0x247548) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.38 * scale, 2.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.9 })
  );
  trunk.position.y = 1.1 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.8 });
  const tiers = [
    [2.6, 3.6, 3.0],
    [2.1, 3.2, 5.2],
    [1.45, 2.9, 7.2],
  ];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 7), leafMat);
    cone.position.y = y * scale;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

export function createCactus(THREE, scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x3b8f4c, roughness: 0.82 });
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.36 * scale, 4.4 * scale, 8), mat);
  main.position.y = 2.2 * scale;
  main.castShadow = true;
  g.add(main);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 8, 6), mat);
  top.position.y = 4.4 * scale;
  g.add(top);

  for (const [side, hy, ah] of [[-1, 2.1, 1.8], [1, 2.7, 1.6]]) {
    const horiz = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.22 * scale, 1.0 * scale, 7), mat);
    horiz.rotation.z = Math.PI / 2;
    horiz.position.set(side * 0.65 * scale, hy * scale, 0);
    g.add(horiz);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.22 * scale, ah * scale, 7), mat);
    arm.position.set(side * 1.08 * scale, (hy + ah * 0.5) * scale, 0);
    arm.castShadow = true;
    g.add(arm);
  }
  return g;
}

export function createMesaRock(THREE, scale = 1, colorHex = 0xb85e3c) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.92, flatShading: true });
  const m1 = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * scale, 4.2 * scale, 3.6 * scale, 7), mat);
  m1.position.y = 1.8 * scale;
  m1.castShadow = true;
  g.add(m1);
  const m2 = new THREE.Mesh(new THREE.CylinderGeometry(1.7 * scale, 2.4 * scale, 2.1 * scale, 6), mat);
  m2.position.set(0.3 * scale, 4.2 * scale, -0.2 * scale);
  m2.castShadow = true;
  g.add(m2);
  return g;
}

export function createBeachUmbrella(THREE, colorHex = 0xf24b4b) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.9, 6),
    new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.85 })
  );
  pole.position.y = 1.45;
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65 })
  );
  canopy.position.y = 2.75;
  canopy.castShadow = true;
  g.add(canopy);
  g.rotation.z = 0.14;
  return g;
}

export function createSailboat(THREE) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.0, 6.8),
    new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.35 })
  );
  hull.position.y = 0.4;
  g.add(hull);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.46, 0.24, 6.9),
    new THREE.MeshStandardMaterial({ color: 0xff5b3e, roughness: 0.4 })
  );
  stripe.position.y = 0.62;
  g.add(stripe);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.10, 9.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b4958, metalness: 0.6, roughness: 0.3 })
  );
  mast.position.set(0, 5.5, -0.4);
  g.add(mast);

  const sailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide });
  const mainShape = new THREE.Shape();
  mainShape.moveTo(0, 0);
  mainShape.lineTo(4.0, 0);
  mainShape.quadraticCurveTo(2.4, 4.6, 0, 8.6);
  mainShape.closePath();
  const mainSail = new THREE.Mesh(new THREE.ShapeGeometry(mainShape), sailMat);
  mainSail.rotation.y = Math.PI / 2;
  mainSail.position.set(0.15, 1.6, -0.4);
  g.add(mainSail);

  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(-2.6, 0);
  jibShape.lineTo(0, 6.8);
  jibShape.closePath();
  const jib = new THREE.Mesh(new THREE.ShapeGeometry(jibShape), sailMat);
  jib.rotation.y = Math.PI / 2;
  jib.position.set(-0.15, 1.8, -0.5);
  g.add(jib);
  return g;
}

export function createLighthouse(THREE, textures) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.8, 2.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x6f7c87, roughness: 0.92, flatShading: true })
  );
  base.position.y = 1.4;
  g.add(base);

  const towerWhite = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.6 });
  const towerRed = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.55 });
  for (let i = 0; i < 4; i++) {
    const rB = 2.1 - i * 0.25;
    const rT = 1.85 - i * 0.25;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, 3.8, 12), i % 2 === 0 ? towerWhite : towerRed);
    seg.position.y = 4.6 + i * 3.7;
    seg.castShadow = true;
    g.add(seg);
  }
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 2.1, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3a8 })
  );
  lantern.position.y = 18.2;
  g.add(lantern);

  const dome = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.6, 12), towerRed);
  dome.position.y = 19.9;
  g.add(dome);

  // Rotating golden light beam
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 18.2;
  const beamGeo = new THREE.ConeGeometry(2.8, 18, 10, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  beamGeo.translate(9, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff2a6,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  beamGroup.add(new THREE.Mesh(beamGeo, beamMat));
  g.add(beamGroup);
  g.userData.beamGroup = beamGroup;
  void textures;
  return g;
}

export function createBillboard(THREE, textures, title, sub, accentHex) {
  const g = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.65, roughness: 0.4 });
  for (const lx of [-2.8, 2.8]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.2, 8), legMat);
    leg.position.set(lx, 3.1, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8.8, 4.6, 0.36), legMat);
  frame.position.set(0, 6.8, 0);
  frame.castShadow = true;
  g.add(frame);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 4.1),
    new THREE.MeshBasicMaterial({ map: textures.makeBillboardTexture(title, sub, accentHex) })
  );
  face.position.set(0, 6.8, 0.20);
  g.add(face);
  return g;
}

export function createChevronSign(THREE, dir = 1) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 2.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.4 })
  );
  post.position.y = 1.4;
  g.add(post);

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#18202c';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(64 - dir * 24, 24);
  ctx.lineTo(64 + dir * 24, 64);
  ctx.lineTo(64 - dir * 24, 104);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.6, 0.12),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  board.position.y = 2.6;
  g.add(board);
  return g;
}

export function createStreetLamp(THREE, textures, side = -1, lit = false) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8), metal);
  pole.position.y = 3.8;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), metal);
  arm.position.set(-side * 1.25, 7.45, 0);
  g.add(arm);
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.18, 0.36),
    new THREE.MeshBasicMaterial({ color: lit ? 0xffefb0 : 0xdfe8f0 })
  );
  bulb.position.set(-side * 2.4, 7.36, 0);
  g.add(bulb);
  if (lit) {
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xffd166,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(-side * 2.4, 7.2, 0);
    halo.scale.set(4.5, 4.5, 1);
    g.add(halo);
  }
  return g;
}

export function createOverheadGantry(THREE, textures, type, title, subtitle, spanWidth = 22) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.32 });
  const height = 9.4;

  for (const sx of [-spanWidth / 2, spanWidth / 2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, height, 0.85), steel);
    col.position.set(sx, height / 2, 0);
    col.castShadow = true;
    g.add(col);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.5), steel);
    foot.position.set(sx, 0.3, 0);
    g.add(foot);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.4, 0.62, 0.75), steel);
  beam.position.set(0, height - 0.3, 0);
  beam.castShadow = true;
  g.add(beam);

  const bannerTex = textures.makeGantryBanner(type, title, subtitle);
  const signW = Math.min(spanWidth - 1.2, 18.5);
  const signH = signW * 0.23;
  const signMat = new THREE.MeshBasicMaterial({ map: bannerTex });
  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.3, 0.35), steel);
  boardBack.position.set(0, height - signH * 0.35, 0.1);
  g.add(boardBack);
  const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
  boardFront.position.set(0, height - signH * 0.35, 0.30);
  g.add(boardFront);
  return g;
}

export function createForkGantry(THREE, textures, leftLabel, rightLabel, spanWidth = 28) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xaab6c5, metalness: 0.72, roughness: 0.32 });
  const height = 10.2;

  for (const sx of [-spanWidth / 2, spanWidth / 2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, height, 0.9), steel);
    col.position.set(sx, height / 2, 0);
    col.castShadow = true;
    g.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.5, 0.7, 0.8), steel);
  beam.position.set(0, height - 0.35, 0);
  g.add(beam);

  const tex = textures.makeForkSignTexture(leftLabel, rightLabel);
  const signW = Math.min(spanWidth - 1.5, 22);
  const signH = signW * 0.24;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.3, 0.35), steel);
  backing.position.set(0, height - signH * 0.28, 0.15);
  g.add(backing);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshBasicMaterial({ map: tex }));
  front.position.set(0, height - signH * 0.28, 0.36);
  g.add(front);
  return g;
}

export function createImpactBarrels(THREE) {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffc81f, roughness: 0.45 });
  const black = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.7 });
  const coords = [
    [0, 0],
    [-0.95, 1.15],
    [0.95, 1.15],
    [-1.85, 2.35],
    [1.85, 2.35],
  ];
  for (const [x, z] of coords) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.15, 12), yellow);
    b.position.set(x, 0.575, z);
    b.castShadow = true;
    g.add(b);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 12), black);
    lid.position.set(x, 1.12, z);
    g.add(lid);
  }
  return g;
}
