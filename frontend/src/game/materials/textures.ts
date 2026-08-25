import * as THREE from 'three';

/**
 * Procedural canvas textures. No image files, no network requests, no
 * licensing questions — and they stay crisp at any resolution because they are
 * generated at the size we need.
 *
 * Every texture is created once and cached forever.
 */

type Painter = (ctx: CanvasRenderingContext2D, size: number) => void;

const cache = new Map<string, THREE.Texture>();

function createCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function makeTexture(key: string, size: number, paint: Painter): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(size);
  let texture: THREE.Texture;
  if (!canvas) {
    texture = new THREE.Texture();
  } else {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      try {
        paint(ctx, size);
      } catch {
        ctx.fillStyle = '#8a8a8a';
        ctx.fillRect(0, 0, size, size);
      }
    }
    texture = new THREE.CanvasTexture(canvas);
  }
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

function noise(ctx: CanvasRenderingContext2D, size: number, amount: number, alpha: number) {
  for (let i = 0; i < amount; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2 + 0.4;
    ctx.fillStyle = `rgba(0,0,0,${alpha * Math.random()})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Warm wooden planks running along the track. */
export const woodTexture = () =>
  makeTexture('wood', 512, (ctx, size) => {
    ctx.fillStyle = '#b9793f';
    ctx.fillRect(0, 0, size, size);
    const planks = 6;
    const h = size / planks;
    for (let i = 0; i < planks; i += 1) {
      const shade = 0.86 + ((i * 37) % 10) / 45;
      ctx.fillStyle = `rgb(${Math.min(255, 196 * shade)},${Math.min(255, 128 * shade)},${Math.min(255, 66 * shade)})`;
      ctx.fillRect(0, i * h + 2, size, h - 4);
      // grain
      ctx.strokeStyle = 'rgba(90,50,20,0.22)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 5; g += 1) {
        const y = i * h + 6 + Math.random() * (h - 12);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + 3, size * 0.6, y - 3, size, y);
        ctx.stroke();
      }
      // plank shadow
      ctx.fillStyle = 'rgba(60,30,10,0.35)';
      ctx.fillRect(0, i * h, size, 2);
    }
    noise(ctx, size, 320, 0.12);
  });

/** Lighter, narrower planks used for bridges. */
export const plankTexture = () =>
  makeTexture('plank', 512, (ctx, size) => {
    ctx.fillStyle = '#d9a05b';
    ctx.fillRect(0, 0, size, size);
    const planks = 10;
    const w = size / planks;
    for (let i = 0; i < planks; i += 1) {
      const shade = 0.88 + ((i * 53) % 12) / 50;
      ctx.fillStyle = `rgb(${Math.min(255, 222 * shade)},${Math.min(255, 163 * shade)},${Math.min(255, 92 * shade)})`;
      ctx.fillRect(i * w + 2, 0, w - 4, size);
      ctx.fillStyle = 'rgba(80,44,16,0.4)';
      ctx.fillRect(i * w, 0, 2.5, size);
      // bolts
      ctx.fillStyle = 'rgba(70,60,55,0.75)';
      ctx.beginPath();
      ctx.arc(i * w + w / 2, 22, 3.2, 0, Math.PI * 2);
      ctx.arc(i * w + w / 2, size - 22, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    noise(ctx, size, 260, 0.1);
  });

/** Blue industrial metal with a tread pattern. */
export const metalTexture = () =>
  makeTexture('metal', 512, (ctx, size) => {
    ctx.fillStyle = '#5a7189';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 3;
    const step = size / 8;
    for (let i = -8; i < 16; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(10,20,40,0.20)';
    for (let i = -8; i < 16; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * step + 6, 0);
      ctx.lineTo(i * step + size + 6, size);
      ctx.stroke();
    }
    // rivets around the border
    ctx.fillStyle = 'rgba(230,240,255,0.35)';
    for (let i = 0; i < 8; i += 1) {
      const p = (i + 0.5) * (size / 8);
      ctx.beginPath();
      ctx.arc(p, 12, 4, 0, Math.PI * 2);
      ctx.arc(p, size - 12, 4, 0, Math.PI * 2);
      ctx.arc(12, p, 4, 0, Math.PI * 2);
      ctx.arc(size - 12, p, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    noise(ctx, size, 200, 0.08);
  });

/** Sandy dirt used for start/landing pads. */
export const dirtTexture = () =>
  makeTexture('dirt', 512, (ctx, size) => {
    ctx.fillStyle = '#c99a5b';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = Math.random() * 5 + 1;
      const tint = Math.random();
      ctx.fillStyle =
        tint > 0.6
          ? 'rgba(160,116,64,0.4)'
          : tint > 0.3
            ? 'rgba(226,186,128,0.4)'
            : 'rgba(120,86,48,0.3)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // tyre tracks
    ctx.strokeStyle = 'rgba(110,78,42,0.3)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(size * 0.32, 0);
    ctx.lineTo(size * 0.36, size);
    ctx.moveTo(size * 0.64, 0);
    ctx.lineTo(size * 0.68, size);
    ctx.stroke();
  });

/** Black & white hazard chevrons for the finish gate. */
export const finishTexture = () =>
  makeTexture('finish', 256, (ctx, size) => {
    const cells = 8;
    const c = size / cells;
    for (let y = 0; y < cells; y += 1) {
      for (let x = 0; x < cells; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#161616';
        ctx.fillRect(x * c, y * c, c, c);
      }
    }
  });

/** Rubber tyre tread, used on the wheel sidewalls. */
export const treadTexture = () =>
  makeTexture('tread', 256, (ctx, size) => {
    ctx.fillStyle = '#232323';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#3a3a3a';
    const blocks = 10;
    const h = size / blocks;
    for (let i = 0; i < blocks; i += 1) {
      const offset = i % 2 === 0 ? 0 : size * 0.06;
      ctx.fillRect(offset, i * h + h * 0.18, size * 0.42, h * 0.62);
      ctx.fillRect(offset + size * 0.5, i * h + h * 0.18, size * 0.42, h * 0.62);
    }
    noise(ctx, size, 200, 0.2);
  });

/** Yellow/black striped speed pad. */
export const boostTexture = () =>
  makeTexture('boost', 256, (ctx, size) => {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#241a05';
    const stripe = size / 6;
    for (let i = -6; i < 12; i += 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(i * stripe, 0);
      ctx.lineTo(i * stripe + stripe * 0.5, 0);
      ctx.lineTo(i * stripe + stripe * 0.5 + size, size);
      ctx.lineTo(i * stripe + size, size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  });

export function disposeTextures(): void {
  for (const texture of cache.values()) texture.dispose();
  cache.clear();
}
