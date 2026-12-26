import * as THREE from 'three';

let toonGradientCache: THREE.DataTexture | null = null;

/**
 * 3-band anime cel-shading gradient map for MeshToonMaterial.
 */
export function getToonGradient(): THREE.DataTexture {
  if (toonGradientCache) return toonGradientCache;
  const data = new Uint8Array([105, 195, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  toonGradientCache = tex;
  return tex;
}

export function toonMat(
  color: number,
  opts?: { emissive?: number; map?: THREE.Texture; side?: THREE.Side },
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    emissive: opts?.emissive ?? 0x000000,
    map: opts?.map,
    side: opts?.side ?? THREE.FrontSide,
    gradientMap: getToonGradient(),
  });
}

const outlineMat = new THREE.MeshBasicMaterial({
  color: 0x1e2a22,
  side: THREE.BackSide,
});

function withOutline(mesh: THREE.Mesh, thickness = 1.045): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
  return mesh;
}

/**
 * Procedural anime spotted/belly texture for Bimo's torso.
 */
function createBimoBodyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6cc052';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle darker green anime spots on flanks & back
  ctx.fillStyle = '#479938';
  for (const [x, y, r] of [
    [35, 150, 14],
    [60, 185, 10],
    [220, 150, 14],
    [195, 185, 10],
    [128, 130, 11],
    [128, 175, 13],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural terracotta + dark tiger stripes texture for Pak T-Rex.
 */
function createTRexStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#df6841';
  ctx.fillRect(0, 0, 256, 256);

  // Bold anime tiger stripes along back & sides
  ctx.fillStyle = '#99341b';
  for (let y = 24; y < 230; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(128, y + 18, 256, y);
    ctx.lineTo(256, y + 14);
    ctx.quadraticCurveTo(128, y + 28, 0, y + 14);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpottedEggTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f6eedb';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#4fb3a7';
  for (const [x, y, rx, ry] of [
    [28, 42, 13, 16],
    [72, 34, 10, 12],
    [104, 68, 14, 12],
    [48, 86, 15, 13],
    [18, 96, 9, 10],
    [88, 98, 11, 12],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEggLatheGeo(radius = 0.38): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = t * Math.PI;
    // Narrower top, rounder bottom like a real dino egg
    const taper = 0.78 + 0.28 * Math.sin(t * Math.PI * 0.85);
    const x = Math.sin(angle) * radius * taper;
    const y = -Math.cos(angle) * radius * 1.28;
    pts.push(new THREE.Vector2(Math.max(0.001, x), y));
  }
  return new THREE.LatheGeometry(pts, 16);
}

export interface BimoRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  tail: THREE.Group;
  scarfLeft: THREE.Group;
  scarfRight: THREE.Group;
  shieldBubble: THREE.Mesh;
}

/**
 * Sculpted organic 3D anime Bimo matching the Nano Banana character sheet:
 * emerald green, cream belly, big expressive amber eyes with white shine,
 * rounded dorsal ridges, curved tail, articulated legs with claws, and
 * crimson-red adventurer bandana scarf with fluttering ribbon tails.
 */
export function createBimoModel(): BimoRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const greenTex = createBimoBodyTexture();
  const green = toonMat(0xffffff, { map: greenTex });
  const greenSolid = toonMat(0x6cc052);
  const bellyMat = toonMat(0xf9f0c7);
  const ridgeMat = toonMat(0x3a8d36);
  const clawMat = toonMat(0xfef9e7);
  const scarfMat = toonMat(0xd9383a);
  const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeAmber = new THREE.MeshBasicMaterial({ color: 0xc96a12 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1b1917 });

  // Pear-shaped sculpted torso via LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.38, 0.08),
    new THREE.Vector2(0.52, 0.3),
    new THREE.Vector2(0.49, 0.56),
    new THREE.Vector2(0.39, 0.84),
    new THREE.Vector2(0.28, 1.02),
    new THREE.Vector2(0.01, 1.08),
  ];
  const torso = withOutline(
    new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 16), green),
  );
  torso.position.set(0, 0.45, 0);
  torso.scale.set(0.96, 1.0, 1.06);
  body.add(torso);

  // Smooth cream belly shield (offset cleanly forward to avoid any torso seam)
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 14), bellyMat);
  belly.scale.set(0.8, 1.12, 0.56);
  belly.position.set(0, 0.92, -0.36);
  body.add(belly);

  // Head group (cute rounded anime dino head — zero boxes!)
  const head = new THREE.Group();
  head.position.set(0, 1.54, -0.1);
  body.add(head);

  const cranium = withOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 14), greenSolid),
  );
  cranium.scale.set(0.98, 0.94, 1.02);
  cranium.position.set(0, 0.24, 0.02);
  head.add(cranium);

  // Rounded organic snout + cheeks
  const snout = withOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), greenSolid),
  );
  snout.scale.set(1.06, 0.72, 1.28);
  snout.position.set(0, 0.14, -0.38);
  head.add(snout);

  // Cute nostrils
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), ridgeMat);
    nostril.position.set(side * 0.12, 0.24, -0.74);
    head.add(nostril);
  }

  // Expressive large anime eyes with amber iris, dark pupil & twin white highlights
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.26, 0.32, -0.32);
    eyeGroup.rotation.y = side * -0.35;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), eyeWhite);
    sclera.scale.set(0.88, 1.18, 0.65);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 10), eyeAmber);
    iris.scale.set(0.86, 1.14, 0.6);
    iris.position.set(side * 0.01, -0.005, -0.055);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), pupilMat);
    pupil.scale.set(0.85, 1.1, 0.55);
    pupil.position.set(side * 0.012, -0.005, -0.088);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeWhite);
    glint.position.set(side * -0.025, 0.045, -0.11);
    eyeGroup.add(glint);

    head.add(eyeGroup);
  }

  // Rounded dorsal crests on head
  for (const [y, z, r] of [
    [0.64, -0.02, 0.11],
    [0.54, 0.28, 0.1],
    [0.32, 0.44, 0.095],
  ]) {
    const crest = withOutline(
      new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.9, 8), ridgeMat),
    );
    crest.position.set(0, y, z);
    crest.rotation.x = 0.65;
    head.add(crest);
  }

  // Dorsal crests down back
  for (const [y, z, r] of [
    [1.36, 0.34, 0.1],
    [1.12, 0.44, 0.105],
    [0.86, 0.48, 0.095],
  ]) {
    const crest = withOutline(
      new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.75, 8), ridgeMat),
    );
    crest.position.set(0, y, z);
    crest.rotation.x = 1.05;
    body.add(crest);
  }

  // Crimson-red adventurer bandana scarf + fluttering ribbon tails
  const collar = withOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 10, 18), scarfMat),
  );
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 1.44, -0.04);
  body.add(collar);

  // Front triangular bandana bib
  const bibShape = new THREE.Shape();
  bibShape.moveTo(-0.34, 0.14);
  bibShape.lineTo(0.34, 0.14);
  bibShape.quadraticCurveTo(0.12, -0.26, 0, -0.34);
  bibShape.quadraticCurveTo(-0.12, -0.26, -0.34, 0.14);
  const bibGeo = new THREE.ExtrudeGeometry(bibShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  const bib = withOutline(new THREE.Mesh(bibGeo, scarfMat));
  bib.position.set(0, 1.32, -0.42);
  bib.rotation.x = -0.25;
  body.add(bib);

  // Fluttering scarf ribbons trailing behind Bimo (prominent in 3rd-person view!)
  const makeScarfTail = (len: number, width: number) => {
    const grp = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 0.06, len * 0.45),
      new THREE.Vector3(-0.04, -0.02, len),
    ]);
    const mesh = withOutline(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 10, width, 6, false), scarfMat),
    );
    mesh.scale.set(1.6, 0.42, 1);
    grp.add(mesh);
    return grp;
  };
  const scarfLeft = makeScarfTail(0.95, 0.09);
  scarfLeft.position.set(-0.1, 1.42, 0.28);
  scarfLeft.rotation.y = -0.25;
  body.add(scarfLeft);

  const scarfRight = makeScarfTail(0.78, 0.08);
  scarfRight.position.set(0.12, 1.36, 0.28);
  scarfRight.rotation.y = 0.28;
  body.add(scarfRight);

  // Smooth curved tapered tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.68, 0.36);
  body.add(tail);
  const tailSegs = [
    [0, 0.0, 0.12, 0.26],
    [0, -0.02, 0.42, 0.2],
    [0, 0.02, 0.72, 0.14],
    [0, 0.1, 0.98, 0.08],
    [0, 0.2, 1.18, 0.04],
  ];
  for (let i = 0; i < tailSegs.length - 1; i++) {
    const [, y0, z0, r0] = tailSegs[i];
    const [, y1, z1, r1] = tailSegs[i + 1];
    const len = Math.hypot(y1 - y0, z1 - z0);
    const seg = withOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len + 0.04, 10), greenSolid),
    );
    seg.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2);
    seg.rotation.x = Math.PI / 2 - Math.atan2(y1 - y0, z1 - z0);
    tail.add(seg);
  }

  // Arms
  const makeArm = (side: -1 | 1) => {
    const grp = new THREE.Group();
    grp.position.set(side * 0.4, 1.18, -0.14);
    const upper = withOutline(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 5, 8), greenSolid),
    );
    upper.position.set(side * 0.08, -0.12, -0.08);
    upper.rotation.z = side * 0.45;
    upper.rotation.x = -0.55;
    grp.add(upper);
    return grp;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Articulated legs + 3-toed feet with claws
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.28, 0.64, 0.02);

    const thigh = withOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), greenSolid),
    );
    thigh.scale.set(0.95, 1.32, 1.12);
    thigh.position.set(0, -0.18, 0.02);
    hip.add(thigh);

    const shin = withOutline(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 5, 8), greenSolid),
    );
    shin.position.set(0, -0.44, 0.04);
    hip.add(shin);

    const foot = withOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), greenSolid),
    );
    foot.scale.set(1.05, 0.6, 1.45);
    foot.position.set(0, -0.58, -0.08);
    hip.add(foot);

    // 3 cute white claws
    for (const cx of [-0.09, 0, 0.09]) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6), clawMat);
      claw.rotation.x = -Math.PI / 2;
      claw.position.set(cx, -0.6, -0.28);
      hip.add(claw);
    }

    return hip;
  };
  const leftHip = makeLeg(-1);
  const rightHip = makeLeg(1);
  body.add(leftHip, rightHip);

  // Glowing cyan eggshell shield bubble
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.38, 18, 16),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
    }),
  );
  shieldBubble.position.set(0, 1.1, 0);
  shieldBubble.visible = false;
  root.add(shieldBubble);

  return {
    root,
    body,
    head,
    leftHip,
    rightHip,
    leftArm,
    rightArm,
    tail,
    scarfLeft,
    scarfRight,
    shieldBubble,
  };
}

