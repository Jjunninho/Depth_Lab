/**
 * symmetry/index.js
 *
 * Ponto de entrada do módulo de simetria.
 * Importar daqui em vez dos arquivos individuais deixa o main.js estável
 * quando você adicionar novos algoritmos.
 *
 * Uso:
 *   import { symmetryRegistry, RadialSymmetry, AdaptiveSymmetry, CurvedRevolutionSymmetry } from './symmetry/index.js';
 *
 *   // Aplicar via registry (recomendado em main.js):
 *   const vx = symmetryRegistry.apply('curved', voxels, { slices: 20, stepsPerSlice: 8 });
 *
 *   // Ou instanciar diretamente (útil em testes / experimentos):
 *   const sym = new CurvedRevolutionSymmetry();
 *   console.log(sym.detectAxis(voxels));  // não disponível, mas pode inspecionar
 *   const vx = sym.apply(voxels, { slices: 20, stepsPerSlice: 8 });
 */

export { SymmetryBase }              from './SymmetryBase.js';
export { RadialSymmetry }            from './RadialSymmetry.js';
export { AdaptiveSymmetry }          from './AdaptiveSymmetry.js';
export { CurvedRevolutionSymmetry }  from './CurvedRevolutionSymmetry.js';

// ── Registry ────────────────────────────────────────────────────────────────
// Permite registrar e usar algoritmos pelo nome (string).
// Adicionar um novo algoritmo = uma linha aqui.

import { RadialSymmetry }            from './RadialSymmetry.js';
import { AdaptiveSymmetry }          from './AdaptiveSymmetry.js';
import { CurvedRevolutionSymmetry }  from './CurvedRevolutionSymmetry.js';

class SymmetryRegistry {
  constructor() {
    this._map = new Map();
  }

  /** Registra uma instância de SymmetryBase pelo seu name. */
  register(instance) {
    this._map.set(instance.name, instance);
    return this; // chainable
  }

  /** Retorna a instância pelo nome, ou null. */
  get(name) {
    return this._map.get(name) ?? null;
  }

  /** Lista todos os algoritmos registrados. */
  list() {
    return [...this._map.values()];
  }

  /**
   * Aplica um algoritmo pelo nome.
   * Se o algoritmo não existir, retorna os voxels sem modificação e avisa no console.
   */
  apply(name, voxels, params = {}) {
    const algo = this._map.get(name);
    if (!algo) {
      console.warn(`[SymmetryRegistry] algoritmo "${name}" não encontrado. Registrados: ${[...this._map.keys()].join(', ')}`);
      return voxels;
    }
    return algo.apply(voxels, params);
  }
}

// Instância singleton do registry, pré-populada
export const symmetryRegistry = new SymmetryRegistry()
  .register(new RadialSymmetry())
  .register(new AdaptiveSymmetry())
  .register(new CurvedRevolutionSymmetry());

// Para adicionar um novo algoritmo no futuro, basta:
//   1. Criar MySymmetry.js estendendo SymmetryBase
//   2. Importar e registrar aqui:
//      import { MySymmetry } from './MySymmetry.js';
//      export { MySymmetry } from './MySymmetry.js';
//      symmetryRegistry.register(new MySymmetry());
