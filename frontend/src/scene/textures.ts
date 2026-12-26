import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic pseudo-random helper for repeatable organic grain
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOakWoodTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const [cColor, ctx] = createCanvas(w, h);
  const [cBump, bCtx] = createCanvas(w, h);
  const [cRough, rCtx] = createCanvas(w, h);
  const rand = mulberry32(4021);

  // Rich varnished oak butcher-block planks
  const planks = 6;
  const plankH = h / planks;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const toneShift = (rand() - 0.5) * 18;
    const baseR = Math.round(118 + toneShift);
    const baseG = Math.round(78 + toneShift * 0.72);
    const baseB = Math.round(47 + toneShift * 0.45);

    ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    ctx.fillRect(0, y0, w, plankH);

    const roughBase = Math.round(132 + (rand() - 0.5) * 26);
    rCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
    rCtx.fillRect(0, y0, w, plankH);

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, y0, w, plankH);

    // Subtle organic wood grain fibers running horizontally along X
    for (let i = 0; i < 65; i++) {
      const gy = y0 + rand() * plankH;
      const amp = 1.5 + rand() * 3.8;
      const freq = 0.004 + rand() * 0.009;
      const phase = rand() * Math.PI * 2;
      const dark = rand() > 0.35;
      const alpha = 0.06 + rand() * 0.14;
      ctx.strokeStyle = dark ? `rgba(54,30,14,${alpha})` : `rgba(176,128,80,${alpha * 0.75})`;
      ctx.lineWidth = 0.8 + rand() * 2.1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = gy + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      bCtx.strokeStyle = dark ? `rgba(92,92,92,${alpha * 1.1})` : `rgba(156,156,156,${alpha})`;
      bCtx.lineWidth = 1.2;
      bCtx.stroke();

      rCtx.strokeStyle = dark ? `rgba(170,170,170,${alpha})` : `rgba(108,108,108,${alpha})`;
      rCtx.lineWidth = 1.4;
      rCtx.stroke();
    }

    // Subtle plank seam
    ctx.fillStyle = 'rgba(28,16,8,0.58)';
    ctx.fillRect(0, y0, w, 2);
    bCtx.fillStyle = 'rgb(40,40,40)';
    bCtx.fillRect(0, y0, w, 3);
    rCtx.fillStyle = 'rgb(210,210,210)';
    rCtx.fillRect(0, y0, w, 3);
  }

  // Faint institutional lab wear marks / light scratches
  for (let i = 0; i < 42; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 18 + rand() * 68;
    const ang = (rand() - 0.5) * 0.25;
    ctx.strokeStyle = `rgba(195,160,120,${0.04 + rand() * 0.05})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

export function createCastIronBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const rand = mulberry32(9917);
  for (let i = 0; i < size * size; i++) {
    const v = 100 + Math.floor(rand() * 75);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = mulberry32(7331);
  ctx.fillStyle = 'rgb(138,138,138)';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const shade = 112 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.6)`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLabWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [canvas, ctx] = createCanvas(w, h);
  const rand = mulberry32(1204);

  // Subtle dark institutional slate-charcoal upper wall so glowing string pops sharply
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1e2733');
  grad.addColorStop(0.55, '#25303f');
  grad.addColorStop(0.56, '#1a222d');
  grad.addColorStop(1, '#141b24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural panel seams
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= w; x += 256) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Faint plaster speckle
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const a = 0.015 + rand() * 0.025;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Clean horizontal dado molding line
  ctx.fillStyle = 'rgba(148,163,184,0.16)';
  ctx.fillRect(0, h * 0.555, w, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(0, h * 0.563, w, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLabFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = mulberry32(5510);
  ctx.fillStyle = '#181e26';
  ctx.fillRect(0, 0, size, size);

  const cells = 4;
  const cell = size / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const s = 22 + Math.floor(rand() * 10);
      ctx.fillStyle = `rgb(${s},${s + 4},${s + 10})`;
      ctx.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4);
    }
  }

  // Terrazzo mineral flecks
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const shade = 45 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgba(${shade},${shade + 6},${shade + 12},0.18)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBraidedThreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#e5dcc2';
  ctx.fillRect(0, 0, size, size);
  for (let i = -size; i < size * 2; i += 16) {
    ctx.strokeStyle = 'rgba(130,115,82,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,252,240,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(i + 8, 0);
    ctx.lineTo(i + size + 8, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPowerSupplyFaceplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [canvas, ctx] = createCanvas(w, h);

  // Dark anodized aluminum front panel
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2a3340');
  grad.addColorStop(1, '#1c232d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp inner perimeter silkscreen border
  ctx.strokeStyle = 'rgba(226,232,240,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // Top header strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(30, 30, w - 60, 72);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 34px "Outfit", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BATTERY ELIMINATOR', 56, 66);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('DC 2–12V · 2A', w - 56, 66);

  // Power label on left
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', 148, 165);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('ON', 148, 224);
  ctx.fillText('OFF', 148, 368);

  // LED label
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('INDICATOR', 268, 200);

  // Voltage selector dial markings centered at (515, 290)
  const cx = 515;
  const cy = 290;
  const rTick = 122;
  const voltages = [2, 4, 6, 8, 10, 12];
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('VOLTAGE SELECT (DC)', cx, 134);

  voltages.forEach((v, idx) => {
    const angle = (-215 + idx * 50) * (Math.PI / 180);
    const x1 = cx + Math.cos(angle) * (rTick - 16);
    const y1 = cy + Math.sin(angle) * (rTick - 16);
    const x2 = cx + Math.cos(angle) * rTick;
    const y2 = cy + Math.sin(angle) * rTick;
    ctx.strokeStyle = v >= 10 ? '#f59e0b' : '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const lx = cx + Math.cos(angle) * (rTick + 30);
    const ly = cy + Math.sin(angle) * (rTick + 30);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 26px "IBM Plex Mono", monospace';
    ctx.fillText(`${v}V`, lx, ly);
  });

  // Output terminals silkscreen on right
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DC OUTPUT', 835, 165);

  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 42px "IBM Plex Mono", monospace';
  ctx.fillText('+', 775, 240);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 42px "IBM Plex Mono", monospace';
  ctx.fillText('–', 895, 240);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText('RED (+)', 775, 425);
  ctx.fillText('BLK (–)', 895, 425);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMeterStickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 2048;
  const h = 256;
  const [canvas, ctx] = createCanvas(w, h);

  // Classic warm varnished boxwood laboratory meter stick
  const woodGrad = ctx.createLinearGradient(0, 0, 0, h);
  woodGrad.addColorStop(0, '#f0d8a8');
  woodGrad.addColorStop(0.5, '#e8cb94');
  woodGrad.addColorStop(1, '#d9b97e');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle wood fibers
  const rand = mulberry32(8832);
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(140,95,42,${0.05 + rand() * 0.06})`;
    ctx.lineWidth = 1 + rand() * 1.5;
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (rand() - 0.5) * 8);
    ctx.stroke();
  }

  // Slight inset margins for brass end-caps
  const padPx = 28;
  const usableW = w - padPx * 2;
  const totalCm = 150;

  // Draw crisp mm, 5mm, and cm graduation lines along TOP and BOTTOM edges
  for (let mm = 0; mm <= totalCm * 10; mm++) {
    const x = padPx + (mm / (totalCm * 10)) * usableW;
    const isCm = mm % 10 === 0;
    const is5cm = mm % 50 === 0;
    const is10cm = mm % 100 === 0;
    const is5mm = mm % 5 === 0;

    if (is10cm) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 66);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x, h - 54);
      ctx.stroke();

      // Major cm number
      const cm = mm / 10;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 46px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelX = cm === 0 ? x + 20 : cm === 150 ? x - 34 : x;
      ctx.fillText(String(cm), labelX, h * 0.52);
    } else if (is5cm) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 50);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x, h - 42);
      ctx.stroke();

      const cm = mm / 10;
      ctx.fillStyle = '#334155';
      ctx.font = '600 28px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cm), x, h * 0.52);
    } else if (isCm) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 38);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x, h - 28);
      ctx.stroke();
    } else if (is5mm) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 26);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(30,41,59,0.72)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 16);
      ctx.stroke();
    }
  }

  // Unit legend near left end
  ctx.fillStyle = '#7c2d12';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('cm', padPx + 58, h * 0.52);

  // Subtle brass end border trim
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawBrassPlaque(
  ctx: CanvasRenderingContext2D,
  text: string,
  subText: string
): void {
  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#c89e47');
  grad.addColorStop(0.5, '#e2bf6a');
  grad.addColorStop(1, '#9f7529');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#3b290a';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 168);

  ctx.fillStyle = '#1f1606';
  ctx.font = 'bold 64px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 76);

  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subText, 256, 138);
}

export function createBrassPlaqueTexture(
  text: string,
  subText: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 192);
  drawBrassPlaque(ctx, text, subText);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.userData.lastText = text;
  tex.userData.lastSubText = subText;
  return tex;
}

export function updateBrassPlaqueTexture(
  tex: THREE.Texture | null | undefined,
  text: string,
  subText: string
): void {
  if (!(tex instanceof THREE.CanvasTexture)) return;
  if (tex.userData.lastText === text && tex.userData.lastSubText === subText) return;
  const canvas = tex.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawBrassPlaque(ctx, text, subText);
  tex.userData.lastText = text;
  tex.userData.lastSubText = subText;
  tex.needsUpdate = true;
}

export function createAimBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1536;
  const h = 384;
  const [canvas, ctx] = createCanvas(w, h);
  const rand = mulberry32(31415);

  // Dark university laboratory slate-chalkboard surface
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#16242c');
  bg.addColorStop(0.5, '#121f26');
  bg.addColorStop(1, '#0e191f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle chalk dust texture for authentic realism
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const a = 0.015 + rand() * 0.03;
    ctx.fillStyle = `rgba(226,232,240,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Fine chalk inner border
  ctx.strokeStyle = 'rgba(251,191,36,0.34)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Header label
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MELDE\u2019S EXPERIMENT  \u00b7  AIM', w / 2, 74);

  // Subtle horizontal divider rule
  ctx.strokeStyle = 'rgba(251,191,36,0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 108);
  ctx.lineTo(w - 220, 108);
  ctx.stroke();

  // Aim statement
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 40px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'To determine the frequency of an electrically maintained tuning fork',
    w / 2,
    170
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'using transverse and longitudinal standing waves (1\u201310 loops).',
    w / 2,
    228
  );

  // Bottom formula reference strip
  ctx.fillStyle = 'rgba(15,23,42,0.52)';
  ctx.fillRect(160, 276, w - 320, 62);
  ctx.strokeStyle = 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(160, 276, w - 320, 62);

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillText(
    'Transverse:  f = (p / 2L) \u221a(T / \u03bc)       |       Longitudinal:  f = (p / L) \u221a(T / \u03bc)',
    w / 2,
    308
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createLabelSprite(
  text: string,
  options: {
    bg?: string;
    fg?: string;
    border?: string;
    fontSize?: number;
    scaleY?: number;
  } = {}
): THREE.Sprite {
  const bg = options.bg ?? 'rgba(15, 23, 42, 0.88)';
  const fg = options.fg ?? '#f8fafc';
  const border = options.border ?? 'rgba(248, 113, 113, 0.72)';
  const fontSize = options.fontSize ?? 34;

  const [canvas, ctx] = createCanvas(256, 84);
  ctx.clearRect(0, 0, 256, 84);

  const drawText = (label: string) => {
    ctx.clearRect(0, 0, 256, 84);
    ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
    const metrics = ctx.measureText(label);
    const pillW = Math.min(248, Math.max(78, metrics.width + 36));
    const pillH = 62;
    const x = (256 - pillW) / 2;
    const y = (84 - pillH) / 2;

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, pillW, pillH, 12);
    ctx.fill();

    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 44);
  };

  drawText(text);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  const scaleY = options.scaleY ?? 0.068;
  sprite.scale.set(scaleY * (256 / 84), scaleY, 1);
  sprite.renderOrder = 15;
  sprite.userData.updateLabel = (nextText: string, nextBorder?: string) => {
    if (sprite.userData.lastText === nextText && (!nextBorder || sprite.userData.lastBorder === nextBorder)) {
      return;
    }
    sprite.userData.lastText = nextText;
    if (nextBorder) sprite.userData.lastBorder = nextBorder;
    if (nextBorder) {
      ctx.clearRect(0, 0, 256, 84);
      ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
      const metrics = ctx.measureText(nextText);
      const pillW = Math.min(248, Math.max(78, metrics.width + 36));
      const pillH = 62;
      const x = (256 - pillW) / 2;
      const y = (84 - pillH) / 2;

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(x, y, pillW, pillH, 12);
      ctx.fill();

      ctx.strokeStyle = nextBorder;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nextText, 128, 44);
    } else {
      drawText(nextText);
    }
    texture.needsUpdate = true;
  };
  sprite.userData.lastText = text;
  sprite.userData.lastBorder = border;
  return sprite;
}
