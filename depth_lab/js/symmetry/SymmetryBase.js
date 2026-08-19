/**
 * SymmetryBase — Classe base para algoritmos de simetria voxel.
 *
 * Todo novo algoritmo de simetria deve estender esta classe e implementar:
 *   - get name()        → string identificadora única (ex: 'radial')
 *   - get label()       → nome legível (ex: 'Simetria Radial')
 *   - get description() → descrição curta para a UI
 *   - get defaultParams() → objeto com valores padrão dos parâmetros
 *   - _apply(voxels, params) → lógica do algoritmo, retorna novo array de voxels
 *
 * O método público apply() valida entrada e faz merge dos params com os defaults,
 * então você nunca precisa checar isso dentro de _apply().
 */
export class SymmetryBase {

  // ── Identidade ──────────────────────────────────────────────────────────────

  get name()        { throw new Error(`${this.constructor.name} deve implementar get name()`); }
  get label()       { throw new Error(`${this.constructor.name} deve implementar get label()`); }
  get description() { return ''; }

  // ── Parâmetros padrão (override na subclasse) ────────────────────────────────
  // Estrutura:  { chave: valorDefault, ... }
  // O método apply() faz merge: params passados sobrescrevem os defaults.
  get defaultParams() { return {}; }

  // ── API pública ──────────────────────────────────────────────────────────────

  /**
   * Aplica a simetria ao array de voxels.
   * @param {Array}  voxels  - Array de voxel objects { x, y, z, r, g, b, depth, ... }
   * @param {Object} params  - Parâmetros (serão merged com defaultParams)
   * @returns {Array}        - Novo array de voxels com simetria aplicada
   */
  apply(voxels, params = {}) {
    if (!Array.isArray(voxels) || voxels.length === 0) return voxels;
    const p = { ...this.defaultParams, ...params };
    return this._apply(voxels, p);
  }

  // ── Helpers compartilhados entre subclasses ──────────────────────────────────

  /**
   * Calcula o bounding box de um array de voxels.
   * @returns {{ minX, maxX, minY, maxY, minZ, maxZ }}
   */
  _bounds(voxels) {
    let minX=Infinity, maxX=-Infinity;
    let minY=Infinity, maxY=-Infinity;
    let minZ=Infinity, maxZ=-Infinity;
    for (const v of voxels) {
      if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
    }
    return { minX, maxX, minY, maxY, minZ, maxZ };
  }

  /**
   * Cria uma key de deduplicação para um voxel na posição (x, y, z).
   */
  _key(x, y, z) { return `${x},${y},${z}`; }

  // ── Método interno a implementar ─────────────────────────────────────────────

  /**
   * @abstract
   * Implementa a lógica de simetria. Chamado por apply() após validação.
   * @param {Array}  voxels  - Garantido não-vazio
   * @param {Object} params  - Merged com defaultParams, garantido completo
   * @returns {Array}
   */
  _apply(voxels, params) {
    throw new Error(`${this.constructor.name} deve implementar _apply(voxels, params)`);
  }
}
