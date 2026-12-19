// Procedural 1986 coastal arcade sprite library (zero external assets).
// All cached sprites are rendered at 2x resolution onto offscreen <canvas> elements
// so upscaling and downscaling remain razor-sharp.

export const SPRITE_KEYS = {
  // Trees / nature
  PALM_TALL: 'palm_tall',
  PALM_LEFT: 'palm_left',
  PALM_RIGHT: 'palm_right',
  BUSH_BEACH: 'bush_beach',
  CACTUS: 'cactus',
  REDWOOD: 'redwood',
  MESA_ROCK: 'mesa_rock',
  CYPRESS: 'cypress',
  PINE: 'pine',
  BOULDER: 'boulder',
  BUSH_GREEN: 'bush_green',

  // Billboards / props
  BILLBOARD_PACIFIC: 'billboard_pacific',
  BILLBOARD_DRIVEIN: 'billboard_drivein',
  BILLBOARD_TURBO: 'billboard_turbo',
  BILLBOARD_RESORT: 'billboard_resort',
  BILLBOARD_BEACH: 'billboard_beach',
  CHEVRON_LEFT: 'chevron_left',
  CHEVRON_RIGHT: 'chevron_right',
  LAMP_LEFT: 'lamp_left',
  LAMP_RIGHT: 'lamp_right',
  UMBRELLA_CORAL: 'umbrella_coral',
  UMBRELLA_TEAL: 'umbrella_teal',
  COLUMN_ARCH: 'column_arch',
  NEON_PALM_L: 'neon_palm_l',
  NEON_PALM_R: 'neon_palm_r',
  NEON_SIGN: 'neon_sign',
  MILEPOST: 'milepost',
  SAILBOAT: 'sailboat',
  LIGHTHOUSE: 'lighthouse',

  // Traffic cars
  CAR_CONVERTIBLE: 'car_convertible',
  CAR_PICKUP: 'car_pickup',
  CAR_COUPE: 'car_coupe',
  CAR_VAN: 'car_van',
  CAR_SEDAN: 'car_sedan',
};

const SUPERSAMPLE = 2;

function createOffscreen(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * SUPERSAMPLE));
  canvas.height = Math.max(1, Math.round(h * SUPERSAMPLE));
  const ctx = canvas.getContext('2d');
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

