import { SymmetryBase } from './SymmetryBase.js';

/**
 * CurvedRevolutionSymmetry
 *
 * Revolução de superfície ao longo de uma espinha CURVA detectada automaticamente.
 *
 * A ideia central:
 *   A imagem 2D é fatiada em N fatias finas perpendiculares ao eixo principal.
 *   Para cada fatia, calcula-se o centróide local — formando uma poligonal que
 *   aproxima a espinha curva do objeto (banana, cobra, peixe...).
 *
 *   A TANGENTE local da espinha em cada ponto é calculada a partir dos centróides
 *   vizinhos. Essa tangente define o eixo de revolução LOCAL daquela fatia —
 *   que NÃO é paralelo ao eixo global, mas inclinado pelo ângulo da curva.
 *
 *   Geometricamente: a relação entre o eixo mestre e o eixo local de cada fatia
 *   forma um triângulo retângulo — o cateto horizontal é a projeção no eixo
 *   mestre, o cateto vertical é o desvio lateral da espinha, e a hipotenusa é
 *   a tangente local. É essa tangente que usamos como eixo de revolução.
 *
 *   O resultado é um sólido de revolução curvo — muito mais fiel ao volume
 *   real do objeto do que a revolução em torno de um eixo reto.
 *
 * Diferença em relação à AdaptiveSymmetry:
 *   Adaptive: revolução sempre no plano XZ global (eixo Y vertical fixo)
 *   CurvedRevolution: revolução no plano PERPENDICULAR à tangente local da espinha
 *
 * Ideal para: banana, cobra, peixe, boomerang, foice, qualquer objeto curvo
 * que tenha simetria de revolução ao longo de seu comprimento.
 *
 * Parâmetros:
 *   slices        {number} — número de fatias ao longo da espinha. Default: 20
 *   stepsPerSlice {number} — cópias rotacionadas por fatia. Default: 8
 *   smoothPasses  {number} — suavizações da espinha (média móvel). Default: 4
 *   spineAxisBias {number} — bias X vs Y para detectar eixo principal. Default: 1.2
 *   useDepthWeight {bool}  — ponderar centróides pela profundidade. Default: false
 */
export class CurvedRevolutionSymmetry extends SymmetryBase {

  get name()  { return 'curved'; }
  get label() { return 'Revolução Curva'; }
  get description() {
    return 'Revolução ao longo de uma espinha curva detectada automaticamente.\n' +
           'Cada fatia gira em torno do seu próprio eixo LOCAL (tangente à curva),\n' +
           'formando um sólido de revolução curvo — não distorcido nas curvas.\n' +
           'Ideal para: banana, cobra, peixe, boomerang.';
  }

  get defaultParams() {
    return {
      slices:         20,   // fatias ao longo da espinha
      stepsPerSlice:   8,   // cópias rotacionadas por fatia
      smoothPasses:    4,   // suavizações dos centróides
      spineAxisBias:  1.2,  // bias para detecção do eixo principal
      useDepthWeight: false,
    };
  }

