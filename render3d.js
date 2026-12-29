// 開玉石 V9 — 3D 鑑定台渲染模組（Three.js 0.160.0，importmap CDN）。
// 只負責渲染：形體/貼圖全由 stone.shapeSeed 與 interior 佈局程序化生成，
// 同一顆石永遠同形，不新增存檔欄位。WebGL/CDN 失敗回傳 null，app 降級 2D。
// 效能預算：手機 DPR≤1.5、原石 detail 18（約 6.5k tris）；桌面 DPR≤2、detail 32。

export const THREE_VERSION='0.160.0';
export const SKIN_3D={
 '黑烏沙皮':{h:38,s:26,l:16,rough:0.94},'蠟皮':{h:45,s:34,l:22,rough:0.55},
 '紅沙皮':{h:16,s:42,l:30,rough:0.9},'水翻沙皮':{h:28,s:36,l:34,rough:0.82},
 '黃白皮':{h:46,s:34,l:48,rough:0.88},'白鹽沙皮':{h:52,s:22,l:52,rough:0.86},
 '黃梨皮':{h:42,s:48,l:40,rough:0.9},'黃沙皮':{h:40,s:44,l:38,rough:0.92},
 '灰綠皮':{h:110,s:18,l:34,rough:0.9}};
export const isMobileUA=ua=>/iPhone|iPad|Android/i.test(ua||'');
export function dprCap(mobile){return mobile?1.5:2;}
export function geometryDetail(mobile){return mobile?18:32;}
// 種水→玉肉材質：水頭越高越透（emissive 透射基底）、越起膠（clearcoat）。
export function jadeMaterialParams(stone,polish=0){
  const water=Math.max(0,Math.min(1,stone.water??0.5));
  const gloss=Math.max(0,Math.min(1,polish||0));
  return {roughness:Math.round((0.66-water*0.3-gloss*0.34)*100)/100,
    clearcoat:Math.round((0.12+water*0.38+gloss*0.5)*100)/100,
    clearcoatRoughness:Math.round((0.62-water*0.3-gloss*0.34)*100)/100,
    emissiveIntensity:Math.round((0.05+water*0.3)*100)/100,ior:1.66};
}
export function flashVisualParams(method){
  return {press:{haloR:0.34,haloA:0.85,torch:60,spread:0.4},
    far:{haloR:0.62,haloA:0.55,torch:38,spread:0.75},
    side:{haloR:0.5,haloA:0.22,torch:26,spread:0.6}}[method]||
    {haloR:0.34,haloA:0.85,torch:60,spread:0.4};
}
// unit 座標（邏輯層 -1..1 / -0.85..0.85）↔ 貼圖 UV
export const unitToUV=(x,y)=>({u:(x+1)/2,v:(y/0.85+1)/2});
export const uvToUnit=(u,v)=>({x:u*2-1,y:(v*2-1)*0.85});

function mulberry(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);
  t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const hash3=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n);};
function noise3(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),
  xf=x-xi,yf=y-yi,zf=z-zi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);
  const L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(hash3(xi,yi,zi),hash3(xi+1,yi,zi),u),L(hash3(xi,yi+1,zi),hash3(xi+1,yi+1,zi),u),v),
           L(L(hash3(xi,yi,zi+1),hash3(xi+1,yi,zi+1),u),L(hash3(xi,yi+1,zi+1),hash3(xi+1,yi+1,zi+1),u),v),w);}
const fbm=(x,y,z)=>noise3(x,y,z)*0.55+noise3(x*2.1,y*2.1,z*2.1)*0.3+noise3(x*4.3,y*4.3,z*4.3)*0.15;

