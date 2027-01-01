// 雕刻的 3D 畫面：成品模型、成品封面，以及在玉石切面上排圖案與雕刻的固定視角。
// 高低起伏來自 carve-model.js；舞台（渲染器、燈光、工坊）由 render3d.js 建好傳進來。
import {CARVE_ART} from './carve-art.js?v=43';
import {MODEL_SIZE as N} from './carve-model.js?v=43';

const canvasOf=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
// 模型在背景執行緒算，一款只算一次；不能用背景執行緒時就地算
const shapes={},cells=globalThis.matchMedia?.('(pointer:coarse)').matches?110:160;
let worker=null;
const here=async style=>(await import('./carve-model.js?v=43')).carveKit(style,cells);
export const carveShape=style=>shapes[style]??=new Promise(done=>{
  const fail=()=>done(here(style));
  try{
    worker??=new Worker(new URL('./carve-worker.js?v=43',import.meta.url),{type:'module'});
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
// 前後兩片合成一件；兩片共用一張顏色圖
function pieceOf(THREE,kit,map,look){
  const g=new THREE.Group();
  g.userData.mats=kit.sides.map((geo,i)=>{const mat=carveMaterial(THREE,map,kit.normals[i],look),mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);return mat;});
  return g;
}
export const carveMaterial=(THREE,map,normalMap,{water=0.5,polished=true}={})=>new THREE.MeshPhysicalMaterial({map,normalMap,normalMapType:THREE.ObjectSpaceNormalMap,
  roughness:polished?0.2:0.42,metalness:0,clearcoat:polished?0.75:0.25,clearcoatRoughness:polished?0.1:0.35,ior:1.66,
  emissive:new THREE.Color(0xffffff),emissiveMap:map,emissiveIntensity:0.05+water*0.12,envMapIntensity:0.55+water*0.4});
const dropPiece=g=>{for(const m of g.userData.mats){if(m.map)m.map.dispose();m.dispose();}};
// ---- 成品的顏色：雕的時候那塊料上的色，刻槽裡深一點 ----
export function carvedColors(st,shape){
  const {tint}=st.carved,small=canvasOf(5),sg=small.getContext('2d'),L=30+st.water*30;
  tint.forEach((v,i)=>{const k=v/99;
    sg.fillStyle=`hsl(${st.hue},${Math.min(92,st.sat*(0.4+0.75*k)+8*k)}%,${L+(1-k)*16}%)`;sg.fillRect(i%5,Math.floor(i/5),1,1);});
  const c=canvasOf(N),g=c.getContext('2d');g.imageSmoothingQuality='high';
  const e=N*(136-104)/2/104;g.drawImage(small,0,0,5,5,-e,-e,N+e*2,N+e*2);
  let seed=(st.shapeSeed||1)>>>0;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<46;i++){const x=rnd()*N,y=rnd()*N,r=10+rnd()*46,a=0.03+rnd()*(0.05+(st.cotton||0)*0.1),q=g.createRadialGradient(x,y,0,x,y,r);
    const tone=rnd()<0.7?'255,255,255':'10,60,30';q.addColorStop(0,`rgba(${tone},${a})`);q.addColorStop(1,`rgba(${tone},0)`);g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}
  const s=canvasOf(N),d=new ImageData(N,N);for(let k=0;k<N*N;k++){d.data[k*4+1]=22;d.data[k*4+2]=8;d.data[k*4+3]=shape.groove[k]*0.43;}
  s.getContext('2d').putImageData(d,0,0);g.drawImage(s,0,0);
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
export function shoot({THREE,renderer,scene,camera},root,target,size,exposure){
  const back=scene.background,seen=scene.children.filter(o=>o!==root&&!o.isLight&&o.visible),at=camera.position.clone(),aspect=camera.aspect;
  const all=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
  const w=Math.min(size.w/ratio,all.x,all.y*size.w/size.h),h=w*size.h/size.w;
  for(const o of seen)o.visible=false;
  scene.background=null;scene.add(root);root.updateMatrixWorld(true);
  camera.aspect=size.w/size.h;
  const box=new THREE.Box3().setFromObject(target,true),mid=box.getCenter(new THREE.Vector3()),span=box.getSize(new THREE.Vector3());
  const tall=Math.max(span.y,span.x/camera.aspect)/2;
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
const TILT={平安扣:[0.3,-0.62],手鐲:[0.75,-0.35],吊墜:[0.08,-0.5],玉牌:[0.08,-0.5],觀音牌:[0.08,-0.45],貔貅:[0.14,0.42],擺件:[0.14,-0.42]};
// 成品：opts.cover 拍一張封面；否則放到檯面上，可以拖著轉、滾輪縮放
export async function mountCarving(stage,container,st,opts){
  const {THREE,scene,camera,renderer}=stage,kit=await kitOf(stage,st.carved.style);
  if(stage.lost||!(opts.wanted?opts.wanted():true))return null;
  const map=new THREE.CanvasTexture(carvedColors(st,kit.shape));map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const piece=pieceOf(THREE,kit,map,{water:st.water}),root=new THREE.Group();root.add(piece);
  const [rx,ry]=TILT[st.carved.style];piece.rotation.set(rx,ry,0);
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
// ---- 在切面上排圖案與雕刻 ----
// 鏡頭永遠正對切面，切面就在 z=0，中心在原點，所以切面座標和畫面座標是單純的等比關係，
// 上面那層 SVG（外框、拖曳、鍵盤）才能分毫不差地疊在石頭上。
// views：每一面 {obj 石頭, q 轉到正面的方向, t 位置}；faces：每一面的輪廓與花紋
const SUNK=0.42;                                    // 排圖案時浮雕先淺淺一層，雕的時候才整個浮出來
export async function mountBench(stage,container,{views,faces,water,puff,stir,release,opts}){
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
    // 收尾：剩下的邊料退到後面，成品往前浮出來
    drill.visible=false;j.end+=dt;const k=ease(Math.min(1,j.end/1.1)),v=views[at];v.obj.position.z=v.t.z-k*2.6;v.obj.position.y=v.t.y-k*k*0.9;
    for(const x of list){const g=made.get(x.id);if(!g)continue;
      if(x.broke){x.v=(x.v||0)+dt*5;g.position.y-=x.v*dt;g.rotation.z+=dt*1.6;}
      else{g.position.z=0.003+k*0.35;g.rotation.y=Math.sin(j.end*2.6)*0.32*k;}}
    if(j.end>1.7)finish();}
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
    dispose(){gone=true;cancelAnimationFrame(raf);if(job){const j=job;job=null;j.done2();}
      leave();scene.remove(desk);for(const g of made.values())dropPiece(g);for(const m of maps)m.dispose();
      drill.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});release();}};
}
