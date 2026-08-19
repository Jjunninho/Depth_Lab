// ═══════════════════════════════════════════════════════════════════════════
// PATCH — main.js
// Adicione estas linhas no main.js existente.
//
// 1. No topo, junto dos outros imports:
//    import { runCSGPipeline } from './primitive_core.js';
//
// 2. Na seção de estado global (junto de: let img = null, origW = 0, ...):
//    let appMode = 'depth';   // 'depth' | 'csg'
//    let csgTimer = null;
//
// 3. Adicione as funções abaixo no corpo do módulo (antes do DOMContentLoaded).
// ═══════════════════════════════════════════════════════════════════════════

// ── Alterna entre os dois modos ──────────────────────────────────────────────
window.setMode = function(mode) {
  appMode = mode;

  // Botões
  document.getElementById('modeDepth').classList.toggle('active', mode === 'depth');
  document.getElementById('modeCSG').classList.toggle('active',   mode === 'csg');

  // Painéis que só fazem sentido no modo depth
  const depthOnlyCards = [
    'paramsCard',           // ⚙️ Parâmetros do algoritmo
    // Adicione outros IDs de card aqui se quiser ocultar mais painéis
  ];
  depthOnlyCards.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = mode === 'depth' ? '' : 'none';
  });

  // Painel CSG
  document.getElementById('csgPanel').style.display = mode === 'csg' ? '' : 'none';

  // Roda o pipeline correto
  if (mode === 'csg') runCSG();
  else fullUpdate();
};

// ── Debounce dos controles CSG ───────────────────────────────────────────────
window.triggerCSG = function() {
  // Atualiza labels dos sliders
  document.getElementById('csgTolV').textContent     = document.getElementById('csgTol').value;
  document.getElementById('csgMinAreaV').textContent = document.getElementById('csgMinArea').value;
  document.getElementById('csgScaleV').textContent   = document.getElementById('csgScale').value;
  document.getElementById('csgDepthV').textContent   = parseFloat(document.getElementById('csgDepth').value).toFixed(1);
  document.getElementById('csgMaxPV').textContent    = document.getElementById('csgMaxP').value;

  if (csgTimer) clearTimeout(csgTimer);
  csgTimer = setTimeout(runCSG, 300);
};

// ── Pipeline CSG ─────────────────────────────────────────────────────────────
function runCSG() {
  if (!img) return;

  const opts = {
    tolerance:     parseInt(document.getElementById('csgTol').value),
    minArea:       parseInt(document.getElementById('csgMinArea').value),
    scale:         parseInt(document.getElementById('csgScale').value),
    depthScale:    parseFloat(document.getElementById('csgDepth').value),
    maxPrimitives: parseInt(document.getElementById('csgMaxP').value),
  };

  setSt('🔷 Detectando primitivas…', '');

  // Roda num microtask pra não travar a UI
  setTimeout(() => {
    try {
      const { voxels, log, proc } = runCSGPipeline(img, opts);

      // Log na UI
      document.getElementById('csgLog').textContent = log;

      // Preview original (usa o proc do CSG)
      renderPreviewOrig(proc);

      // Limpa preview de heightmap (não faz sentido no modo CSG)
      const cvH = document.getElementById('cvH');
      const ctxH = cvH.getContext('2d');
      ctxH.fillStyle = '#0a0a14';
      ctxH.fillRect(0, 0, cvH.width, cvH.height);
      ctxH.fillStyle = 'rgba(108,99,255,0.25)';
      ctxH.font = '13px monospace';
      ctxH.fillText('modo primitivas', 8, cvH.height/2);

      // Stats
      const isOver = voxels.length > MAX_BLOCKS;
      document.getElementById('statB').innerHTML =
        `<span class="n">${voxels.length.toLocaleString()}</span><span class="l">blocos</span>`;
      document.getElementById('statB').className = 'stat' + (isOver ? ' over' : '');

      const estB = voxels.length * 88 + 200;
      document.getElementById('statSz').textContent =
        estB > 1048576 ? `${(estB/1048576).toFixed(1)}M` : `${(estB/1024).toFixed(0)}K`;

      if (isOver) {
        setSt(`🚫 ${voxels.length.toLocaleString()} blocos — máx ${MAX_BLOCKS.toLocaleString()}`, 'err');
        document.getElementById('expBtn').disabled = true;
        rebuildMesh(voxels.slice(0, MAX_BLOCKS),
          parseFloat(document.getElementById('blkSz').value) || 1,
          document.getElementById('voxShape').value);
        cachedVoxels = [];
        return;
      }

      rebuildMesh(voxels,
        parseFloat(document.getElementById('blkSz').value) || 1,
        document.getElementById('voxShape').value);

      cachedVoxels = voxels;
      document.getElementById('expBtn').disabled = voxels.length === 0;
      setSt(`✅ ${voxels.length.toLocaleString()} voxels · ${document.getElementById('statSz').textContent}B`, 'ok');

    } catch (err) {
      console.error('[CSG]', err);
      setSt('❌ Erro no pipeline CSG: ' + err.message, 'err');
    }
  }, 0);
}

// ═══════════════════════════════════════════════════════════════════════════
// ATENÇÃO: no listener do imgInput (dentro do DOMContentLoaded),
// a linha:
//   fullUpdate();
// deve ser substituída por:
//   if (appMode === 'csg') runCSG(); else fullUpdate();
// ═══════════════════════════════════════════════════════════════════════════
