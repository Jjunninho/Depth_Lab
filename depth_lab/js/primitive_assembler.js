/**
 * primitive_assembler.js
 *
 * Etapa 2 do pipeline CSG-voxel:
 *   primitivas 2D → voxels 3D
 *
 * Cada shape 2D vira uma primitiva 3D conhecida:
 *   rect         → cubo (box)
 *   triangle_up  → pirâmide (base em baixo, ponta em cima)
 *   triangle_down→ pirâmide invertida (raro, mas tratamos)
 *   circle       → esfera ou cilindro
 *   arc          → torus / arco
 *   blob         → caixa aproximada (fallback)
 *
 * A posição Y final é calculada a partir da posição vertical na imagem
 * (objetos mais baixo na imagem = mais perto do chão = Y menor).
 *
 * O depth (profundidade Z) é estimado pelo tamanho horizontal da primitiva —
 * objetos mais largos tendem a ser mais profundos.
 */

// ── Helpers ──────────────────────────────────────────────────────────────────

function toHexColor(r, g, b) {
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2,'0')).join('');
}

function pushVoxel(vx, x, y, z, r, g, b) {
  vx.push({ x, y, z, r, g, b,
    oR: r, oG: g, oB: b, depth: 0.5 });
}

// ── Geradores de sólidos primitivos ─────────────────────────────────────────

/**
 * Caixa sólida de (x0,y0,z0) até (x1,y1,z1).
 */
function solidBox(vx, x0, y0, z0, x1, y1, z1, r, g, b) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        pushVoxel(vx, x, y, z, r, g, b);
}

/**
 * Pirâmide de base quadrada.
 * base = (bx, bz) com lado 'side', altura 'h', base em y=baseY crescendo para cima.
 */
function solidPyramid(vx, bx, bz, side, h, baseY, r, g, b) {
  for (let layer = 0; layer < h; layer++) {
    const shrink = Math.floor((layer / h) * (side / 2));
    const x0 = bx + shrink;
    const x1 = bx + side - 1 - shrink;
    const z0 = bz + shrink;
    const z1 = bz + side - 1 - shrink;
    const y  = baseY + layer;
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++)
        pushVoxel(vx, x, y, z, r, g, b);
  }
}

/**
 * Cilindro / esfera aproximada por voxels.
 * cx, cy, cz = centro. rx, ry, rz = raios nos 3 eixos.
 */
function solidEllipsoid(vx, cx, cy, cz, rx, ry, rz, r, g, b) {
  for (let x = Math.ceil(cx-rx); x <= Math.floor(cx+rx); x++)
    for (let y = Math.ceil(cy-ry); y <= Math.floor(cy+ry); y++)
      for (let z = Math.ceil(cz-rz); z <= Math.floor(cz+rz); z++) {
        const dx = (x-cx)/rx, dy = (y-cy)/ry, dz = (z-cz)/rz;
        if (dx*dx + dy*dy + dz*dz <= 1)
          pushVoxel(vx, x, y, z, r, g, b);
      }
}

/**
 * Arco / torus aproximado (tubo curvado no plano XZ).
 */
function solidArc(vx, cx, cy, cz, majorR, minorR, r, g, b) {
  const steps = Math.ceil(Math.PI * majorR * 2);
  for (let s = 0; s <= steps; s++) {
    const angle = (s / steps) * Math.PI;  // meia-volta (arco superior)
    const tx = Math.round(cx + Math.cos(angle) * majorR);
    const tz = Math.round(cz + Math.sin(angle) * majorR);
    // tubo ao redor do ponto do arco
    for (let dx = -minorR; dx <= minorR; dx++)
      for (let dy = -minorR; dy <= minorR; dy++)
        for (let dz = -minorR; dz <= minorR; dz++)
          if (dx*dx + dy*dy + dz*dz <= minorR*minorR)
            pushVoxel(vx, tx+dx, cy+dy, tz+dz, r, g, b);
  }
}

// ── Mapeamento shape 2D → sólido 3D ─────────────────────────────────────────

/**
 * Converte uma única primitiva 2D em voxels 3D.
 *
 * @param {Object} prim       - primitiva do detectPrimitives()
 * @param {Object} imageSize  - { W, H } da imagem processada
 * @param {number} scale      - pixels por voxel (default 1)
 * @param {number} depthScale - multiplica a profundidade estimada
 */