export interface TRexRig {
  root: THREE.Group;
  jaw: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  tail: THREE.Group;
}

/**
 * Sculpted organic 3D anime Pak T-Rex matching pak-trex.jpg:
 * terracotta-orange with dark tiger stripes, cream belly, sculpted rounded jaw
 * with individual white teeth & pink tongue, fierce-fun golden anime eyes,
 * muscular stomping legs, and comically small arms!
 */
export function createTRexModel(): TRexRig {
  const root = new THREE.Group();
  const stripeTex = createTRexStripeTexture();
  const terra = toonMat(0xffffff, { map: stripeTex });
  const terraSolid = toonMat(0xdf6841);
  const bellyMat = toonMat(0xf5d89e);
  const teethMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tongueMat = toonMat(0xf472b6);
  const eyeGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  const clawMat = toonMat(0xfef9e7);

  // Organic muscular torso via LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.75, 0.2),
    new THREE.Vector2(1.05, 0.72),
    new THREE.Vector2(0.95, 1.35),
    new THREE.Vector2(0.72, 1.85),
    new THREE.Vector2(0.55, 2.2),
    new THREE.Vector2(0.01, 2.35),
  ];
  const torso = withOutline(
    new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 16), terra),
  );
  torso.position.set(0, 1.05, 0.15);
  torso.rotation.x = -0.36;
  root.add(torso);

  // Cream belly
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.88, 12, 12), bellyMat);
  belly.scale.set(0.84, 1.28, 0.56);
  belly.position.set(0, 1.95, -0.58);
  belly.rotation.x = -0.25;
  root.add(belly);

  // Sculpted organic T-Rex head (NO BOXES!)
  const head = new THREE.Group();
  head.position.set(0, 3.25, -0.95);
  root.add(head);

  const skull = withOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), terraSolid),
  );
  skull.scale.set(0.96, 0.9, 1.15);
  skull.position.set(0, 0.25, 0.12);
  head.add(skull);

  const upperSnout = withOutline(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.65, 6, 12), terraSolid),
  );
  upperSnout.rotation.x = Math.PI / 2;
  upperSnout.scale.set(1.12, 1.0, 0.78);
  upperSnout.position.set(0, 0.18, -0.68);
  head.add(upperSnout);

  // Upper teeth row (conical individual anime teeth!)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 5), teethMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(side * (0.42 - i * 0.04), -0.14, -0.35 - i * 0.22);
      head.add(tooth);
    }
  }

  // Expressive brow ridges & golden anime eyes
  for (const side of [-1, 1]) {
    const brow = withOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), terraSolid),
    );
    brow.scale.set(0.85, 0.55, 1.25);
    brow.position.set(side * 0.45, 0.56, -0.22);
    brow.rotation.z = side * -0.25;
    head.add(brow);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), eyeGold);
    eye.position.set(side * 0.54, 0.38, -0.26);
    head.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pupilMat);
    pupil.position.set(side * 0.62, 0.38, -0.33);
    head.add(pupil);
  }

  // Articulated lower jaw with teeth & tongue
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.02);
  head.add(jaw);

  const lowerJaw = withOutline(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.58, 6, 10), bellyMat),
  );
  lowerJaw.rotation.x = Math.PI / 2;
  lowerJaw.scale.set(1.06, 1.0, 0.62);
  lowerJaw.position.set(0, -0.12, -0.58);
  jaw.add(lowerJaw);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8), tongueMat);
  tongue.scale.set(0.9, 0.35, 1.4);
  tongue.position.set(0, 0.04, -0.52);
  jaw.add(tongue);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 5), teethMat);
      tooth.position.set(side * (0.34 - i * 0.04), 0.08, -0.35 - i * 0.22);
      jaw.add(tooth);
    }
  }

  // Comically tiny T-Rex arms
  for (const side of [-1, 1]) {
    const arm = withOutline(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.38, 5, 8), terraSolid),
    );
    arm.position.set(side * 0.78, 2.25, -0.72);
    arm.rotation.x = -1.0;
    arm.rotation.z = side * 0.25;
    root.add(arm);
  }

  // Thick curving tapered muscular tail (seamless hip join)
  const tail = new THREE.Group();
  tail.position.set(0, 1.55, 0.55);
  root.add(tail);
  const tSegs = [
    [0, 0.0, 0.0, 0.68],
    [0, 0.02, 0.85, 0.52],
    [0, 0.14, 1.75, 0.36],
    [0, 0.34, 2.6, 0.2],
    [0, 0.58, 3.35, 0.06],
  ];
  for (let i = 0; i < tSegs.length - 1; i++) {
    const [, y0, z0, r0] = tSegs[i];
    const [, y1, z1, r1] = tSegs[i + 1];
    const len = Math.hypot(y1 - y0, z1 - z0);
    const seg = withOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len + 0.12, 10), terra),
    );
    seg.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2);
    seg.rotation.x = Math.PI / 2 - Math.atan2(y1 - y0, z1 - z0);
    tail.add(seg);
  }

  // Muscular articulated legs
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.66, 1.48, 0.08);
    const thigh = withOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 10), terraSolid),
    );
    thigh.scale.set(0.85, 1.35, 1.15);
    thigh.position.set(0, -0.36, 0.05);
    hip.add(thigh);

    const shin = withOutline(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.65, 5, 8), terraSolid),
    );
    shin.position.set(0, -0.96, 0.12);
    hip.add(shin);

    const foot = withOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), terraSolid),
    );
    foot.scale.set(1.05, 0.52, 1.48);
    foot.position.set(0, -1.36, -0.14);
    hip.add(foot);

    for (const cx of [-0.18, 0, 0.18]) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 6), clawMat);
      claw.rotation.x = -Math.PI / 2;
      claw.position.set(cx, -1.4, -0.55);
      hip.add(claw);
    }
    return hip;
  };
  const leftHip = makeLeg(-1);
  const rightHip = makeLeg(1);
  root.add(leftHip, rightHip);

  return { root, jaw, leftHip, rightHip, tail };
}

