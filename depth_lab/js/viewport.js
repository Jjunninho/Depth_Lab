import { CUBE36 } from './constants.js';

let THREE_S, THREE_C, THREE_R, voxMesh=null, VMAT;
const cam={th:Math.PI*.3, ph:Math.PI*.38, r:55, tx:0, ty:0, tz:0};
let drag=false, pan=false, prev={x:0,y:0};

// ── Geometrias disponíveis ──────────────────────────────────────────────────
// Cada entrada: { label, make: () => THREE.BufferGeometry }
const SHAPES = {
  cube:         { label:'🟫 Cubo',          make: ()=> new THREE.BoxGeometry(1,1,1) },
  sphere:       { label:'🔵 Esfera',         make: ()=> new THREE.SphereGeometry(0.5,10,10) },
  cylinder:     { label:'🥫 Cilindro',       make: ()=> new THREE.CylinderGeometry(0.4,0.4,1,12) },
  cone:         { label:'🔺 Cone',           make: ()=> new THREE.ConeGeometry(0.5,1,12) },
  pyramid:      { label:'🔷 Pirâmide',       make: ()=> new THREE.ConeGeometry(0.5,1,4) },
  prism:        { label:'📐 Prisma',         make: ()=> new THREE.CylinderGeometry(0.5,0.5,1,3) },
  torus:        { label:'🍩 Torus',          make: ()=> new THREE.TorusGeometry(0.4,0.15,8,20) },
  capsule:      { label:'💊 Cápsula',        make: ()=> _makeCapsule() },
  tetrahedron:  { label:'🔳 Tetraedro',      make: ()=> new THREE.TetrahedronGeometry(0.6) },
  octahedron:   { label:'💎 Octaedro',       make: ()=> new THREE.OctahedronGeometry(0.6) },
  dodecahedron: { label:'⚽ Dodecaedro',     make: ()=> new THREE.DodecahedronGeometry(0.5) },
  icosahedron:  { label:'🌐 Icosaedro',      make: ()=> new THREE.IcosahedronGeometry(0.5) },
  ring:         { label:'💍 Anel',           make: ()=> new THREE.TorusGeometry(0.4,0.08,6,20) },
  disc:         { label:'🪙 Disco',          make: ()=> new THREE.CylinderGeometry(0.5,0.5,0.1,24) },
  hemisphere:   { label:'🌓 Hemisfério',     make: ()=> new THREE.SphereGeometry(0.5,12,12,0,Math.PI*2,0,Math.PI/2) },
};

function _makeCapsule() {
  const pts=[], r=0.3, hh=0.3;
  for(let i=0;i<=8;i++){const a=(i/8)*(Math.PI/2);pts.push(new THREE.Vector2(Math.sin(a)*r,hh+Math.cos(a)*r))}
  for(let i=0;i<=8;i++){const a=(Math.PI/2)+(i/8)*(Math.PI/2);pts.push(new THREE.Vector2(Math.sin(a)*r,-hh+Math.cos(a)*r))}
  return new THREE.LatheGeometry(pts,24);
}

// Exporta a lista de shapes para o main.js popular o select
export const shapeList = Object.entries(SHAPES).map(([k,v])=>({key:k, label:v.label}));

