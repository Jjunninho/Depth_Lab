import { ALGOS } from './constants.js';
import { mkCanvas, setSt } from './utils.js';
import { getColorAt } from './colormaps.js';

//
export function preprocess(img, origW, origH, detBG) {
  if(!img) return null;
  const W=parseInt(document.getElementById('resW').value)||origW;
  const H=parseInt(document.getElementById('resH').value)||origH;
  const mode=document.getElementById('bgMode').value;
  const th=parseInt(document.getElementById('bgTh').value);
  const c=mkCanvas(W,H); c.c.drawImage(img,0,0,W,H);
  const d=c.c.getImageData(0,0,W,H);
  const out=new Uint8ClampedArray(d.data);
  for(let i=0;i<out.length;i+=4){
    const r=out[i],g=out[i+1],b=out[i+2]; let bg=false;
    if(mode==='auto'&&detBG){const dr=r-detBG.r,dg=g-detBG.g,db=b-detBG.b;bg=Math.sqrt(dr*dr+dg*dg+db*db)<th}
    else if(mode==='bright') bg=(0.299*r+0.587*g+0.114*b)>(255-th);
    if(bg) out[i+3]=0;
  }
  return {data:out, width:W, height:H};
}

//
function getParams(key) {
  const algo=ALGOS[key], p={};
  for(const[k,d]of Object.entries(algo.params)){
    const el=document.getElementById(`p_${key}_${k}`);
    if(!el){p[k]=d.def;continue}
    p[k]=d.type==='tog'?el.checked:d.type==='sel'?el.value:parseFloat(el.value);
  }
  return p;
}

//
export function computeHM(proc) {
  if(!proc) return null;
  const kA=document.getElementById('blA').value;
  const kB=document.getElementById('blB').value;
  const wA=parseInt(document.getElementById('blW').value)/100;
  const hmA=ALGOS[kA].run(proc.data, proc.width, proc.height, getParams(kA));
  if(wA>0.999||kA===kB) return hmA;
  const hmB=ALGOS[kB].run(proc.data, proc.width, proc.height, getParams(kB));
  const o=new Float32Array(proc.width*proc.height);
  let mn=Infinity, mx=-Infinity;
  for(let i=0;i<o.length;i++){
    const v=hmA[i]*wA+hmB[i]*(1-wA);
    o[i]=v;
    if(v<mn) mn=v;
    if(v>mx) mx=v;
  }
  const rng=mx-mn;
  if(rng>1.001||mn<-0.001){
    const r=rng||1;
    for(let i=0;i<o.length;i++) o[i]=(o[i]-mn)/r;
  }
  return o;
}

//
export function voxelize(proc, hm) {
  const maxD=parseInt(document.getElementById('maxD').value)||8;
  const bs=parseFloat(document.getElementById('blkSz').value)||1;
  const orient=document.getElementById('orient').value;
  const cm=document.getElementById('cmap').value;
  const W=proc.width,H=proc.height, vx=[];
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const i=y*W+x;
    if(proc.data[i*4+3]<20) continue;
    const t=Math.max(0,Math.min(1,hm[i]));
    const layers=Math.max(1,Math.round(t*maxD));
    const [cr,cg,cb]=getColorAt(t,cm,proc.data[i*4],proc.data[i*4+1],proc.data[i*4+2]);
    for(let z=0;z<layers;z++){
      let px,py,pz;
      if(orient==='upright'){px=x;py=H-1-y;pz=z}
      else{px=x;py=z;pz=y}
      vx.push({x:px,y:py,z:pz,r:cr,g:cg,b:cb,oR:proc.data[i*4],oG:proc.data[i*4+1],oB:proc.data[i*4+2],depth:t});
    }
  }
  return vx;
}

//
export function applyRadialSymmetry(vx, steps) {
  if (!vx.length) return vx;
  let minX=Infinity, maxX=-Infinity, minZ=Infinity, maxZ=-Infinity;
  for (const v of vx) {
    if (v.x<minX) minX=v.x; if (v.x>maxX) maxX=v.x;
    if (v.z<minZ) minZ=v.z; if (v.z>maxZ) maxZ=v.z;
  }
  const cx=(minX+maxX)/2, cz=(minZ+maxZ)/2;
  const seen=new Set(), result=[];
  const angleStep=(Math.PI*2)/steps;
  for (const v of vx) {
    const dx=v.x-cx, dz=v.z-cz;
    const dist=Math.sqrt(dx*dx+dz*dz);
    const baseAngle=Math.atan2(dz,dx);
    for (let s=0;s<steps;s++) {
      const angle=baseAngle+angleStep*s;
      const nx=Math.round(cx+Math.cos(angle)*dist);
      const nz=Math.round(cz+Math.sin(angle)*dist);
      const key=`${nx},${v.y},${nz}`;
      if (!seen.has(key)) { seen.add(key); result.push({...v,x:nx,z:nz}); }
    }
  }
  return result;
}