export function createLogModel(): THREE.Group {
  const g = new THREE.Group();
  const wood = toonMat(0x8d5524);
  const barkEnd = toonMat(0xd4a373);
  const moss = toonMat(0x52b788);
  const cap = toonMat(0xe63946);
  const stem = toonMat(0xf8f9fa);

  const log = withOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 2.2, 12), wood),
  );
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.46;
  g.add(log);

  // Light wood-ring end caps
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), barkEnd);
    ring.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    ring.position.set(side * 1.11, 0.46, 0);
    g.add(ring);
  }

  for (const x of [-0.45, 0.35]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), moss);
    m.scale.set(1.45, 0.45, 0.92);
    m.position.set(x, 0.88, 0);
    g.add(m);
  }

  // Spotted red anime mushrooms
  for (const [x, s] of [
    [-0.58, 1.05],
    [0.52, 0.85],
  ]) {
    const st = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06 * s, 0.08 * s, 0.24 * s, 7),
      stem,
    );
    st.position.set(x, 0.98, 0.08);
    g.add(st);
    const c = withOutline(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.2 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        cap,
      ),
    );
    c.position.set(x, 1.06, 0.08);
    g.add(c);
  }

  return g;
}

export function createBoulderModel(): THREE.Group {
  const g = new THREE.Group();
  const rock = toonMat(0x8a9583);
  const moss = toonMat(0x6bbf59);
  const fernMat = toonMat(0x2d936c);

  const main = withOutline(
    new THREE.Mesh(new THREE.DodecahedronGeometry(1.12, 1), rock),
  );
  main.scale.set(1.05, 1.38, 0.92);
  main.position.y = 1.22;
  g.add(main);

  const sideRock = withOutline(
    new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), rock),
  );
  sideRock.position.set(-0.78, 0.56, 0.28);
  g.add(sideRock);

  const mossCap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), moss);
  mossCap.scale.set(1.1, 0.42, 0.95);
  mossCap.position.set(0.08, 2.45, 0);
  g.add(mossCap);

  // Curved fern leaves around the boulder base
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 5), fernMat);
      frond.position.set(side * (0.95 + i * 0.08), 0.55 + i * 0.16, 0.25 - i * 0.18);
      frond.rotation.z = side * (-0.75 - i * 0.22);
      g.add(frond);
    }
  }

  return g;
}