  _apply(voxels, { slices, stepsPerSlice, smoothPasses, spineAxisBias, useDepthWeight }) {
    if (slices <= 0 || stepsPerSlice <= 0) return voxels;

    // ── 1. Bounds ──────────────────────────────────────────────────────────────
    const { minX, maxX, minY, maxY, minZ, maxZ } = this._bounds(voxels);

    // ── 2. Detecção do eixo principal da espinha ───────────────────────────────
    // Z tem span artificial de profundidade — ignorado como espinha
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const spineAxis = spanX > spanY * spineAxisBias ? 'X' : 'Y';

    const totalSpan = spineAxis === 'X' ? spanX : spanY;
    const minSpine  = spineAxis === 'X' ? minX  : minY;
    const sliceSpan = totalSpan / slices || 1;

    // ── 3. Centróides locais por fatia ─────────────────────────────────────────
    // Cada centróide representa onde está o "centro" do objeto naquela fatia.
    // O trio (spineCoord, ca, cb) é um ponto 3D na espinha curva.
    const centroids = [];

    for (let s = 0; s < slices; s++) {
      const lo = minSpine + s * sliceSpan;
      const hi = lo + sliceSpan;

      let sa = 0, sb = 0, sc_ = 0, sw = 0;

      for (const v of voxels) {
        const spineCoord = spineAxis === 'X' ? v.x : v.y;
        if (spineCoord < lo || spineCoord >= hi) continue;

        const w = useDepthWeight ? (v.depth ?? 0.5) + 0.1 : 1;

        // 'a' e 'b' são os dois eixos perpendiculares à espinha
        if (spineAxis === 'X') { sa += v.y * w; sb += v.z * w; sc_ += v.x * w; }
        else                   { sa += v.x * w; sb += v.z * w; sc_ += v.y * w; }

        sw += w;
      }

      const defA  = spineAxis === 'X' ? (minY + maxY) / 2 : (minX + maxX) / 2;
      const defB  = (minZ + maxZ) / 2;
      const defSp = minSpine + (s + 0.5) * sliceSpan;

      centroids.push(sw > 0
        ? { sp: sc_ / sw, ca: sa / sw, cb: sb / sw }
        : { sp: defSp,    ca: defA,    cb: defB     }
      );
    }

    // ── 4. Suavização da espinha ───────────────────────────────────────────────
    let smoothed = centroids.map(c => ({ ...c }));

    for (let pass = 0; pass < Math.max(0, smoothPasses); pass++) {
      smoothed = smoothed.map((c, i) => {
        const prev = smoothed[Math.max(0, i - 1)];
        const next = smoothed[Math.min(slices - 1, i + 1)];
        return {
          sp: (prev.sp + c.sp + next.sp) / 3,
          ca: (prev.ca + c.ca + next.ca) / 3,
          cb: (prev.cb + c.cb + next.cb) / 3,
        };
      });
    }

    // ── 5. Tangentes locais (derivada discreta da espinha) ─────────────────────
    // A tangente em cada ponto é calculada pelos vizinhos (diferença central).
    // Normalizada → define a DIREÇÃO do eixo de revolução local.
    //
    // No espaço 3D (spineAxis, a, b):
    //   spineAxis = eixo principal (X ou Y do voxel)
    //   a         = eixo perpendicular 1 (Y ou X do voxel)
    //   b         = eixo Z do voxel (profundidade)
    //
    // A tangente tem componentes em todos os três eixos.
    const tangents = smoothed.map((c, i) => {
      const prev = smoothed[Math.max(0, i - 1)];
      const next = smoothed[Math.min(slices - 1, i + 1)];

      // Vetor tangente no espaço (spine, a, b)
      const tSp = next.sp - prev.sp;
      const tA  = next.ca - prev.ca;
      const tB  = next.cb - prev.cb;

      const len = Math.sqrt(tSp * tSp + tA * tA + tB * tB) || 1;
      return { tSp: tSp / len, tA: tA / len, tB: tB / len };
    });

    // ── 6. Base ortonormal local por fatia ────────────────────────────────────
    // Para cada fatia, construímos um sistema de coordenadas local:
    //   T = tangente (ao longo da espinha curva)
    //   U = vetor "up" — perpendicular a T no plano (spine, a)
    //   V = T × U    — segundo eixo perpendicular (completa a base ortonormal)
    //
    // A revolução acontece no plano (U, V) — perpendicular à tangente T.
    // Isso é o que garante que não haja distorção nas curvas.

    const bases = tangents.map(({ tSp, tA, tB }) => {
      // T no espaço 3D real (x, y, z):
      // Se spineAxis = 'X': spine=x, a=y, b=z  → T = (tSp, tA, tB)
      // Se spineAxis = 'Y': spine=y, a=x, b=z  → T = (tA, tSp, tB)
      let Tx, Ty, Tz;
      if (spineAxis === 'X') { Tx = tSp; Ty = tA; Tz = tB; }
      else                   { Tx = tA;  Ty = tSp; Tz = tB; }

      // Escolhe um vetor "up" global que não seja paralelo a T
      // Preferimos (0,1,0) mas se T for quase vertical usamos (1,0,0)
      let upX = 0, upY = 1, upZ = 0;
      if (Math.abs(Ty) > 0.9) { upX = 1; upY = 0; upZ = 0; }

      // U = up × T (normalizado)
      let Ux = upY * Tz - upZ * Ty;
      let Uy = upZ * Tx - upX * Tz;
      let Uz = upX * Ty - upY * Tx;
      const lu = Math.sqrt(Ux*Ux + Uy*Uy + Uz*Uz) || 1;
      Ux /= lu; Uy /= lu; Uz /= lu;

      // V = T × U
      const Vx = Ty * Uz - Tz * Uy;
      const Vy = Tz * Ux - Tx * Uz;
      const Vz = Tx * Uy - Ty * Ux;

      return { Tx, Ty, Tz, Ux, Uy, Uz, Vx, Vy, Vz };
    });

    // ── 7. Revolução local por fatia ──────────────────────────────────────────
    const angleStep = (Math.PI * 2) / stepsPerSlice;
    const seen   = new Set();
    const result = [];

    for (const v of voxels) {
      const spineVal = spineAxis === 'X' ? v.x : v.y;
      const sliceIdx = Math.min(slices - 1, Math.floor((spineVal - minSpine) / sliceSpan));

      const { ca, cb } = smoothed[sliceIdx];
      const { Ux, Uy, Uz, Vx, Vy, Vz } = bases[sliceIdx];

      // Coordenadas do voxel em relação ao centróide, no espaço (a, b)
      const pa = spineAxis === 'X' ? v.y : v.x;
      const pb = v.z;

      // Vetor do centróide ao voxel, no espaço local (U, V)
      // Projetamos o vetor (da, db) nos eixos U e V
      const da = pa - ca;
      const db = pb - cb;

      // Componentes do vetor no plano perpendicular local
      // U no espaço (a, b): se spineAxis='X' → Ua=Uy, Ub=Uz; se 'Y' → Ua=Ux, Ub=Uz
      const Ua = spineAxis === 'X' ? Uy : Ux;
      const Ub = spineAxis === 'X' ? Uz : Uz;
      const Va = spineAxis === 'X' ? Vy : Vx;
      const Vb = spineAxis === 'X' ? Vz : Vz;

      // Projeção nas direções U e V
      const compU = da * Ua + db * Ub;
      const compV = da * Va + db * Vb;

      const dist      = Math.sqrt(compU * compU + compV * compV);
      const baseAngle = Math.atan2(compV, compU);

      for (let s = 0; s < stepsPerSlice; s++) {
        const angle  = baseAngle + angleStep * s;
        const newU   = Math.cos(angle) * dist;
        const newV   = Math.sin(angle) * dist;

        // Reconstrói posição 3D: centróide + newU*U + newV*V
        // Centro 3D (cx, cy, cz) a partir do centróide (ca, cb) e spineCoord
        let cx, cy, cz;
        if (spineAxis === 'X') {
          cx = v.x;       // spine coord não muda (é a fatia)
          cy = ca + newU * Uy + newV * Vy;
          cz = cb + newU * Uz + newV * Vz;
        } else {
          cx = ca + newU * Ux + newV * Vx;
          cy = v.y;
          cz = cb + newU * Uz + newV * Vz;
        }

        const nx = Math.round(cx);
        const ny = Math.round(cy);
        const nz = Math.round(cz);

        const key = this._key(nx, ny, nz);
        if (!seen.has(key)) {
          seen.add(key);
          result.push({ ...v, x: nx, y: ny, z: nz });
        }
      }
    }

    return result;
  }
}
