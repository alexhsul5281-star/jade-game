// 雕刻的 3D 畫面：成品模型、成品封面，以及在玉石切面上排圖案與雕刻的固定視角。
// 高低起伏來自 carve-model.js；舞台（渲染器、燈光、工坊）由 render3d.js 建好傳進來。
import {CARVE_ART} from './carve-art.js?v=44';
import {MODEL_SIZE as N} from './carve-model.js?v=44';
import {interior3D,mulberry32,hasPlane} from './logic.js?v=44';
import {fleshOf,veinsOf} from './jade-flesh.js?v=44';

const canvasOf=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
// 模型在背景執行緒算，一款只算一次；不能用背景執行緒時就地算
const shapes={},cells=globalThis.matchMedia?.('(pointer:coarse)').matches?110:160;
let worker=null;
const here=async style=>(await import('./carve-model.js?v=44')).carveKit(style,cells);
export const carveShape=style=>shapes[style]??=new Promise(done=>{
  const fail=()=>done(here(style));
  try{
    worker??=new Worker(new URL('./carve-worker.js?v=44',import.meta.url),{type:'module'});
    const got=({data})=>{if(data.id!==style)return;off();done(data.kit);},bad=()=>{off();fail();};
    const off=()=>{worker.removeEventListener('message',got);worker.removeEventListener('error',bad);};
    worker.addEventListener('message',got);worker.addEventListener('error',bad);worker.postMessage({id:style,style,cells});
  }catch(e){fail();}
});
// ---- 每一款的網格與法線貼圖，只做一次 ----
const kits={};
async function kitOf(stage,style){
  if(kits[style])return kits[style];
  const {THREE}=stage,shape=await carveShape(style);if(kits[style])return kits[style];
  const sides=shape.sides.map(({pos,uv,norm})=>{const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(norm,3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;});
  return kits[style]={shape,sides,normals:shape.normals.map(data=>{const t=new THREE.DataTexture(data,N,N,THREE.RGBAFormat,THREE.HalfFloatType);
    t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;})};
}
// 前後兩片合成一件；只給一張顏色圖就兩片共用
function pieceOf(THREE,kit,map,look){
  const g=new THREE.Group(),maps=[].concat(map);
  g.userData.mats=kit.sides.map((geo,i)=>{const mat=carveMaterial(THREE,maps[i]||maps[0],kit.normals[i],look),mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);return mat;});
  return g;
}
export const carveMaterial=(THREE,map,normalMap,{water=0.5,polished=true}={})=>new THREE.MeshPhysicalMaterial({map,normalMap,normalMapType:THREE.ObjectSpaceNormalMap,
  roughness:polished?0.2:0.42,metalness:0,clearcoat:polished?0.75:0.25,clearcoatRoughness:polished?0.1:0.35,ior:1.66,
  emissive:new THREE.Color(0xffffff),emissiveMap:map,emissiveIntensity:0.05+water*0.12,envMapIntensity:0.55+water*0.4});