function makeSprite(w, h, anchorY, drawFn) {
  const { canvas, ctx } = createOffscreen(w, h);
  drawFn(ctx, w, h);
  return { canvas, w, h, anchorY };
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawGroundShadow(ctx, cx, cy, rx, ry, alpha = 0.32) {
  const g = ctx.createRadialGradient(cx, cy, rx * 0.12, cx, cy, rx);
  g.addColorStop(0, `rgba(18, 12, 34, ${alpha})`);
  g.addColorStop(0.65, `rgba(18, 12, 34, ${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(18, 12, 34, 0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// TREES & NATURE
// ============================================================================

function drawPalm(ctx, w, h, leanDir, tall) {
  const baseX = w * 0.5 - leanDir * (tall ? 14 : 26);
  const baseY = h - 10;
  const crownX = baseX + leanDir * (tall ? 26 : 56);
  const crownY = tall ? 66 : 82;
  const cp1x = baseX + leanDir * (tall ? 4 : 18);
  const cp1y = baseY - (baseY - crownY) * 0.42;
  const cp2x = baseX + leanDir * (tall ? 12 : 44);
  const cp2y = crownY + (baseY - crownY) * 0.25;

  drawGroundShadow(ctx, baseX + leanDir * 14, baseY + 1, 34, 8, 0.28);

  // Tapered ringed trunk drawn segment-by-segment for rich bark shading
  const steps = tall ? 22 : 18;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * baseX +
      3 * mt * mt * t * cp1x +
      3 * mt * t * t * cp2x +
      t * t * t * crownX;
    const y =
      mt * mt * mt * baseY +
      3 * mt * mt * t * cp1y +
      3 * mt * t * t * cp2y +
      t * t * t * crownY;
    pts.push({ x, y, t });
  }

  for (let i = 0; i < steps; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const r0 = (1 - p0.t * 0.56) * (tall ? 11.5 : 10.5);
    const r1 = (1 - p1.t * 0.56) * (tall ? 11.5 : 10.5);
    const nx = p1.y - p0.y;
    const ny = -(p1.x - p0.x);
    const len = Math.hypot(nx, ny) || 1;
    const ux = nx / len;
    const uy = ny / len;

    const grad = ctx.createLinearGradient(
      p0.x - ux * r0,
      p0.y - uy * r0,
      p0.x + ux * r0,
      p0.y + uy * r0
    );
    const isLight = i % 2 === 0;
    grad.addColorStop(0, isLight ? '#5c3420' : '#4a2818');
    grad.addColorStop(0.35, isLight ? '#8f5832' : '#7a4728');
    grad.addColorStop(0.72, isLight ? '#c4834b' : '#a86c3b');
    grad.addColorStop(1, isLight ? '#f4c078' : '#d69c5b');

    ctx.beginPath();
    ctx.moveTo(p0.x - ux * r0, p0.y - uy * r0);
    ctx.lineTo(p0.x + ux * r0, p0.y + uy * r0);
    ctx.lineTo(p1.x + ux * r1, p1.y + uy * r1);
    ctx.lineTo(p1.x - ux * r1, p1.y - uy * r1);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle dark ring ridge
    ctx.beginPath();
    ctx.moveTo(p0.x - ux * r0 * 0.95, p0.y - uy * r0 * 0.95);
    ctx.lineTo(p0.x + ux * r0 * 0.95, p0.y + uy * r0 * 0.95);
    ctx.strokeStyle = 'rgba(42, 18, 8, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Sand tuft at base
  ctx.beginPath();
  ctx.ellipse(baseX, baseY + 1, 14, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c89b66';
  ctx.fill();

  // Helper to draw a curved feathered palm frond
  const drawFrond = (angle, length, droop, backLayer) => {
    ctx.save();
    ctx.translate(crownX, crownY);
    const tipX = Math.cos(angle) * length;
    const tipY = Math.sin(angle) * length + droop;
    const midX = Math.cos(angle) * length * 0.52;
    const midY = Math.sin(angle) * length * 0.52 - 12 + droop * 0.28;

    // Leaflet blades along both sides of spine
    const blades = 15;
    for (let i = 2; i <= blades; i++) {
      const t = i / blades;
      const mt = 1 - t;
      const sx = mt * mt * 0 + 2 * mt * t * midX + t * t * tipX;
      const sy = mt * mt * 0 + 2 * mt * t * midY + t * t * tipY;
      const tx = 2 * mt * midX + 2 * t * (tipX - midX);
      const ty = 2 * mt * midY + 2 * t * (tipY - midY);
      const tLen = Math.hypot(tx, ty) || 1;
      const dirX = tx / tLen;
      const dirY = ty / tLen;
      const perpX = -dirY;
      const perpY = dirX;
      const bladeLen = Math.sin(t * Math.PI) * 20 + 4;
      const droopFactor = 0.55 + t * 0.45;

      // Lower drooping leaflet
      ctx.beginPath();
      ctx.moveTo(sx - dirX * 2, sy - dirY * 2);
      ctx.quadraticCurveTo(
        sx + perpX * bladeLen * 0.45 + dirX * 4,
        sy + perpY * bladeLen * 0.45 + bladeLen * 0.22,
        sx + perpX * bladeLen * 0.65 * (tipX >= 0 ? 1 : -1) * 0.2 + dirX * bladeLen * 0.5,
        sy + Math.abs(perpY) * bladeLen * 0.72 * droopFactor + 5
      );
      ctx.lineTo(sx + dirX * 3.5, sy + dirY * 3.5);
      ctx.closePath();

      if (backLayer) {
        ctx.fillStyle = i % 2 === 0 ? '#114d3d' : '#186248';
      } else {
        const sunHit = sy < 10 && t < 0.7;
        ctx.fillStyle = sunHit
          ? i % 2 === 0
            ? '#47b85f'
            : '#6ee06e'
          : i % 2 === 0
            ? '#1d7a4f'
            : '#2c9e5b';
      }
      ctx.fill();

      // Upper edge leaflet
      ctx.beginPath();
      ctx.moveTo(sx - dirX * 1.5, sy - dirY * 1.5);
      ctx.quadraticCurveTo(
        sx - perpX * bladeLen * 0.5 + dirX * 3,
        sy - perpY * bladeLen * 0.5 - 3,
        sx + dirX * bladeLen * 0.65 - perpX * bladeLen * 0.28,
        sy + dirY * bladeLen * 0.35 + bladeLen * 0.14
      );
      ctx.lineTo(sx + dirX * 3.5, sy + dirY * 3.5);
      ctx.closePath();
      ctx.fillStyle = backLayer ? '#19694c' : t > 0.3 && t < 0.85 ? '#7fe670' : '#35a85e';
      ctx.fill();
    }

    // Main sunlit spine rib
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.strokeStyle = backLayer ? '#216e47' : '#a8e86b';
    ctx.lineWidth = backLayer ? 2.8 : 3.2;
    ctx.stroke();
    ctx.restore();
  };

  // Back shadow fronds
  drawFrond(-Math.PI * 0.92, 66, 26, true);
  drawFrond(-Math.PI * 0.08, 66, 28, true);
  drawFrond(-Math.PI * 0.62, 54, -4, true);
  drawFrond(-Math.PI * 0.38, 56, -2, true);

  // Cluster of coconuts under the crown
  const cocoOffsets = [
    [-7, 4],
    [0, 7],
    [7, 4],
    [-3, 1],
    [4, 2],
  ];
  for (const [ox, oy] of cocoOffsets) {
    const cg = ctx.createRadialGradient(crownX + ox - 2, crownY + oy - 2, 1, crownX + ox, crownY + oy, 6);
    cg.addColorStop(0, '#9c6230');
    cg.addColorStop(0.6, '#5c3317');
    cg.addColorStop(1, '#361b0b');
    ctx.beginPath();
    ctx.arc(crownX + ox, crownY + oy, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = cg;
    ctx.fill();
  }

  // Front vibrant sunlit fronds
  drawFrond(Math.PI * 0.82, 72, 22, false);
  drawFrond(Math.PI * 0.16, 74, 24, false);
  drawFrond(-Math.PI * 0.78, 68, 8, false);
  drawFrond(-Math.PI * 0.22, 70, 10, false);
  drawFrond(-Math.PI * 0.52, 58, -10, false);
  drawFrond(Math.PI * 0.62, 54, 26, false);
  drawFrond(Math.PI * 0.36, 56, 28, false);

  // Rim highlight on top center crown
  ctx.beginPath();
  ctx.arc(crownX, crownY - 2, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(205, 255, 130, 0.26)';
  ctx.fill();
}

function drawBeachBush(ctx, w, h) {
  const cy = h - 18;
  drawGroundShadow(ctx, w * 0.5, h - 10, 52, 10, 0.28);

  const puffs = [
    { x: 30, y: cy - 8, r: 22, c1: '#49a853', c2: '#134f36' },
    { x: 90, y: cy - 10, r: 24, c1: '#55be59', c2: '#165a3a' },
    { x: 60, y: cy - 22, r: 28, c1: '#7ce063', c2: '#1b6d41' },
    { x: 44, y: cy - 18, r: 21, c1: '#64cc5e', c2: '#19613b' },
    { x: 76, y: cy - 16, r: 22, c1: '#70d65e', c2: '#1d6f40' },
  ];

  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.28, p.y - p.r * 0.35, 3, p.x, p.y, p.r * 1.15);
    g.addColorStop(0, p.c1);
    g.addColorStop(0.6, '#26874b');
    g.addColorStop(1, p.c2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Coastal hibiscus flowers (coral-pink & sunlit yellow dots)
  const flowers = [
    { x: 34, y: cy - 18, c: '#ff5d8f' },
    { x: 56, y: cy - 32, c: '#ff7aa2' },
    { x: 72, y: cy - 24, c: '#ff527f' },
    { x: 88, y: cy - 16, c: '#ffd166' },
    { x: 46, y: cy - 10, c: '#ff9068' },
    { x: 66, y: cy - 11, c: '#ff5d8f' },
    { x: 81, y: cy - 28, c: '#ff6f91' },
  ];
  for (const f of flowers) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = f.c;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(f.x, f.y, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe87c';
    ctx.fill();
  }

  // Subtle sunlit rim arcs
  ctx.strokeStyle = 'rgba(225, 255, 165, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(60, cy - 22, 25, Math.PI * 1.15, Math.PI * 1.75);
  ctx.stroke();
}

function drawCactus(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 10;
  drawGroundShadow(ctx, cx + 6, baseY + 1, 28, 7, 0.28);

  const drawRibbedArm = (pathFn, width) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark outline shadow side
    pathFn();
    ctx.strokeStyle = '#184b36';
    ctx.lineWidth = width + 4;
    ctx.stroke();

    // Base green
    pathFn();
    ctx.strokeStyle = '#2d8a57';
    ctx.lineWidth = width;
    ctx.stroke();

    // Sunlit right edge highlight
    ctx.translate(width * 0.16, -1);
    pathFn();
    ctx.strokeStyle = '#6fd16a';
    ctx.lineWidth = width * 0.34;
    ctx.stroke();
    ctx.restore();

    // Inner dark rib groove
    ctx.save();
    ctx.translate(-width * 0.14, 0);
    pathFn();
    ctx.strokeStyle = 'rgba(14, 54, 34, 0.55)';
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.restore();
  };

  // Left arm
  drawRibbedArm(() => {
    ctx.beginPath();
    ctx.moveTo(cx - 8, baseY - 58);
    ctx.quadraticCurveTo(cx - 34, baseY - 58, cx - 34, baseY - 82);
    ctx.lineTo(cx - 34, baseY - 110);
  }, 16);

  // Right arm
  drawRibbedArm(() => {
    ctx.beginPath();
    ctx.moveTo(cx + 8, baseY - 76);
    ctx.quadraticCurveTo(cx + 35, baseY - 76, cx + 35, baseY - 98);
    ctx.lineTo(cx + 35, baseY - 126);
  }, 15);

  // Main trunk
  drawRibbedArm(() => {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 4);
    ctx.lineTo(cx, baseY - 144);
  }, 24);

  // Tiny spines along sides
  ctx.strokeStyle = 'rgba(248, 240, 198, 0.72)';
  ctx.lineWidth = 1.2;
  for (let y = baseY - 22; y >= baseY - 140; y -= 14) {
    ctx.beginPath();
    ctx.moveTo(cx - 12, y);
    ctx.lineTo(cx - 16, y - 3);
    ctx.moveTo(cx + 12, y - 4);
    ctx.lineTo(cx + 16, y - 7);
    ctx.stroke();
  }

  // Desert crown blossom
  ctx.beginPath();
  ctx.arc(cx, baseY - 154, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#ff6b7a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, baseY - 154, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe173';
  ctx.fill();
}

function drawRedwood(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 10;
  drawGroundShadow(ctx, cx, baseY + 2, 48, 10, 0.34);

  // Massive reddish-brown trunk
  const tg = ctx.createLinearGradient(cx - 16, 0, cx + 16, 0);
  tg.addColorStop(0, '#3a1a12');
  tg.addColorStop(0.35, '#7a3520');
  tg.addColorStop(0.75, '#a84f2c');
  tg.addColorStop(1, '#d97a45');
  ctx.beginPath();
  ctx.moveTo(cx - 18, baseY);
  ctx.lineTo(cx - 8, 56);
  ctx.lineTo(cx + 8, 56);
  ctx.lineTo(cx + 18, baseY);
  ctx.closePath();
  ctx.fillStyle = tg;
  ctx.fill();

  // Vertical bark fissures
  ctx.strokeStyle = 'rgba(42, 16, 10, 0.5)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 5.5, baseY);
    ctx.lineTo(cx + i * 2.2, 82);
    ctx.stroke();
  }

  // Layered evergreen redwood tiers (bottom to top)
  const tiers = [
    { y: 184, rx: 56, ry: 22 },
    { y: 158, rx: 51, ry: 21 },
    { y: 132, rx: 45, ry: 20 },
    { y: 108, rx: 38, ry: 18 },
    { y: 84, rx: 31, ry: 16 },
    { y: 62, rx: 23, ry: 14 },
    { y: 42, rx: 14, ry: 12 },
  ];

  for (const t of tiers) {
    // Deep shadow underside
    ctx.beginPath();
    ctx.moveTo(cx, t.y - t.ry * 1.45);
    ctx.quadraticCurveTo(cx - t.rx * 0.65, t.y - t.ry * 0.2, cx - t.rx, t.y + t.ry * 0.5);
    ctx.quadraticCurveTo(cx - t.rx * 0.4, t.y + t.ry * 0.9, cx, t.y + t.ry * 0.45);
    ctx.quadraticCurveTo(cx + t.rx * 0.4, t.y + t.ry * 0.9, cx + t.rx, t.y + t.ry * 0.5);
    ctx.quadraticCurveTo(cx + t.rx * 0.65, t.y - t.ry * 0.2, cx, t.y - t.ry * 1.45);
    ctx.closePath();

    const fg = ctx.createLinearGradient(cx - t.rx, t.y, cx + t.rx, t.y - t.ry);
    fg.addColorStop(0, '#0e3322');
    fg.addColorStop(0.45, '#1e5e38');
    fg.addColorStop(0.78, '#388a48');
    fg.addColorStop(1, '#70c462');
    ctx.fillStyle = fg;
    ctx.fill();

    // Jagged bough highlights on right side
    ctx.beginPath();
    ctx.moveTo(cx + 2, t.y - t.ry * 1.25);
    ctx.lineTo(cx + t.rx * 0.78, t.y + t.ry * 0.25);
    ctx.lineTo(cx + t.rx * 0.22, t.y + t.ry * 0.12);
    ctx.closePath();
    ctx.fillStyle = 'rgba(148, 224, 118, 0.24)';
    ctx.fill();
  }
}

function drawMesaRock(ctx, w, h) {
  const baseY = h - 10;
  drawGroundShadow(ctx, w * 0.5 + 8, baseY + 1, 74, 12, 0.32);

  // Main stepped sandstone butte
  ctx.beginPath();
  ctx.moveTo(14, baseY);
  ctx.lineTo(28, baseY - 46);
  ctx.lineTo(38, baseY - 94);
  ctx.lineTo(54, baseY - 104);
  ctx.lineTo(108, baseY - 104);
  ctx.lineTo(126, baseY - 82);
  ctx.lineTo(132, baseY - 48);
  ctx.lineTo(150, baseY);
  ctx.closePath();

  const g = ctx.createLinearGradient(20, baseY - 104, 148, baseY);
  g.addColorStop(0, '#a8442a');
  g.addColorStop(0.42, '#d4683a');
  g.addColorStop(0.78, '#ee9455');
  g.addColorStop(1, '#8c3222');
  ctx.fillStyle = g;
  ctx.fill();

  // Horizontal sedimentary strata stripes
  ctx.save();
  ctx.clip();
  const bands = [
    { y: baseY - 92, h: 10, c: 'rgba(255, 210, 150, 0.45)' },
    { y: baseY - 72, h: 12, c: 'rgba(125, 36, 20, 0.36)' },
    { y: baseY - 48, h: 9, c: 'rgba(255, 195, 125, 0.38)' },
    { y: baseY - 26, h: 11, c: 'rgba(110, 30, 18, 0.34)' },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.c;
    ctx.fillRect(0, b.y, w, b.h);
  }

  // Sunlit cliff facet
  ctx.beginPath();
  ctx.moveTo(92, baseY - 104);
  ctx.lineTo(108, baseY - 104);
  ctx.lineTo(126, baseY - 82);
  ctx.lineTo(132, baseY - 48);
  ctx.lineTo(150, baseY);
  ctx.lineTo(104, baseY);
  ctx.lineTo(98, baseY - 56);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 212, 148, 0.32)';
  ctx.fill();

  // Shadow left canyon facet
  ctx.beginPath();
  ctx.moveTo(14, baseY);
  ctx.lineTo(28, baseY - 46);
  ctx.lineTo(38, baseY - 94);
  ctx.lineTo(54, baseY - 104);
  ctx.lineTo(62, baseY - 104);
  ctx.lineTo(52, baseY - 42);
  ctx.lineTo(44, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(72, 18, 22, 0.38)';
  ctx.fill();
  ctx.restore();

  // Rim highlight on flat mesa plateau
  ctx.beginPath();
  ctx.moveTo(52, baseY - 104);
  ctx.lineTo(108, baseY - 104);
  ctx.strokeStyle = '#ffdfb0';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Foreground desert boulder
  ctx.beginPath();
  ctx.moveTo(18, baseY);
  ctx.quadraticCurveTo(30, baseY - 26, 52, baseY - 18);
  ctx.quadraticCurveTo(64, baseY - 12, 66, baseY);
  ctx.closePath();
  ctx.fillStyle = '#c45b33';
  ctx.fill();
}

function drawCypress(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 10;
  drawGroundShadow(ctx, cx + 6, baseY + 1, 24, 6, 0.3);

  // Trunk
  ctx.fillStyle = '#5c3422';
  ctx.fillRect(cx - 5, baseY - 28, 10, 28);

  // Tall flame-shaped Mediterranean cypress silhouette
  const g = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
  g.addColorStop(0, '#0f3322');
  g.addColorStop(0.45, '#1d6138');
  g.addColorStop(0.78, '#3b9146');
  g.addColorStop(1, '#7fd16b');

  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.bezierCurveTo(cx + 22, 66, cx + 28, 134, cx + 18, baseY - 22);
  ctx.quadraticCurveTo(cx, baseY - 12, cx - 18, baseY - 22);
  ctx.bezierCurveTo(cx - 28, 134, cx - 22, 66, cx, 12);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();

  // Layered brush tufts for painterly depth
  for (let i = 0; i < 8; i++) {
    const ty = 42 + i * 20;
    const rx = 8 + Math.sin((i / 8) * Math.PI) * 14;
    ctx.beginPath();
    ctx.ellipse(cx + 3, ty, rx * 0.65, 8, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = i < 4 ? 'rgba(130, 218, 105, 0.22)' : 'rgba(65, 165, 82, 0.2)';
    ctx.fill();
  }
}

function drawPine(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 10;
  drawGroundShadow(ctx, cx, baseY + 2, 42, 9, 0.3);

  const tg = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0);
  tg.addColorStop(0, '#3a2216');
  tg.addColorStop(0.6, '#75462b');
  tg.addColorStop(1, '#9c623a');
  ctx.fillStyle = tg;
  ctx.fillRect(cx - 9, baseY - 46, 18, 46);

  const layers = [
    { y: 162, w: 54, h: 48 },
    { y: 130, w: 46, h: 46 },
    { y: 98, w: 38, h: 44 },
    { y: 66, w: 28, h: 42 },
  ];

  for (const l of layers) {
    const fg = ctx.createLinearGradient(cx - l.w, l.y, cx + l.w, l.y - l.h);
    fg.addColorStop(0, '#0d362d');
    fg.addColorStop(0.5, '#1b634b');
    fg.addColorStop(0.82, '#329162');
    fg.addColorStop(1, '#78cf82');

    ctx.beginPath();
    ctx.moveTo(cx, l.y - l.h);
    ctx.lineTo(cx - l.w, l.y);
    ctx.quadraticCurveTo(cx - l.w * 0.45, l.y + 8, cx, l.y - 2);
    ctx.quadraticCurveTo(cx + l.w * 0.45, l.y + 8, cx + l.w, l.y);
    ctx.closePath();
    ctx.fillStyle = fg;
    ctx.fill();

    // Crisp rim light on right triangle
    ctx.beginPath();
    ctx.moveTo(cx, l.y - l.h + 4);
    ctx.lineTo(cx + l.w * 0.85, l.y - 2);
    ctx.strokeStyle = 'rgba(182, 244, 152, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawBoulder(ctx, w, h) {
  const baseY = h - 10;
  drawGroundShadow(ctx, w * 0.5 + 4, baseY + 1, 48, 10, 0.3);

  ctx.beginPath();
  ctx.moveTo(14, baseY);
  ctx.lineTo(24, baseY - 38);
  ctx.lineTo(52, baseY - 58);
  ctx.lineTo(86, baseY - 46);
  ctx.lineTo(106, baseY - 20);
  ctx.lineTo(102, baseY);
  ctx.closePath();

  const g = ctx.createLinearGradient(20, baseY - 58, 104, baseY);
  g.addColorStop(0, '#4f5568');
  g.addColorStop(0.5, '#7e869c');
  g.addColorStop(0.85, '#b6bfd0');
  g.addColorStop(1, '#686e82');
  ctx.fillStyle = g;
  ctx.fill();

  // Faceted planes
  ctx.beginPath();
  ctx.moveTo(52, baseY - 58);
  ctx.lineTo(86, baseY - 46);
  ctx.lineTo(74, baseY - 18);
  ctx.lineTo(44, baseY - 24);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 244, 224, 0.32)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, baseY);
  ctx.lineTo(24, baseY - 38);
  ctx.lineTo(44, baseY - 24);
  ctx.lineTo(38, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(28, 30, 46, 0.36)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(26, baseY - 38);
  ctx.lineTo(52, baseY - 58);
  ctx.lineTo(86, baseY - 46);
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawGreenBush(ctx, w, h) {
  const cy = h - 18;
  drawGroundShadow(ctx, w * 0.5, h - 10, 46, 9, 0.28);

  const puffs = [
    { x: 30, y: cy - 6, r: 21 },
    { x: 86, y: cy - 8, r: 23 },
    { x: 58, y: cy - 22, r: 27 },
    { x: 43, y: cy - 16, r: 20 },
    { x: 74, y: cy - 15, r: 21 },
  ];

  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, 3, p.x, p.y, p.r * 1.15);
    g.addColorStop(0, '#8fe06a');
    g.addColorStop(0.55, '#2b8a42');
    g.addColorStop(1, '#104024');
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(218, 255, 168, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(58, cy - 22, 24, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
}

// ============================================================================
// BILLBOARDS & PROPS
// ============================================================================

function drawBillboardFrame(ctx, w, h, contentFn) {
  const bx = 14;
  const by = 14;
  const bw = w - 28;
  const bh = 98;
  const baseY = h - 10;

  drawGroundShadow(ctx, w * 0.5, baseY + 1, w * 0.36, 9, 0.3);

  // Twin steel legs
  for (const lx of [bx + 26, bx + bw - 38]) {
    const lg = ctx.createLinearGradient(lx, 0, lx + 12, 0);
    lg.addColorStop(0, '#363b4c');
    lg.addColorStop(0.5, '#9ea8bd');
    lg.addColorStop(1, '#4a5064');
    ctx.fillStyle = lg;
    ctx.fillRect(lx, by + bh - 2, 12, baseY - (by + bh) + 2);
    // Cross strut bracket
    ctx.fillStyle = '#2b2f3d';
    ctx.fillRect(lx - 4, baseY - 6, 20, 6);
  }
  ctx.fillStyle = '#52586e';
  ctx.fillRect(bx + 26, by + bh + 22, bw - 52, 5);

  // Metallic outer frame with drop shadow
  ctx.fillStyle = 'rgba(10, 8, 20, 0.35)';
  roundRect(ctx, bx + 4, by + 5, bw, bh, 8);
  ctx.fill();

  const fg = ctx.createLinearGradient(bx, by, bx, by + bh);
  fg.addColorStop(0, '#eef2f9');
  fg.addColorStop(0.5, '#8e98ad');
  fg.addColorStop(1, '#3d4354');
  roundRect(ctx, bx, by, bw, bh, 8);
  ctx.fillStyle = fg;
  ctx.fill();

  // Inner graphic panel
  const pad = 7;
  ctx.save();
  roundRect(ctx, bx + pad, by + pad, bw - pad * 2, bh - pad * 2, 4);
  ctx.clip();
  contentFn(bx + pad, by + pad, bw - pad * 2, bh - pad * 2);

  // Subtle glossy diagonal sheen
  const sheen = ctx.createLinearGradient(bx, by, bx + bw * 0.7, by + bh);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.3, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(bx, by, bw, bh);
  ctx.restore();

  // Mini top floodlights
  for (const fx of [bx + 36, bx + bw * 0.5, bx + bw - 36]) {
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fx, by);
    ctx.lineTo(fx, by - 7);
    ctx.stroke();
    ctx.fillStyle = '#fff6c2';
    ctx.fillRect(fx - 5, by - 9, 10, 4);
  }
}

function drawBillboardPacific(ctx, w, h) {
  drawBillboardFrame(ctx, w, h, (x, y, bw, bh) => {
    const sky = ctx.createLinearGradient(x, y, x, y + bh);
    sky.addColorStop(0, '#0077c8');
    sky.addColorStop(0.58, '#28d2e6');
    sky.addColorStop(1, '#fff3b0');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, bw, bh);

    // Striped retro sun
    ctx.beginPath();
    ctx.arc(x + bw * 0.8, y + bh * 0.52, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#ff9f1c';
    ctx.fill();

    // Rolling wave ribbon
    ctx.beginPath();
    ctx.moveTo(x, y + bh);
    ctx.lineTo(x, y + bh * 0.65);
    ctx.quadraticCurveTo(x + bw * 0.25, y + bh * 0.48, x + bw * 0.5, y + bh * 0.68);
    ctx.quadraticCurveTo(x + bw * 0.78, y + bh * 0.86, x + bw, y + bh * 0.6);
    ctx.lineTo(x + bw, y + bh);
    ctx.closePath();
    ctx.fillStyle = '#005b96';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 26px "Arial Black", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 34, 80, 0.7)';
    ctx.shadowBlur = 4;
    ctx.fillText('PACIFIC', x + 12, y + 30);
    ctx.fillStyle = '#ffea70';
    ctx.font = 'italic 900 22px "Arial Black", sans-serif';
    ctx.fillText('COAST HWY', x + 12, y + 58);
    ctx.shadowBlur = 0;
  });
}

function drawBillboardDriveIn(ctx, w, h) {
  drawBillboardFrame(ctx, w, h, (x, y, bw, bh) => {
    const bg = ctx.createLinearGradient(x, y, x + bw, y + bh);
    bg.addColorStop(0, '#ff2a6d');
    bg.addColorStop(0.55, '#ff7b54');
    bg.addColorStop(1, '#ffd166');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, bw, bh);

    // Checker strip at bottom
    const sq = 12;
    for (let cx = x; cx < x + bw; cx += sq) {
      ctx.fillStyle = Math.floor((cx - x) / sq) % 2 === 0 ? '#1d1128' : '#fff8e7';
      ctx.fillRect(cx, y + bh - 14, sq, 14);
    }

    // Starburst badge
    ctx.beginPath();
    ctx.arc(x + bw - 34, y + 34, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#05d9e8';
    ctx.fill();
    ctx.fillStyle = '#1d1128';
    ctx.font = '900 11px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPEN', x + bw - 34, y + 31);
    ctx.fillText('24H', x + bw - 34, y + 43);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fffef0';
    ctx.shadowColor = 'rgba(40, 0, 30, 0.65)';
    ctx.shadowBlur = 4;
    ctx.font = 'italic 900 24px "Arial Black", sans-serif';
    ctx.fillText('STARLIGHT', x + 10, y + 29);
    ctx.fillStyle = '#1d1128';
    ctx.shadowBlur = 0;
    ctx.font = '900 18px "Arial Black", sans-serif';
    ctx.fillText('DRIVE-IN DINER', x + 10, y + 54);
  });
}

function drawBillboardTurbo(ctx, w, h) {
  drawBillboardFrame(ctx, w, h, (x, y, bw, bh) => {
    const bg = ctx.createLinearGradient(x, y, x, y + bh);
    bg.addColorStop(0, '#140c38');
    bg.addColorStop(0.55, '#4b1a6f');
    bg.addColorStop(1, '#d62872');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, bw, bh);

    // Neon speed lines
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 8 + i * 10, y + bh - 12);
      ctx.lineTo(x + bw - 20, y + 12 + i * 9);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe600';
    ctx.shadowColor = '#ff2a85';
    ctx.shadowBlur = 8;
    ctx.font = 'italic 900 32px "Arial Black", sans-serif';
    ctx.fillText('TURBO', x + bw * 0.5, y + 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px "Arial Black", sans-serif';
    ctx.fillText('HIGH OCTANE GT', x + bw * 0.5, y + 64);
    ctx.shadowBlur = 0;
  });
}

function drawBillboardResort(ctx, w, h) {
  drawBillboardFrame(ctx, w, h, (x, y, bw, bh) => {
    const bg = ctx.createLinearGradient(x, y, x, y + bh);
    bg.addColorStop(0, '#00b4d8');
    bg.addColorStop(0.6, '#90e0ef');
    bg.addColorStop(1, '#ffe5b4');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, bw, bh);

    // Coral pill header
    roundRect(ctx, x + 10, y + 10, bw - 20, 32, 6);
    ctx.fillStyle = '#ff5a5f';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px "Arial Black", sans-serif';
    ctx.fillText('PALM COVE', x + bw * 0.5, y + 33);

    ctx.fillStyle = '#023e8a';
    ctx.font = 'italic 900 16px "Arial Black", sans-serif';
    ctx.fillText('RESORT & SPA', x + bw * 0.5, y + 64);
  });
}

function drawBillboardBeach(ctx, w, h) {
  drawBillboardFrame(ctx, w, h, (x, y, bw, bh) => {
    const bg = ctx.createLinearGradient(x, y, x + bw, y + bh);
    bg.addColorStop(0, '#ffea00');
    bg.addColorStop(0.5, '#ff9500');
    bg.addColorStop(1, '#ff3366');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, bw, bh);

    // Teal wave arc
    ctx.beginPath();
    ctx.arc(x + 28, y + bh, 48, -Math.PI * 0.55, 0);
    ctx.lineTo(x, y + bh);
    ctx.closePath();
    ctx.fillStyle = '#00a8cc';
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.font = 'italic 900 25px "Arial Black", sans-serif';
    ctx.fillText('SUNSET', x + bw - 12, y + 31);
    ctx.fillStyle = '#1b1440';
    ctx.shadowBlur = 0;
    ctx.font = 'italic 900 22px "Arial Black", sans-serif';
    ctx.fillText('BEACH →', x + bw - 12, y + 60);
  });
}

function drawChevron(ctx, w, h, dir) {
  const cx = w * 0.5;
  const baseY = h - 8;
  drawGroundShadow(ctx, cx, baseY + 1, 20, 5, 0.28);

  // Metal post
  const pg = ctx.createLinearGradient(cx - 5, 0, cx + 5, 0);
  pg.addColorStop(0, '#495057');
  pg.addColorStop(0.5, '#ced4da');
  pg.addColorStop(1, '#343a40');
  ctx.fillStyle = pg;
  ctx.fillRect(cx - 4.5, 44, 9, baseY - 44);

  // Sign plate
  const pw = 52;
  const ph = 52;
  const px = cx - pw / 2;
  const py = 12;

  roundRect(ctx, px, py, pw, ph, 5);
  ctx.fillStyle = '#1a1a1f';
  ctx.fill();

  roundRect(ctx, px + 3, py + 3, pw - 6, ph - 6, 3);
  const sg = ctx.createLinearGradient(px, py, px, py + ph);
  sg.addColorStop(0, '#ffe44d');
  sg.addColorStop(1, '#ffb703');
  ctx.fillStyle = sg;
  ctx.fill();

  // Bold chevron arrow
  ctx.beginPath();
  if (dir === 'left') {
    ctx.moveTo(cx + 14, py + 11);
    ctx.lineTo(cx - 6, py + 11);
    ctx.lineTo(cx - 18, py + ph / 2);
    ctx.lineTo(cx - 6, py + ph - 11);
    ctx.lineTo(cx + 14, py + ph - 11);
    ctx.lineTo(cx + 2, py + ph / 2);
  } else {
    ctx.moveTo(cx - 14, py + 11);
    ctx.lineTo(cx + 6, py + 11);
    ctx.lineTo(cx + 18, py + ph / 2);
    ctx.lineTo(cx + 6, py + ph - 11);
    ctx.lineTo(cx - 14, py + ph - 11);
    ctx.lineTo(cx - 2, py + ph / 2);
  }
  ctx.closePath();
  ctx.fillStyle = '#141418';
  ctx.fill();
}

function drawLamp(ctx, w, h, side) {
  // side: 1 means pole on left arm pointing right, -1 means pole on right arm pointing left
  const baseY = h - 8;
  const poleX = side === 1 ? 26 : w - 26;
  const headX = side === 1 ? w - 24 : 24;

  drawGroundShadow(ctx, poleX, baseY + 1, 14, 4, 0.28);

  // Pole gradient
  const pg = ctx.createLinearGradient(poleX - 5, 0, poleX + 5, 0);
  pg.addColorStop(0, '#2c3140');
  pg.addColorStop(0.5, '#b8c4db');
  pg.addColorStop(1, '#394154');
  ctx.fillStyle = pg;
  ctx.fillRect(poleX - 4.5, 28, 9, baseY - 28);

  // Base flange
  ctx.fillStyle = '#485269';
  ctx.fillRect(poleX - 9, baseY - 12, 18, 12);

  // Curved arm
  ctx.beginPath();
  ctx.moveTo(poleX, 34);
  ctx.quadraticCurveTo(poleX, 14, headX, 16);
  ctx.strokeStyle = '#9aa8c4';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Luminaire hood
  ctx.beginPath();
  ctx.ellipse(headX, 18, 13, 6, 0, Math.PI, 0);
  ctx.fillStyle = '#464e63';
  ctx.fill();

  // Warm glowing lamp lens + soft halo
  const glow = ctx.createRadialGradient(headX, 22, 2, headX, 28, 30);
  glow.addColorStop(0, 'rgba(255, 246, 178, 0.85)');
  glow.addColorStop(0.4, 'rgba(255, 198, 92, 0.28)');
  glow.addColorStop(1, 'rgba(255, 180, 70, 0)');
  ctx.beginPath();
  ctx.arc(headX, 24, 30, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(headX, 20, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fff9d6';
  ctx.fill();
}

function drawUmbrella(ctx, w, h, mainColor, darkColor) {
  const cx = w * 0.5;
  const baseY = h - 8;
  drawGroundShadow(ctx, cx + 10, baseY + 1, 48, 11, 0.3);

  // Tilted wooden pole
  ctx.strokeStyle = '#c89b6e';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx - 4, 34);
  ctx.stroke();

  // Striped canopy dome
  ctx.save();
  ctx.translate(cx - 3, 56);
  ctx.rotate(-0.08);
  const rx = 56;
  const ry = 36;

  // Underside rim
  ctx.beginPath();
  ctx.ellipse(0, 2, rx, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 12, 24, 0.42)';
  ctx.fill();

  // Clip to plump hemispherical dome silhouette
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(0, 12, -rx, 0);
  ctx.closePath();
  ctx.clip();

  // Curved vertical panels inside the dome
  const stripeColors = [darkColor, '#fff8ec', mainColor, '#fff8ec', mainColor, darkColor];
  const stripeX = [-rx, -rx * 0.64, -rx * 0.3, 0, rx * 0.32, rx * 0.66, rx];
  for (let i = 0; i < stripeColors.length; i++) {
    const x0 = stripeX[i];
    const x1 = stripeX[i + 1];
    ctx.beginPath();
    ctx.moveTo(0, -ry - 2);
    ctx.quadraticCurveTo(x0 * 1.18, -ry * 0.2, x0, 14);
    ctx.lineTo(x1, 14);
    ctx.quadraticCurveTo(x1 * 1.18, -ry * 0.2, 0, -ry - 2);
    ctx.closePath();
    ctx.fillStyle = stripeColors[i];
    ctx.fill();
  }

  // Spherical sunlight + shadow glaze across dome
  const shade = ctx.createRadialGradient(-rx * 0.28, -ry * 0.52, 4, 0, -ry * 0.2, rx * 1.1);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
  shade.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(18, 8, 28, 0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(-rx, -ry - 4, rx * 2, ry + 20);
  ctx.restore();

  // Sunlit glossy rim
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wooden finial knob
  ctx.beginPath();
  ctx.arc(0, -ry - 2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f4d35e';
  ctx.fill();
  ctx.restore();
}

function drawColumnArch(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 8;
  drawGroundShadow(ctx, cx, baseY + 1, 32, 8, 0.32);

  // Pedestal base
  const stone = (x, y, bw, bh) => {
    const g = ctx.createLinearGradient(x, y, x + bw, y);
    g.addColorStop(0, '#8d8278');
    g.addColorStop(0.45, '#e8dfd5');
    g.addColorStop(0.82, '#fff9f0');
    g.addColorStop(1, '#a69a8f');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, bw, bh);
  };

  stone(cx - 24, baseY - 22, 48, 22);
  stone(cx - 20, baseY - 30, 40, 8);
  stone(cx - 15, 42, 30, baseY - 72);

  // Fluted grooves
  ctx.strokeStyle = 'rgba(85, 72, 62, 0.35)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 5.2, 46);
    ctx.lineTo(cx + i * 5.2, baseY - 32);
    ctx.stroke();
  }

  // Capital + broken classical arch springer
  stone(cx - 22, 32, 44, 10);
  stone(cx - 26, 20, 52, 12);
  ctx.beginPath();
  ctx.moveTo(cx - 24, 20);
  ctx.quadraticCurveTo(cx - 2, 2, cx + 22, 16);
  ctx.lineTo(cx + 18, 24);
  ctx.lineTo(cx - 20, 24);
  ctx.closePath();
  ctx.fillStyle = '#efe5d8';
  ctx.fill();
}

function drawNeonPalm(ctx, w, h, leanDir) {
  const baseX = w * 0.5 - leanDir * 12;
  const baseY = h - 8;
  const crownX = baseX + leanDir * 30;
  const crownY = 72;

  drawGroundShadow(ctx, baseX, baseY + 1, 28, 7, 0.35);

  const glowStroke = (drawPath, core, halo, lw) => {
    ctx.save();
    ctx.shadowColor = halo;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = halo;
    ctx.lineWidth = lw + 4;
    drawPath();
    ctx.stroke();
    ctx.shadowBlur = 6;
    ctx.strokeStyle = core;
    ctx.lineWidth = lw;
    drawPath();
    ctx.stroke();
    ctx.restore();
  };

  // Dark support pole behind neon
  ctx.strokeStyle = '#1b162e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo(baseX + leanDir * 4, (baseY + crownY) * 0.5, crownX, crownY);
  ctx.stroke();

  // Glowing magenta trunk tube
  glowStroke(
    () => {
      ctx.beginPath();
      ctx.moveTo(baseX, baseY - 4);
      ctx.quadraticCurveTo(baseX + leanDir * 4, (baseY + crownY) * 0.5, crownX, crownY);
    },
    '#ffd6f6',
    '#ff2a9d',
    4.5
  );

  // Glowing cyan palm frond arcs
  const fronds = [
    [-64, 24],
    [-48, -14],
    [0, -32],
    [48, -14],
    [66, 26],
  ];
  for (const [dx, dy] of fronds) {
    glowStroke(
      () => {
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(crownX + dx * 0.55, crownY + dy - 18, crownX + dx, crownY + dy + 14);
      },
      '#e2ffff',
      '#00f5e9',
      4
    );
  }
}

function drawNeonSign(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 8;
  drawGroundShadow(ctx, cx, baseY + 1, 34, 8, 0.35);

  // Support poles
  ctx.fillStyle = '#25213b';
  ctx.fillRect(cx - 24, 96, 8, baseY - 96);
  ctx.fillRect(cx + 16, 96, 8, baseY - 96);

  // Dark housing
  roundRect(ctx, 12, 16, w - 24, 84, 12);
  ctx.fillStyle = '#15102b';
  ctx.fill();

  // Outer neon border
  ctx.save();
  roundRect(ctx, 16, 20, w - 32, 76, 9);
  ctx.shadowColor = '#ff2a9d';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#ff3ea5';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#bffff8';
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 22px "Arial Black", sans-serif';
  ctx.fillText('NEON', cx, 50);

  ctx.shadowColor = '#ffe600';
  ctx.fillStyle = '#fff9c4';
  ctx.font = 'italic 900 18px "Arial Black", sans-serif';
  ctx.fillText('STRIP', cx, 78);
  ctx.restore();
}

function drawMilepost(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 6;
  drawGroundShadow(ctx, cx, baseY + 1, 12, 4, 0.25);

  const g = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
  g.addColorStop(0, '#c8ced9');
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(1, '#98a1b3');
  roundRect(ctx, cx - 6, 12, 12, baseY - 12, 3);
  ctx.fillStyle = g;
  ctx.fill();

  // Red reflector band
  ctx.fillStyle = '#ff2e4c';
  ctx.fillRect(cx - 6, 20, 12, 14);
  ctx.fillStyle = '#ffccd5';
  ctx.fillRect(cx - 4, 22, 4, 10);
}

function drawSailboat(ctx, w, h) {
  const cx = w * 0.52;
  const waterY = h - 30;

  // Turquoise water pool & gentle wake shimmer
  const waterG = ctx.createRadialGradient(cx - 4, waterY + 4, 10, cx, waterY + 6, 72);
  waterG.addColorStop(0, 'rgba(34, 211, 238, 0.72)');
  waterG.addColorStop(0.55, 'rgba(6, 148, 162, 0.56)');
  waterG.addColorStop(1, 'rgba(0, 108, 130, 0)');
  ctx.save();
  ctx.translate(cx, waterY + 6);
  ctx.scale(1, 0.28);
  ctx.beginPath();
  ctx.arc(0, 0, 72, 0, Math.PI * 2);
  ctx.fillStyle = waterG;
  ctx.fill();
  ctx.restore();

  // Dark teal reflection stripe under hull
  ctx.beginPath();
  ctx.moveTo(cx - 44, waterY + 3);
  ctx.quadraticCurveTo(cx + 2, waterY + 13, cx + 52, waterY + 1);
  ctx.lineTo(cx + 46, waterY + 11);
  ctx.quadraticCurveTo(cx + 4, waterY + 19, cx - 38, waterY + 9);
  ctx.closePath();
  ctx.fillStyle = 'rgba(4, 58, 74, 0.55)';
  ctx.fill();

  // Wake shimmer ribbons
  ctx.strokeStyle = 'rgba(224, 252, 255, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 56, waterY + 2);
  ctx.quadraticCurveTo(cx - 26, waterY + 9, cx + 4, waterY + 4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(180, 246, 255, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 64, waterY + 8);
  ctx.quadraticCurveTo(cx - 32, waterY + 14, cx - 4, waterY + 10);
  ctx.moveTo(cx + 12, waterY + 7);
  ctx.quadraticCurveTo(cx + 36, waterY + 11, cx + 60, waterY + 5);
  ctx.stroke();

  // Wire rigging stays
  const mastX = cx - 4;
  const mastTop = 20;
  const deckY = waterY - 16;
  ctx.strokeStyle = 'rgba(210, 232, 245, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(mastX, mastTop + 6);
  ctx.lineTo(cx + 50, deckY + 2);
  ctx.moveTo(mastX, mastTop + 10);
  ctx.lineTo(cx - 46, deckY + 3);
  ctx.stroke();

  // Billowing triangular mainsail (aft / left of mast)
  ctx.beginPath();
  ctx.moveTo(mastX - 1, mastTop + 4);
  ctx.quadraticCurveTo(cx - 42, 74, cx - 52, deckY - 14);
  ctx.quadraticCurveTo(cx - 24, deckY - 8, mastX - 1, deckY - 12);
  ctx.closePath();
  const mainSailG = ctx.createLinearGradient(cx - 52, mastTop, mastX, deckY);
  mainSailG.addColorStop(0, '#ffffff');
  mainSailG.addColorStop(0.55, '#f0f7ff');
  mainSailG.addColorStop(1, '#cde6f7');
  ctx.fillStyle = mainSailG;
  ctx.fill();
  ctx.strokeStyle = '#9ac6e3';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Subtle curved sail battens / sunlit creases
  ctx.strokeStyle = 'rgba(130, 178, 212, 0.45)';
  ctx.lineWidth = 1.2;
  for (const frac of [0.34, 0.58, 0.8]) {
    const by = mastTop + 8 + (deckY - 22 - mastTop) * frac;
    ctx.beginPath();
    ctx.moveTo(mastX - 2, by);
    ctx.quadraticCurveTo(cx - 16 - frac * 16, by + 3, cx - 10 - frac * 38, by - 2);
    ctx.stroke();
  }

  // Billowing triangular jib sail (forward / right of mast)
  ctx.beginPath();
  ctx.moveTo(mastX + 2, mastTop + 14);
  ctx.quadraticCurveTo(cx + 30, 82, cx + 48, deckY - 6);
  ctx.quadraticCurveTo(cx + 22, deckY - 11, mastX + 2, deckY - 8);
  ctx.closePath();
  const jibG = ctx.createLinearGradient(mastX, mastTop + 14, cx + 48, deckY);
  jibG.addColorStop(0, '#fffdf5');
  jibG.addColorStop(0.5, '#e8f5ff');
  jibG.addColorStop(1, '#b5dcf5');
  ctx.fillStyle = jibG;
  ctx.fill();
  ctx.strokeStyle = '#8cc2e6';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Sunlit rim along leading edge of jib
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mastX + 2, mastTop + 14);
  ctx.quadraticCurveTo(cx + 30, 82, cx + 48, deckY - 6);
  ctx.stroke();

  // Horizontal boom & mast pole
  const mastG = ctx.createLinearGradient(mastX - 2.5, 0, mastX + 2.5, 0);
  mastG.addColorStop(0, '#64748b');
  mastG.addColorStop(0.5, '#f8fafc');
  mastG.addColorStop(1, '#475569');
  ctx.fillStyle = mastG;
  ctx.fillRect(mastX - 2, mastTop, 4, deckY - mastTop + 2);
  ctx.fillRect(cx - 53, deckY - 14, 52, 3.6);

  // Masthead coral pennant fluttering right
  ctx.beginPath();
  ctx.moveTo(mastX + 1, mastTop + 1);
  ctx.quadraticCurveTo(mastX + 13, mastTop - 2, mastX + 23, mastTop + 4);
  ctx.lineTo(mastX + 1, mastTop + 8);
  ctx.closePath();
  ctx.fillStyle = '#ff4d6d';
  ctx.fill();

  // Sleek coastal yacht hull
  ctx.beginPath();
  ctx.moveTo(cx - 48, deckY + 2);
  ctx.quadraticCurveTo(cx + 4, deckY - 3, cx + 56, deckY - 3);
  ctx.quadraticCurveTo(cx + 50, waterY - 1, cx + 38, waterY + 2);
  ctx.lineTo(cx - 38, waterY + 2);
  ctx.quadraticCurveTo(cx - 45, waterY - 4, cx - 48, deckY + 2);
  ctx.closePath();
  const hullG = ctx.createLinearGradient(0, deckY - 3, 0, waterY + 2);
  hullG.addColorStop(0, '#ffffff');
  hullG.addColorStop(0.45, '#e8f1f8');
  hullG.addColorStop(0.72, '#0c4a6e');
  hullG.addColorStop(1, '#082f49');
  ctx.fillStyle = hullG;
  ctx.fill();

  // Coral accent sheerline stripe along hull
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#ff5a5f';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - 50, deckY + 5);
  ctx.quadraticCurveTo(cx + 4, deckY + 2, cx + 56, deckY + 1);
  ctx.stroke();

  // Glossy sunlit white highlight along gunwale
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 46, deckY + 2);
  ctx.quadraticCurveTo(cx + 4, deckY - 2, cx + 53, deckY - 2);
  ctx.stroke();
  ctx.restore();

  // Cabin coachroof bump on deck
  ctx.beginPath();
  ctx.moveTo(cx - 24, deckY);
  ctx.quadraticCurveTo(cx - 12, deckY - 8, cx + 12, deckY - 7);
  ctx.lineTo(cx + 22, deckY - 1);
  ctx.closePath();
  ctx.fillStyle = '#f8fbff';
  ctx.fill();
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(cx - 8, deckY - 4.5, 16, 2.5);
}

function drawLighthouse(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 14;

  // Ground contact shadow under headland
  drawGroundShadow(ctx, cx, baseY + 2, 62, 11, 0.36);

  // Rocky coastal headland base
  ctx.beginPath();
  ctx.moveTo(12, baseY + 2);
  ctx.lineTo(22, baseY - 24);
  ctx.lineTo(42, baseY - 42);
  ctx.lineTo(64, baseY - 46);
  ctx.lineTo(94, baseY - 44);
  ctx.lineTo(118, baseY - 30);
  ctx.lineTo(136, baseY + 2);
  ctx.closePath();
  const rockG = ctx.createLinearGradient(16, baseY - 46, 134, baseY);
  rockG.addColorStop(0, '#334155');
  rockG.addColorStop(0.45, '#64748b');
  rockG.addColorStop(0.8, '#94a3b8');
  rockG.addColorStop(1, '#475569');
  ctx.fillStyle = rockG;
  ctx.fill();

  // Sunlit rock facets & deep crevices
  ctx.beginPath();
  ctx.moveTo(78, baseY - 44);
  ctx.lineTo(94, baseY - 44);
  ctx.lineTo(118, baseY - 30);
  ctx.lineTo(136, baseY + 2);
  ctx.lineTo(96, baseY + 2);
  ctx.lineTo(86, baseY - 24);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 240, 214, 0.28)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(12, baseY + 2);
  ctx.lineTo(22, baseY - 24);
  ctx.lineTo(42, baseY - 42);
  ctx.lineTo(50, baseY - 22);
  ctx.lineTo(42, baseY + 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fill();

  // Coastal grass tufts on headland ledge
  for (const [gx, gy, rx] of [
    [38, baseY - 36, 10],
    [108, baseY - 32, 11],
    [56, baseY - 42, 12],
  ]) {
    ctx.beginPath();
    ctx.ellipse(gx, gy, rx, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3f9d5a';
    ctx.fill();
  }

  // Tapered cylindrical tower with white-and-coral horizontal bands
  const towerBottom = baseY - 40;
  const towerTop = 76;
  const halfWBot = 30;
  const halfWTop = 18;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - halfWBot, towerBottom);
  ctx.lineTo(cx - halfWTop, towerTop);
  ctx.lineTo(cx + halfWTop, towerTop);
  ctx.lineTo(cx + halfWBot, towerBottom);
  ctx.closePath();
  ctx.clip();

  const stripes = 5;
  const totalH = towerBottom - towerTop;
  const stripeH = totalH / stripes;
  for (let i = 0; i < stripes; i++) {
    const sy = towerTop + i * stripeH;
    const isCoral = i % 2 === 0;
    const sg = ctx.createLinearGradient(cx - halfWBot, 0, cx + halfWBot, 0);
    if (isCoral) {
      sg.addColorStop(0, '#8f1f30');
      sg.addColorStop(0.32, '#e63950');
      sg.addColorStop(0.72, '#ff6b6b');
      sg.addColorStop(1, '#c42b40');
    } else {
      sg.addColorStop(0, '#94a3b8');
      sg.addColorStop(0.32, '#eef2f6');
      sg.addColorStop(0.74, '#fffdf7');
      sg.addColorStop(1, '#cbd5e1');
    }
    ctx.fillStyle = sg;
    ctx.fillRect(cx - halfWBot - 4, sy - 1, (halfWBot + 4) * 2, stripeH + 2);
  }
  ctx.restore();

  // Arched wooden entry door & stacked tower windows
  roundRect(ctx, cx - 7, towerBottom - 20, 14, 20, 6);
  ctx.fillStyle = '#3b2416';
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx + 3, towerBottom - 10, 1.4, 0, Math.PI * 2);
  ctx.fill();

  for (const wy of [162, 134, 106]) {
    roundRect(ctx, cx - 4, wy - 6, 8, 12, 3);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(cx - 2, wy - 3.5, 4, 3);
  }

  // Flared stone gallery corbel deck
  const galleryY = towerTop;
  const deckG = ctx.createLinearGradient(cx - 27, 0, cx + 27, 0);
  deckG.addColorStop(0, '#334155');
  deckG.addColorStop(0.5, '#cbd5e1');
  deckG.addColorStop(1, '#475569');
  ctx.beginPath();
  ctx.moveTo(cx - 20, galleryY + 4);
  ctx.lineTo(cx - 27, galleryY - 4);
  ctx.lineTo(cx + 27, galleryY - 4);
  ctx.lineTo(cx + 20, galleryY + 4);
  ctx.closePath();
  ctx.fillStyle = deckG;
  ctx.fill();

  // Golden balcony rail
  const railTop = galleryY - 14;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 26, railTop);
  ctx.lineTo(cx + 26, railTop);
  ctx.stroke();
  ctx.strokeStyle = '#d4921e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 26, railTop + 5);
  ctx.lineTo(cx + 26, railTop + 5);
  for (let rx = -24; rx <= 24; rx += 8) {
    ctx.moveTo(cx + rx, railTop);
    ctx.lineTo(cx + rx, galleryY - 4);
  }
  ctx.stroke();

  // Soft beacon light glow behind lantern glass dome
  const lanternY = galleryY - 29;
  const beaconGlow = ctx.createRadialGradient(cx, lanternY + 11, 2, cx, lanternY + 11, 34);
  beaconGlow.addColorStop(0, 'rgba(255, 252, 200, 0.85)');
  beaconGlow.addColorStop(0.42, 'rgba(255, 214, 102, 0.34)');
  beaconGlow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.beginPath();
  ctx.arc(cx, lanternY + 11, 34, 0, Math.PI * 2);
  ctx.fillStyle = beaconGlow;
  ctx.fill();

  // Lantern glass dome chamber
  roundRect(ctx, cx - 15, lanternY, 30, 26, 4);
  const glassG = ctx.createLinearGradient(cx - 15, lanternY, cx + 15, lanternY + 26);
  glassG.addColorStop(0, '#90e0ef');
  glassG.addColorStop(0.45, '#fffbeb');
  glassG.addColorStop(0.75, '#fef08a');
  glassG.addColorStop(1, '#38bdf8');
  ctx.fillStyle = glassG;
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Lantern muntin bars
  ctx.beginPath();
  ctx.moveTo(cx - 6, lanternY);
  ctx.lineTo(cx - 6, lanternY + 26);
  ctx.moveTo(cx + 6, lanternY);
  ctx.lineTo(cx + 6, lanternY + 26);
  ctx.stroke();

  // Warm central Fresnel lens core
  ctx.beginPath();
  ctx.ellipse(cx, lanternY + 13, 6.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fffef0';
  ctx.fill();

  // Coral-red cupola dome roof + golden finial
  ctx.beginPath();
  ctx.moveTo(cx - 18, lanternY + 1);
  ctx.quadraticCurveTo(cx - 15, lanternY - 19, cx, lanternY - 21);
  ctx.quadraticCurveTo(cx + 15, lanternY - 19, cx + 18, lanternY + 1);
  ctx.closePath();
  const domeG = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0);
  domeG.addColorStop(0, '#8f1f30');
  domeG.addColorStop(0.45, '#e63950');
  domeG.addColorStop(0.8, '#ff7582');
  domeG.addColorStop(1, '#a62135');
  ctx.fillStyle = domeG;
  ctx.fill();

  // Golden ball finial & lightning spire
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx, lanternY - 24, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d4921e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, lanternY - 27);
  ctx.lineTo(cx, lanternY - 35);
  ctx.stroke();
}

// ============================================================================
// TRAFFIC CARS (Rear 3/4 / straight-back high-detail arcade art)
// ============================================================================

function drawWheelBlock(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#0f0f14');
  g.addColorStop(0.5, '#2d2d38');
  g.addColorStop(1, '#09090d');
  roundRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 6);
  ctx.lineTo(x + w - 4, y + 6);
  ctx.moveTo(x + 4, y + h - 6);
  ctx.lineTo(x + w - 4, y + h - 6);
  ctx.stroke();
}

function drawPlate(ctx, cx, y, text) {
  roundRect(ctx, cx - 14, y, 28, 11, 2);
  ctx.fillStyle = '#f8f9fa';
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1d3557';
  ctx.font = 'bold 6.5px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 5.8);
}

function drawChromeBumper(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#f8fafc');
  g.addColorStop(0.45, '#cbd5e1');
  g.addColorStop(0.58, '#475569');
  g.addColorStop(1, '#94a3b8');
  roundRect(ctx, x, y, w, h, 3);
  ctx.fillStyle = g;
  ctx.fill();
}

function drawCarConvertible(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 6;
  drawGroundShadow(ctx, cx, baseY + 1, 56, 9, 0.42);

  drawWheelBlock(ctx, 18, baseY - 22, 18, 22);
  drawWheelBlock(ctx, w - 36, baseY - 22, 18, 22);

  // Sky-blue glossy body
  const bg = ctx.createLinearGradient(0, 26, 0, baseY - 8);
  bg.addColorStop(0, '#8fe8ff');
  bg.addColorStop(0.4, '#24a9e6');
  bg.addColorStop(1, '#0c5c94');
  roundRect(ctx, 14, 34, w - 28, 36, 10);
  ctx.fillStyle = bg;
  ctx.fill();

  // Open interior & tan leather headrests
  roundRect(ctx, 24, 24, w - 48, 16, 5);
  ctx.fillStyle = '#332018';
  ctx.fill();
  roundRect(ctx, 32, 18, 18, 16, 5);
  ctx.fillStyle = '#c88d55';
  ctx.fill();
  roundRect(ctx, w - 50, 18, 18, 16, 5);
  ctx.fillStyle = '#c88d55';
  ctx.fill();

  // Tinted windshield top rim
  ctx.strokeStyle = '#d8f3ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 26);
  ctx.lineTo(34, 10);
  ctx.lineTo(w - 34, 10);
  ctx.lineTo(w - 28, 26);
  ctx.stroke();
  ctx.fillStyle = 'rgba(130, 215, 245, 0.35)';
  ctx.fill();

  // Rear deck specular highlight
  roundRect(ctx, 20, 36, w - 40, 8, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();

  // Classic taillights
  for (const lx of [18, w - 36]) {
    roundRect(ctx, lx, 46, 18, 10, 3);
    ctx.fillStyle = '#ff263d';
    ctx.fill();
    ctx.fillStyle = '#ff99a5';
    ctx.fillRect(lx + 2, 48, 6, 3);
  }
  drawPlate(ctx, cx, 46, 'WAV 86');
  drawChromeBumper(ctx, 12, 62, w - 24, 9);
}

function drawCarPickup(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 6;
  drawGroundShadow(ctx, cx, baseY + 1, 58, 10, 0.44);

  drawWheelBlock(ctx, 16, baseY - 26, 20, 26);
  drawWheelBlock(ctx, w - 36, baseY - 26, 20, 26);

  // Cab roof
  const cg = ctx.createLinearGradient(0, 8, 0, 44);
  cg.addColorStop(0, '#ffce6b');
  cg.addColorStop(0.5, '#f08a24');
  cg.addColorStop(1, '#b85012');
  roundRect(ctx, 24, 8, w - 48, 36, 7);
  ctx.fillStyle = cg;
  ctx.fill();

  // Rear cab window
  roundRect(ctx, 32, 14, w - 64, 18, 4);
  const wg = ctx.createLinearGradient(0, 14, 0, 32);
  wg.addColorStop(0, '#89c2d9');
  wg.addColorStop(1, '#1b2838');
  ctx.fillStyle = wg;
  ctx.fill();

  // Lower truck bed + tailgate
  const bg = ctx.createLinearGradient(0, 34, 0, baseY - 12);
  bg.addColorStop(0, '#ffaa45');
  bg.addColorStop(0.45, '#e8711c');
  bg.addColorStop(1, '#9c3b0e');
  roundRect(ctx, 14, 34, w - 28, 42, 5);
  ctx.fillStyle = bg;
  ctx.fill();

  // Dark cargo bed interior peek
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(22, 34, w - 44, 6);

  // Retro white stripe across tailgate
  ctx.fillStyle = '#fff5dc';
  ctx.fillRect(18, 48, w - 36, 6);

  // Vertical taillights
  roundRect(ctx, 16, 42, 10, 24, 2);
  ctx.fillStyle = '#e62235';
  ctx.fill();
  roundRect(ctx, w - 26, 42, 10, 24, 2);
  ctx.fillStyle = '#e62235';
  ctx.fill();

  drawPlate(ctx, cx, 58, 'TRK 4X');
  drawChromeBumper(ctx, 12, 70, w - 24, 10);
}

function drawCarCoupe(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 6;
  drawGroundShadow(ctx, cx, baseY + 1, 56, 9, 0.42);

  drawWheelBlock(ctx, 16, baseY - 22, 19, 22);
  drawWheelBlock(ctx, w - 35, baseY - 22, 19, 22);

  // Fastback roofline (mint-teal 80s coupe)
  ctx.beginPath();
  ctx.moveTo(22, 38);
  ctx.lineTo(34, 14);
  ctx.lineTo(w - 34, 14);
  ctx.lineTo(w - 22, 38);
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, 14, 0, 38);
  rg.addColorStop(0, '#9bf6e8');
  rg.addColorStop(1, '#12828a');
  ctx.fillStyle = rg;
  ctx.fill();

  // Rear fastback glass
  ctx.beginPath();
  ctx.moveTo(28, 36);
  ctx.lineTo(38, 18);
  ctx.lineTo(w - 38, 18);
  ctx.lineTo(w - 28, 36);
  ctx.closePath();
  const wg = ctx.createLinearGradient(0, 18, 0, 36);
  wg.addColorStop(0, '#48cae4');
  wg.addColorStop(0.5, '#1d3557');
  wg.addColorStop(1, '#0b132b');
  ctx.fillStyle = wg;
  ctx.fill();

  // Wide body rear
  const bg = ctx.createLinearGradient(0, 34, 0, baseY - 8);
  bg.addColorStop(0, '#62f0d9');
  bg.addColorStop(0.45, '#15a89e');
  bg.addColorStop(1, '#0a5e63');
  roundRect(ctx, 12, 34, w - 24, 34, 8);
  ctx.fillStyle = bg;
  ctx.fill();

  // Subtle lip spoiler
  roundRect(ctx, 18, 31, w - 36, 5, 2);
  ctx.fillStyle = '#0c4a4e';
  ctx.fill();

  // Black taillight bar
  roundRect(ctx, 16, 44, w - 32, 12, 3);
  ctx.fillStyle = '#181822';
  ctx.fill();
  roundRect(ctx, 18, 46, 22, 8, 2);
  ctx.fillStyle = '#ff2a4b';
  ctx.fill();
  roundRect(ctx, w - 40, 46, 22, 8, 2);
  ctx.fillStyle = '#ff2a4b';
  ctx.fill();

  drawPlate(ctx, cx, 45, 'GTI 85');
  drawChromeBumper(ctx, 14, 62, w - 28, 8);
}

function drawCarVan(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 6;
  drawGroundShadow(ctx, cx, baseY + 1, 58, 10, 0.45);

  drawWheelBlock(ctx, 16, baseY - 24, 18, 24);
  drawWheelBlock(ctx, w - 34, baseY - 24, 18, 24);

  // Cream-top / sunset-coral lower surfer camper van
  const topG = ctx.createLinearGradient(0, 8, 0, 52);
  topG.addColorStop(0, '#fffdf5');
  topG.addColorStop(1, '#e8dcc8');
  roundRect(ctx, 16, 8, w - 32, 74, 11);
  ctx.fillStyle = topG;
  ctx.fill();

  const botG = ctx.createLinearGradient(0, 46, 0, 82);
  botG.addColorStop(0, '#ff7b89');
  botG.addColorStop(0.55, '#e63956');
  botG.addColorStop(1, '#9b1c36');
  roundRect(ctx, 16, 46, w - 32, 36, 8);
  ctx.fillStyle = botG;
  ctx.fill();

  // Rear window
  roundRect(ctx, 26, 18, w - 52, 22, 5);
  const wg = ctx.createLinearGradient(0, 18, 0, 40);
  wg.addColorStop(0, '#90e0ef');
  wg.addColorStop(0.6, '#1d3557');
  wg.addColorStop(1, '#0b132b');
  ctx.fillStyle = wg;
  ctx.fill();

  // Little surfboard strapped to roof
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, 28, 3, 44, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#06d6a0';
  roundRect(ctx, 32, 5, 36, 2, 1);
  ctx.fill();

  // Center vertical door seam
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, 44);
  ctx.lineTo(cx, 78);
  ctx.stroke();

  // Taillights
  roundRect(ctx, 20, 56, 14, 14, 3);
  ctx.fillStyle = '#ff1f3d';
  ctx.fill();
  roundRect(ctx, w - 34, 56, 14, 14, 3);
  ctx.fillStyle = '#ff1f3d';
  ctx.fill();

  drawPlate(ctx, cx, 60, 'SRF 86');
  drawChromeBumper(ctx, 14, 78, w - 28, 9);
}

function drawCarSedan(ctx, w, h) {
  const cx = w * 0.5;
  const baseY = h - 6;
  drawGroundShadow(ctx, cx, baseY + 1, 56, 9, 0.42);

  drawWheelBlock(ctx, 16, baseY - 22, 18, 22);
  drawWheelBlock(ctx, w - 34, baseY - 22, 18, 22);

  // Classic pearl-white / gold-trim sedan
  ctx.beginPath();
  ctx.moveTo(22, 34);
  ctx.lineTo(32, 12);
  ctx.lineTo(w - 32, 12);
  ctx.lineTo(w - 22, 34);
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, 12, 0, 34);
  rg.addColorStop(0, '#ffffff');
  rg.addColorStop(1, '#cfd6e4');
  ctx.fillStyle = rg;
  ctx.fill();

  // Rear window
  ctx.beginPath();
  ctx.moveTo(28, 33);
  ctx.lineTo(36, 16);
  ctx.lineTo(w - 36, 16);
  ctx.lineTo(w - 28, 33);
  ctx.closePath();
  const wg = ctx.createLinearGradient(0, 16, 0, 33);
  wg.addColorStop(0, '#72b4e8');
  wg.addColorStop(1, '#182438');
  ctx.fillStyle = wg;
  ctx.fill();

  // Body
  const bg = ctx.createLinearGradient(0, 32, 0, baseY - 8);
  bg.addColorStop(0, '#f8fafc');
  bg.addColorStop(0.5, '#d2d9e6');
  bg.addColorStop(1, '#7c879e');
  roundRect(ctx, 14, 32, w - 28, 36, 7);
  ctx.fillStyle = bg;
  ctx.fill();

  // Taillights
  for (const lx of [18, w - 38]) {
    roundRect(ctx, lx, 42, 20, 11, 2);
    ctx.fillStyle = '#e01e37';
    ctx.fill();
    ctx.fillStyle = '#ffa500';
    ctx.fillRect(lx + (lx < cx ? 13 : 1), 43, 6, 9);
  }
  drawPlate(ctx, cx, 43, 'LAX 84');
  drawChromeBumper(ctx, 12, 60, w - 24, 9);
}

// ============================================================================
// PLAYER CAR: 1986 Ferrari Testarossa-style Convertible ("OUT 86")
// ============================================================================

function drawPlayerCar(ctx, cx, cy, scale = 1, state = {}) {
  const {
    steer = 0,
    braking = false,
    drifting = false,
    driftDir = 0,
    pitch = 0,
    boosting = false,
    wheelPhase = 0,
    damageFlash = 0,
    speedRatio = 0,
    slipstream = 0,
    time = 0,
  } = state;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dramatic OutRun 2006 uphill/downhill tilt, body roll & powerslide yaw kickout
  const clampedSteer = Math.max(-1, Math.min(1, steer));
  const effectiveDriftDir = driftDir || Math.sign(clampedSteer) || 1;
  const driftYaw = drifting ? effectiveDriftDir * 0.14 : clampedSteer * 0.04;
  const bodyRoll = -clampedSteer * 0.048;
  const pitchOffset = Math.max(-1, Math.min(1, pitch)) * 10;
  const bodyOffsetX = clampedSteer * 5 + (drifting ? effectiveDriftDir * 6 : 0);

  // Ground contact shadow (stays flat on road plane)
  drawGroundShadow(ctx, bodyOffsetX * 0.25, -2, 110, 15, 0.56);

  // Wide rear tires (bottom of tires touch y = 0)
  const tireShift = clampedSteer * 2 + (drifting ? effectiveDriftDir * 5 : 0);
  const leftTireX = -91 + tireShift * 0.4;
  const rightTireX = 57 + tireShift * 0.4;

  // Crisp dark oval contact patches directly beneath left & right rear tires
  for (const tx of [leftTireX + 17, rightTireX + 17]) {
    ctx.save();
    ctx.translate(tx, -1);
    ctx.scale(1, 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(5, 8, 14, 0.78)';
    ctx.fill();
    ctx.restore();
  }

  const drawRearTire = (tx) => {
    const tw = 34;
    const th = 31;
    const ty = -th;
    const g = ctx.createLinearGradient(tx, ty, tx + tw, ty);
    g.addColorStop(0, '#0a0a0f');
    g.addColorStop(0.28, '#282834');
    g.addColorStop(0.72, '#282834');
    g.addColorStop(1, '#08080c');
    roundRect(ctx, tx, ty, tw, th, 6);
    ctx.fillStyle = g;
    ctx.fill();

    // Animated tread grooves
    ctx.save();
    roundRect(ctx, tx + 2, ty + 2, tw - 4, th - 4, 4);
    ctx.clip();
    const stride = 7;
    const offset = ((wheelPhase * 18) % stride + stride) % stride;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    for (let y = ty - stride + offset; y < ty + th + stride; y += stride) {
      ctx.fillRect(tx + 5, y, tw - 10, 2.5);
    }
    // Slight rim glint on outer sidewalls
    ctx.fillStyle = 'rgba(200, 210, 230, 0.16)';
    ctx.fillRect(tx + 2, ty + 4, 3, th - 8);
    ctx.fillRect(tx + tw - 5, ty + 4, 3, th - 8);
    ctx.restore();
  };

  drawRearTire(leftTireX);
  drawRearTire(rightTireX);

  // Apply dynamic suspension & powerslide yaw transform to chassis
  ctx.save();
  ctx.translate(bodyOffsetX, -14 + pitchOffset * 0.15);
  ctx.rotate(bodyRoll + driftYaw * 0.55);
  if (drifting) {
    // Subtle perspective shear reinforces 3D rear tail kickout
    ctx.transform(1, 0, driftYaw * 0.24, 1, 0, 0);
  }

  const deckLift = -pitchOffset * 0.35;

  // Lower rear diffuser
  ctx.beginPath();
  ctx.moveTo(-78, -2);
  ctx.lineTo(78, -2);
  ctx.lineTo(72, 12);
  ctx.lineTo(-72, 12);
  ctx.closePath();
  const diffG = ctx.createLinearGradient(0, -2, 0, 12);
  diffG.addColorStop(0, '#2a2d36');
  diffG.addColorStop(1, '#101218');
  ctx.fillStyle = diffG;
  ctx.fill();

  // Vertical diffuser strakes
  ctx.strokeStyle = '#3c414f';
  ctx.lineWidth = 2;
  for (const sx of [-42, -20, 0, 20, 42]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx * 0.94, 11);
    ctx.stroke();
  }

  // Dual twin chrome exhaust pipes
  for (const ex of [-58, -46, 46, 58]) {
    ctx.beginPath();
    ctx.arc(ex, 4, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#c9d1df';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex, 4, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = '#141418';
    ctx.fill();
  }

  // Boost twin blue-gold exhaust flames (flickering dynamically via state.time)
  if (boosting) {
    const tNow = time || 0;
    const exhaustPairs = [
      { ex: -52, phase: 0 },
      { ex: 52, phase: 1.7 },
    ];
    for (const { ex, phase } of exhaustPairs) {
      const flick = 0.84 + Math.sin(tNow * 56 + phase) * 0.18 + Math.cos(tNow * 89 + phase) * 0.1;
      const fl = 42 * flick;
      const fg = ctx.createRadialGradient(ex, 8, 2, ex, 12, fl);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.28, '#ffe066');
      fg.addColorStop(0.62, '#00e5ff');
      fg.addColorStop(1, 'rgba(0, 110, 255, 0)');
      ctx.beginPath();
      ctx.ellipse(ex, 10 + fl * 0.24, 13.5 * flick, fl * 0.58, 0, 0, Math.PI * 2);
      ctx.fillStyle = fg;
      ctx.fill();

      // Inner white-gold core jet
      ctx.beginPath();
      ctx.ellipse(ex, 9 + fl * 0.1, 6.2 * flick, fl * 0.28, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 252, 224, 0.9)';
      ctx.fill();
    }
  }

  // Iconic wide Testarossa lower rear body (gleaming Rosso Corsa Ferrari Red)
  ctx.beginPath();
  ctx.moveTo(-98, -2);
  ctx.lineTo(-96, -34 + deckLift * 0.25);
  ctx.quadraticCurveTo(-86, -48 + deckLift * 0.6, -68, -50 + deckLift * 0.7);
  ctx.lineTo(68, -50 + deckLift * 0.7);
  ctx.quadraticCurveTo(86, -48 + deckLift * 0.6, 96, -34 + deckLift * 0.25);
  ctx.lineTo(98, -2);
  ctx.quadraticCurveTo(80, 4, 0, 4);
  ctx.quadraticCurveTo(-80, 4, -98, -2);
  ctx.closePath();

  const bodyG = ctx.createLinearGradient(0, -52 + deckLift, 0, 4);
  bodyG.addColorStop(0, '#ff4d5a');
  bodyG.addColorStop(0.22, '#e6192e');
  bodyG.addColorStop(0.55, '#c40f24');
  bodyG.addColorStop(0.85, '#8a0818');
  bodyG.addColorStop(1, '#52030d');
  ctx.fillStyle = bodyG;
  ctx.fill();

  // Sky / sunset glossy curved metallic highlight ribbons across rear fenders
  ctx.save();
  ctx.clip();
  const refl = ctx.createLinearGradient(-95, -50 + deckLift * 0.6, 95, -32 + deckLift * 0.6);
  refl.addColorStop(0, 'rgba(180, 232, 255, 0.42)');
  refl.addColorStop(0.28, 'rgba(255, 255, 255, 0.68)');
  refl.addColorStop(0.52, 'rgba(195, 238, 255, 0.36)');
  refl.addColorStop(0.78, 'rgba(255, 248, 230, 0.56)');
  refl.addColorStop(1, 'rgba(165, 224, 255, 0.4)');
  ctx.beginPath();
  ctx.moveTo(-98, -36 + deckLift * 0.35);
  ctx.quadraticCurveTo(-48, -50 + deckLift * 0.72, 0, -46 + deckLift * 0.68);
  ctx.quadraticCurveTo(48, -50 + deckLift * 0.72, 98, -36 + deckLift * 0.35);
  ctx.lineTo(96, -29 + deckLift * 0.35);
  ctx.quadraticCurveTo(46, -42 + deckLift * 0.66, 0, -39 + deckLift * 0.62);
  ctx.quadraticCurveTo(-46, -42 + deckLift * 0.66, -96, -29 + deckLift * 0.35);
  ctx.closePath();
  ctx.fillStyle = refl;
  ctx.fill();

  // Sleek sky-blue lower haunch reflection ribbon
  ctx.beginPath();
  ctx.moveTo(-94, -12);
  ctx.quadraticCurveTo(-30, -6, 30, -9);
  ctx.quadraticCurveTo(68, -11, 95, -7);
  ctx.strokeStyle = 'rgba(205, 240, 255, 0.28)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Crisp upper shoulder specular arc
  ctx.beginPath();
  ctx.moveTo(-76, -47 + deckLift * 0.65);
  ctx.quadraticCurveTo(0, -51 + deckLift * 0.74, 76, -47 + deckLift * 0.65);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Side fender louver strakes (signature 1986 Testarossa silhouette)
  ctx.fillStyle = 'rgba(40, 2, 8, 0.62)';
  for (let i = 0; i < 4; i++) {
    const ly = -34 + i * 6.5;
    ctx.fillRect(-98, ly, 16, 2.6);
    ctx.fillRect(82, ly, 16, 2.6);
  }
  ctx.restore();

  // Crisp black recessed rear grille panel containing quad taillights
  const grilleY = -36 + deckLift * 0.35;
  roundRect(ctx, -84, grilleY, 168, 22, 4);
  ctx.fillStyle = '#141217';
  ctx.fill();
  ctx.strokeStyle = '#ff6b75';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glossy curved sky-blue/white highlight ribbon along smoked grille lip
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-80, grilleY + 1.5);
  ctx.quadraticCurveTo(0, grilleY - 1.2, 80, grilleY + 1.5);
  ctx.strokeStyle = 'rgba(215, 242, 255, 0.56)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // Horizontal louvered slats across rear grille
  ctx.strokeStyle = '#2d2833';
  ctx.lineWidth = 1.4;
  for (let ly = -32; ly <= -18; ly += 4.5) {
    ctx.beginPath();
    ctx.moveTo(-80, ly + deckLift * 0.35);
    ctx.lineTo(80, ly + deckLift * 0.35);
    ctx.stroke();
  }

  // Quad red / amber taillights with continuous ruby bloom
  const lampY = -31 + deckLift * 0.35;
  const lights = [
    { x: -78, w: 18, c: braking ? '#ff2942' : boosting ? '#f21b35' : '#d61327', core: '#ffd0d5', isAmber: false },
    { x: -57, w: 14, c: braking ? '#ff9d1c' : boosting ? '#f58b16' : '#e07a10', core: '#fff1b8', isAmber: true },
    { x: 43, w: 14, c: braking ? '#ff9d1c' : boosting ? '#f58b16' : '#e07a10', core: '#fff1b8', isAmber: true },
    { x: 60, w: 18, c: braking ? '#ff2942' : boosting ? '#f21b35' : '#d61327', core: '#ffd0d5', isAmber: false },
  ];
  const bloomRadius = braking ? 40 : boosting ? 30 : 22;
  const bloomCoreAlpha = braking ? 0.94 : boosting ? 0.62 : 0.36;
  const bloomMidAlpha = braking ? 0.4 : boosting ? 0.25 : 0.14;
  for (const l of lights) {
    const lcx = l.x + l.w / 2;
    const lcy = lampY + 6;
    const hg = ctx.createRadialGradient(lcx, lcy, 2, lcx, lcy, bloomRadius);
    if (l.isAmber && braking) {
      hg.addColorStop(0, `rgba(255, 165, 58, ${bloomCoreAlpha * 0.9})`);
      hg.addColorStop(0.5, `rgba(255, 65, 45, ${bloomMidAlpha})`);
      hg.addColorStop(1, 'rgba(255, 20, 30, 0)');
    } else {
      hg.addColorStop(0, `rgba(255, 52, 82, ${bloomCoreAlpha})`);
      hg.addColorStop(0.5, `rgba(255, 18, 48, ${bloomMidAlpha})`);
      hg.addColorStop(1, 'rgba(255, 0, 24, 0)');
    }
    ctx.beginPath();
    ctx.arc(lcx, lcy, bloomRadius, 0, Math.PI * 2);
    ctx.fillStyle = hg;
    ctx.fill();

    roundRect(ctx, l.x, lampY, l.w, 12, 2);
    ctx.fillStyle = l.c;
    ctx.fill();
    ctx.fillStyle = l.core;
    ctx.fillRect(l.x + 3, lampY + 2, l.w - 6, 3);
  }

  // License plate: OUT 86
  roundRect(ctx, -25, -34 + deckLift * 0.35, 50, 18, 3);
  ctx.fillStyle = '#fffdf7';
  ctx.fill();
  ctx.strokeStyle = '#1b263b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#102a5c';
  ctx.font = '900 10.5px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OUT 86', 0, -24.5 + deckLift * 0.35);

  // Subtle gold stallion emblem above rear grille
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -43 + deckLift * 0.55, 3, 0, Math.PI * 2);
  ctx.fill();

  // Smoked rear engine deck & convertible tonneau
  ctx.beginPath();
  ctx.moveTo(-66, -49 + deckLift * 0.7);
  ctx.lineTo(-50, -64 + deckLift * 0.9);
  ctx.lineTo(50, -64 + deckLift * 0.9);
  ctx.lineTo(66, -49 + deckLift * 0.7);
  ctx.closePath();
  const deckG = ctx.createLinearGradient(0, -64 + deckLift, 0, -49 + deckLift);
  deckG.addColorStop(0, '#3a060e');
  deckG.addColorStop(0.5, '#b80f24');
  deckG.addColorStop(1, '#ff5964');
  ctx.fillStyle = deckG;
  ctx.fill();

  // Smoked black engine louvers
  roundRect(ctx, -38, -60 + deckLift * 0.85, 76, 8, 2);
  ctx.fillStyle = '#191922';
  ctx.fill();

  // Tan leather bucket seats
  const seatY = -74 + deckLift * 0.95;
  for (const sx of [-36, 10]) {
    roundRect(ctx, sx, seatY, 26, 22, 6);
    const sg = ctx.createLinearGradient(sx, seatY, sx, seatY + 22);
    sg.addColorStop(0, '#e0a96d');
    sg.addColorStop(1, '#8c5828');
    ctx.fillStyle = sg;
    ctx.fill();
  }

  // Windshield glass arch
  ctx.beginPath();
  ctx.moveTo(-54, -64 + deckLift * 0.9);
  ctx.lineTo(-42, -88 + deckLift);
  ctx.lineTo(42, -88 + deckLift);
  ctx.lineTo(54, -64 + deckLift * 0.9);
  ctx.closePath();
  const windG = ctx.createLinearGradient(-40, -88 + deckLift, 40, -64 + deckLift);
  windG.addColorStop(0, 'rgba(130, 225, 255, 0.55)');
  windG.addColorStop(0.45, 'rgba(255, 255, 255, 0.35)');
  windG.addColorStop(1, 'rgba(40, 80, 130, 0.5)');
  ctx.fillStyle = windG;
  ctx.fill();
  ctx.strokeStyle = '#d9e3f0';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Glossy curved sky/sun reflection ribbon across windshield top edge
  ctx.beginPath();
  ctx.moveTo(-40, -85.5 + deckLift);
  ctx.quadraticCurveTo(0, -89.5 + deckLift, 40, -85.5 + deckLift);
  ctx.strokeStyle = 'rgba(232, 248, 255, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Driver (left seat) — racing jacket, dark hair
  const drvX = -23 + clampedSteer * 3;
  const drvY = -74 + deckLift;
  // Shoulders
  roundRect(ctx, drvX - 13, drvY + 6, 26, 14, 6);
  ctx.fillStyle = '#f8f9fa';
  ctx.fill();
  ctx.fillStyle = '#d90429';
  ctx.fillRect(drvX - 13, drvY + 11, 26, 4);
  // Head
  ctx.beginPath();
  ctx.arc(drvX, drvY - 2, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f0be96';
  ctx.fill();
  // Dark hair
  ctx.beginPath();
  ctx.arc(drvX, drvY - 4, 8.8, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fillStyle = '#241812';
  ctx.fill();

  // Blonde passenger (right seat) with multi-wave fluttering silk scarf!
  const paxX = 23 + clampedSteer * 2;
  const paxY = -74 + deckLift;
  const tNow = time || 0;
  const freq = 10 + speedRatio * 14;
  const amp = 3.5 + speedRatio * 6.5;
  const flutter1 = Math.sin(tNow * freq) * amp;
  const flutter2 = Math.sin(tNow * freq * 1.35 + 1.4) * (amp * 0.9);
  const scarfDir = -clampedSteer * 18 + (speedRatio > 0.1 ? 18 : 7);

  // Flowing blonde hair
  ctx.beginPath();
  ctx.moveTo(paxX - 7, paxY - 6);
  ctx.quadraticCurveTo(
    paxX + 10 + scarfDir * 0.35,
    paxY - 2 + flutter1 * 0.4,
    paxX + 18 + scarfDir * 0.55,
    paxY + 8 + flutter2 * 0.55
  );
  ctx.quadraticCurveTo(paxX + 4, paxY + 10, paxX - 8, paxY + 6);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();

  // Passenger head
  ctx.beginPath();
  ctx.arc(paxX, paxY - 2, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#f7cba7';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(paxX, paxY - 4, 8.4, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fillStyle = '#ffdf75';
  ctx.fill();

  // Multi-wave fluttering coral-pink scarf with highlight thread
  ctx.beginPath();
  ctx.moveTo(paxX - 2, paxY + 6);
  ctx.bezierCurveTo(
    paxX + 11 + scarfDir * 0.35,
    paxY + 3 - flutter1 * 0.85,
    paxX + 20 + scarfDir * 0.72,
    paxY + 9 + flutter2 * 0.95,
    paxX + 31 + scarfDir * 1.08,
    paxY + 6 - flutter1 * 0.45
  );
  ctx.strokeStyle = '#ff5d8f';
  ctx.lineWidth = 4.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 214, 228, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle cool-white slipstream sheen edge around upper windshield & shoulders
  if (slipstream > 0.2) {
    const sAlpha = Math.min(1, (slipstream - 0.2) / 0.8);
    ctx.save();
    ctx.strokeStyle = `rgba(220, 246, 255, ${0.42 * sAlpha})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-58, -60 + deckLift * 0.85);
    ctx.quadraticCurveTo(-48, -89 + deckLift, -36, -91 + deckLift);
    ctx.quadraticCurveTo(0, -95 + deckLift, 36, -91 + deckLift);
    ctx.quadraticCurveTo(48, -89 + deckLift, 58, -60 + deckLift * 0.85);
    ctx.stroke();

    // Inner bright rim filament
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * sAlpha})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-43, -89 + deckLift);
    ctx.quadraticCurveTo(0, -93 + deckLift, 43, -89 + deckLift);
    ctx.stroke();

    // Swept shoulder air-stream streaks
    ctx.strokeStyle = `rgba(200, 240, 255, ${0.32 * sAlpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-66, -48 + deckLift * 0.7);
    ctx.quadraticCurveTo(-84, -36 + deckLift * 0.5, -96, -18);
    ctx.moveTo(66, -48 + deckLift * 0.7);
    ctx.quadraticCurveTo(84, -36 + deckLift * 0.5, 96, -18);
    ctx.stroke();
    ctx.restore();
  }

  // Side mirrors (Testarossa "flying mirror")
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 52, -62 + deckLift * 0.9);
    ctx.lineTo(side * 66, -68 + deckLift * 0.9);
    ctx.strokeStyle = '#d90429';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    roundRect(ctx, side * 66 - 6, -73 + deckLift * 0.9, 12, 7, 2);
    ctx.fillStyle = '#ff3847';
    ctx.fill();
  }

  // Damage impact glow (no boxy rectangle!)
  if (damageFlash > 0.01) {
    ctx.save();
    const grad = ctx.createRadialGradient(0, -40 + deckLift, 16, 0, -40 + deckLift, 118);
    grad.addColorStop(0, `rgba(255, 240, 210, ${Math.min(0.45, damageFlash * 0.5)})`);
    grad.addColorStop(0.55, `rgba(255, 92, 62, ${Math.min(0.32, damageFlash * 0.35)})`);
    grad.addColorStop(1, 'rgba(255, 92, 62, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -40 + deckLift, 118, 64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// OVERHEAD HIGHWAY GANTRY & FORK SIGNPOST
// ============================================================================

function drawGantry(ctx, cx, cy, scale = 1, type = 'checkpoint', label = 'CHECKPOINT', sublabel = '') {
  const w = 560 * scale;
  const h = 260 * scale;
  const halfW = w * 0.5;
  const leftX = cx - halfW;
  const rightX = cx + halfW;
  const topY = cy - h;
  const postW = 20 * scale;
  const trussH = 44 * scale;

  ctx.save();

  // Ground contact shadows for both steel towers
  drawGroundShadow(ctx, leftX, cy, 34 * scale, 9 * scale, 0.35);
  drawGroundShadow(ctx, rightX, cy, 34 * scale, 9 * scale, 0.35);

  // Truss steel vertical towers
  const drawTower = (tx) => {
    const g = ctx.createLinearGradient(tx - postW / 2, 0, tx + postW / 2, 0);
    g.addColorStop(0, '#333b4d');
    g.addColorStop(0.5, '#cbd5e1');
    g.addColorStop(1, '#475569');
    ctx.fillStyle = g;
    ctx.fillRect(tx - postW / 2, topY, postW, h);

    // Cross-bracing X struts
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(1, 2.5 * scale);
    const segs = 7;
    const segH = h / segs;
    for (let i = 0; i < segs; i++) {
      const y0 = topY + i * segH;
      const y1 = y0 + segH;
      ctx.beginPath();
      ctx.moveTo(tx - postW / 2, y0);
      ctx.lineTo(tx + postW / 2, y1);
      ctx.moveTo(tx + postW / 2, y0);
      ctx.lineTo(tx - postW / 2, y1);
      ctx.stroke();
    }

    // Concrete base plinth
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(tx - postW * 0.78, cy - 16 * scale, postW * 1.56, 16 * scale);
  };

  drawTower(leftX);
  drawTower(rightX);

  // Horizontal overhead truss bridge
  const bridgeG = ctx.createLinearGradient(0, topY, 0, topY + trussH);
  bridgeG.addColorStop(0, '#e2e8f0');
  bridgeG.addColorStop(0.5, '#64748b');
  bridgeG.addColorStop(1, '#334155');
  ctx.fillStyle = bridgeG;
  ctx.fillRect(leftX - postW / 2, topY, w + postW, trussH);

  // Truss diagonal bars
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = Math.max(1, 2 * scale);
  const bayCount = 14;
  const bayW = w / bayCount;
  for (let i = 0; i < bayCount; i++) {
    const x0 = leftX + i * bayW;
    ctx.beginPath();
    ctx.moveTo(x0, topY);
    ctx.lineTo(x0 + bayW, topY + trussH);
    ctx.moveTo(x0 + bayW, topY);
    ctx.lineTo(x0, topY + trussH);
    ctx.stroke();
  }

  // Main retro banner centered on the gantry
  const banW = w * 0.72;
  const banH = 74 * scale;
  const banX = cx - banW / 2;
  const banY = topY + trussH * 0.14;

  // Color scheme per type
  let bgTop = '#ff4d6d';
  let bgBot = '#b5179e';
  let accent = '#ffe600';
  if (type === 'start') {
    bgTop = '#00b4d8';
    bgBot = '#023e8a';
    accent = '#ffea00';
  } else if (type === 'finish') {
    bgTop = '#ff9f1c';
    bgBot = '#d62828';
    accent = '#ffffff';
  } else if (type === 'fork') {
    bgTop = '#0a8754';
    bgBot = '#034732';
    accent = '#ffe600';
  }

  roundRect(ctx, banX, banY, banW, banH, 8 * scale);
  const banG = ctx.createLinearGradient(0, banY, 0, banY + banH);
  banG.addColorStop(0, bgTop);
  banG.addColorStop(1, bgBot);
  ctx.fillStyle = banG;
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(1.5, 4 * scale);
  ctx.stroke();

  // Checkered flags on start/finish banners
  if (type === 'start' || type === 'finish') {
    const drawChecker = (fx, fy) => {
      const sq = 8 * scale;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111827';
          ctx.fillRect(fx + c * sq, fy + r * sq, sq, sq);
        }
      }
    };
    drawChecker(banX + 14 * scale, banY + 17 * scale);
    drawChecker(banX + banW - 46 * scale, banY + 17 * scale);
  }

  // Glowing chevron arrows on fork banners
  if (type === 'fork') {
    ctx.fillStyle = '#ffe600';
    ctx.font = `900 ${Math.round(30 * scale)}px "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◄', banX + 36 * scale, banY + banH * 0.5);
    ctx.fillText('►', banX + banW - 36 * scale, banY + banH * 0.5);
  }

  // Main label & optional sublabel
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 6 * scale;
  ctx.fillStyle = accent;
  const mainSize = Math.round((sublabel ? 30 : 36) * scale);
  ctx.font = `italic 900 ${mainSize}px "Arial Black", sans-serif`;
  ctx.fillText(label || type.toUpperCase(), cx, banY + banH * (sublabel ? 0.38 : 0.52));

  if (sublabel) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(16 * scale)}px "Arial Black", sans-serif`;
    ctx.fillText(sublabel, cx, banY + banH * 0.74);
  }
  ctx.shadowBlur = 0;

  // Vintage top marquee bulbs
  const bulbCount = 12;
  for (let i = 0; i < bulbCount; i++) {
    const bx = banX + 16 * scale + ((banW - 32 * scale) * i) / (bulbCount - 1);
    ctx.beginPath();
    ctx.arc(bx, banY - 6 * scale, 3.8 * scale, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#fff6a1' : '#ff99c8';
    ctx.fill();
  }

  ctx.restore();
}

function drawSignpost(ctx, cx, cy, scale = 1, leftLabel = 'COAST', rightLabel = 'CANYON') {
  const postH = 190 * scale;
  const boardW = 360 * scale;
  const boardH = 66 * scale;
  const topY = cy - postH;

  ctx.save();
  drawGroundShadow(ctx, cx, cy, 26 * scale, 7 * scale, 0.32);

  // Center steel pole
  const pg = ctx.createLinearGradient(cx - 8 * scale, 0, cx + 8 * scale, 0);
  pg.addColorStop(0, '#334155');
  pg.addColorStop(0.5, '#cbd5e1');
  pg.addColorStop(1, '#475569');
  ctx.fillStyle = pg;
  ctx.fillRect(cx - 7 * scale, topY + boardH - 6 * scale, 14 * scale, postH - boardH + 6 * scale);

  // Left half (coastal green)
  const bx = cx - boardW / 2;
  roundRect(ctx, bx, topY, boardW / 2 - 2 * scale, boardH, 7 * scale);
  const lg = ctx.createLinearGradient(0, topY, 0, topY + boardH);
  lg.addColorStop(0, '#00916e');
  lg.addColorStop(1, '#005b46');
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, 3 * scale);
  ctx.stroke();

  // Right half (sunset coral)
  roundRect(ctx, cx + 2 * scale, topY, boardW / 2 - 2 * scale, boardH, 7 * scale);
  const rg = ctx.createLinearGradient(0, topY, 0, topY + boardH);
  rg.addColorStop(0, '#ff6b6b');
  rg.addColorStop(1, '#c92a2a');
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, 3 * scale);
  ctx.stroke();

  // Labels & directional arrows
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(18 * scale)}px "Arial Black", sans-serif`;
  ctx.fillText(`◄ ${leftLabel}`, bx + boardW * 0.25, topY + boardH * 0.52);
  ctx.fillText(`${rightLabel} ►`, cx + boardW * 0.25, topY + boardH * 0.52);

  ctx.restore();
}