//
export function initThree() {
  const wrap=document.getElementById('viewport');
  const cv=document.getElementById('c3d');
  THREE_S=new THREE.Scene(); THREE_S.background=new THREE.Color(0x07070e);
  THREE_C=new THREE.PerspectiveCamera(42,wrap.clientWidth/wrap.clientHeight,.1,2000);
  THREE_R=new THREE.WebGLRenderer({canvas:cv,antialias:true});
  THREE_R.setPixelRatio(Math.min(window.devicePixelRatio,2));
  THREE_R.setSize(wrap.clientWidth,wrap.clientHeight);

  // Luzes
  THREE_S.add(new THREE.AmbientLight(0x606070,0.75));
  const d1=new THREE.DirectionalLight(0xffffff,0.85); d1.position.set(12,22,18); THREE_S.add(d1);
  const d2=new THREE.DirectionalLight(0x7788cc,0.35); d2.position.set(-10,4,-14); THREE_S.add(d2);

  // Grid
  THREE_S.add(new THREE.GridHelper(80,80,0x1a1a28,0x131320));

  updateCam();
  (function loop(){requestAnimationFrame(loop);THREE_R.render(THREE_S,THREE_C)})();

  // Resize
  new ResizeObserver(()=>{
    const w=wrap.clientWidth,h=wrap.clientHeight;
    THREE_C.aspect=w/h; THREE_C.updateProjectionMatrix(); THREE_R.setSize(w,h);
  }).observe(wrap);

  // Mouse: rotate / pan / zoom
  cv.addEventListener('mousedown',e=>{if(e.shiftKey)pan=true;else drag=true;prev={x:e.clientX,y:e.clientY}});
  window.addEventListener('mousemove',e=>{
    if(!drag&&!pan)return;
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y; prev={x:e.clientX,y:e.clientY};
    if(drag){cam.th-=dx*.008;cam.ph=Math.max(.04,Math.min(Math.PI-.04,cam.ph-dy*.008));updateCam()}
    if(pan){
      const fwd=new THREE.Vector3();THREE_C.getWorldDirection(fwd);
      const right=fwd.clone().cross(new THREE.Vector3(0,1,0)).normalize();
      const up=right.clone().cross(fwd).normalize();
      const sp=cam.r*.006;
      cam.tx-=(dx*right.x-dy*up.x)*sp;
      cam.ty-=(dx*right.y-dy*up.y)*sp;
      cam.tz-=(dx*right.z-dy*up.z)*sp;
      updateCam();
    }
  });
  window.addEventListener('mouseup',()=>{drag=false;pan=false});
  cv.addEventListener('wheel',e=>{e.preventDefault();cam.r=Math.max(4,Math.min(250,cam.r+e.deltaY*.08));updateCam()},{passive:false});
}

//
function updateCam(){
  THREE_C.position.set(
    cam.tx+cam.r*Math.sin(cam.ph)*Math.sin(cam.th),
    cam.ty+cam.r*Math.cos(cam.ph),
    cam.tz+cam.r*Math.sin(cam.ph)*Math.cos(cam.th));
  THREE_C.lookAt(cam.tx,cam.ty,cam.tz);
}

//
export function rebuildMesh(voxels, blkSz, shapeKey='cube') {
  if(voxMesh){THREE_S.remove(voxMesh);voxMesh.geometry.dispose();voxMesh.material.dispose();voxMesh=null}
  if(!voxels.length) return;

  const bs=blkSz;
  const N=voxels.length;

  // Centra X e Z, pousa Y no chão
  let mnX=Infinity,mnY=Infinity,mnZ=Infinity,mxX=-Infinity,mxY=-Infinity,mxZ=-Infinity;
  voxels.forEach(v=>{
    mnX=Math.min(mnX,v.x);mnY=Math.min(mnY,v.y);mnZ=Math.min(mnZ,v.z);
    mxX=Math.max(mxX,v.x);mxY=Math.max(mxY,v.y);mxZ=Math.max(mxZ,v.z);
  });
  const cx=(mnX+mxX)/2, cz=(mnZ+mxZ)/2;

  const shape=SHAPES[shapeKey]||SHAPES.cube;
  const baseGeom=shape.make();

  // InstancedMesh com instanceColor explícito (compatível com Three.js r128)
  // vertexColors: false — as cores vêm do instanceColor, não do buffer de vértices
  const mat=new THREE.MeshPhongMaterial({shininess:22});
  const mesh=new THREE.InstancedMesh(baseGeom, mat, N);
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  // Inicializa o buffer de cores manualmente (r128 não cria sozinho)
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N*3), 3);

  const dummy=new THREE.Object3D();
  const color=new THREE.Color();

  for(let i=0;i<N;i++){
    const v=voxels[i];
    dummy.position.set((v.x-cx)*bs, (v.y-mnY)*bs, (v.z-cz)*bs);
    dummy.scale.setScalar(bs);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setRGB(v.r/255, v.g/255, v.b/255);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor.needsUpdate=true;

  voxMesh=mesh;
  THREE_S.add(voxMesh);

  // Ajusta câmera
  const sz=Math.max(mxX-mnX,mxY-mnY,mxZ-mnZ)*bs;
  cam.ty=(mxY-mnY)*bs*.5; cam.r=sz*2.4; updateCam();

  // Flash visual
  const vp=document.getElementById('viewport');
  vp.classList.add('flash');setTimeout(()=>vp.classList.remove('flash'),200);
}
