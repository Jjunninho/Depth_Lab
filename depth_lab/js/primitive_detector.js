/**
 * primitive_detector.js
 *
 * Etapa 1 do pipeline CSG-voxel:
 *   imagem → regiões por cor → forma geométrica (rect / triangle / circle / arc)
 *
 * Não toca em nada do core.js existente.
 */

// ── Flood-fill simples para segmentar regiões ────────────────────────────────
function floodFill(px, W, H, sx, sy, tolerance) {
  const idx  = (x, y) => (y * W + x) * 4;
  const seed = idx(sx, sy);
  const sr   = px[seed], sg = px[seed+1], sb = px[seed+2];

  const visited = new Uint8Array(W * H);
  const region  = [];
  const stack   = [sx + sy * W];

  while (stack.length) {
    const pos = stack.pop();
    const x   = pos % W;
    const y   = (pos / W) | 0;
    if (x < 0 || x >= W || y < 0 || y >= H) continue;
    if (visited[pos]) continue;
    visited[pos] = 1;

    const i  = pos * 4;
    if (px[i+3] < 20) continue;  // transparente

    const dr = px[i]   - sr;
    const dg = px[i+1] - sg;
    const db = px[i+2] - sb;
    if (Math.sqrt(dr*dr + dg*dg + db*db) > tolerance) continue;

    region.push({ x, y, r: px[i], g: px[i+1], b: px[i+2] });

    stack.push(pos + 1, pos - 1, pos + W, pos - W);
  }

  return region;
}

// ── Bounding box de uma região ───────────────────────────────────────────────
function bbox(region) {
  let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
  for (const p of region) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY,
           w: maxX - minX + 1, h: maxY - minY + 1,
           cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

// ── Classifica a forma pela distribuição dos pixels dentro do bbox ───────────
// Retorna: 'rect' | 'triangle' | 'circle' | 'arc' | 'blob'
function classifyShape(region, bb) {
  const area = region.length;
  const bboxArea = bb.w * bb.h;
  if (bboxArea === 0) return 'blob';

  const fill = area / bboxArea;   // quão "cheio" o bbox está

  // Detecta triangulo: fill ~0.5 + pixels concentrados no topo (ponto) ou base
  // Conta pixels por faixa vertical
  const rows = new Array(bb.h).fill(0);
  for (const p of region) rows[p.y - bb.minY]++;

  const topHalf    = rows.slice(0, (bb.h/2)|0).reduce((s,v)=>s+v, 0);
  const bottomHalf = rows.slice((bb.h/2)|0).reduce((s,v)=>s+v, 0);
  const maxRow     = Math.max(...rows);
  const minRow     = Math.min(...rows.filter(r=>r>0));
  const rowRatio   = maxRow / (minRow || 1);  // quanto varia a largura entre linhas

  // Triângulo: fill ~0.5, largura varia muito entre topo e base
  if (fill > 0.35 && fill < 0.72 && rowRatio > 3) {
    // Triângulo com ponta para cima: topo estreito, base larga
    if (rows[0] < rows[bb.h-1]) return 'triangle_up';
    // Triângulo com ponta para baixo (telhado em arco invertido)
    return 'triangle_down';
  }

  // Círculo / elipse: fill próximo a PI/4 (~0.785)
  if (fill > 0.65 && fill < 0.95) {
    const aspectRatio = bb.w / (bb.h || 1);
    if (aspectRatio > 0.6 && aspectRatio < 1.6) return 'circle';
  }

  // Retângulo: fill alto
  if (fill > 0.7) return 'rect';

  // Arc / meia-lua: fill baixo, pixels concentrados na borda
  if (fill < 0.35) return 'arc';

  return 'blob';
}

// ── Cor dominante de uma região (média) ─────────────────────────────────────
function dominantColor(region) {
  let r=0, g=0, b=0;
  for (const p of region) { r+=p.r; g+=p.g; b+=p.b; }
  const n = region.length || 1;
  return { r: Math.round(r/n), g: Math.round(g/n), b: Math.round(b/n) };
}

// ── API pública ──────────────────────────────────────────────────────────────

/**
 * Detecta primitivas numa imagem processada (proc = { data, width, height }).
 *
 * Retorna array de primitivas:
 * { shape, color, bbox, fillRatio, area, pixels }
 *
 * @param {Object} proc       - saída de preprocess() do core.js
 * @param {number} tolerance  - tolerância de cor para flood-fill (0–255). Default 30
 * @param {number} minArea    - área mínima de região em pixels. Default 20
 */
export function detectPrimitives(proc, tolerance = 30, minArea = 20) {
  const { data: px, width: W, height: H } = proc;
  const visited = new Uint8Array(W * H);
  const primitives = [];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const pos = y * W + x;
      if (visited[pos]) continue;
      if (px[pos * 4 + 3] < 20) { visited[pos] = 1; continue; }

      const region = floodFill(px, W, H, x, y, tolerance);

      // Marca todos os pixels da região como visitados
      for (const p of region) visited[p.y * W + p.x] = 1;

      if (region.length < minArea) continue;

      const bb    = bbox(region);
      const shape = classifyShape(region, bb);
      const color = dominantColor(region);
      const fillRatio = region.length / (bb.w * bb.h);

      primitives.push({ shape, color, bbox: bb, fillRatio, area: region.length, pixels: region });
    }
  }

  // Ordena por área (maior primeiro — costuma ser a primitiva base)
  primitives.sort((a, b) => b.area - a.area);

  return primitives;
}

/**
 * Retorna uma descrição legível das primitivas detectadas.
 * Útil pra debug e pra mostrar na UI.
 */
export function describePrimitives(primitives) {
  return primitives.map((p, i) => {
    const c = p.color;
    const hex = '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2,'0')).join('');
    return `${i+1}. ${p.shape.toUpperCase()} · ${p.bbox.w}×${p.bbox.h}px · cor ${hex} · fill ${(p.fillRatio*100).toFixed(0)}%`;
  }).join('\n');
}
