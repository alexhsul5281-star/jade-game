// 開玉石 V10 — 3D 鑑定台渲染模組（真實參考重做：啞光土色皮殼/油漆編號/木桌/濕潤玉肉/貼燈強暈）（Three.js 0.160.0，importmap CDN）。
// 只負責渲染：形體/貼圖全由 stone.shapeSeed 與 interior 佈局程序化生成，
// 同一顆石永遠同形，不新增存檔欄位。WebGL/CDN 失敗回傳 null，app 降級 2D。
// 效能預算：手機 DPR≤1.5、原石 detail 18（約 6.5k tris）；桌面 DPR≤2、detail 32。

export const THREE_VERSION='0.160.0';
export const SKIN_3D={
 '黑烏沙皮':{h:35,s:12,l:12,rough:0.97},'蠟皮':{h:42,s:22,l:20,rough:0.62},
 '紅沙皮':{h:14,s:30,l:24,rough:0.95},'水翻沙皮':{h:26,s:22,l:28,rough:0.9},
 '黃白皮':{h:44,s:24,l:42,rough:0.94},'白鹽沙皮':{h:48,s:14,l:46,rough:0.93},
 '黃梨皮':{h:40,s:34,l:33,rough:0.95},'黃沙皮':{h:38,s:30,l:31,rough:0.96},
 '灰綠皮':{h:95,s:10,l:27,rough:0.95}};
export const isMobileUA=ua=>/iPhone|iPad|Android/i.test(ua||'');
export function dprCap(mobile){return mobile?1.5:2;}
export function geometryDetail(mobile){return mobile?18:32;}
// 種水→玉肉材質：水頭越高越透（emissive 透射基底）、越起膠（clearcoat）。
export function jadeMaterialParams(stone,polish=0){
  const water=Math.max(0,Math.min(1,stone.water??0.5));
  const gloss=Math.max(0,Math.min(1,polish||0));
  return {roughness:Math.round(Math.max(0.05,0.44-water*0.2-gloss*0.28)*100)/100,
    clearcoat:Math.round(Math.min(1,0.35+water*0.35+gloss*0.45)*100)/100,
    clearcoatRoughness:Math.round(Math.max(0.04,0.4-water*0.18-gloss*0.28)*100)/100,
    emissiveIntensity:Math.round((0.05+water*0.3)*100)/100,ior:1.66};
}
export function flashVisualParams(method){
  return {press:{haloR:0.3,haloA:1,torch:70,spread:0.34,dim:0.32},
    far:{haloR:0.58,haloA:0.62,torch:40,spread:0.7,dim:0.55},
    side:{haloR:0.46,haloA:0.26,torch:26,spread:0.55,dim:0.8}}[method]||
    {haloR:0.3,haloA:1,torch:70,spread:0.34,dim:0.32};
}
// unit 座標（邏輯層 -1..1 / -0.85..0.85）↔ 貼圖 UV
export const unitToUV=(x,y)=>({u:(x+1)/2,v:(y/0.85+1)/2});
export const uvToUnit=(u,v)=>({x:u*2-1,y:(v*2-1)*0.85});

// 切線模式：石頭轉正（貼圖 u=0.5、unit x=0 朝向鏡頭），正面看到的是 x -0.5..0.5。
// sx、sy 是正面輪廓內的位置（-1..1，向右、向上為正）。
const unitClamp=v=>Math.max(-1,Math.min(1,v));
export const cutScreenToUnit=(sx,sy)=>({x:Math.asin(unitClamp(sx))/Math.PI,
  y:Math.asin(unitClamp(sy))/(Math.PI/2)*0.85});
export const cutUnitToScreen=(x,y)=>({sx:Math.sin(x*Math.PI),
  sy:Math.sin(unitClamp(y/0.85)*Math.PI/2),front:Math.abs(x)<=0.5});
// 起筆或收筆在石頭外：沿筆畫方向裁到輪廓（單位圓）上，切線才不會歪。
export function clipCutStroke(a,b){
  const dx=b.sx-a.sx,dy=b.sy-a.sy,A=dx*dx+dy*dy;
  const B=a.sx*dx+a.sy*dy,D=B*B-A*(a.sx*a.sx+a.sy*a.sy-1);
  if(A<1e-9||D<=0)return [a,b];
  const q=Math.sqrt(D),t0=Math.max(0,(-B-q)/A),t1=Math.min(1,(-B+q)/A);
  if(t0>=t1)return [a,b];
  const at=t=>({sx:a.sx+dx*t,sy:a.sy+dy*t});
  return [at(t0),at(t1)];
}