//
export function autoDetect(img, origW, origH, detBG, callback) {
  if(!img) return;
  const oc=mkCanvas(origW,origH); oc.c.drawImage(img,0,0);
  const origPx=oc.c.getImageData(0,0,origW,origH);
  let best=1; const maxDiv=Math.min(80,Math.floor(Math.min(origW,origH)/3));
  for(let d=2;d<=maxDiv;d++){
    const sw=Math.floor(origW/d),sh=Math.floor(origH/d);
    if(sw<3||sh<3)break;
    const sc=mkCanvas(sw,sh); sc.c.drawImage(img,0,0,sw,sh);
    const bc=mkCanvas(origW,origH); bc.c.drawImage(sc.e,0,0,origW,origH);
    const bk=bc.c.getImageData(0,0,origW,origH);
    let diff=0,tot=0;
    for(let i=0;i<origPx.data.length;i+=4){
      if(detBG){const dr=origPx.data[i]-detBG.r,dg=origPx.data[i+1]-detBG.g,db=origPx.data[i+2]-detBG.b;if(Math.sqrt(dr*dr+dg*dg+db*db)<45)continue}
      tot++;
      if(Math.abs(origPx.data[i]-bk.data[i])+Math.abs(origPx.data[i+1]-bk.data[i+1])+Math.abs(origPx.data[i+2]-bk.data[i+2])>18)diff++;
    }
    if(tot>0&&(diff/tot)<.06)best=d; else break;
  }
  document.getElementById('resW').value=Math.floor(origW/best);
  document.getElementById('resH').value=Math.floor(origH/best);
  setSt(`🔮 Pixel ≈ ${best}px → ${Math.floor(origW/best)}×${Math.floor(origH/best)}`,'ok');
  if(callback) callback();
}

//
export function applyAdaptiveSymmetry(vx, segs, stepsPerSeg, smoothPasses=0, useDepthWeight=false, hm=null, proc=null) {
  if (!vx.length) return vx;
  if (segs <= 0 || stepsPerSeg <= 0) return vx;

  // Encontra bounds em todos os eixos
  let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for (const v of vx) {
    if (v.y<minY) minY=v.y; if (v.y>maxY) maxY=v.y;
    if (v.x<minX) minX=v.x; if (v.x>maxX) maxX=v.x;
    if (v.z<minZ) minZ=v.z; if (v.z>maxZ) maxZ=v.z;
  }

  // Detecta automaticamente o eixo principal da espinha
  // (o eixo com maior variação — para banana é X, para árvore é Y)
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  // Eixo Z da voxelização tem span artificial de profundidade, ignoramos como espinha

  // Se objeto é mais largo que alto → espinha no eixo X (banana, cobra, peixe)
  // Se objeto é mais alto que largo → espinha no eixo Y (árvore, coluna, personagem)
  const spineAxis = spanX > spanY * 1.2 ? 'X' : 'Y';

  const totalSpan = spineAxis === 'X' ? spanX : spanY;
  const minSpine  = spineAxis === 'X' ? minX : minY;
  const segSpan   = totalSpan / segs || 1;

  // Para cada segmento, calcula centróide local (com peso opcional por profundidade)
  const centroids = [];
  for (let s = 0; s < segs; s++) {
    const lo = minSpine + s * segSpan;
    const hi = lo + segSpan;
    let sa=0, sb=0, sw=0;
    for (const v of vx) {
      const spine = spineAxis === 'X' ? v.x : v.y;
      if (spine >= lo && spine < hi) {
        // Peso: profundidade do voxel se useDepthWeight, senão 1
        const w = useDepthWeight ? (v.depth || 0.5) + 0.1 : 1;
        if (spineAxis === 'X') { sa += v.y*w; sb += v.z*w; }
        else                   { sa += v.x*w; sb += v.z*w; }
        sw += w;
      }
    }
    const defA = spineAxis === 'X' ? (minY+maxY)/2 : (minX+maxX)/2;
    const defB = (minZ+maxZ)/2;
    centroids.push(sw > 0 ? {ca: sa/sw, cb: sb/sw} : {ca: defA, cb: defB});
  }

  // Suaviza centróides N passagens de média móvel (mais passagens = espinha mais suave)
  let smoothed = centroids.map(c => ({...c}));
  for (let pass = 0; pass < Math.max(0, smoothPasses); pass++) {
    smoothed = smoothed.map((c,i) => {
      const prev = smoothed[Math.max(0,i-1)];
      const next = smoothed[Math.min(segs-1,i+1)];
      return { ca:(prev.ca+c.ca+next.ca)/3, cb:(prev.cb+c.cb+next.cb)/3 };
    });
  }

  // Aplica revolução local em torno de cada centróide de segmento
  const seen = new Set();
  const result = [];
  const angleStep = (Math.PI*2) / stepsPerSeg;

  for (const v of vx) {
    const spineVal = spineAxis === 'X' ? v.x : v.y;
    const segIdx = Math.min(segs-1, Math.floor((spineVal - minSpine) / segSpan));
    const {ca, cb} = smoothed[segIdx];

    // Coordenadas perpendiculares ao eixo da espinha
    const pa = spineAxis === 'X' ? v.y : v.x;
    const pb = v.z;

    const da = pa - ca, db = pb - cb;
    const dist = Math.sqrt(da*da + db*db);
    const baseAngle = Math.atan2(db, da);

    for (let s = 0; s < stepsPerSeg; s++) {
      const angle = baseAngle + angleStep * s;
      const na = Math.round(ca + Math.cos(angle) * dist);
      const nb = Math.round(cb + Math.sin(angle) * dist);

      let nx, ny, nz;
      if (spineAxis === 'X') { nx=v.x; ny=na; nz=nb; }
      else                   { nx=na;  ny=v.y; nz=nb; }

      const key = `${nx},${ny},${nz}`;
      if (!seen.has(key)) { seen.add(key); result.push({...v, x:nx, y:ny, z:nz}); }
    }
  }
  return result;
}