function primitiveToVoxels(prim, imageSize, scale = 1, depthScale = 1) {
  const vx  = [];
  const bb  = prim.bbox;
  const { r, g, b } = prim.color;

  // Coordenadas voxel (escala reduzida)
  const x0 = Math.round(bb.minX / scale);
  const x1 = Math.round(bb.maxX / scale);
  // Y invertido: topo da imagem = Y alto na cena 3D
  const y0 = Math.round((imageSize.H - bb.maxY - 1) / scale);
  const y1 = Math.round((imageSize.H - bb.minY - 1) / scale);
  const cx = (x0 + x1) >> 1;
  const cy = (y0 + y1) >> 1;
  const cz = 0;  // todas as primitivas começam no Z=0

  const wV = Math.max(1, x1 - x0);   // largura em voxels
  const hV = Math.max(1, y1 - y0);   // altura em voxels
  // Profundidade estimada: aprox. metade da maior dimensão horizontal
  const depthEst = Math.max(1, Math.round((wV * 0.5) * depthScale));

  switch (prim.shape) {

    case 'rect':
    case 'blob':
      solidBox(vx, x0, y0, cz, x1, y1, cz + depthEst, r, g, b);
      break;

    case 'triangle_up':
      // Pirâmide: base em y0, ponta em y0+hV
      solidPyramid(vx, x0, cz, wV, hV, y0, r, g, b);
      break;

    case 'triangle_down':
      // Pirâmide invertida: inverte a ordem das camadas
      solidPyramid(vx, x0, cz, wV, hV, y0, r, g, b);
      break;

    case 'circle':
      // Esfera ou cilindro dependendo do aspect ratio
      {
        const aspect = bb.w / (bb.h || 1);
        if (aspect > 1.4) {
          // Mais largo que alto → cilindro deitado (eixo X)
          for (let x = x0; x <= x1; x++) {
            const rY = hV / 2, rZ = depthEst / 2;
            solidEllipsoid(vx, x, cy, cz + rZ, 0.4, rY, rZ, r, g, b);
          }
        } else {
          solidEllipsoid(vx, cx, cy, cz + depthEst/2, wV/2, hV/2, depthEst/2, r, g, b);
        }
      }
      break;

    case 'arc':
      {
        const majorR = Math.round(wV / 2);
        const minorR = Math.max(1, Math.round(hV / 4));
        solidArc(vx, cx, cy, cz, majorR, minorR, r, g, b);
      }
      break;

    default:
      solidBox(vx, x0, y0, cz, x1, y1, cz + depthEst, r, g, b);
  }

  return vx;
}

// ── API pública ──────────────────────────────────────────────────────────────

/**
 * Monta o array de voxels a partir de todas as primitivas detectadas.
 *
 * @param {Array}  primitives - saída de detectPrimitives()
 * @param {Object} imageSize  - { W, H }
 * @param {Object} opts       - { scale, depthScale, maxPrimitives }
 * @returns {Array} voxels    - mesma estrutura usada pelo rebuildMesh()
 */
export function assemblePrimitives(primitives, imageSize, opts = {}) {
  const {
    scale          = 4,    // 1 voxel = N pixels — controla resolução
    depthScale     = 1.0,
    maxPrimitives  = 20,   // ignora ruído (regiões minúsculas)
  } = opts;

  const allVoxels = [];
  const seen      = new Set();

  const top = primitives.slice(0, maxPrimitives);

  for (const prim of top) {
    const pvx = primitiveToVoxels(prim, imageSize, scale, depthScale);
    for (const v of pvx) {
      const key = `${v.x},${v.y},${v.z}`;
      if (!seen.has(key)) {
        seen.add(key);
        allVoxels.push(v);
      }
    }
  }

  return allVoxels;
}

/**
 * Retorna a escala automática sugerida baseada no tamanho da imagem.
 * Tenta manter o resultado em torno de 2000–4000 voxels.
 */
export function suggestScale(W, H) {
  const area = W * H;
  if (area < 1000)   return 1;
  if (area < 5000)   return 2;
  if (area < 20000)  return 4;
  if (area < 80000)  return 8;
  return 12;
}
