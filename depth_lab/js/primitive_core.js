/**
 * primitive_core.js
 *
 * Pipeline principal do modo "Decomposição em Primitivas".
 * Orquestra detector → assembler → retorna voxels prontos pra rebuildMesh().
 *
 * Não importa nada de core.js — completamente independente.
 */

import { detectPrimitives, describePrimitives } from './primitive_detector.js';
import { assemblePrimitives, suggestScale }      from './primitive_assembler.js';
import { mkCanvas }                              from './utils.js';

// ── Preprocessamento mínimo (igual ao core.js mas sem deps de UI de depth) ──
function preprocForCSG(img, W, H) {
  const c = mkCanvas(W, H);
  c.c.drawImage(img, 0, 0, W, H);
  const id = c.c.getImageData(0, 0, W, H);

  // Remove fundo branco/claro simples (threshold fixo — usuário não precisa configurar)
  const out = new Uint8ClampedArray(id.data);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i], g = out[i+1], b = out[i+2];
    const lum = 0.299*r + 0.587*g + 0.114*b;
    if (lum > 230) out[i+3] = 0;  // apaga brancos/claros
  }

  return { data: out, width: W, height: H };
}

// ── API pública ──────────────────────────────────────────────────────────────

/**
 * Roda o pipeline CSG completo.
 *
 * @param {HTMLImageElement} img
 * @param {Object} opts  - { tolerance, minArea, scale, depthScale, maxPrimitives }
 * @returns {{ voxels, primitives, log }}
 */
export function runCSGPipeline(img, opts = {}) {
  const W = img.naturalWidth  || img.width;
  const H = img.naturalHeight || img.height;

  const {
    tolerance     = 35,
    minArea       = 30,
    scale         = suggestScale(W, H),
    depthScale    = 1.0,
    maxPrimitives = 16,
  } = opts;

  // 1. Preprocess
  const proc = preprocForCSG(img, W, H);

  // 2. Detecta primitivas
  const primitives = detectPrimitives(proc, tolerance, minArea);

  // 3. Monta voxels
  const voxels = assemblePrimitives(primitives, { W, H }, {
    scale, depthScale, maxPrimitives,
  });

  // 4. Log legível pra UI
  const log = primitives.length === 0
    ? '⚠️ Nenhuma primitiva detectada. Tente reduzir tolerância ou aumentar a imagem.'
    : `🔷 ${primitives.length} primitiva(s) detectada(s):\n${describePrimitives(primitives.slice(0, maxPrimitives))}`;

  return { voxels, primitives, log, proc };
}

/**
 * Renderiza um canvas de debug mostrando as regiões detectadas com cores distintas.
 * Útil pra visualizar o que o detector encontrou.
 *
 * @param {Array}  primitives
 * @param {number} W
 * @param {number} H
 * @returns {HTMLCanvasElement}
 */
export function debugCanvas(primitives, W, H) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0a0a14';
  ctx.fillRect(0, 0, W, H);

  const hues = [0, 200, 120, 300, 60, 180, 240, 30, 90, 150];

  primitives.forEach((prim, idx) => {
    const hue = hues[idx % hues.length];
    ctx.fillStyle = `hsla(${hue}, 80%, 60%, 0.55)`;
    for (const p of prim.pixels) {
      ctx.fillRect(p.x, p.y, 1, 1);
    }
    // Label da shape
    const bb = prim.bbox;
    ctx.fillStyle = `hsl(${hue}, 90%, 80%)`;
    ctx.font = `bold ${Math.max(8, Math.min(14, bb.w/3))}px monospace`;
    ctx.fillText(prim.shape, bb.minX, bb.minY + 10);
  });

  return canvas;
}
