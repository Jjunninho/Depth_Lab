import { SymmetryBase } from './SymmetryBase.js';

/**
 * AdaptiveSymmetry
 *
 * Aplica simetria de revolução local ao longo de uma "espinha" detectada
 * automaticamente no eixo de maior span (X ou Y).
 *
 * Em cada segmento da espinha o centróide local é calculado — opcionalmente
 * pesado pela profundidade do voxel — e os voxels daquele segmento são
 * rotacionados em torno desse centróide.
 *
 * O centróide é suavizado por N passagens de média móvel para evitar
 * espinhas "serrilhadas".
 *
 * Ideal para: bananas, cobras, peixes (espinha X) e árvores, colunas,
 * personagens (espinha Y).
 *
 * Parâmetros:
 *   segs         {number}  — número de segmentos da espinha. Default: 12
 *   stepsPerSeg  {number}  — cópias por segmento (revolução local). Default: 8
 *   smoothPasses {number}  — passagens de suavização da espinha. Default: 3
 *   useDepthWeight {bool}  — peso dos centróides por profundidade. Default: false
 *   spineAxisBias  {number}— quanto X precisa ser maior que Y para vencer (1.2 = 20%). Default: 1.2
 */
export class AdaptiveSymmetry extends SymmetryBase {

  get name()  { return 'adaptive'; }
  get label() { return 'Simetria Adaptativa'; }
  get description() {
    return 'Simetria de revolução local ao longo de uma espinha detectada automaticamente.\n' +
           'Detecta o eixo principal (X ou Y) e aplica revolução segmentada com centróides suavizados.\n' +
           'Ideal para: bananas, cobras (espinha X) e árvores, colunas (espinha Y).';
  }

  get defaultParams() {
    return {
      segs:           12,   // segmentos da espinha
      stepsPerSeg:     8,   // cópias rotacionadas por segmento
      smoothPasses:    3,   // passagens de suavização dos centróides
      useDepthWeight: false, // ponderar centróides pela profundidade do voxel
      spineAxisBias:  1.2,  // X precisa ser N× maior que Y para ser eixo principal
    };
  }

  _apply(voxels, { segs, stepsPerSeg, smoothPasses, useDepthWeight, spineAxisBias }) {
    if (segs <= 0 || stepsPerSeg <= 0) return voxels;

    // ── 1. Bounds ──────────────────────────────────────────────────────────────
    const { minX, maxX, minY, maxY, minZ, maxZ } = this._bounds(voxels);

    // ── 2. Detecção automática do eixo da espinha ──────────────────────────────
    // Z tem span artificial de profundidade — ignorado como candidato a espinha.
    const spanX = maxX - minX;
    const spanY = maxY - minY;

    // Objeto mais largo que alto → espinha em X (banana, cobra, peixe)
    // Objeto mais alto que largo → espinha em Y (árvore, coluna, personagem)
    const spineAxis = spanX > spanY * spineAxisBias ? 'X' : 'Y';

    const totalSpan = spineAxis === 'X' ? spanX : spanY;
    const minSpine  = spineAxis === 'X' ? minX  : minY;
    const segSpan   = totalSpan / segs || 1;

    // ── 3. Centróides locais por segmento ──────────────────────────────────────
    const centroids = [];

    for (let s = 0; s < segs; s++) {
      const lo = minSpine + s * segSpan;
      const hi = lo + segSpan;

      let sa = 0, sb = 0, sw = 0;

      for (const v of voxels) {
        const spineCoord = spineAxis === 'X' ? v.x : v.y;
        if (spineCoord < lo || spineCoord >= hi) continue;

        // Peso: profundidade se ativado, senão uniforme
        const w = useDepthWeight ? (v.depth ?? 0.5) + 0.1 : 1;

        if (spineAxis === 'X') { sa += v.y * w; sb += v.z * w; }
        else                   { sa += v.x * w; sb += v.z * w; }

        sw += w;
      }

      // Fallback: centro do bounding box se o segmento estiver vazio
      const defA = spineAxis === 'X' ? (minY + maxY) / 2 : (minX + maxX) / 2;
      const defB = (minZ + maxZ) / 2;
      centroids.push(sw > 0 ? { ca: sa / sw, cb: sb / sw } : { ca: defA, cb: defB });
    }

    // ── 4. Suavização da espinha (média móvel) ─────────────────────────────────
    let smoothed = centroids.map(c => ({ ...c }));

    for (let pass = 0; pass < Math.max(0, smoothPasses); pass++) {
      smoothed = smoothed.map((c, i) => {
        const prev = smoothed[Math.max(0, i - 1)];
        const next = smoothed[Math.min(segs - 1, i + 1)];
        return {
          ca: (prev.ca + c.ca + next.ca) / 3,
          cb: (prev.cb + c.cb + next.cb) / 3,
        };
      });
    }

    // ── 5. Revolução local por segmento ───────────────────────────────────────
    const angleStep = (Math.PI * 2) / stepsPerSeg;
    const seen   = new Set();
    const result = [];

    for (const v of voxels) {
      const spineVal = spineAxis === 'X' ? v.x : v.y;
      const segIdx   = Math.min(segs - 1, Math.floor((spineVal - minSpine) / segSpan));
      const { ca, cb } = smoothed[segIdx];

      // Coordenadas perpendiculares ao eixo da espinha
      const pa = spineAxis === 'X' ? v.y : v.x;
      const pb = v.z;

      const da   = pa - ca;
      const db   = pb - cb;
      const dist = Math.sqrt(da * da + db * db);
      const baseAngle = Math.atan2(db, da);

      for (let s = 0; s < stepsPerSeg; s++) {
        const angle = baseAngle + angleStep * s;
        const na = Math.round(ca + Math.cos(angle) * dist);
        const nb = Math.round(cb + Math.sin(angle) * dist);

        let nx, ny, nz;
        if (spineAxis === 'X') { nx = v.x; ny = na; nz = nb; }
        else                   { nx = na;  ny = v.y; nz = nb; }

        const key = this._key(nx, ny, nz);
        if (!seen.has(key)) {
          seen.add(key);
          result.push({ ...v, x: nx, y: ny, z: nz });
        }
      }
    }

    return result;
  }

  // ── Método utilitário: inspeciona qual eixo seria escolhido para um set de voxels ──
  // Útil para debug — ex: console.log(sym.detectAxis(voxels))
  detectAxis(voxels, bias = 1.2) {
    const { minX, maxX, minY, maxY } = this._bounds(voxels);
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    return {
      spineAxis:  spanX > spanY * bias ? 'X' : 'Y',
      spanX, spanY, ratio: spanX / (spanY || 1),
    };
  }
}