const dropPiece=g=>{for(const m of g.userData.mats){if(m.map)m.map.dispose();m.dispose();}};
// ---- 成品的顏色：雕的時候那塊料上的色，刻槽裡深一點 ----
// back：背面那一張。有出處的成品照原位置上色；改版前雕的沒有記位置，用當時記下的濃淡
export function carvedColors(st,shape,back){
  const c=st.carved.from?stoneSkin(st,shape,back):oldSkin(st),g=c.getContext('2d');
  if(back&&!shape.both)return c;                    // 素面的背面，沒有刻槽
  const s=canvasOf(N),d=new ImageData(N,N);for(let k=0;k<N*N;k++){d.data[k*4+1]=22;d.data[k*4+2]=8;d.data[k*4+3]=shape.groove[k]*0.43;}
  s.getContext('2d').putImageData(d,0,0);g.drawImage(s,0,0);
  return c;
}
// 成品表面：圖上每一點換算回它在原石裡的位置，問那裡是什麼色；棉、黑點、鏽點和裂也都是石頭裡原本那些
const SPAN=104;
function stoneSkin(st,shape,back){
  const {o,x,y,z,at:[sx,sy,rot,k],round}=st.carved.from,model=interior3D(st,round),plain=fleshOf(st,model),veins=veinsOf(st,model,x,y,z),flesh=p=>veins(p,plain(p)),co=Math.cos(rot)*k,si=Math.sin(rot)*k;
  const O=o.map((v,i)=>v+sx*x[i]+sy*y[i]),A=x.map((v,i)=>co*v+si*y[i]),B=x.map((v,i)=>co*y[i]-si*v),C=z.map(v=>v*k);
  const [front,rear]=shape.top,side=back?1:0,high=shape.rise[side],deep=i=>back?front+high[i]/255*rear:front-high[i]/255*front;     // 表面在切面底下多深
  const spot=(u,v,t)=>[0,1,2].map(i=>O[i]+u*A[i]+v*B[i]+t*C[i]),unit=i=>(i+0.5)*SPAN/N-SPAN/2;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const bc=cross(B,C),ca=cross(C,A),ab=cross(A,B),det=dot(A,bc),local=p=>{const w=p.map((v,i)=>v-O[i]);return [dot(w,bc)/det,dot(w,ca)/det,dot(w,ab)/det];};
  const c=canvasOf(N),g=c.getContext('2d'),M=104,small=canvasOf(M),sg=small.getContext('2d'),img=sg.createImageData(M,M);
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const fx=i*4+2,fy=j*4+2,rgb=flesh(spot(unit(fx),unit(fy),deep(fy*N+fx))),q=(j*M+i)*4;
    img.data[q]=rgb[0];img.data[q+1]=rgb[1];img.data[q+2]=rgb[2];img.data[q+3]=255;}
  sg.putImageData(img,0,0);g.imageSmoothingQuality='high';g.drawImage(small,0,0,N,N);
  // 小團：和切面同一組固定位置，離表面夠近才看得到
  const pixel=N/SPAN,px=pixel/k/256,long=Math.hypot(...C),fixed=mulberry32((st.shapeSeed^0x2b7d)>>>0);
  const near=(q,thick)=>{const [u,v,t]=local(q);if(Math.abs(u)>60||Math.abs(v)>60)return null;
    const X=(u+SPAN/2)*pixel,Y=(v+SPAN/2)*pixel,i=Math.max(0,Math.min(N-1,Y|0))*N+Math.max(0,Math.min(N-1,X|0)),off=(t-deep(i))*long/thick;
    return Math.abs(off)<1?[X,Y,Math.sqrt(1-off*off)]:null;};
  const blob=(X,Y,r,rgb,a)=>{const q=g.createRadialGradient(X,Y,0,X,Y,r);q.addColorStop(0,`rgba(${rgb},${a})`);q.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=q;g.fillRect(X-r,Y-r,r*2,r*2);};
  const scatter=(n,thick,draw)=>{for(let i=0;i<n;i++){const h=fixed()*2-1,a=fixed()*Math.PI*2,r=Math.cbrt(fixed()),w=Math.sqrt(1-h*h),size=fixed(),s=near([r*w*Math.cos(a),r*h,r*w*Math.sin(a)],thick);if(s)draw(...s,size);}};
  scatter(st.cotton*300,0.09,(X,Y,a,size)=>blob(X,Y,(8+size*30)*a*px+1,'255,255,255',0.45*a));
  scatter(st.blackSpots*110,0.06,(X,Y,a,size)=>blob(X,Y,((1.6+size*4)*a*px+0.4)*1.3,'14,18,15',0.85));
  scatter(Math.round(30+(1-st.water)*70+st.cotton*40),0.055,(X,Y,a,size)=>blob(X,Y,((2+size*5)*a*px+0.4)*1.2,'122,84,40',0.5*a));
  const f=model.frame,mass=q=>[0,1,2].map(i=>q.cx*f.tx[i]+q.cy*f.ty[i]+(q.cz||0)*f.s[i]),clusters=st.interior.structure||{};
  for(const q of clusters.cottonClusters||[]){const s=near(mass(q),q.radius+0.04);if(s)blob(s[0],s[1],q.radius*430*s[2]*px+2,'255,255,255',0.5*s[2]*(q.density||0.6));}
  for(const q of clusters.blackSpotClusters||[]){const s=near(mass(q),q.radius+0.04);if(s)blob(s[0],s[1],q.radius*172*s[2]*px+2,'16,20,17',0.7*s[2]*(q.density||0.6));}
  // 裂：裂面穿過成品，在表面露出來的那一線
  const line=g.getImageData(0,0,N,N),d=line.data;
  for(const {type,poly} of model.cracks){
    const P=poly.map(local),mid=[0,1,2].map(i=>P.reduce((s,p)=>s+p[i],0)/P.length);let n=[0,0,0];
    P.forEach((p,i)=>{const q=P[(i+1)%P.length],w=cross(p.map((v,j)=>v-mid[j]),q.map((v,j)=>v-mid[j]));n=n.map((v,j)=>v+w[j]);});
    const l=Math.hypot(...n)||1;n=n.map(v=>v/l);const flat=Math.hypot(n[0],n[1]),off=dot(n,mid);if(flat<0.15)continue;    // 幾乎和表面平行的裂看不出線
    const axis=n.reduce((b,v,i)=>Math.abs(v)>Math.abs(n[b])?i:b,0),[e,h]=[0,1,2].filter(i=>i!==axis),ring=P.map(p=>[p[e],p[h]]);
    const hit=q=>{let on=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[u,v]=ring[j];if((b>q[1])!==(v>q[1])&&q[0]<(u-a)*(q[1]-b)/(v-b)+a)on=!on;}return on;};
    const wide=(type==='大裂'?0.95:0.65);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const m=j*N+i;if(!shape.alpha[m])continue;
      const p=[unit(i),unit(j),deep(m)],wave=Math.sin(p[0]*0.31+p[2]*0.2)*0.5+Math.sin(p[1]*0.43+1)*0.5,away=Math.abs((dot(n,p)-off)/flat+wave);
      if(away>wide*3.2||!hit([p[e],p[h]]))continue;
      const core=Math.max(0,1-away/wide),halo=(1-away/(wide*3.2))*0.28,q=m*4;
      for(const [w,x3] of [[halo,[150,104,52]],[core*0.9,[16,22,18]]])for(let y3=0;y3<3;y3++)d[q+y3]+=(x3[y3]-d[q+y3])*w;}}
  g.putImageData(line,0,0);
  return c;
}
function oldSkin(st){
  const {tint}=st.carved,small=canvasOf(5),sg=small.getContext('2d'),L=30+st.water*30;
  tint.forEach((v,i)=>{const k=v/99;
    sg.fillStyle=`hsl(${st.hue},${Math.min(92,st.sat*(0.4+0.75*k)+8*k)}%,${L+(1-k)*16}%)`;sg.fillRect(i%5,Math.floor(i/5),1,1);});
  const c=canvasOf(N),g=c.getContext('2d');g.imageSmoothingQuality='high';
  const e=N*(136-104)/2/104;g.drawImage(small,0,0,5,5,-e,-e,N+e*2,N+e*2);
  let seed=(st.shapeSeed||1)>>>0;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<46;i++){const x=rnd()*N,y=rnd()*N,r=10+rnd()*46,a=0.03+rnd()*(0.05+(st.cotton||0)*0.1),q=g.createRadialGradient(x,y,0,x,y,r);
    const tone=rnd()<0.7?'255,255,255':'10,60,30';q.addColorStop(0,`rgba(${tone},${a})`);q.addColorStop(1,`rgba(${tone},0)`);g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}
  return c;
}
// 不靠顯示卡畫出模型的正面，給款式圖示和不能用 3D 的裝置。colors 是顏色圖，沒給就用翠綠。
export function carvePicture(m,colors){
  const c=canvasOf(N),g=c.getContext('2d'),src=colors?colors.getContext('2d').getImageData(0,0,N,N).data:null,d=g.createImageData(N,N);
  for(let k=0,q=0;k<N*N;k++,q+=4){if(!m.alpha[k])continue;
    const light=m.light[k]/200*(1-m.groove[k]/255*(src?0:0.35)),shine=m.shine[k];
    d.data[q]=(src?src[q]:52)*light+shine;d.data[q+1]=(src?src[q+1]:176)*light+shine;d.data[q+2]=(src?src[q+2]:118)*light+shine;d.data[q+3]=m.alpha[k];}
  g.putImageData(d,0,0);return c;
}
// 去背照片：只留這一件和燈光，鏡頭對準它。借用舞台畫布的一角，拍完全部還原。
export function shoot({THREE,renderer,scene,camera},root,target,size,exposure,near=1){
  const back=scene.background,seen=scene.children.filter(o=>o!==root&&!o.isLight&&o.visible),at=camera.position.clone(),aspect=camera.aspect;
  const all=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
  const w=Math.min(size.w/ratio,all.x,all.y*size.w/size.h),h=w*size.h/size.w;
  for(const o of seen)o.visible=false;
  scene.background=null;scene.add(root);root.updateMatrixWorld(true);
  camera.aspect=size.w/size.h;
  const box=new THREE.Box3().setFromObject(target,true),mid=box.getCenter(new THREE.Vector3()),span=box.getSize(new THREE.Vector3());
  const tall=Math.max(span.y,span.x/camera.aspect)/2*near;
  camera.position.set(mid.x,mid.y,mid.z+span.z*0.3+tall/(0.84*Math.tan(camera.fov*Math.PI/360)));
  camera.updateProjectionMatrix();renderer.setViewport(0,0,w,h);
  const bright=renderer.toneMappingExposure;renderer.toneMappingExposure=exposure;
  renderer.render(scene,camera);renderer.toneMappingExposure=bright;
  const shot=canvasOf(size.w,size.h),src=renderer.domElement;
  shot.getContext('2d').drawImage(src,0,src.height-Math.floor(h*ratio),Math.floor(w*ratio),Math.floor(h*ratio),0,0,size.w,size.h);
  scene.background=back;for(const o of seen)o.visible=true;
  camera.position.copy(at);camera.aspect=aspect;camera.updateProjectionMatrix();renderer.setViewport(0,0,all.x,all.y);
  return shot;
}
// 先拍一張量石頭佔多大，再靠近重拍，最後裁掉四周的空白
function edges(c){
  const {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data;let a=w,b=h,x=0,y=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(d[(j*w+i)*4+3]>8){a=Math.min(a,i);b=Math.min(b,j);x=Math.max(x,i);y=Math.max(y,j);}
  return [a,b,x,y];
}
function closeUp(take){
  let c=take(1),[a,b,x,y]=edges(c);if(x<=a)return c;
  const w=c.width/2,h=c.height/2;c=take(Math.min(1,Math.max((w-a)/w,(x-w)/w,(h-b)/h,(y-h)/h)*1.02/0.84));[a,b,x,y]=edges(c);
  const o=canvasOf(x-a+13,y-b+13);o.getContext('2d').drawImage(c,6-a,6-b);return o;
}
function calmLights({key,hemi,fill,rim,pendant,torch,baseLights}){
  torch.intensity=0;key.intensity=baseLights.key;hemi.intensity=baseLights.hemi;fill.intensity=baseLights.fill;
  rim.intensity=baseLights.rim;pendant.intensity=baseLights.pendant;
}
// 把舞台放進畫面裡，回傳收起來的方法
function takeStage(stage,container,resized){
  const {renderer,camera}=stage,el=renderer.domElement;
  const fit=()=>{const w=container.clientWidth||540,h=container.clientHeight||410;renderer.setSize(w,h,false);
    el.style.width=w+'px';el.style.height=h+'px';camera.aspect=w/h;resized();camera.updateProjectionMatrix();};
  container.appendChild(el);fit();
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(fit):null;if(ro)ro.observe(container);
  return ()=>{if(ro)ro.disconnect();if(el.parentNode===container)el.remove();};
}
const TILT={平安扣:[0.3,-0.62],手鐲:[0.75,-0.35],吊墜:[0.08,-0.5],玉牌:[0.08,-0.5],觀音牌:[0.08,-0.45],貔貅:[0.14,0.42],擺件:[0.14,-0.42]},FLAT=new Set(['貔貅','擺件']);
// 成品：opts.cover 拍一張封面；否則放到檯面上，可以拖著轉、滾輪縮放
export async function mountCarving(stage,container,st,opts){
  const {THREE,scene,camera,renderer}=stage,kit=await kitOf(stage,st.carved.style);
  if(stage.lost||!(opts.wanted?opts.wanted():true))return null;
  const map=[false,true].map(back=>{const t=new THREE.CanvasTexture(carvedColors(st,kit.shape,back));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;});
  const piece=pieceOf(THREE,kit,map,{water:st.water}),root=new THREE.Group();root.add(piece);
  const [rx,ry]=TILT[st.carved.style];piece.rotation.set(!opts.cover&&FLAT.has(st.carved.style)?0:rx,ry,0);     // 有平底的直接站在檯面上
  const end=()=>{scene.remove(root);dropPiece(piece);};
  calmLights(stage);
  await renderer.compileAsync(piece,camera,scene);
  if(stage.lost||!(opts.wanted?opts.wanted():true)){end();return null;}
  if(opts.cover){const shot=shoot(stage,root,piece,opts.cover,1.08);end();return shot;}
  stage.setSign();scene.add(root);
  const box=new THREE.Box3(),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches,q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),side=new THREE.Vector3(1,0,0);
  let far=3.9,vel=0,held=false,touched=false,raf=0,last=performance.now(),gone=false;
  const leave=takeStage(stage,container,()=>{}),el=renderer.domElement,off=new AbortController(),on=(t,f,o)=>el.addEventListener(t,f,{...o,signal:off.signal});
  const spin=(x,y)=>{piece.quaternion.premultiply(q.setFromAxisAngle(up,x)).premultiply(q.setFromAxisAngle(side,y)).normalize();};
  const points=new Map();let gap=0;const zoom=k=>{far=Math.max(2.4,Math.min(6,far*k));};
  on('pointerdown',e=>{el.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);held=points.size===1;touched=true;vel=0;});
  on('pointermove',e=>{const p=points.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];points.set(e.pointerId,[e.clientX,e.clientY]);
    if(points.size===2){const [a,b]=[...points.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)zoom(gap/d);gap=d;return;}
    if(held){spin(dx*0.009,dy*0.009);vel=dx*0.009;}});
  const up1=e=>{points.delete(e.pointerId);gap=0;if(!points.size)held=false;};on('pointerup',up1);on('pointercancel',up1);
  on('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?0.92:1.09);},{passive:false});
  const frame=now=>{if(gone)return;raf=requestAnimationFrame(frame);const dt=Math.min(0.05,(now-last)/1000);last=now;
    if(!held&&!reduced){spin(vel,0);vel*=0.93;if(!touched)spin(dt*0.35,0);}
    box.setFromObject(piece);stage.table.position.y=box.min.y-0.02;stage.contact.position.y=stage.table.position.y+0.02;
    camera.position.set(0,0.12,far);renderer.render(scene,camera);};
  frame(last);
  return {is3D:true,setState(){},turn(x,y){touched=true;vel=0;spin(x,y);},dispose(){gone=true;cancelAnimationFrame(raf);off.abort();leave();end();}};
}
// ---- 邊料：成品從哪裡挖走，石頭上就留下那個形狀、那麼深的洞 ----
// 座標和雕刻檯一樣：切面在 z=0，中心在原點，往石頭裡是負的。切面是一張平的蓋子，
// 所以先用模板緩衝標出洞口、清掉那裡的深度，再畫洞裡面。
function hollows(THREE,stone,f,list,water){
  const out=new THREE.Group(),model=interior3D(stone,stone.piece?stone.piece.round:hasPlane(stone.cutLine)),plain=fleshOf(stone,model),veins=veinsOf(stone,model,f.x,f.y,f.z),flesh=p=>veins(p,plain(p)),seed=mulberry32((stone.shapeSeed^0x6c1f)>>>0);
  const color=(x,y,t)=>flesh(f.o.map((v,i)=>v+x*f.x[i]+y*f.y[i]+t*f.z[i]));
  const add=(geo,mat,order)=>{const m=new THREE.Mesh(geo,mat);m.renderOrder=order;out.add(m);return m;};
  const inside={transparent:true,stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc};
  const mark=new THREE.MeshBasicMaterial({transparent:true,colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilZPass:THREE.ReplaceStencilOp});
  const clear=new THREE.ShaderMaterial({...inside,colorWrite:false,depthFunc:THREE.AlwaysDepth,
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});
  const stuff=map=>({...inside,map,emissive:new THREE.Color(0xffffff),emissiveMap:map,emissiveIntensity:0.05+water*0.3,roughness:0.72,metalness:0,envMapIntensity:0.25});
  const S=1024,px=S/4,lip=canvasOf(S),lg=lip.getContext('2d'),flat=(x,y)=>[(x+2)*px,(y+2)*px];lg.lineCap='round';
  const trace=(g,pts,to)=>{g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](...to(...p)));g.closePath();};
  for(const x of list){
    const a=CARVE_ART[x.style],{shape}=kits[x.style],k=x.k,deep=(shape.top[0]+shape.top[1]+0.8)*k,margin=x.broke?2.6:1.2,co=Math.cos(x.rot),si=Math.sin(x.rot);
    const place=([u,v])=>[x.x+k*(u*co-v*si),x.y+k*(u*si+v*co)];
    // 下刀的路線在外形外面一點；中間有孔的，孔心那塊料還留在石頭上
    const grow=(pts,m)=>{const n=pts.length,turn=Math.sign(pts.reduce((s,p,i)=>{const q=pts[(i+1)%n];return s+p[0]*q[1]-q[0]*p[1];},0));
      return pts.map((p,i)=>{const b=pts[(i+n-1)%n],q=pts[(i+1)%n],dx=q[0]-b[0],dy=q[1]-b[1],l=Math.hypot(dx,dy)||1;return [p[0]+dy/l*m*turn,p[1]-dx/l*m*turn];});};
    const fine=pts=>pts.flatMap((p,i)=>{const q=pts[(i+1)%pts.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/5));return Array.from({length:n},(_,j)=>[p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n]);});
    const clean=a.outline.filter((p,i,l)=>{const q=l[(i+1)%l.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>0.05;});
    const loops=[fine(grow(clean,margin)).map(place)];
    if(a.ring&&!x.broke)loops.push(Array.from({length:48},(_,i)=>place([(a.ring[1]-1.2)*Math.cos(i*Math.PI/24),(a.ring[1]-1.2)*Math.sin(i*Math.PI/24)])));
    const local=([u,v])=>new THREE.Vector2(u-f.c[0],f.c[1]-v),hole=new THREE.Shape(loops[0].map(local));
    if(loops[1])hole.holes.push(new THREE.Path(loops[1].map(local)));
    const top=new THREE.ShapeGeometry(hole);top.translate(0,0,0.002);add(top,mark,5);add(top,clear,6);
    // 洞底：那個深度的玉色，加上一道道磨頭推過的痕
    const xs=loops[0].map(p=>p[0]),ys=loops[0].map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),wide=Math.max(Math.max(...xs)-x0,Math.max(...ys)-y0),F=384,M=48;
    const small=canvasOf(M),sg=small.getContext('2d'),img=sg.createImageData(M,M);
    for(let j=0;j<M;j++)for(let i=0;i<M;i++){const q=color(x0+(i+0.5)/M*wide,y0+(j+0.5)/M*wide,deep);for(let n=0;n<3;n++)img.data[(j*M+i)*4+n]=q[n]*0.86;img.data[(j*M+i)*4+3]=255;}
    sg.putImageData(img,0,0);
    const base=canvasOf(F),g=base.getContext('2d'),to=(u,v)=>[(u-x0)/wide*F,(v-y0)/wide*F],way=seed()*Math.PI;g.imageSmoothingQuality='high';g.drawImage(small,0,0,F,F);
    g.save();g.translate(F/2,F/2);g.rotate(way);
    for(let y=-F*0.75;y<F*0.75;y+=9+seed()*15){const bend=20+seed()*70;
      for(const [off,ink] of [[0,`rgba(0,18,8,${0.08+seed()*0.14})`],[2.4,`rgba(255,255,255,${0.05+seed()*0.09})`]]){g.strokeStyle=ink;g.lineWidth=1+seed()*1.6;
        g.beginPath();g.moveTo(-F*0.75,y+off);g.quadraticCurveTo(0,y+off+bend,F*0.75,y+off);g.stroke();}}
    g.restore();
    for(const l of loops)for(const w of [46,30,16,7]){trace(g,l,to);g.strokeStyle='rgba(0,14,6,0.17)';g.lineWidth=w;g.stroke();}     // 靠近洞壁比較暗
    const map=new THREE.CanvasTexture(base);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const floor=new THREE.ShapeGeometry(hole),p=floor.attributes.position,uv=floor.attributes.uv;
    for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+f.c[0]-x0)/wide,1-(f.c[1]-p.getY(i)-y0)/wide);
    floor.translate(0,0,-deep);add(floor,new THREE.MeshStandardMaterial(stuff(map)),7);
    // 洞壁：一層層往下磨的刀痕，越深越暗
    const L=12;
    for(const l of loops){const n=l.length,strip=canvasOf(n+1,L),w=strip.getContext('2d'),d=w.createImageData(n+1,L),pos=[],uv=[];
      for(let i=0;i<=n;i++){const [u,v]=l[i%n];for(let y=0;y<L;y++){const q=color(u,v,deep*(y+0.5)/L),s=(0.6-0.3*y/L)*(y%2?0.9:1.05)*(0.94+seed()*0.12),o=(y*(n+1)+i)*4;
        for(let e=0;e<3;e++)d.data[o+e]=q[e]*s;d.data[o+3]=255;}}
      w.putImageData(d,0,0);
      l.forEach((a,i)=>{const b=l[(i+1)%n];for(const [q,down,s] of [[a,0,i],[b,0,i+1],[b,1,i+1],[a,0,i],[b,1,i+1],[a,1,i]]){pos.push(q[0]-f.c[0],f.c[1]-q[1],-deep*down);uv.push((s+0.5)/(n+1),1-down);}});
      const geo=new THREE.BufferGeometry(),map=new THREE.CanvasTexture(strip);map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
      add(geo,new THREE.MeshStandardMaterial({...stuff(map),side:THREE.DoubleSide}),7);}
    // 洞口：磨白的邊、小崩口，和收刀時多拖出去的幾道
    for(const l of loops){trace(lg,l,flat);lg.strokeStyle='rgba(240,250,238,0.5)';lg.lineWidth=3.4;lg.stroke();
      for(let i=0;i<l.length;i++){const [u,v]=flat(...l[i]);if(seed()<0.3){lg.fillStyle=`rgba(244,252,242,${0.25+seed()*0.4})`;lg.beginPath();lg.arc(u,v,1.2+seed()*2.6,0,7);lg.fill();}
        if(seed()<9/l.length){const [s,w]=flat(...l[(i+1)%l.length]),n=Math.hypot(s-u,w-v)||1,far=(10+seed()*16)*(seed()<0.5?-1:1),lean=(seed()-0.5)*0.5,ex=(s-u)/n,ey=(w-v)/n;
          lg.strokeStyle=`rgba(236,246,234,${0.25+seed()*0.3})`;lg.lineWidth=1+seed();lg.beginPath();lg.moveTo(u,v);lg.lineTo(u+(ex-ey*lean)*far,v+(ey+ex*lean)*far);lg.stroke();}}}
    if(!x.broke)continue;
    // 崩口的那件：雕到一半裂開，還連在石頭上
    const skin=canvasOf(N),s=skin.getContext('2d'),per=N/SPAN;s.save();s.translate(N/2,N/2);s.scale(per/k,per/k);s.rotate(-x.rot);s.translate(-x.x,-x.y);s.drawImage(f.img,-2,-2,4,4);s.restore();
    s.fillStyle='rgba(24,26,20,0.3)';s.fillRect(0,0,N,N);
    const lean=seed()*1.2-0.6,path=Array.from({length:13},(_,i)=>{const v=(i/12-0.5)*104;return [N/2+(v*lean+(seed()-0.5)*9)*per,N/2+v*per];});
    for(const [w,ink] of [[9,'rgba(235,240,225,0.35)'],[3.6,'rgba(12,14,10,0.95)']]){s.beginPath();path.forEach((q,i)=>s[i?'lineTo':'moveTo'](...q));s.strokeStyle=ink;s.lineWidth=w;s.stroke();}
    const t=new THREE.CanvasTexture(skin);t.colorSpace=THREE.SRGBColorSpace;
    const left=pieceOf(THREE,kits[x.style],t,{water,polished:false});
    left.position.set(x.x-f.c[0],f.c[1]-x.y,-(shape.top[0]+0.6)*k);left.rotation.z=-x.rot;left.scale.setScalar(k*50);
    left.children.forEach(m=>{m.castShadow=m.receiveShadow=false;m.renderOrder=8;Object.assign(m.material,inside);});out.add(left);
  }
  const skin=new THREE.CanvasTexture(lip);skin.colorSpace=THREE.SRGBColorSpace;
  const R=Math.max(...f.polar)*0.9,sheet=new THREE.PlaneGeometry(R*2,R*2);
  {const p=sheet.attributes.position,uv=sheet.attributes.uv;for(let i=0;i<4;i++)uv.setXY(i,(p.getX(i)+f.c[0]+2)/4,1-(f.c[1]-p.getY(i)+2)/4);}
  sheet.translate(0,0,0.0015);add(sheet,new THREE.MeshStandardMaterial({map:skin,transparent:true,depthWrite:false,roughness:0.8}),4);
  return out;
}
// ---- 在切面上排圖案與雕刻 ----
// 鏡頭永遠正對切面，切面就在 z=0，中心在原點，所以切面座標和畫面座標是單純的等比關係，
// 上面那層 SVG（外框、拖曳、鍵盤）才能分毫不差地疊在石頭上。
// views：每一面 {obj 石頭, q 轉到正面的方向, t 位置}；faces：每一面的輪廓與花紋
const SUNK=0.42;                                    // 排圖案時浮雕先淺淺一層，雕的時候才整個浮出來
export async function mountBench(stage,container,{stone,views,faces,water,puff,stir,release,opts}){
  const {THREE,scene,camera,renderer}=stage,desk=new THREE.Group(),made=new Map(),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maps=faces.map(f=>{const t=new THREE.CanvasTexture(f.img);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;});
  const drill=new THREE.Group();{const steel=new THREE.MeshStandardMaterial({color:0xc9d2d6,metalness:0.9,roughness:0.25}),tip=new THREE.Mesh(new THREE.ConeGeometry(0.035,0.12,14),steel),rod=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.045,1.5,14),steel);
    tip.rotation.x=-Math.PI/2;tip.position.z=0.06;rod.rotation.x=Math.PI/2;rod.position.z=0.86;drill.add(tip,rod);drill.rotation.set(-0.5,0.45,0);drill.visible=false;}
  desk.add(drill);
  let at=0,turn=1,from=null,raf=0,gone=false,dirty=true,last=performance.now(),job=null,view=null,items=[];
  const face=()=>faces[at],ease=t=>t*t*(3-2*t);
  function pose(){views.forEach((v,i)=>{v.obj.visible=views.some((w,j)=>w.obj===v.obj&&j===at);});
    const v=views[at],k=ease(turn);v.obj.quaternion.copy(v.q);v.obj.position.copy(v.t);
    if(k<1&&from){if(from.obj===v.obj){v.obj.quaternion.copy(from.q).slerp(v.q,k);v.obj.position.copy(from.t).lerp(v.t,k);}
      else{v.obj.position.x+=(1-k)*(at?1.6:-1.6);}}
    desk.visible=turn>=1;}
  // 看得到的範圍（切面座標），讓上面那層 SVG 對齊
  function frameFace(){const f=face();let w=0.2,up=0.2,down=0.2;
    f.polar.forEach((r,i)=>{const a=i*Math.PI/48;w=Math.max(w,Math.abs(r*Math.cos(a)));const y=r*Math.sin(a);up=Math.max(up,-y);down=Math.max(down,y);});
    const tan=Math.tan(camera.fov*Math.PI/360),half=Math.max((up+down)/2+0.16,(w+0.16)/camera.aspect),z=half/tan,y=(up-down)/2;
    camera.position.set(0,y,z);
    const low=-down-0.5;stage.table.position.y=Math.min(-1.2,low);stage.contact.position.y=stage.table.position.y+0.02;
    view={x:f.c[0]-half*camera.aspect,y:f.c[1]-y-half,w:half*2*camera.aspect,h:half*2};dirty=true;if(opts.onView)opts.onView(view);}
  const lay=(g,x,depth)=>{const f=faces.find(q=>q.key===x.face),s=x.k*50,c=Math.cos(x.rot),n=Math.sin(x.rot);
    g.position.set(x.x-f.c[0],-(x.y-f.c[1]),x.lift?0.06:0.003);g.rotation.set(0,0,-x.rot);g.scale.set(s,s,s*depth);
    // 顏色直接取底下那塊玉：把切面的花紋對到這一件上，拖到哪裡就是哪裡的色
    const m=x.k*26,t=g.userData.map;t.matrix.set(m*c,m*n,0.5+x.x/4-m/2*(c+n),-m*n,m*c,0.5-x.y/4+m/2*(n-c),0,0,1);};
  const LOOK={rest:[1,1,1],on:[1.25,1.08,0.62],bad:[1.5,0.42,0.36],dead:[0.45,0.42,0.4]};
  const paint=(g,look)=>{for(const m of g.userData.mats){m.color.setRGB(...LOOK[look]);m.emissive.setRGB(...LOOK[look]);}};
  function sync(){for(const x of items){let g=made.get(x.id);
      if(g&&g.userData.style!==x.style){desk.remove(g);dropPiece(g);made.delete(x.id);g=null;}
      if(!g){if(!kits[x.style]){kitOf(stage,x.style).then(()=>{if(!gone)sync();});continue;}
        const map=maps[faces.findIndex(f=>f.key===x.face)].clone();map.matrixAutoUpdate=false;map.needsUpdate=true;
        g=pieceOf(THREE,kits[x.style],map,{water,polished:false});g.userData.map=map;g.userData.style=x.style;made.set(x.id,g);desk.add(g);}
      lay(g,x,SUNK);paint(g,x.look||'rest');g.visible=x.face===face().key;}
    for(const [id,g] of made)if(!items.some(x=>x.id===id)){desk.remove(g);dropPiece(g);made.delete(id);}
    dirty=true;}
  const rnd=(a,b)=>a+Math.random()*(b-a),spot=new THREE.Vector3();
  // 一件一件雕：鑽頭沿著外形走，浮雕慢慢浮出來；崩口的那件變暗、裂開掉下去
  function carveFrame(dt){const j=job;j.t+=dt;
    const list=j.list.filter(x=>x.face===face().key),i=Math.floor(j.t/j.each);
    if(i<list.length){const x=list[i],p=j.t/j.each-i,g=made.get(x.id);
      if(g){const o=CARVE_ART[x.style].outline,q=(p*2%1)*o.length,a=o[Math.floor(q)%o.length],b=o[Math.ceil(q)%o.length],m=q%1,shrink=p<0.5?1:0.55;
        lay(g,x,SUNK+(1-SUNK)*ease(p));
        const ax=(a[0]+(b[0]-a[0])*m)/50*shrink,ay=-(a[1]+(b[1]-a[1])*m)/50*shrink;
        drill.visible=true;drill.position.copy(spot.set(ax,ay,0).applyMatrix4(g.matrix.compose(g.position,g.quaternion,g.scale)));drill.position.z=0.03+0.12*ease(p)+rnd(0,0.012);
        if(Math.random()<dt*40)puff(drill.position,2);
        if(x.broke&&p>0.72){paint(g,'dead');g.position.x+=rnd(-0.012,0.012);if(!x.told){x.told=true;puff(drill.position,14);if(j.onBreak)j.onBreak(x);}}
        if(j.at!==i){if(j.at>=0)settle(list[j.at]);j.at=i;if(j.onItem)j.onItem(x,j.done+i);}}
      return;}
    if(j.at>=0&&list[j.at])settle(list[j.at]);j.at=-1;j.done+=list.length;
    const rest=faces.findIndex((f,k)=>k>at&&j.list.some(x=>x.face===f.key));
    if(rest>=0){j.t=0;drill.visible=false;show(rest);return;}
    // 收尾：成品從石頭裡浮出來、往上拿走，石頭側過來露出挖空的地方；崩口的那件留在石頭上
    if(!j.end)dig();
    drill.visible=false;j.end+=dt;const k=ease(Math.min(1,j.end/0.9)),up=ease(Math.max(0,Math.min(1,(j.end-0.9)/0.8)));tilt(at,up*0.8);
    for(const x of list){const g=made.get(x.id);if(!g)continue;
      if(x.broke)g.visible=false;
      else{g.position.z=0.003+k*0.35;g.position.y=-(x.y-face().c[1])+up*up*view.h*1.3;g.rotation.y=Math.sin(j.end*2.6)*0.32*k;}}
    if(j.end>2.9)finish();}
  // 洞跟著石頭一起轉：掛在石頭底下，先抵消它轉到正面的那個姿勢
  let dug=false;
  function dig(){if(dug)return;dug=true;
    views.forEach((v,i)=>{const list=items.filter(x=>x.face===faces[i].key&&kits[x.style]);if(!list.length)return;
      const g=hollows(THREE,stone,faces[i],list,water);g.quaternion.copy(v.q).invert();g.position.copy(v.t).negate().applyQuaternion(g.quaternion);v.obj.add(g);});}
  const lean=new THREE.Quaternion();
  function tilt(i,k){const v=views[i];lean.setFromEuler(new THREE.Euler(0.34*k,-0.42*k,0));v.obj.quaternion.copy(v.q).premultiply(lean);v.obj.position.copy(v.t).applyQuaternion(lean);v.obj.position.z-=k*0.5;}
  const settle=x=>{const g=made.get(x.id);if(g)lay(g,x,1);};
  const finish=()=>{const j=job;job=null;drill.visible=false;if(j)j.done2();};
  function show(i){if(i===at)return;const v=views[at];from={obj:v.obj,q:v.obj.quaternion.clone(),t:v.obj.position.clone()};at=i;turn=reduced?1:0;frameFace();sync();}
  const frame=now=>{if(gone)return;raf=requestAnimationFrame(frame);const dt=Math.min(0.05,(now-last)/1000);last=now;
    if(turn<1){turn=Math.min(1,turn+dt*2.2);pose();dirty=true;if(turn>=1&&opts.onTurned)opts.onTurned();}
    else if(job){carveFrame(dt);dirty=true;}
    if(stir(dt))dirty=true;
    if(dirty){dirty=false;renderer.render(scene,camera);}};
  calmLights(stage);stage.setSign();scene.add(desk);for(const v of views)v.obj.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
  pose();
  const leave=takeStage(stage,container,frameFace);frame(last);
  return {is3D:true,faces,setState(){},view:()=>view,
    show(key){show(faces.findIndex(f=>f.key===key));},moving:()=>turn<1,
    // list：{id,face,style,x,y,rot,k,look}
    lay(list){items=list;sync();},
    // 動畫只負責演出，結果早就定了。skip() 直接跳到結束
    carve(list,{onItem,onBreak}={}){return new Promise(done=>{items=list.map(x=>({...x,look:'rest'}));sync();
      if(reduced){done();return;}
      const first=faces.findIndex(f=>list.some(x=>x.face===f.key));if(first>=0&&first!==at)show(first);
      job={list:items,t:0,end:0,at:-1,done:0,each:Math.max(0.55,Math.min(1.5,6/list.length)),onItem,onBreak,done2:done};});},
    skip(){if(job)finish();},
    // 雕完的邊料，挖過的每一面各拍一張
    leftover(size){dig();const shots=[];views[0].obj.parent.traverse(o=>{if(o.isPoints)o.visible=false;});
      views.forEach((v,i)=>{if(!items.some(x=>x.face===faces[i].key))return;at=i;turn=1;pose();tilt(i,1);
        shots.push({key:faces[i].key,shot:closeUp(near=>shoot(stage,v.obj.parent,v.obj,size,1.45,near))});});return shots;},
    dispose(){gone=true;cancelAnimationFrame(raf);if(job){const j=job;job=null;j.done2();}
      leave();scene.remove(desk);for(const g of made.values())dropPiece(g);for(const m of maps)m.dispose();
      drill.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});release();}};
}