export function createPteroModel(): THREE.Group {
  const g = new THREE.Group();
  const blue = toonMat(0x38bdf8);
  const violet = toonMat(0xa855f7, { side: THREE.DoubleSide });
  const beakMat = toonMat(0xfacc15);
  const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });

  const body = withOutline(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.65, 6, 10), blue),
  );
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 2.2, 0);
  g.add(body);

  const head = withOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), blue),
  );
  head.position.set(0, 2.24, 0.48);
  g.add(head);

  const beak = withOutline(
    new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 7), beakMat),
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 2.22, 0.95);
  g.add(beak);

  const crest = withOutline(
    new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.62, 6), violet),
  );
  crest.rotation.x = -Math.PI / 3;
  crest.position.set(0, 2.52, 0.24);
  g.add(crest);

  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeWhite);
    e.position.set(side * 0.18, 2.32, 0.56);
    g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), pupilMat);
    p.position.set(side * 0.22, 2.32, 0.6);
    g.add(p);
  }

  // Sculpted anime Pterodactyl bat-wings via ExtrudeGeometry
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.65, 0.28, 1.35, 0.12);
  wingShape.quadraticCurveTo(1.05, -0.22, 0.78, -0.35);
  wingShape.quadraticCurveTo(0.42, -0.18, 0, -0.32);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.05,
    bevelEnabled: false,
  });

  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'leftWing' : 'rightWing';
    pivot.position.set(side * 0.22, 2.24, 0.1);
    const wing = withOutline(new THREE.Mesh(wingGeo, violet), 1.03);
    wing.rotation.x = Math.PI / 2;
    if (side < 0) wing.scale.x = -1;
    pivot.add(wing);
    g.add(pivot);
  }

  return g;
}

