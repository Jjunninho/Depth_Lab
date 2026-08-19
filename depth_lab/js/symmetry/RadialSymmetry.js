import { SymmetryBase } from './SymmetryBase.js';

/**
 * RadialSymmetry
 *
 * Gira os voxels em torno do centro do bounding box no plano XZ,
 * criando N cópias rotacionadas igualmente espaçadas.
 *
 * Ideal para: árvores, colunas, cogumelos, objetos com simetria rotacional.
 *
 * Parâmetros:
 *   steps {number} — quantas cópias rotacionadas (mínimo 2). Default: 8.
 */
export class RadialSymmetry extends SymmetryBase {

  get name()  { return 'radial'; }
  get label() { return 'Simetria Radial'; }
  get description() {
    return 'Rotaciona os voxels em torno do centro (plano XZ) criando N cópias.\n' +
           'Ideal para objetos com simetria rotacional: árvores, colunas, cogumelos.';
  }

  get defaultParams() {
    return {
      steps: 8,  // número de cópias rotacionadas
    };
  }

  _apply(voxels, { steps }) {
    // Garante pelo menos 2 passos — com 1 seria idêntico ao original
    const n = Math.max(2, Math.round(steps));

    const { minX, maxX, minZ, maxZ } = this._bounds(voxels);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    const angleStep = (Math.PI * 2) / n;
    const seen   = new Set();
    const result = [];

    for (const v of voxels) {
      const dx = v.x - cx;
      const dz = v.z - cz;
      const dist      = Math.sqrt(dx * dx + dz * dz);
      const baseAngle = Math.atan2(dz, dx);

      for (let s = 0; s < n; s++) {
        const angle = baseAngle + angleStep * s;
        const nx = Math.round(cx + Math.cos(angle) * dist);
        const nz = Math.round(cz + Math.sin(angle) * dist);
        const key = this._key(nx, v.y, nz);
        if (!seen.has(key)) {
          seen.add(key);
          result.push({ ...v, x: nx, z: nz });
        }
      }
    }

    return result;
  }
}