// 油漆編號：真實原石常有白/黃漆圈號與記號，seeded 確定性（同石同號）。
export function paintMark(stone){
  const r=mulberry(((stone.shapeSeed||0)^0x9a17)>>>0);
  const num=1+Math.floor(r()*240);
  const chars=['土','木','水','山','玉','場','口','老','新','坑'];
  return {num,label:chars[Math.floor(r()*chars.length)]+chars[Math.floor(r()*chars.length)],
    color:r()<0.72?'#f2ede2':'#e8c33c',u:0.3+r()*0.4,v:0.55+r()*0.3,rot:(r()-0.5)*0.7};
}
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
  renderer.toneMappingExposure=1.0;
  renderer.domElement.className='stone3d-canvas';
  renderer.domElement.style.touchAction='none';
  container.appendChild(renderer.domElement);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(42,1.32,0.1,60);
  let camZ=6.4;camera.position.set(0,1.1,camZ);
  const key=new THREE.SpotLight(0xfff3e0,70,30,0.5,0.55,1.6);
  key.position.set(3.0,5.2,3.2);key.castShadow=true;
  key.shadow.mapSize.set(mobile?512:1024,mobile?512:1024);
  key.shadow.radius=4;scene.add(key);
  const hemi=new THREE.HemisphereLight(0xcfd8d2,0x241a10,0.34);scene.add(hemi);
  const fill=new THREE.DirectionalLight(0xdfe8ff,0.32);
  fill.position.set(-3.5,1.2,3);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffffff,0.85);
  rim.position.set(-4,2.4,-3.5);scene.add(rim);
  const baseLights={key:70,hemi:0.34,fill:0.32,rim:0.85};
  // 木桌：真實原石多放在淺色木板上（程序化木紋 + 接觸陰影），深色背景襯托。
  const woodCanvas=document.createElement('canvas');woodCanvas.width=woodCanvas.height=512;
  {const g=woodCanvas.getContext('2d'),wr=mulberry(12345);
   g.fillStyle='#8a6b4a';g.fillRect(0,0,512,512);
   for(let p=0;p<4;p++){const y0=p*128;
     g.fillStyle=`hsl(${30+wr()*8},${30+wr()*14}%,${30+wr()*10}%)`;g.fillRect(0,y0,512,128);
     for(let i=0;i<46;i++){g.strokeStyle=`hsla(28,36%,${16+wr()*26}%,${0.16+wr()*0.3})`;
       g.lineWidth=0.7+wr()*2.2;g.beginPath();
       const yy=y0+wr()*128;g.moveTo(0,yy);
       g.bezierCurveTo(150,yy+(wr()-0.5)*9,360,yy+(wr()-0.5)*9,512,yy+(wr()-0.5)*6);g.stroke();}
     g.fillStyle='rgba(20,12,6,.75)';g.fillRect(0,y0,512,2.5);}
   for(let i=0;i<5;i++){const x=wr()*512,y=wr()*512;
     const kg=g.createRadialGradient(x,y,1,x,y,9+wr()*12);
     kg.addColorStop(0,'rgba(46,30,16,.85)');kg.addColorStop(1,'transparent');
     g.fillStyle=kg;g.beginPath();g.arc(x,y,22,0,7);g.fill();}}
  const woodTex=new THREE.CanvasTexture(woodCanvas);
  woodTex.wrapS=woodTex.wrapT=THREE.RepeatWrapping;woodTex.repeat.set(2.2,2.2);
  woodTex.colorSpace=THREE.SRGBColorSpace;
  const table=new THREE.Mesh(new THREE.PlaneGeometry(15,10),
    new THREE.MeshStandardMaterial({map:woodTex,roughness:0.86,metalness:0}));
  table.rotation.x=-Math.PI/2;table.position.y=-1.46;table.receiveShadow=true;scene.add(table);
  const contact=new THREE.Mesh(new THREE.CircleGeometry(1.72,40),
    new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.42,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=-1.44;scene.add(contact);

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
      g.beginPath();g.arc(u*S,(1-v)*S,r,0,7);g.fill();
      g.strokeStyle='rgba(28,24,18,.65)';g.lineWidth=Math.max(1.4,r*0.09);
      g.beginPath();g.arc(u*S,(1-v)*S,r*0.97,0,7);g.stroke();
      const sp=g.createRadialGradient(u*S-r*0.34,(1-v)*S-r*0.4,1,u*S,(1-v)*S,r*0.85);
      sp.addColorStop(0,'rgba(255,255,255,.8)');sp.addColorStop(0.4,'rgba(255,255,255,.14)');
      sp.addColorStop(1,'transparent');g.fillStyle=sp;
      g.beginPath();g.arc(u*S,(1-v)*S,r,0,7);g.fill();}
    // 坑洞與刮痕、白色礦物殘留（真實風化殼）
    for(let i=0;i<260;i++){const x=rng()*S,y=rng()*S,r=1.5+rng()*5;
      g.fillStyle=`rgba(12,9,6,${0.35+rng()*0.45})`;
      g.beginPath();g.ellipse(x,y,r,r*0.7,rng()*3,0,7);g.fill();
      g.fillStyle=`hsla(${pal.h},${pal.s}%,${Math.min(78,pal.l+34)}%,.5)`;
      g.fillRect(x-r*0.7,y+r*0.55,r*1.2,1);}
    g.lineCap='round';
    for(let i=0;i<36;i++){const x=rng()*S,y=rng()*S,a=rng()*Math.PI,len=14+rng()*70;
      g.strokeStyle=rng()<0.5?`rgba(235,228,212,${0.14+rng()*0.3})`:`rgba(16,12,8,${0.2+rng()*0.35})`;
      g.lineWidth=0.7+rng()*1.4;g.beginPath();g.moveTo(x,y);
      g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len);g.stroke();}
    for(let i=0;i<26;i++){const x=rng()*S,y=rng()*S,r=8+rng()*42;
      const gr=g.createRadialGradient(x,y,1,x,y,r);
      gr.addColorStop(0,`rgba(232,226,214,${0.12+rng()*0.26})`);gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    // 油漆編號（圈號+數字+記號，漆面磨損）
    {const mk=paintMark(stone),mx=mk.u*S,my=(1-mk.v)*S,fs=S*0.052;
     g.save();g.translate(mx,my);g.rotate(mk.rot);
     g.strokeStyle=mk.color;g.fillStyle=mk.color;g.globalAlpha=0.88;
     g.lineWidth=fs*0.13;g.beginPath();g.arc(0,-fs*0.72,fs*0.62,0,7);g.stroke();
     g.font=`700 ${fs}px sans-serif`;g.textAlign='center';g.textBaseline='middle';
     g.fillText(String(mk.num),0,-fs*0.7);
     g.font=`700 ${fs*1.18}px sans-serif`;g.fillText(mk.label,0,fs*0.72);
     g.globalCompositeOperation='destination-out';
     for(let i=0;i<240;i++){g.globalAlpha=0.25+rng()*0.6;
       g.fillRect((rng()-0.5)*fs*3.4,-fs*1.5+rng()*fs*3,1+rng()*2.4,1+rng()*2.4);}
     g.restore();g.globalAlpha=1;g.globalCompositeOperation='source-over';}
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
    for(let i=0;i<n;i++){const v=34+rng()*196|0;
      g.fillStyle=`rgb(${v},${v},${v})`;
      g.fillRect(rng()*S,rng()*S,1+rng()*3.6,1+rng()*3.6);}
    for(let i=0;i<420;i++){const x=rng()*S,y=rng()*S,r=2+rng()*8;
      const gr=g.createRadialGradient(x,y,0.5,x,y,r);
      gr.addColorStop(0,'rgba(0,0,0,.95)');gr.addColorStop(0.75,'rgba(60,60,60,.55)');
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(x,y,r,0,7);g.fill();}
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
    // 晶體感：細小閃點（種老細膩、種嫩粗晶）
    const crys=Math.round(2600-(stone.water*1500));
    for(let i=0;i<crys;i++){const x=rng()*S,y=rng()*S;
      g.fillStyle=rng()<0.55?`rgba(255,255,255,${0.1+rng()*0.42})`:
        `hsla(${stone.hue},${stone.sat}%,${L+30+rng()*26}%,${0.14+rng()*0.4})`;
      g.fillRect(x,y,1+rng()*2.2,1+rng()*2.2);}
    // 棉絮拉絲
    g.lineCap='round';
    for(let i=0;i<stone.cotton*46;i++){const x=rng()*S,y=rng()*S,a=rng()*Math.PI,len=16+rng()*64;
      g.strokeStyle=`rgba(255,255,255,${0.1+rng()*0.26})`;g.lineWidth=1+rng()*3.4;
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+Math.cos(a)*len*0.5,y+Math.sin(a)*len*0.5+(rng()-0.5)*16,
        x+Math.cos(a)*len,y+Math.sin(a)*len);g.stroke();}
    const sheen=g.createRadialGradient(S*0.35,S*0.3,10,S/2,S/2,S*0.75);
    sheen.addColorStop(0,`rgba(255,255,255,${0.12+stone.water*0.3})`);
    sheen.addColorStop(0.5,'transparent');g.fillStyle=sheen;g.fillRect(0,0,S,S);
  }
  paintSkin();paintBump();paintInterior();
  const mkTex=(c,srgb=true)=>{const t=new THREE.CanvasTexture(c);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
  const skinTex=mkTex(skinCanvas),bumpTex=mkTex(bumpCanvas,false),inTex=mkTex(inCanvas);
  const bumpScale=traits.sandType==='粗砂'?2.1:traits.sandType==='細砂'?1.0:1.55;
  const skinMat=new THREE.MeshStandardMaterial({map:skinTex,bumpMap:bumpTex,
    bumpScale,roughness:pal.rough,metalness:0});
  const jp=jadeMaterialParams(stone,opts.polish||0);
  const jadeMat=new THREE.MeshPhysicalMaterial({map:inTex,roughness:jp.roughness,
    metalness:0,clearcoat:jp.clearcoat,clearcoatRoughness:jp.clearcoatRoughness,
    ior:jp.ior,emissive:new THREE.Color().setHSL((stone.hue%360)/360,0.55,0.16),
    emissiveIntensity:jp.emissiveIntensity});

  // ---- 形體：seeded fbm 位移，同一顆石永遠同形 ----
  const seed=(stone.shapeSeed%1000)/137,asp=stone.aspect||1.05;
  // 單位方向 n → 石頭表面上的點
  function displace(n,v=new THREE.Vector3()){
      const d=1+(fbm(n.x*1.35+seed,n.y*1.35,n.z*1.35)-0.5)*0.58
        +(fbm(n.x*3.4,n.y*3.4+seed,n.z*3.4)-0.5)*0.24
        +(Math.abs(fbm(n.x*2.2+seed*2,n.y*2.2,n.z*2.2)-0.5)-0.25)*0.16
        +(fbm(n.x*8,n.y*8+seed,n.z*8)-0.5)*0.07;
      v.copy(n).multiplyScalar(1.35*d);
      v.x*=1.16*Math.sqrt(asp);v.y*=0.86/Math.sqrt(asp);v.z*=0.94;
      v.x+=Math.sin(n.y*2.1+seed)*0.07;v.z+=Math.cos(n.x*1.8+seed)*0.05;
      if(v.y<-0.92)v.y=-0.92+(v.y+0.92)*0.42; // 底面略平，穩坐木桌
      return v;
  }
  function stoneGeometry(half=0){
    const geo=new THREE.IcosahedronGeometry(1.35,detail);
    const pos=geo.attributes.position,v=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);
      displace(v.clone().normalize(),v);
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
  // 打燈光暈：徑向漸層貼圖（白熱核心→青綠透光→迅速衰減），非均勻圓盤
  const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=256;
  {const g=haloCanvas.getContext('2d');
   const gr=g.createRadialGradient(128,128,2,128,128,128);
   gr.addColorStop(0,'rgba(255,255,248,1)');gr.addColorStop(0.16,'rgba(240,255,238,.92)');
   gr.addColorStop(0.34,'rgba(190,255,205,.55)');gr.addColorStop(0.62,'rgba(120,240,170,.2)');
   gr.addColorStop(1,'rgba(80,220,150,0)');
   g.fillStyle=gr;g.fillRect(0,0,256,256);}
  const haloTex=new THREE.CanvasTexture(haloCanvas);
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),
    new THREE.MeshBasicMaterial({map:haloTex,color:0x3fe08a,transparent:true,opacity:0,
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
  whole.geometry.computeBoundingBox();
  const box=whole.geometry.boundingBox;       // 轉正後：local z 是畫面水平，local y 是垂直
  const sil={cz:(box.min.z+box.max.z)/2,hz:(box.max.z-box.min.z)/2,
    cy:(box.min.y+box.max.y)/2,hy:(box.max.y-box.min.y)/2};
  let cutKey='';
  function updateCutLine(line){
    if(!line){cutLineObj.visible=false;cutKey='';return;}
    const key=line.angle+':'+line.offset;if(key===cutKey)return;cutKey=key;
    const pts=[],nx=-Math.sin(line.angle),ny=Math.cos(line.angle);
    for(let i=0;i<=160;i++){const t=-1.4+2.8*i/160;
      const x=nx*line.offset+Math.cos(line.angle)*t;
      const y=ny*line.offset+Math.sin(line.angle)*t;
      if(Math.abs(x)>1||Math.abs(y)>0.85)continue;
      const s=cutUnitToScreen(x,y),r2=s.sx*s.sx+s.sy*s.sy;
      if(r2>1)continue;
      // 深度取石頭表面，畫面位置照同一套換算，線才會落在手指畫的地方
      const p=displace(new THREE.Vector3((s.front?-1:1)*Math.sqrt(1-r2),s.sy,s.sx).normalize());
      pts.push(new THREE.Vector3(p.x+(s.front?-0.12:0.12),sil.cy+s.sy*sil.hy,sil.cz+s.sx*sil.hz));}
    cutLineObj.geometry.dispose();
    cutLineObj.geometry=new THREE.BufferGeometry().setFromPoints(pts);
    cutLineObj.visible=pts.length>1;
  }

  let state={mode:opts.mode||'rotate',revealed:opts.revealed||0,
    split:opts.split||0,cutLine:opts.cutLine||null,
    flashMethod:opts.flashMethod||'press',flashPos:null,magnifier:null};
  let rotX=0.12,rotY=-0.4,velY=0,dragging=false,disposed=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const facingX=()=>-Math.atan2(camera.position.y,camera.position.z); // 正對鏡頭的俯仰角
  // 畫切線時轉正；鋸開後轉回斜角，才看得到兩半分開。
  function easeCutPose(){
    const open=state.revealed>=1||state.split>0;
    const tx=open?0.12:facingX(),ty=open?-0.4:Math.PI/2;
    const dy=Math.atan2(Math.sin(ty-rotY),Math.cos(ty-rotY)),k=reduced?1:0.18;
    rotX+=(tx-rotX)*k;rotY+=dy*k;velY=0;
  }
  function applyState(){
    const showHalves=state.revealed>=1||state.split>0;
    whole.visible=!showHalves;
    if(showHalves){ensureHalves().forEach((h,i)=>{
      h.visible=true;const side=i===0?-1:1,raw=Math.max(0,Math.min(1,state.split)),s=raw*raw*(3-2*raw);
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
      halo.scale.setScalar(fp.haloR/0.3);
      halo.material.opacity=fp.haloA*(0.35+(state.flashIntensity||0.4)*0.65);
      halo.material.color.setHSL(((state.flashHue??stone.hue)%360)/360,0.75,0.55);
      torch.position.copy(p).add(new THREE.Vector3(0.4,0.5,2.6));
      torch.target.position.copy(p);
      torch.angle=fp.spread;torch.intensity=fp.torch;
      const dim=fp.dim??1;
      key.intensity=baseLights.key*dim;hemi.intensity=baseLights.hemi*dim;
      fill.intensity=baseLights.fill*dim;rim.intensity=baseLights.rim*dim;
    }else{torch.intensity=0;
      key.intensity=baseLights.key;hemi.intensity=baseLights.hemi;
      fill.intensity=baseLights.fill;rim.intensity=baseLights.rim;}
    const targetZ=state.mode==='mag'&&state.magnifier?4.1:camZ;
    camera.position.z+=(targetZ-camera.position.z)*0.25;
  }
  // ---- 指標互動：旋轉/打燈/擦窗/畫線都回報 unit 座標給 app 決策 ----
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const pointers=new Map();let lastDist=0,lastPt=null,cutStart=null;
  function pickUnit(e,phase){
    const rect=renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX-rect.left)/rect.width)*2-1,
      -((e.clientY-rect.top)/rect.height)*2+1);
    ray.setFromCamera(ndc,camera);
    if(state.mode==='cut'){
      // 與「通過石頭中心、正對鏡頭」的平面相交，不管有沒有點到石頭都用同一套換算
      const a=facingX(),up=new THREE.Vector3(0,Math.cos(a),Math.sin(a));
      const normal=new THREE.Vector3(0,-Math.sin(a),Math.cos(a));
      const o=ray.ray.origin,d=ray.ray.direction;
      const p=o.clone().addScaledVector(d,-o.dot(normal)/d.dot(normal));
      const cur={sx:(p.x-sil.cz)/sil.hz,sy:(p.dot(up)-sil.cy)/sil.hy};
      if(phase==='down')cutStart=cur;
      const [from,to]=clipCutStroke(cutStart||cur,cur);
      return {...cutScreenToUnit(to.sx,to.sy),from:cutScreenToUnit(from.sx,from.sy),
        px:e.clientX-rect.left,py:e.clientY-rect.top};
    }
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
    if(opts.onPointer)opts.onPointer('down',pickUnit(e,'down'));});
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
    if(state.mode==='cut')easeCutPose();
    else if(!dragging&&!reduced){rotY+=velY;velY*=0.94;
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
