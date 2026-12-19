// Procedural HD PBR & Signage Canvas Texture Library for Sunset Drive '86 (3D WebGL)
// Zero external image dependencies — crisp mipmapped CanvasTextures ready for GitHub Pages.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function finalizeTexture(THREE, canvas, { repeat = false, rx = 1, ry = 1, anisotropy = 4, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.userData = { shared: false };
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for consistent grain textures
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildAsphaltCanvas() {
  const W = 512;
  const H = 512;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(1986);

  // Rich coastal highway charcoal base
  ctx.fillStyle = '#3d414a';
  ctx.fillRect(0, 0, W, H);

  // Subtle darker tire-wear tracks in each of the 4 lanes
  const laneCenters = [0.125, 0.375, 0.625, 0.875];
  for (const lc of laneCenters) {
    for (const offset of [-0.036, 0.036]) {
      const x = (lc + offset) * W;
      const g = ctx.createLinearGradient(x - 12, 0, x + 12, 0);
      g.addColorStop(0, 'rgba(20,22,28,0)');
      g.addColorStop(0.5, 'rgba(18,20,26,0.22)');
      g.addColorStop(1, 'rgba(20,22,28,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 12, 0, 24, H);
    }
  }

  // Slight warm crown sheen along center of highway
  const sheen = ctx.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.16)');
  sheen.addColorStop(0.12, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.045)');
  sheen.addColorStop(0.88, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Fine mineral aggregate speckle for realistic speed feel
  for (let i = 0; i < 16000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const bright = rng() > 0.45;
    const v = bright ? 95 + Math.floor(rng() * 55) : 30 + Math.floor(rng() * 32);
    const a = 0.08 + rng() * 0.14;
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},${a})`;
    const sz = rng() > 0.8 ? 2 : 1.2;
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle longitudinal asphalt seam cracks / tar strips
  ctx.strokeStyle = 'rgba(20,22,26,0.22)';
  ctx.lineWidth = 1.5;
  for (const fx of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(fx * W, 0);
    ctx.lineTo(fx * W, H);
    ctx.stroke();
  }

  // Crisp solid outer shoulder edge lines (u = 0.03, 0.97)
  ctx.fillStyle = 'rgba(250,248,240,0.92)';
  ctx.fillRect(W * 0.03 - 4, 0, 8, H);
  ctx.fillRect(W * 0.97 - 4, 0, 8, H);

  // 3 crisp white dashed inner lane dividers -> 4 full lanes at u = 0.25, 0.50, 0.75
  const drawDashedLine = (u, color, w, dashFrac) => {
    ctx.fillStyle = color;
    const x = W * u - w / 2;
    const segs = 2;
    const step = H / segs;
    const dashH = step * dashFrac;
    for (let i = 0; i < segs; i++) {
      ctx.fillRect(x, i * step + step * 0.15, w, dashH);
    }
  };
  drawDashedLine(0.25, 'rgba(248,247,240,0.88)', 6.5, 0.44);
  drawDashedLine(0.50, 'rgba(255,214,96,0.90)', 7.5, 0.48); // subtle warm golden centerline pop
  drawDashedLine(0.75, 'rgba(248,247,240,0.88)', 6.5, 0.44);

  return canvas;
}

function buildCurbCanvas() {
  const W = 128;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(42);

  // Alternating OutRun red / cream rumble blocks
  ctx.fillStyle = '#e83229';
  ctx.fillRect(0, 0, W, H / 2);
  ctx.fillStyle = '#faf6ed';
  ctx.fillRect(0, H / 2, W, H / 2);

  // Bevel shading left-to-right so raised curb reads crisply in 3D
  const bevel = ctx.createLinearGradient(0, 0, W, 0);
  bevel.addColorStop(0, 'rgba(255,255,255,0.28)');
  bevel.addColorStop(0.22, 'rgba(255,255,255,0.0)');
  bevel.addColorStop(0.82, 'rgba(0,0,0,0.0)');
  bevel.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = bevel;
  ctx.fillRect(0, 0, W, H);

  // Subtle concrete wear grain
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rng() * W, rng() * H, 2, 2);
  }
  return canvas;
}

function buildGoreCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = '#f6f2e9';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e83229';
  const stripe = 32;
  for (let y = -H; y < H * 2; y += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(0, y + 60);
    ctx.lineTo(W / 2, y);
    ctx.lineTo(W, y + 60);
    ctx.lineTo(W, y + 60 + stripe);
    ctx.lineTo(W / 2, y + stripe);
    ctx.lineTo(0, y + 60 + stripe);
    ctx.closePath();
    ctx.fill();
  }
  return canvas;
}

function buildSandCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(777);

  ctx.fillStyle = '#f2d288';
  ctx.fillRect(0, 0, W, H);

  // Soft wind-blown sand ripples
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,204,0.30)' : 'rgba(210,168,94,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, y + Math.sin((x / W) * Math.PI * 2 + i * 0.6) * 4);
    }
    ctx.lineTo(W, y + 8);
    ctx.lineTo(0, y + 8);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,224,0.24)' : 'rgba(182,140,70,0.18)';
    ctx.fillRect(rng() * W, rng() * H, 1.5, 1.5);
  }
  return canvas;
}

function buildGrassCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(909);

  // Neutral bright base so biome vertex/material color tints cleanly
  ctx.fillStyle = '#e8ece6';
  ctx.fillRect(0, 0, W, H);

  // Subtle alternating mowed/dappled ground tone bands for rich speed perception
  for (let y = 0; y < H; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, W, 64);
  }

  for (let i = 0; i < 5500; i++) {
    const shade = rng() > 0.45 ? 255 : 140;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${0.06 + rng() * 0.1})`;
    ctx.fillRect(rng() * W, rng() * H, 2, 3);
  }
  return canvas;
}

function buildWaterCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(2006);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0eaad4');
  g.addColorStop(0.5, '#0b93bd');
  g.addColorStop(1, '#0eaad4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Stylized wave crests & sparkling turquoise caustics
  for (let i = 0; i < 48; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const w = 18 + rng() * 42;
    const h = 2.5 + rng() * 3.5;
    ctx.fillStyle = rng() > 0.4 ? 'rgba(180,248,255,0.34)' : 'rgba(4,90,126,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp sunlight sparkles
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillRect(rng() * W, rng() * H, 2 + rng() * 4, 1.5);
  }
  return canvas;
}

function buildGlowCanvas() {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return canvas;
}

function buildSmokeCanvas() {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  const lobes = [
    [64, 64, 42, 0.72],
    [46, 56, 28, 0.48],
    [82, 58, 28, 0.46],
    [54, 78, 26, 0.4],
    [76, 76, 25, 0.42],
  ];
  for (const [x, y, r, a] of lobes) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.6, `rgba(240,242,248,${a * 0.45})`);
    g.addColorStop(1, 'rgba(240,242,248,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function buildHillCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(2026);
  ctx.fillStyle = '#dde3dc';
  ctx.fillRect(0, 0, W, H);
  // Organic dappled soil/foliage patches — zero horizontal corduroy stripes!
  for (let i = 0; i < 60; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 14 + rng() * 32;
    const bright = rng() > 0.5;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.14)' : 'rgba(60,64,70,0.12)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 5000; i++) {
    const v = rng() > 0.5 ? 255 : 70;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.05 + rng() * 0.08})`;
    ctx.fillRect(rng() * W, rng() * H, 2, 2);
  }
  return canvas;
}

export function createTextureLibrary(THREE, maxAnisotropy = 4) {
  const aniso = Math.min(8, maxAnisotropy || 4);

  const asphalt = finalizeTexture(THREE, buildAsphaltCanvas(), { repeat: true, rx: 1, ry: 1, anisotropy: aniso });
  const curb = finalizeTexture(THREE, buildCurbCanvas(), { repeat: true, rx: 1, ry: 1, anisotropy: aniso });
  const gore = finalizeTexture(THREE, buildGoreCanvas(), { repeat: true, rx: 1, ry: 1, anisotropy: aniso });
  const sand = finalizeTexture(THREE, buildSandCanvas(), { repeat: true, rx: 1, ry: 1, anisotropy: aniso });
  const grass = finalizeTexture(THREE, buildGrassCanvas(), { repeat: true, rx: 1, ry: 1, anisotropy: aniso });
  const hill = finalizeTexture(THREE, buildHillCanvas(), { repeat: true, rx: 1, ry: 1, anisotropy: aniso });
  const water = finalizeTexture(THREE, buildWaterCanvas(), { repeat: true, rx: 18, ry: 18, anisotropy: aniso });
  const glow = finalizeTexture(THREE, buildGlowCanvas(), { repeat: false, anisotropy: 1 });
  const smoke = finalizeTexture(THREE, buildSmokeCanvas(), { repeat: false, anisotropy: 1 });

  [asphalt, curb, gore, sand, grass, hill, water, glow, smoke].forEach((t) => {
    t.userData = { shared: true };
  });

  const makePlateTexture = (text) => {
    const W = 256;
    const H = 96;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#fbf7ec';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    // Retro sunset stripe along top
    ctx.fillStyle = '#e83d32';
    ctx.fillRect(10, 10, W - 20, 14);
    ctx.fillStyle = '#1a3560';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CALIFORNIA · 1986', W / 2, 22);
    ctx.fillStyle = '#15243b';
    ctx.font = '900 46px ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, 58);
    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  const makeGantryBanner = (type, title, subtitle) => {
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);

    const bg =
      type === 'finish'
        ? '#141c28'
        : type === 'checkpoint'
        ? '#cf2f25'
        : '#0c5fbd';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle vertical gradient gloss
    const gloss = ctx.createLinearGradient(0, 0, 0, H);
    gloss.addColorStop(0, 'rgba(255,255,255,0.18)');
    gloss.addColorStop(0.5, 'rgba(255,255,255,0)');
    gloss.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, W, H);

    // Checkered borders on start/finish
    if (type === 'start' || type === 'finish') {
      const sz = 28;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const white = (row + col) % 2 === 0;
          ctx.fillStyle = white ? '#faf6ec' : '#11161e';
          ctx.fillRect(16 + col * sz, 20 + row * sz + 70, sz, sz);
          ctx.fillRect(W - 16 - (3 - col) * sz, 20 + row * sz + 70, sz, sz);
        }
      }
    }

    // Gold trim bars
    ctx.fillStyle = '#ffd454';
    ctx.fillRect(0, 0, W, 14);
    ctx.fillRect(0, H - 18, W, 18);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 108px "Arial Black", Impact, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillText(title, W / 2 + 5, 108 + 6);
    ctx.fillStyle = '#fffaf0';
    ctx.fillText(title, W / 2, 108);

    if (subtitle) {
      ctx.font = '800 42px system-ui, sans-serif';
      ctx.fillStyle = '#ffd454';
      ctx.fillText(subtitle, W / 2, 194);
    }

    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  const makeForkSignTexture = (leftLabel, rightLabel) => {
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);

    // Left vivid highway green panel
    ctx.fillStyle = '#0e7c42';
    ctx.fillRect(0, 0, W / 2 - 6, H);
    // Right vivid sunset coral panel
    ctx.fillStyle = '#d93829';
    ctx.fillRect(W / 2 + 6, 0, W / 2 - 6, H);
    // Center divider steel bar
    ctx.fillStyle = '#18222e';
    ctx.fillRect(W / 2 - 6, 0, 12, H);

    // Crisp outer reflective white border
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, W / 2 - 24, H - 20);
    ctx.strokeRect(W / 2 + 14, 10, W / 2 - 24, H - 20);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Left route arrow + text
    ctx.fillStyle = '#ffd454';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('←', 88, H / 2 - 2);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('LEFT ROUTE', 300, 74);
    ctx.font = '900 58px "Arial Black", system-ui, sans-serif';
    ctx.fillText(leftLabel.toUpperCase(), 300, 152);

    // Right route arrow + text
    ctx.fillStyle = '#ffd454';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('→', W - 88, H / 2 - 2);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('RIGHT ROUTE', W - 300, 74);
    ctx.font = '900 58px "Arial Black", system-ui, sans-serif';
    ctx.fillText(rightLabel.toUpperCase(), W - 300, 152);

    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  const makeBillboardTexture = (title, sub, accentHex = '#ff5b3e') => {
    const W = 512;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0f4c9c');
    g.addColorStop(1, '#102642');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Retro sun graphic on right
    const sg = ctx.createRadialGradient(392, 128, 12, 392, 128, 92);
    sg.addColorStop(0, '#fff7be');
    sg.addColorStop(0.6, '#ffd454');
    sg.addColorStop(1, accentHex);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(392, 128, 72, 0, Math.PI * 2);
    ctx.fill();

    // Accent bar
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, H - 22, W, 22);

    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fffaf0';
    ctx.font = '900 52px "Arial Black", system-ui, sans-serif';
    ctx.fillText(title, 28, 108);
    ctx.fillStyle = '#ffd454';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(sub, 30, 162);

    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  return {
    asphalt,
    curb,
    gore,
    sand,
    grass,
    hill,
    water,
    glow,
    smoke,
    makePlateTexture,
    makeGantryBanner,
    makeForkSignTexture,
    makeBillboardTexture,
    dispose() {
      [asphalt, curb, gore, sand, grass, hill, water, glow, smoke].forEach((t) => t.dispose());
    },
  };
}