export async function mountStone3D(container,stone,opts={}){
  let THREE;
  try{THREE=await import('three');}catch(e){return null;}
  const mobile=isMobileUA(navigator.userAgent);
  let renderer;
  try{
    renderer=new THREE.WebGLRenderer({antialias:!mobile,alpha:true,
      powerPreference:mobile?'low-power':'high-performance'});
  }catch(e){return null;}
  if(!renderer.getContext())return null;
  const detail=geometryDetail(mobile),texSize=mobile?512:1024;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,dprCap(mobile)));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.domElement.className='stone3d-canvas';
  renderer.domElement.style.touchAction='none';
  container.appendChild(renderer.domElement);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(42,1.32,0.1,60);
  let camZ=6.4;camera.position.set(0,1.1,camZ);
  const key=new THREE.SpotLight(0xfff1d6,90,30,0.55,0.45,1.6);
  key.position.set(3.2,5.5,3.5);key.castShadow=true;
  key.shadow.mapSize.set(mobile?512:1024,mobile?512:1024);scene.add(key);
  scene.add(new THREE.HemisphereLight(0xbfd8c8,0x1a120a,0.55));
  const rim=new THREE.DirectionalLight(0x9fe8c0,1.1);
  rim.position.set(-4,2,-3);scene.add(rim);
  // 拍賣展台
  const ped=new THREE.Mesh(new THREE.CylinderGeometry(1.85,2.05,0.28,48),
    new THREE.MeshStandardMaterial({color:0x14231d,roughness:0.42,metalness:0.15}));
  ped.position.y=-1.62;ped.receiveShadow=true;scene.add(ped);
  const trim=new THREE.Mesh(new THREE.TorusGeometry(1.86,0.022,10,72),
    new THREE.MeshStandardMaterial({color:0xc9a86a,roughness:0.3,metalness:0.9}));
  trim.rotation.x=Math.PI/2;trim.position.y=-1.48;scene.add(trim);

  // ---- 程序化貼圖（seeded，與邏輯層同一份 interior 佈局）----
  const pal=SKIN_3D[stone.skin]||{h:42,s:32,l:36,rough:0.9};
  const traits=stone.traits||{};
  function makeCanvas(){const c=document.createElement('canvas');
    c.width=c.height=texSize;return c;}
  const skinCanvas=makeCanvas(),bumpCanvas=makeCanvas(),inCanvas=makeCanvas();
  function paintSkin(){
    const g=skinCanvas.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x77cd)>>>0);
    g.fillStyle=`hsl(${pal.h},${pal.s}%,${pal.l}%)`;g.fillRect(0,0,S,S);
    for(let i=0;i<220;i++){const x=rng()*S,y=rng()*S,r=24+rng()*110;
      const gr=g.createRadialGradient(x,y,2,x,y,r);
      gr.addColorStop(0,`hsla(${pal.h+rng()*18-9},${pal.s}%,${pal.l-12+rng()*26}%,.5)`);
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    const grainN=mobile?12000:24000;
    const coarse=traits.sandType==='粗砂'?3.2:traits.sandType==='細砂'?1.7:2.2;
    for(let i=0;i<grainN;i++){
      g.fillStyle=`hsla(${pal.h+rng()*26-13},${pal.s}%,${pal.l-16+rng()*48}%,${0.35+rng()*0.55})`;
      g.fillRect(rng()*S,rng()*S,1+rng()*coarse,1+rng()*coarse);}
    // 松花：聚集在色帶投影附近
    const band=stone.interior.band;
    const nSong=Math.round((stone.hints.songHua||0)*150);
    for(let i=0;i<nSong;i++){
      const t=(rng()-0.5)*1.7;
      const px=band.cx+Math.cos(band.angle)*t+(rng()-0.5)*band.width*2.4;
      const py=band.cy+Math.sin(band.angle)*t*0.8+(rng()-0.5)*band.width*2;
      const {u,v}=unitToUV(Math.max(-1,Math.min(1,px)),Math.max(-0.85,Math.min(0.85,py)));
      g.fillStyle=`hsla(142,${58+rng()*28}%,${20+rng()*18}%,${0.32+rng()*0.5})`;
      g.beginPath();g.ellipse(u*S,(1-v)*S,2.5+rng()*9,2+rng()*6,rng()*3,0,7);g.fill();}
    // 蟒帶：隆起帶狀（貼圖明暗 + bump 共同呈現）
    if((stone.hints.mangDai||0)>0.22){
      const {u,v}=unitToUV(band.cx,band.cy);
      g.save();g.lineCap='round';
      for(let layer=3;layer>=1;layer--){
        g.strokeStyle=`hsla(${pal.h+8},${pal.s+14}%,${pal.l+18-layer*5}%,${stone.hints.mangDai*(0.3+layer*0.16)})`;
        g.lineWidth=(5+stone.hints.mangDai*13)*layer/2.2*(S/1024);
        g.beginPath();
        g.moveTo(u*S-Math.cos(band.angle)*S*0.34,(1-v)*S+Math.sin(band.angle)*S*0.3);
        g.quadraticCurveTo(u*S,(1-v)*S,u*S+Math.cos(band.angle)*S*0.34,(1-v)*S-Math.sin(band.angle)*S*0.3);
        g.stroke();}
      g.restore();}
    // 癬斑
    for(let i=0;i<(stone.hints.xian||0)*70;i++){
      const x=rng()*S,y=rng()*S,r=6+rng()*30;
      const gr=g.createRadialGradient(x,y,1,x,y,r);
      gr.addColorStop(0,'rgba(22,18,13,.85)');gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    // 脫沙：皮薄露霧/玉肉的淺色斑
    for(const p of traits.deshaSpots||[]){
      const {u,v}=unitToUV(p.x,p.y),r=p.r*S*0.5;
      const gr=g.createRadialGradient(u*S,(1-v)*S,1,u*S,(1-v)*S,r);
      gr.addColorStop(0,`hsla(${stone.hue},${Math.max(18,stone.sat*0.6)}%,${44+stone.water*22}%,.9)`);
      gr.addColorStop(0.65,`hsla(${pal.h},${pal.s}%,${pal.l+22}%,.55)`);
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(u*S,(1-v)*S,r,0,7);g.fill();}
    // 擦窗：露出玉肉（靠皮綠在窗口處濃豔，與邏輯一致）
    for(const p of stone.windowStrokes||[]){
      const {u,v}=unitToUV(p.x,p.y),r=(p.r||0.055)*S*0.52;
      const patch=stone.interior.skinPatch;
      const nearPatch=patch&&Math.hypot(p.x-patch.cx,(p.y-patch.cy)/0.85)<patch.radius*1.3;
      const gr=g.createRadialGradient(u*S,(1-v)*S,r*0.2,u*S,(1-v)*S,r);
      gr.addColorStop(0,nearPatch?`hsla(142,84%,${40+stone.water*20}%,.98)`:
        `hsla(${stone.hue},${stone.sat}%,${30+stone.water*30}%,.98)`);
      gr.addColorStop(0.82,`hsla(${stone.hue},${stone.sat*0.7}%,${24+stone.water*20}%,.95)`);
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(u*S,(1-v)*S,r,0,7);g.fill();}
    // 髮絲裂（可見綹裂）
    g.strokeStyle='rgba(30,24,18,.55)';
    const vis=(traits.crackTypes||[]).filter(c=>c!=='內綹').length;
    for(let i=0;i<4+vis*4;i++){g.lineWidth=0.8+rng();g.beginPath();
      let x=rng()*S,y=rng()*S;g.moveTo(x,y);
      for(let k=0;k<5;k++){x+=(rng()-0.5)*80;y+=(rng()-0.5)*80;g.lineTo(x,y);}g.stroke();}
  }
  function paintBump(){
    const g=bumpCanvas.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x3f11)>>>0);
    g.fillStyle='#808080';g.fillRect(0,0,S,S);
    const n=mobile?7000:14000;
    for(let i=0;i<n;i++){const v=60+rng()*140|0;
      g.fillStyle=`rgb(${v},${v},${v})`;
      g.fillRect(rng()*S,rng()*S,1+rng()*3,1+rng()*3);}
  }
  function paintInterior(){
    const g=inCanvas.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x51ab)>>>0);
    const L=16+stone.water*36;
    const base=g.createRadialGradient(S*0.42,S*0.4,40,S/2,S/2,S*0.72);
    base.addColorStop(0,`hsl(${stone.hue},${Math.max(6,stone.sat*0.55)}%,${L+26}%)`);
    base.addColorStop(0.55,`hsl(${stone.hue},${Math.max(5,stone.sat*0.7)}%,${L+8}%)`);
    base.addColorStop(1,`hsl(${stone.hue},${Math.max(4,stone.sat*0.45)}%,${Math.max(7,L-12)}%)`);
    g.fillStyle=base;g.fillRect(0,0,S,S);
    const band=stone.interior.band;
    const {u,v}=unitToUV(band.cx,band.cy),bx=u*S,by=(1-v)*S;
    g.save();g.lineCap='round';
    for(let layer=6;layer>=1;layer--){
      g.strokeStyle=`hsla(${stone.hue},${stone.sat}%,${L+20-layer*2}%,${0.1+band.strength*0.14})`;
      g.lineWidth=band.width*S*0.42*(layer/3.2);
      g.beginPath();
      g.moveTo(bx-Math.cos(band.angle)*S*0.55,by+Math.sin(band.angle)*S*0.5);
      g.quadraticCurveTo(bx+(rng()-0.5)*60,by+(rng()-0.5)*50,
        bx+Math.cos(band.angle)*S*0.55,by-Math.sin(band.angle)*S*0.5);
      g.stroke();}
    const root=g.createRadialGradient(bx,by,4,bx,by,band.width*S*0.55);
    root.addColorStop(0,`hsla(${stone.hue},${Math.min(95,stone.sat+15)}%,${L+24}%,${0.55*band.strength})`);
    root.addColorStop(1,'transparent');g.fillStyle=root;
    g.beginPath();g.arc(bx,by,band.width*S*0.55,0,7);g.fill();
    const patch=stone.interior.skinPatch;
    if(patch){const pu=unitToUV(patch.cx,patch.cy);
      const pg=g.createRadialGradient(pu.u*S,(1-pu.v)*S,2,pu.u*S,(1-pu.v)*S,patch.radius*S*0.6);
      pg.addColorStop(0,`hsla(142,82%,${L+22}%,${0.7*patch.strength})`);
      pg.addColorStop(1,'transparent');g.fillStyle=pg;
      g.beginPath();g.arc(pu.u*S,(1-pu.v)*S,patch.radius*S*0.6,0,7);g.fill();}
    g.restore();
    for(let i=0;i<stone.cotton*90;i++){const x=rng()*S,y=rng()*S,r=6+rng()*30;
      const gr=g.createRadialGradient(x,y,1,x,y,r);
      gr.addColorStop(0,'rgba(255,255,255,.45)');gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    for(let i=0;i<stone.blackSpots*22;i++){g.fillStyle='rgba(14,18,15,.85)';
      g.beginPath();g.arc(rng()*S,rng()*S,1.5+rng()*4,0,7);g.fill();}
    g.strokeStyle='rgba(18,24,20,.85)';g.lineCap='round';
    for(const c of stone.interior.crackLines||[]){
      const a=unitToUV(c.x1,c.y1),b=unitToUV(c.x2,c.y2);
      g.lineWidth=1.6+rng()*1.6;g.beginPath();g.moveTo(a.u*S,(1-a.v)*S);
      for(let k=1;k<5;k++){const t=k/5;
        g.lineTo((a.u+(b.u-a.u)*t)*S+(rng()-0.5)*22,((1-a.v)+((1-b.v)-(1-a.v))*t)*S+(rng()-0.5)*22);}
      g.lineTo(b.u*S,(1-b.v)*S);g.stroke();}
    const sheen=g.createRadialGradient(S*0.35,S*0.3,10,S/2,S/2,S*0.75);
    sheen.addColorStop(0,`rgba(255,255,255,${0.12+stone.water*0.3})`);
    sheen.addColorStop(0.5,'transparent');g.fillStyle=sheen;g.fillRect(0,0,S,S);
  }
  paintSkin();paintBump();paintInterior();
  const mkTex=(c,srgb=true)=>{const t=new THREE.CanvasTexture(c);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
  const skinTex=mkTex(skinCanvas),bumpTex=mkTex(bumpCanvas,false),inTex=mkTex(inCanvas);
  const bumpScale=traits.sandType==='粗砂'?1.1:traits.sandType==='細砂'?0.55:0.8;
  const skinMat=new THREE.MeshStandardMaterial({map:skinTex,bumpMap:bumpTex,
    bumpScale,roughness:pal.rough,metalness:0});
  const jp=jadeMaterialParams(stone,opts.polish||0);
  const jadeMat=new THREE.MeshPhysicalMaterial({map:inTex,roughness:jp.roughness,
    metalness:0,clearcoat:jp.clearcoat,clearcoatRoughness:jp.clearcoatRoughness,
    ior:jp.ior,emissive:new THREE.Color().setHSL((stone.hue%360)/360,0.55,0.16),
    emissiveIntensity:jp.emissiveIntensity});

  // ---- 形體：seeded fbm 位移，同一顆石永遠同形 ----
  const seed=(stone.shapeSeed%1000)/137,asp=stone.aspect||1.05;
  function stoneGeometry(half=0){
    const geo=new THREE.IcosahedronGeometry(1.35,detail);
    const pos=geo.attributes.position,v=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);
      const n=v.clone().normalize();
      const d=1+(fbm(n.x*1.6+seed,n.y*1.6,n.z*1.6)-0.5)*0.42
        +(fbm(n.x*5,n.y*5+seed,n.z*5)-0.5)*0.13;
      v.copy(n).multiplyScalar(1.35*d);
      v.x*=1.14*Math.sqrt(asp);v.y*=0.88/Math.sqrt(asp);v.z*=0.96;
      if(half&&Math.sign(v.x)===half)v.x=0;
      pos.setXYZ(i,v.x,v.y,v.z);}
    geo.computeVertexNormals();return geo;
  }
  const group=new THREE.Group();scene.add(group);
  const whole=new THREE.Mesh(stoneGeometry(0),skinMat);
  whole.castShadow=true;group.add(whole);
  let halves=null;
  function ensureHalves(){
    if(halves)return halves;
    halves=[-1,1].map(h=>{
      const m=new THREE.Mesh(stoneGeometry(h),skinMat);m.castShadow=true;
      const face=new THREE.Mesh(new THREE.CircleGeometry(1.16,48),jadeMat);
      face.rotation.y=h<0?Math.PI/2:-Math.PI/2;face.position.x=h*0.006;
      face.scale.set(1,0.86/Math.sqrt(asp),1);
      const holder=new THREE.Group();holder.add(m,face);holder.visible=false;
      group.add(holder);return holder;});
    return halves;
  }
  // 打燈：聚光 + 透光暈（壓燈深透、遠射大暈、側光弱）
  const torch=new THREE.SpotLight(0xffffff,0,14,0.42,0.7,1.2);
  group.add(torch);group.add(torch.target);
  const halo=new THREE.Mesh(new THREE.CircleGeometry(0.52,36),
    new THREE.MeshBasicMaterial({color:0x3fe08a,transparent:true,opacity:0,
      blending:THREE.AdditiveBlending,depthWrite:false}));
  halo.visible=false;group.add(halo);
  // 切線
  const cutLineObj=new THREE.Line(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({color:0xffd166}));
  cutLineObj.visible=false;group.add(cutLineObj);
  function surfacePoint(x,y){
    const z=Math.sqrt(Math.max(0.04,1-x*x-(y/0.85)*(y/0.85)));
    return new THREE.Vector3(x*1.5,y*1.32,z*1.32);
  }
  function updateCutLine(line){
    if(!line){cutLineObj.visible=false;return;}
    const pts=[],nx=-Math.sin(line.angle),ny=Math.cos(line.angle);
    for(let i=0;i<=40;i++){const t=-1+2*i/40;
      const x=nx*line.offset+Math.cos(line.angle)*t;
      const y=ny*line.offset+Math.sin(line.angle)*t*0.85;
      if(x*x+(y/0.85)*(y/0.85)>1.02)continue;
      pts.push(surfacePoint(x,y).multiplyScalar(1.015));}
    cutLineObj.geometry.dispose();
    cutLineObj.geometry=new THREE.BufferGeometry().setFromPoints(pts);
    cutLineObj.visible=pts.length>1;
  }

  let state={mode:opts.mode||'rotate',revealed:opts.revealed||0,
    split:opts.split||0,cutLine:opts.cutLine||null,
    flashMethod:opts.flashMethod||'press',flashPos:null,magnifier:null};
  let rotX=0.12,rotY=-0.4,velY=0,dragging=false,disposed=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function applyState(){
    const showHalves=state.revealed>=1||state.split>0;
    whole.visible=!showHalves;
    if(showHalves){ensureHalves().forEach((h,i)=>{
      h.visible=true;const side=i===0?-1:1,s=state.split;
      const line=state.cutLine||{angle:Math.PI/2,offset:0};
      const nx=-Math.sin(line.angle),ny=Math.cos(line.angle);
      h.position.set(nx*side*s*1.0,ny*side*s*0.7+Math.sin(s*Math.PI)*0.1,0);
      h.rotation.y=side*s*0.8;});}
    else if(halves)halves.forEach(h=>h.visible=false);
    updateCutLine(state.mode==='cut'&&!showHalves?state.cutLine:null);
    const fp=flashVisualParams(state.flashMethod);
    const showFlash=state.mode==='flash'&&state.flashPos&&!showHalves;
    halo.visible=!!showFlash;
    if(showFlash){
      const p=surfacePoint(state.flashPos.x,state.flashPos.y);
      halo.position.copy(p).multiplyScalar(1.02);
      halo.lookAt(p.clone().multiplyScalar(2.2).add(new THREE.Vector3(0,0,2)));
      halo.scale.setScalar(fp.haloR/0.52);
      halo.material.opacity=fp.haloA*(0.35+(state.flashIntensity||0.4)*0.65);
      halo.material.color.setHSL(((state.flashHue??stone.hue)%360)/360,0.75,0.55);
      torch.position.copy(p).add(new THREE.Vector3(0.4,0.5,2.6));
      torch.target.position.copy(p);
      torch.angle=fp.spread;torch.intensity=fp.torch;
    }else torch.intensity=0;
    const targetZ=state.mode==='mag'&&state.magnifier?4.1:camZ;
    camera.position.z+=(targetZ-camera.position.z)*0.25;
  }
  // ---- 指標互動：旋轉/打燈/擦窗/畫線都回報 unit 座標給 app 決策 ----
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const pointers=new Map();let lastDist=0,lastPt=null;
  function pickUnit(e){
    const rect=renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX-rect.left)/rect.width)*2-1,
      -((e.clientY-rect.top)/rect.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObject(whole,false)[0];
    if(hit&&hit.uv)return {...uvToUnit(hit.uv.x,hit.uv.y),
      px:e.clientX-rect.left,py:e.clientY-rect.top};
    // 沒打中石面時用正面平面近似，擦窗/打燈邊緣仍可用
    return {x:ndc.x*1.05,y:ndc.y*0.78,
      px:e.clientX-rect.left,py:e.clientY-rect.top};
  }
  const el=renderer.domElement;
  el.addEventListener('pointerdown',e=>{
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>1)return;
    dragging=true;lastPt={x:e.clientX,y:e.clientY};
    if(opts.onPointer)opts.onPointer('down',pickUnit(e));});
  el.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    const prev=pointers.get(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){
      const pts=[...pointers.values()];
      const dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      if(lastDist)camZ=Math.max(3.6,Math.min(9,camZ*lastDist/dist));
      lastDist=dist;return;}
    if(!dragging)return;
    if(state.mode==='rotate'){
      velY=(e.clientX-prev.x)*0.00012;
      rotY+=(e.clientX-prev.x)*0.008;
      rotX=Math.max(-1.1,Math.min(1.1,rotX+(e.clientY-prev.y)*0.006));
    }
    if(opts.onPointer)opts.onPointer('move',pickUnit(e));
  });
  const endPointer=e=>{
    pointers.delete(e.pointerId);lastDist=0;
    if(pointers.size===0){dragging=false;
      if(opts.onPointer)opts.onPointer('up',pickUnit(e));}};
  el.addEventListener('pointerup',endPointer);
  el.addEventListener('pointercancel',endPointer);
  el.addEventListener('wheel',e=>{e.preventDefault();
    camZ=Math.max(3.6,Math.min(9,camZ*(e.deltaY<0?0.92:1.09)));},{passive:false});

  function resize(){
    const w=container.clientWidth||540,h=container.clientHeight||410;
    renderer.setSize(w,h,false);
    el.style.width=w+'px';el.style.height=h+'px';
    camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  resize();
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
  if(ro)ro.observe(container);
  const clock=new THREE.Clock();let raf=0;
  function animate(){
    if(disposed)return;
    raf=requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),0.05);
    if(!dragging&&!reduced){rotY+=velY;velY*=0.94;
      if(Math.abs(velY)<0.0004&&state.mode==='rotate')rotY+=dt*0.1;}
    group.rotation.set(rotX,rotY,0);
    applyState();
    renderer.render(scene,camera);
  }
  animate();
  return {
    is3D:true,
    setState(patch){Object.assign(state,patch);},
    getState(){return {...state};},
    refreshWindow(){paintSkin();skinTex.needsUpdate=true;},
    setPolish(gloss){const p=jadeMaterialParams(stone,gloss);
      jadeMat.roughness=p.roughness;jadeMat.clearcoat=p.clearcoat;
      jadeMat.clearcoatRoughness=p.clearcoatRoughness;},
    dispose(){
      disposed=true;cancelAnimationFrame(raf);
      if(ro)ro.disconnect();
      scene.traverse(o=>{
        if(o.geometry)o.geometry.dispose();
        if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];
          ms.forEach(m=>{for(const k of['map','bumpMap'])if(m[k])m[k].dispose();m.dispose();});}});
      renderer.dispose();
      if(el.parentNode)el.parentNode.removeChild(el);
    }};
}