const spottedEggTex = createSpottedEggTexture();
const eggGeo = createEggLatheGeo(0.36);

export function createEggModel(golden: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = golden
    ? toonMat(0xffd60a, { emissive: 0x7c5800 })
    : toonMat(0xffffff, { map: spottedEggTex });
  const egg = withOutline(new THREE.Mesh(eggGeo, mat), 1.05);
  g.add(egg);
  return g;
}

export function createPowerupModel(kind: 'shield' | 'magnet'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'shield') {
    const outer = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
      }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    ring.rotation.x = Math.PI / 3;
    const core = withOutline(
      new THREE.Mesh(eggGeo, toonMat(0xfdf6e3, { emissive: 0x0284c7 })),
    );
    core.scale.setScalar(0.62);
    g.add(outer, ring, core);
  } else {
    const ring = withOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.13, 8, 16, Math.PI * 1.15),
        toonMat(0xef4444, { emissive: 0x450a0a }),
      ),
    );
    ring.rotation.z = Math.PI * 0.92;
    const tipL = withOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), toonMat(0x3b82f6)),
    );
    tipL.position.set(-0.36, 0.12, 0);
    const tipR = withOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), toonMat(0x3b82f6)),
    );
    tipR.position.set(0.36, 0.12, 0);
    g.add(ring, tipL, tipR);
  }
  return g;
}