// ============================================================================
// PUBLIC FACTORY
// ============================================================================

export function createSpriteLibrary() {
  const cache = new Map();

  const register = (key, w, h, anchorY, drawFn) => {
    cache.set(key, makeSprite(w, h, anchorY, drawFn));
  };

  // Trees / nature
  register(SPRITE_KEYS.PALM_TALL, 190, 260, 250, (c, w, h) => drawPalm(c, w, h, 1, true));
  register(SPRITE_KEYS.PALM_LEFT, 210, 240, 230, (c, w, h) => drawPalm(c, w, h, -1, false));
  register(SPRITE_KEYS.PALM_RIGHT, 210, 240, 230, (c, w, h) => drawPalm(c, w, h, 1, false));
  register(SPRITE_KEYS.BUSH_BEACH, 120, 80, 70, drawBeachBush);
  register(SPRITE_KEYS.CACTUS, 120, 180, 170, drawCactus);
  register(SPRITE_KEYS.REDWOOD, 140, 260, 250, drawRedwood);
  register(SPRITE_KEYS.MESA_ROCK, 166, 134, 124, drawMesaRock);
  register(SPRITE_KEYS.CYPRESS, 90, 230, 220, drawCypress);
  register(SPRITE_KEYS.PINE, 130, 210, 200, drawPine);
  register(SPRITE_KEYS.BOULDER, 120, 82, 72, drawBoulder);
  register(SPRITE_KEYS.BUSH_GREEN, 116, 80, 70, drawGreenBush);

  // Billboards / props
  register(SPRITE_KEYS.BILLBOARD_PACIFIC, 200, 176, 166, drawBillboardPacific);
  register(SPRITE_KEYS.BILLBOARD_DRIVEIN, 200, 176, 166, drawBillboardDriveIn);
  register(SPRITE_KEYS.BILLBOARD_TURBO, 200, 176, 166, drawBillboardTurbo);
  register(SPRITE_KEYS.BILLBOARD_RESORT, 200, 176, 166, drawBillboardResort);
  register(SPRITE_KEYS.BILLBOARD_BEACH, 200, 176, 166, drawBillboardBeach);
  register(SPRITE_KEYS.CHEVRON_LEFT, 76, 120, 112, (c, w, h) => drawChevron(c, w, h, 'left'));
  register(SPRITE_KEYS.CHEVRON_RIGHT, 76, 120, 112, (c, w, h) => drawChevron(c, w, h, 'right'));
  register(SPRITE_KEYS.LAMP_LEFT, 108, 220, 212, (c, w, h) => drawLamp(c, w, h, 1));
  register(SPRITE_KEYS.LAMP_RIGHT, 108, 220, 212, (c, w, h) => drawLamp(c, w, h, -1));
  register(SPRITE_KEYS.UMBRELLA_CORAL, 140, 140, 132, (c, w, h) =>
    drawUmbrella(c, w, h, '#ff5a5f', '#c92a42')
  );
  register(SPRITE_KEYS.UMBRELLA_TEAL, 140, 140, 132, (c, w, h) =>
    drawUmbrella(c, w, h, '#00b4d8', '#0077b6')
  );
  register(SPRITE_KEYS.COLUMN_ARCH, 96, 196, 188, drawColumnArch);
  register(SPRITE_KEYS.NEON_PALM_L, 190, 230, 222, (c, w, h) => drawNeonPalm(c, w, h, -1));
  register(SPRITE_KEYS.NEON_PALM_R, 190, 230, 222, (c, w, h) => drawNeonPalm(c, w, h, 1));
  register(SPRITE_KEYS.NEON_SIGN, 140, 170, 162, drawNeonSign);
  register(SPRITE_KEYS.MILEPOST, 40, 74, 68, drawMilepost);
  register(SPRITE_KEYS.SAILBOAT, 156, 190, 166, drawSailboat);
  register(SPRITE_KEYS.LIGHTHOUSE, 148, 250, 238, drawLighthouse);

  // Traffic cars
  register(SPRITE_KEYS.CAR_CONVERTIBLE, 136, 84, 78, drawCarConvertible);
  register(SPRITE_KEYS.CAR_PICKUP, 140, 96, 90, drawCarPickup);
  register(SPRITE_KEYS.CAR_COUPE, 136, 82, 76, drawCarCoupe);
  register(SPRITE_KEYS.CAR_VAN, 138, 98, 92, drawCarVan);
  register(SPRITE_KEYS.CAR_SEDAN, 136, 82, 76, drawCarSedan);

  return {
    get(key) {
      return cache.get(key) || null;
    },
    drawPlayerCar,
    drawGantry,
    drawSignpost,
  };
}
