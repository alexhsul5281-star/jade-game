// 開玉石 V10 — 3D 鑑定台渲染模組（真實參考重做：啞光土色皮殼/油漆編號/木桌/濕潤玉肉/貼燈強暈）（Three.js 0.160.0，importmap CDN）。
// 只負責渲染：形體/貼圖全由 stone.shapeSeed 與 interior 佈局程序化生成，
// 同一顆石永遠同形，不新增存檔欄位。WebGL/CDN 失敗回傳 null，app 降級 2D。
// 效能預算：手機 DPR≤1.5、原石 detail 18（約 6.5k tris）；桌面 DPR≤2、detail 32。

import {interior3D,cutPlane,colorAt,faceCracks,skinCracks,translucencyAt,WINDOW_SPAN} from './logic.js?v=18';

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

// 切線在皮殼上經過的點（unit 座標，由上到下）→ 最接近的直線，交給計分用。
// 貼圖左右相接（x=1 接 x=-1），先把跨接縫的點接回來再算。
export function fitCutLine(points,pos=0){
  if(points.length<2)return {angle:Math.PI/2,offset:0,pos};
  const pts=[];let last=points[0].x;
  for(const p of points){let x=p.x;while(x-last>1)x-=2;while(last-x>1)x+=2;last=x;pts.push({x,y:p.y});}
  let mx=0,my=0;for(const p of pts){mx+=p.x/pts.length;my+=p.y/pts.length;}
  let xx=0,yy=0,xy=0;for(const p of pts){const a=p.x-mx,b=p.y-my;xx+=a*a;yy+=b*b;xy+=a*b;}
  const angle=(Math.atan2(2*xy,xx-yy)/2+Math.PI)%Math.PI;
  while(mx>1)mx-=2;while(mx<-1)mx+=2;
  return {angle,offset:Math.max(-0.95,Math.min(0.95,-Math.sin(angle)*mx+Math.cos(angle)*my)),pos};
}
// 封閉網格被平面 m·(p-o)=d 切開時，m·(p-o)<d 那一側佔的體積比例。
// 用散度定理把 (x-d) 沿表面積分：切面上 x-d=0，所以不必先補切面。
export function volumeShare(pos,m,d,o=[0,0,0]){
  const shift=m[0]*o[0]+m[1]*o[1]+m[2]*o[2]+d;
  let low=0,all=0;
  for(let i=0;i<pos.length;i+=9){
    const ax=pos[i],ay=pos[i+1],az=pos[i+2];
    const ux=pos[i+3]-ax,uy=pos[i+4]-ay,uz=pos[i+5]-az,vx=pos[i+6]-ax,vy=pos[i+7]-ay,vz=pos[i+8]-az;
    const area=m[0]*(uy*vz-uz*vy)+m[1]*(uz*vx-ux*vz)+m[2]*(ux*vy-uy*vx);
    const a=m[0]*ax+m[1]*ay+m[2]*az-shift;
    const b=a+m[0]*ux+m[1]*uy+m[2]*uz,c=a+m[0]*vx+m[1]*vy+m[2]*vz;
    const sum=area*(a+b+c);all+=sum;
    const neg=(a<0)+(b<0)+(c<0);
    if(neg===3)low+=sum;
    else if(neg){
      // 只有一個頂點在另一側：扣掉（或只取）那個小三角形
      const one=v=>(v<0)===(neg===1),[p,q,r]=one(a)?[a,b,c]:one(b)?[b,c,a]:[c,a,b];
      const tip=area*p*p*p/((p-q)*(p-r));
      low+=neg===1?tip:sum-tip;}
  }
  return all?Math.max(0,Math.min(1,low/all)):0.5;
}
// 切痕小段（[[y,z],[y,z]] 取自頂點）首尾相接成輪廓
function cutLoops(segs){
  const left=segs.map(s=>s.map(p=>[p[1],p[2]]))
    .filter(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])>1e-7),loops=[];
  while(left.length){
    const [a,b]=left.pop(),loop=[a,b];
    for(;;){
      const e=loop[loop.length-1];let best=1e-3,at=-1,end=0;
      left.forEach((s,i)=>s.forEach((p,k)=>{const l=Math.hypot(p[0]-e[0],p[1]-e[1]);
        if(l<best){best=l;at=i;end=k;}}));
      if(at<0)break;
      loop.push(left.splice(at,1)[0][1-end]);
    }
    loop.pop();                                   // 最後一點就是起點
    if(loop.length>2)loops.push(loop);
  }
  return loops;
}
// 簡單多邊形切成三角形（逐一剪耳朵），一律逆時針
function fillLoop(loop){
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let area=0;loop.forEach((p,i)=>{const q=loop[(i+1)%loop.length];area+=p[0]*q[1]-q[0]*p[1];});
  const pts=area<0?loop.slice().reverse():loop.slice(),out=[];
  while(pts.length>3){
    const n=pts.length;let ear=-1,flat=0,least=Infinity;
    for(let i=0;i<n&&ear<0;i++){
      const a=pts[(i+n-1)%n],b=pts[i],c=pts[(i+1)%n],s=turn(a,b,c);
      if(Math.abs(s)<least){least=Math.abs(s);flat=i;}
      if(s>1e-12&&!pts.some(p=>p!==a&&p!==b&&p!==c&&
        turn(a,b,p)>=0&&turn(b,c,p)>=0&&turn(c,a,p)>=0))ear=i;
    }
    if(ear<0)pts.splice(flat,1);                  // 找不到耳朵：丟掉最平的一點再試
    else{out.push([pts[(ear+n-1)%n],pts[ear],pts[(ear+1)%n]]);pts.splice(ear,1);}
  }
  if(pts.length===3)out.push(pts);
  return out;
}
// 用平面 x=d 把三角網格切成左（x<d）右兩塊，並補上切面。
// pos、norm、uv 為未索引的頂點陣列；回傳兩塊各自的皮殼 skin 與切面 face。
export function splitMesh(pos,norm,uv,d){
  const part=()=>({pos:[],norm:[],uv:[]}),halves=[0,1].map(()=>({skin:part(),face:part()})),segs=[];
  const put=(g,v)=>{g.pos.push(v[0],v[1],v[2]);g.norm.push(v[3],v[4],v[5]);g.uv.push(v[6],v[7]);};
  const read=i=>[pos[i*3],pos[i*3+1],pos[i*3+2],norm[i*3],norm[i*3+1],norm[i*3+2],uv[i*2],uv[i*2+1]];
  for(let i=0;i<pos.length/3;i+=3){
    const tri=[read(i),read(i+1),read(i+2)],right=tri.map(v=>v[0]>=d);
    if(right[0]===right[1]&&right[1]===right[2]){
      for(const v of tri)put(halves[right[0]?1:0].skin,v);continue;}
    const poly=[[],[]],cut=[];
    for(let k=0;k<3;k++){
      const a=tri[k],b=tri[(k+1)%3];poly[right[k]?1:0].push(a);
      if(right[k]!==right[(k+1)%3]){
        const t=(d-a[0])/(b[0]-a[0]),c=a.map((x,j)=>x+(b[j]-x)*t);c[0]=d;
        poly[0].push(c);poly[1].push(c);cut.push(c);}
    }
    poly.forEach((p,h)=>{for(let k=1;k+1<p.length;k++)
      for(const v of [p[0],p[k],p[k+1]])put(halves[h].skin,v);});
    segs.push(cut);
  }
  // 切面：把切痕接成一圈圈輪廓，再照輪廓填滿（凹進去或分成幾塊的輪廓也正確）
  halves.forEach((h,k)=>{const nx=k?-1:1;
    const put1=([y,z])=>put(h.face,[d,y,z,nx,0,0,0.5+z/4,0.5+y/4]);
    for(const loop of cutLoops(segs))for(const [p,q,r] of fillLoop(loop)){
      put1(p);put1(k?r:q);put1(k?q:r);}});
  return halves;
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
  const baseSkin=makeCanvas(),baseBump=makeCanvas(),winCanvas=makeCanvas(),flatCanvas=makeCanvas(),roughCanvas=makeCanvas();
  function paintBaseSkin(){
    const g=baseSkin.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x77cd)>>>0);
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
  }
  // 擦窗：露出玉肉。每一筆都是石頭表面上的圓（不是貼圖上的圓），相連的筆跡融成一片窗口；
  // 顏色用該處的透光與濃淡，與窗口評價一致。只補畫新的筆跡，擦的時候才順。
  const win={done:0,depth:null,img:null,tint:new Map()};
  const TINT_X=96,TINT_Y=48;
  function tintAt(i,j){
    const k=j*(TINT_X+1)+i;let c=win.tint.get(k);
    if(!c){
      const t=translucencyAt(stone,i/TINT_X*2-1,(j/TINT_Y*2-1)*0.85);
      const h=t.hue/360,s=Math.min(1,t.sat/100)*Math.min(1,0.5+t.intensity),l=Math.min(0.68,0.13+stone.water*0.12+t.intensity*0.42);
      const col=new THREE.Color().setHSL(h,s,l);
      c=[col.r*255,col.g*255,col.b*255];win.tint.set(k,c);}
    return c;
  }
  function paintWindow(){
    const S=texSize,g=winCanvas.getContext('2d'),strokes=stone.windowStrokes||[];
    if(win.img&&strokes.length===win.done)return;
    if(!win.img||strokes.length<win.done){win.done=0;win.depth=new Float32Array(S*S);win.img=g.createImageData(S,S);}
    const data=win.img.data;
    for(;win.done<strokes.length;win.done++){
      const p=strokes[win.done],rho=(p.r||0.055)*WINDOW_SPAN,la0=Math.max(-1,Math.min(1,p.y/0.85))*Math.PI/2;
      const sin0=Math.sin(la0),cos0=Math.cos(la0),mid=(p.x+1)/2*S-0.5;
      const rowOf=la=>(0.5-la/Math.PI)*S-0.5;
      for(let j=Math.max(0,Math.ceil(rowOf(la0+rho)));j<=Math.min(S-1,rowOf(la0-rho));j++){
        const la=(0.5-(j+0.5)/S)*Math.PI,ss=Math.sin(la)*sin0,cc=Math.max(1e-6,Math.cos(la)*cos0);
        const c=(Math.cos(rho)-ss)/cc;if(c>=1)continue;
        const wide=c<=-1?S/2:Math.min(S/2,Math.acos(c)/(2*Math.PI)*S);
        for(let i=Math.ceil(mid-wide);i<=mid+wide;i++){
          const d=Math.acos(Math.max(-1,Math.min(1,ss+cc*Math.cos((i-mid)*2*Math.PI/S)))),m=1-d/rho;
          const col=((i%S)+S)%S,at=j*S+col;if(m<=win.depth[at])continue;
          win.depth[at]=m;
          const fx=(col+0.5)/S*TINT_X,fy=(1-(j+0.5)/S)*TINT_Y;
          const a=Math.floor(fx),b=Math.floor(fy),kx=fx-a,ky=fy-b;
          const q=[tintAt(a,b),tintAt(a+1,b),tintAt(a,b+1),tintAt(a+1,b+1)];
          const rim=m<0.34?0.72+0.28*m/0.34:1;      // 窗口邊緣磨痕較暗
          for(let k=0;k<3;k++)data[at*4+k]=rim*((q[0][k]*(1-kx)+q[1][k]*kx)*(1-ky)+(q[2][k]*(1-kx)+q[3][k]*kx)*ky);
          data[at*4+3]=255*Math.min(1,m/0.16);
        }
      }
    }
    g.putImageData(win.img,0,0);
    const f=flatCanvas.getContext('2d');           // 磨平的地方沒有砂粒起伏
    f.globalCompositeOperation='source-over';f.clearRect(0,0,S,S);f.drawImage(winCanvas,0,0);
    f.globalCompositeOperation='source-in';f.fillStyle='#808080';f.fillRect(0,0,S,S);
    const h=roughCanvas.getContext('2d');          // 磨過的窗口有光澤
    h.fillStyle='#fff';h.fillRect(0,0,S,S);h.drawImage(flatCanvas,0,0);
    h.globalCompositeOperation='lighten';h.fillStyle='#a4a4a4';h.fillRect(0,0,S,S);h.globalCompositeOperation='source-over';
  }
  function paintSkin(){
    paintWindow();
    const S=texSize,g=skinCanvas.getContext('2d'),b=bumpCanvas.getContext('2d');
    g.drawImage(baseSkin,0,0);g.drawImage(winCanvas,0,0);paintCracks(g,S,false);
    b.drawImage(baseBump,0,0);b.drawImage(flatCanvas,0,0);paintCracks(b,S,true);
  }
  // 皮上的裂痕：石頭內部真正的裂露出皮殼的位置，與切面、燈下暗影是同一條。
  // 平面圖切開的舊石頭，裂的位置以平面圖為準，不在 3D 皮上畫，避免與切面對不起來。
  function paintCracks(g,S,bump){
    const line=opts.cutLine;if(line&&!line.cut3d)return;
    const rng=mulberry((stone.shapeSeed^0x6c1d)>>>0),px=S/1024;
    g.lineCap=g.lineJoin='round';
    for(const c of skinCracks(stone)){
      const big=c.type==='大裂',w=(big?9.5:c.type==='夾皮綹'?7:5.6)*px;
      const jag=(big?9:6)*px,n=c.path.length-1;
      const pts=c.path.map((p,k)=>{const {u,v}=unitToUV(p.x,p.y),on=k&&k<n?1:0.3;
        return [u*S+(rng()-0.5)*jag*2*on,(1-v)*S+(rng()-0.5)*jag*2*on];});
      const stroke=(width,style,dx,dy)=>{g.strokeStyle=style;
        // 中段寬、兩端細；左右各多畫一次接好貼圖接縫
        for(const shift of [-S,0,S])for(let k=0;k<n;k++){
          g.lineWidth=width*(0.45+0.55*Math.sin(Math.PI*(k+0.5)/n));g.beginPath();
          g.moveTo(pts[k][0]+shift+dx,pts[k][1]+dy);g.lineTo(pts[k+1][0]+shift+dx,pts[k+1][1]+dy);g.stroke();}};
      if(bump){stroke(w*1.5,'#000',0,0);continue;}
      stroke(w*2.6,c.type==='夾皮綹'?'rgba(128,72,32,.5)':'rgba(222,208,180,.46)',w*0.35,w*0.45);
      stroke(w,'rgba(10,7,5,.95)',0,0);
    }
  }
  function paintBaseBump(){
    const g=baseBump.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x3f11)>>>0);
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
  // 切面：turn＝下刀時的角度，d＝切割面離中心的距離。每個像素都換算回石頭內部的位置取色，
  // 所以切哪裡就露出哪裡；色帶、裂紋與計分用的是 logic.js 的同一份立體內部。
  function paintFace(turn,d,round){
    const g=inCanvas.getContext('2d'),S=texSize,model=interior3D(stone,round);
    const back=turn.clone().invert(),v=new THREE.Vector3();
    const n=new THREE.Vector3(1,0,0).applyQuaternion(back).multiply(half),len=n.length();n.divideScalar(len);
    const plane={n:n.toArray(),d:d/len};
    const rng=mulberry((stone.shapeSeed^0x51ab^Math.round((plane.d+plane.n[0]*3+plane.n[1]*7)*1e4))>>>0);
    const toStone=(y,z)=>{v.set(d,y,z).applyQuaternion(back).divide(half);return [v.x,v.y,v.z];};
    const toCanvas=q=>{v.set(q[0],q[1],q[2]).multiply(half).applyQuaternion(turn);
      return [(0.5+v.z/4)*S,(0.5-v.y/4)*S];};
    const hsl=(h,s,l)=>{h=((h%360)+360)%360;s=Math.min(100,s)/100;l=Math.min(100,l)/100;
      const a=s*Math.min(l,1-l),f=k=>{const t=(k+h/30)%12;
        return 255*(l-a*Math.max(-1,Math.min(t-3,9-t,1)));};return [f(0),f(8),f(4)];};
    const L=16+stone.water*36,sat=stone.sat;
    const inner=hsl(stone.hue,Math.max(6,sat*0.26),L+24),outer=hsl(stone.hue,Math.max(4,sat*0.2),Math.max(9,L-2));
    const rich=hsl(stone.hue,Math.min(95,sat+15),L+16),skinGreen=hsl(142,82,L+18);
    const N=mobile?160:256,small=document.createElement('canvas');small.width=small.height=N;
    const sg=small.getContext('2d'),img=sg.createImageData(N,N);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const p=toStone((0.5-(j+0.5)/N)*4,((i+0.5)/N-0.5)*4),r=Math.min(1,Math.hypot(...p)),c=colorAt(model,p);
      const kb=Math.min(0.95,(0.42+0.6*model.strength)*c.band),kp=0.85*c.patch,o=(j*N+i)*4;
      for(let k=0;k<3;k++){
        let x=inner[k]+(outer[k]-inner[k])*r*r;
        x+=(rich[k]-x)*kb;x+=(skinGreen[k]-x)*kp;img.data[o+k]=x;}
      img.data[o+3]=255;}
    sg.putImageData(img,0,0);
    if(stone.divine){ // 神石玉肉：三色/七彩放射漸層
      const dg=sg.createRadialGradient(N*0.42,N*0.4,4,N/2,N/2,N*0.72);
      if(stone.divineKind==='rainbow')
        [0,40,60,130,210,260,300].forEach((h,i,a)=>dg.addColorStop(i/(a.length-1),`hsla(${h},92%,${L+16}%,.82)`));
      else{dg.addColorStop(0,`hsla(150,90%,${L+24}%,.85)`);
        dg.addColorStop(0.55,`hsla(160,80%,${L+10}%,.8)`);
        dg.addColorStop(1,`hsla(275,55%,${L+6}%,.85)`);}
      sg.fillStyle=dg;sg.fillRect(0,0,N,N);}
    g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(small,0,0,S,S);
    // 棉、黑點：石頭內固定位置的小團，切面夠近才看得到
    const fixed=mulberry((stone.shapeSeed^0x2b7d)>>>0);
    const scatter=(count,thick,draw)=>{for(let i=0;i<count;i++){
      const z=fixed()*2-1,a=fixed()*Math.PI*2,r=Math.cbrt(fixed()),w=Math.sqrt(1-z*z),size=fixed();
      const q=[r*w*Math.cos(a),r*z,r*w*Math.sin(a)];
      const off=(q[0]*plane.n[0]+q[1]*plane.n[1]+q[2]*plane.n[2]-plane.d)/thick;
      if(Math.abs(off)<1){const [x,y]=toCanvas(q);draw(x,y,size,Math.sqrt(1-off*off));}}};
    const px=S/1024;
    scatter(stone.cotton*300,0.09,(x,y,size,k)=>{const r=(8+size*30)*k*px+1;
      const gr=g.createRadialGradient(x,y,0.5,x,y,r);
      gr.addColorStop(0,`rgba(255,255,255,${0.45*k})`);gr.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();});
    scatter(stone.blackSpots*110,0.06,(x,y,size,k)=>{g.fillStyle='rgba(14,18,15,.85)';
      g.beginPath();g.arc(x,y,(1.6+size*4)*k*px+0.4,0,7);g.fill();});
    // 裂紋：裂面與切面的交線
    g.lineCap=g.lineJoin='round';
    for(const c of faceCracks(model,plane)){
      const [x1,y1]=toCanvas(c.a),[x2,y2]=toCanvas(c.b),big=c.type==='大裂';
      const path=[[x1,y1]],jag=Math.min(16*px,Math.hypot(x2-x1,y2-y1)*0.08);
      for(let k=1;k<7;k++)path.push([x1+(x2-x1)*k/7+(rng()-0.5)*jag*2,y1+(y2-y1)*k/7+(rng()-0.5)*jag*2]);
      path.push([x2,y2]);
      for(const [w,style] of [[big?15:11,'rgba(235,240,228,.3)'],[big?7:5,'rgba(16,22,18,.92)']]){
        g.lineWidth=w*px;g.strokeStyle=style;g.beginPath();
        path.forEach((p,k)=>k?g.lineTo(...p):g.moveTo(...p));g.stroke();}}
    // 晶體感：細小閃點（種老細膩、種嫩粗晶）
    const crys=Math.round(2600-(stone.water*1500));
    for(let i=0;i<crys;i++){const x=rng()*S,y=rng()*S;
      g.fillStyle=rng()<0.55?`rgba(255,255,255,${0.1+rng()*0.32})`:
        `hsla(${stone.divineKind==='rainbow'?(i*47)%360:stone.hue},${sat*0.6}%,${L+30+rng()*20}%,${0.1+rng()*0.25})`;
      g.fillRect(x,y,1+rng()*1.8,1+rng()*1.8);}
    // 棉絮拉絲
    for(let i=0;i<stone.cotton*46;i++){const x=rng()*S,y=rng()*S,a=rng()*Math.PI,l=(16+rng()*64)*px;
      g.strokeStyle=`rgba(255,255,255,${0.1+rng()*0.22})`;g.lineWidth=(1+rng()*3)*px;
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+Math.cos(a)*l*0.5,y+Math.sin(a)*l*0.5+(rng()-0.5)*16*px,
        x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
    inTex.needsUpdate=true;
  }
  paintBaseSkin();paintBaseBump();paintSkin();
  const mkTex=(c,srgb=true)=>{const t=new THREE.CanvasTexture(c);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
  const skinTex=mkTex(skinCanvas),bumpTex=mkTex(bumpCanvas,false),roughTex=mkTex(roughCanvas,false),inTex=mkTex(inCanvas);
  const bumpScale=traits.sandType==='粗砂'?2.1:traits.sandType==='細砂'?1.0:1.55;
  const skinMat=new THREE.MeshStandardMaterial({map:skinTex,bumpMap:bumpTex,roughnessMap:roughTex,
    bumpScale,roughness:pal.rough,metalness:0});
  // 切線＝一個垂直的切割平面（世界座標 x=laserX）。皮殼上離平面夠近的點才發紅光，
  // 所以只有碰到玉石的地方看得到，線也會貼著表面起伏；其餘部分根本不會畫出來。
  const laser={laserX:{value:0},laserOn:{value:0}};
  skinMat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,laser);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vLaserX;')
      .replace('#include <project_vertex>',
        '#include <project_vertex>\nvLaserX=(modelMatrix*vec4(transformed,1.0)).x;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying float vLaserX;\nuniform float laserX,laserOn;')
      .replace('#include <dithering_fragment>',`#include <dithering_fragment>
      if(laserOn>0.5){
        float d=abs(vLaserX-laserX),w=max(0.013,fwidth(vLaserX)*0.9);
        float glow=exp(-d*d/0.0055)*0.55+exp(-d*d/0.04)*0.16;
        gl_FragColor.rgb+=vec3(1.0,0.05,0.04)*glow;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0,0.13,0.1),1.0-smoothstep(w,w*2.0,d));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0,0.78,0.72),1.0-smoothstep(0.0,w*0.8,d));
      }`);
  };
  const jp=jadeMaterialParams(stone,opts.polish||0);
  const jadeMat=new THREE.MeshPhysicalMaterial({map:inTex,roughness:jp.roughness,
    metalness:0,clearcoat:jp.clearcoat,clearcoatRoughness:jp.clearcoatRoughness,
    ior:jp.ior,emissive:new THREE.Color().setHSL((stone.hue%360)/360,0.55,0.16),
    emissiveIntensity:jp.emissiveIntensity,side:THREE.DoubleSide});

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
  function stoneGeometry(){
    const geo=new THREE.IcosahedronGeometry(1.35,detail);
    const pos=geo.attributes.position,v=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);
      displace(v.clone().normalize(),v);
      pos.setXYZ(i,v.x,v.y,v.z);}
    // 每個三角形各有自己的頂點，直接算法線會一面一面的；同一位置的法線取平均才平滑
    geo.computeVertexNormals();
    const nor=geo.attributes.normal,sum=new Map(),keys=[];
    for(let i=0;i<pos.count;i++){
      const k=Math.round(pos.getX(i)*500)+","+Math.round(pos.getY(i)*500)+","+Math.round(pos.getZ(i)*500);
      keys.push(k);let s=sum.get(k);if(!s)sum.set(k,s=new THREE.Vector3());
      s.add(v.fromBufferAttribute(nor,i));}
    for(const s of sum.values())s.normalize();
    for(let i=0;i<pos.count;i++){const s=sum.get(keys[i]);nor.setXYZ(i,s.x,s.y,s.z);}
    return geo;
  }
  const whole=new THREE.Mesh(stoneGeometry(),skinMat);
  whole.castShadow=true;whole.geometry.computeBoundingBox();
  // group 的原點就是石頭中心：怎麼轉，中心都留在原地。
  const center=whole.geometry.boundingBox.getCenter(new THREE.Vector3());
  const half=whole.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const group=new THREE.Group(),body=new THREE.Group();
  group.position.copy(center);body.position.copy(center).negate();
  group.add(body);scene.add(group);body.add(whole);
  // 切割面：turn=下刀時石頭的角度，d=雷射離石頭中心的左右距離。
  // 舊存檔與工坊（平面圖）切的石頭沒有這份資料，改由切線的角度與位置推回。
  function cutPlaneOf(line){
    const c=line&&line.cut3d,turn=new THREE.Quaternion();
    if(c&&Array.isArray(c.q)&&c.q.length===4&&c.q.every(Number.isFinite)&&Number.isFinite(c.d)
      &&Math.hypot(...c.q)>0.5)
      return {turn:turn.fromArray(c.q).normalize(),d:c.d};
    if(!line)return {turn,d:0};
    // 單位球座標的切割面 → 石頭實際尺寸
    const p=cutPlane(stone,line),n=new THREE.Vector3(...p.n).divide(half),len=n.length();
    return {turn:turn.setFromUnitVectors(n.divideScalar(len),new THREE.Vector3(1,0,0)),d:p.d/len};
  }
  let halves=null,opened=null,openReach=0,openTall=0;
  function ensureHalves(){
    if(halves)return halves;
    const plane=cutPlaneOf(state.cutLine);
    const geo=whole.geometry.clone().translate(-center.x,-center.y,-center.z).applyQuaternion(plane.turn);
    geo.computeBoundingBox();const reach=geo.boundingBox;
    const d=Math.max(reach.min.x*0.97,Math.min(reach.max.x*0.97,plane.d));
    const parts=splitMesh(geo.attributes.position.array,geo.attributes.normal.array,geo.attributes.uv.array,d);
    geo.dispose();paintFace(plane.turn,d,Boolean(state.cutLine&&state.cutLine.cut3d));
    // opened 內的座標就是下刀當時的畫面方向，切面永遠朝左右
    opened=new THREE.Group();opened.quaternion.copy(plane.turn).invert();group.add(opened);
    const toGeo=p=>{const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p.pos,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(p.norm,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(p.uv,2));return g;};
    halves=parts.map((p,i)=>{
      const skin=new THREE.Mesh(toGeo(p.skin),skinMat),face=new THREE.Mesh(toGeo(p.face),jadeMat);
      skin.castShadow=true;skin.geometry.computeBoundingBox();
      const mid=skin.geometry.boundingBox.getCenter(new THREE.Vector3());
      const size=skin.geometry.boundingBox.getSize(new THREE.Vector3());
      const holder=new THREE.Group();holder.add(skin,face);
      skin.position.copy(mid).negate();face.position.copy(skin.position);opened.add(holder);
      const pts=[],a=skin.geometry.attributes.position,step=Math.max(1,Math.floor(a.count/200));
      for(let k=0;k<a.count;k+=step)pts.push(new THREE.Vector3().fromBufferAttribute(a,k).sub(mid));
      return {holder,mid,pts,side:i?1:-1,
        wide:Math.cos(OPEN_ANGLE)*size.x/2+Math.sin(OPEN_ANGLE)*size.z/2};});
    // 打開後左右並排，整體置中
    const [l,r]=halves,span=l.wide+r.wide+0.1;
    l.to=-span+l.wide;r.to=span-r.wide;
    // 打開後離中心最遠的水平距離：左右轉一圈都不能超出畫面
    openReach=openTall=0;
    for(const h of halves)for(const p of h.pts){
      const c=Math.cos(OPEN_ANGLE),s=h.side*Math.sin(OPEN_ANGLE);
      openTall=Math.max(openTall,Math.abs(h.mid.y+p.y));
      openReach=Math.max(openReach,Math.hypot(h.to+p.x*c+p.z*s,p.z*c-p.x*s));}
    return halves;
  }
  const OPEN_ANGLE=1.05;                          // 兩半各轉約 60°，切面朝向玩家
  // 打燈：聚光 + 透光暈（壓燈深透、遠射大暈、側光弱）
  const torch=new THREE.SpotLight(0xffffff,0,14,0.42,0.7,1.2);
  scene.add(torch);scene.add(torch.target);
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
  halo.visible=false;scene.add(halo);
  function surfacePoint(x,y){
    const z=Math.sqrt(Math.max(0.04,1-x*x-(y/0.85)*(y/0.85)));
    return new THREE.Vector3(x*1.5,y*1.32,z*1.32);
  }
  // 目前角度下，石頭相對中心的左右與上下範圍（取樣約 400 個頂點）
  const probe=[];
  {const a=whole.geometry.attributes.position,step=Math.max(1,Math.floor(a.count/400));
   for(let i=0;i<a.count;i+=step)probe.push(new THREE.Vector3().fromBufferAttribute(a,i).sub(center));}
  const tmpV=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),tmpE=new THREE.Euler();
  function extents(){
    let left=0,right=0,low=0,high=0;
    for(const p of probe){tmpV.copy(p).applyQuaternion(orient);
      left=Math.min(left,tmpV.x);right=Math.max(right,tmpV.x);
      low=Math.min(low,tmpV.y);high=Math.max(high,tmpV.y);}
    return {left,right,low,high};
  }
  // 切線只看拉桿，與石頭的角度無關。
  const cutReach=Math.min(half.x,half.y,half.z);
  const cutX=()=>state.cutPos*cutReach;
  function updateCutLine(show){
    laser.laserOn.value=show?1:0;laser.laserX.value=center.x+cutX();
  }
  // 切線把目前看到的輪廓分成左右兩邊：-1 最左、1 最右
  function cutRel(){
    const e=extents(),mid=(e.left+e.right)/2;
    return Math.max(-0.95,Math.min(0.95,(cutX()-mid)/((e.right-e.left)/2)));
  }
  // 雷射左側佔整顆玉石的真實體積比例
  function cutShare(){
    const m=tmpV.set(1,0,0).applyQuaternion(tmpQ.copy(orient).invert());
    return volumeShare(whole.geometry.attributes.position.array,m.toArray(),cutX(),center.toArray());
  }
  const FORWARD=new THREE.Vector3(0,0,-1);
  function cutLineOnSkin(){
    const e=extents(),pts=[];
    group.quaternion.copy(orient);group.updateMatrixWorld(true);
    for(let i=0;i<=30;i++){
      // 在切割平面內由前往後打，取到的正是雷射照到的那些點
      ray.set(tmpV.set(center.x+cutX(),center.y+e.high+(e.low-e.high)*i/30,center.z+10),FORWARD);
      const hit=ray.intersectObject(whole,false)[0];
      if(hit&&hit.uv)pts.push(uvToUnit(hit.uv.x,hit.uv.y));}
    const r=v=>Math.round(v*1e4)/1e4;
    // 換算成單位球座標的切割面，計分直接看這一面
    const n=tmpV.set(1,0,0).applyQuaternion(tmpQ.copy(orient).invert()).multiply(half),len=n.length();
    const plane={n:n.divideScalar(len).toArray().map(r),d:r(cutX()/len)};
    return {...fitCutLine(pts,cutRel()),plane,ratio:r(cutShare()),cut3d:{q:orient.toArray().map(r),d:r(cutX())}};
  }
  let state={mode:opts.mode||'rotate',revealed:opts.revealed||0,
    split:opts.split||0,cutLine:opts.cutLine||null,cutPos:0,locked:false,
    flashMethod:opts.flashMethod||'press',flashPos:null,magnifier:null};
  // 角度用四元數記錄：上下左右都能一直轉，沒有上限，也不會卡住。
  const poseOf=(x,y)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,0));
  const orient=poseOf(0.12,-0.4);
  if(state.split>0)orient.copy(cutPlaneOf(state.cutLine).turn);   // 重看切開的石頭：切面先朝向玩家
  let velY=0,dragging=false,disposed=false,flashHit=null;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 繞畫面的水平、垂直軸轉，石頭跟著手指走
  function spin(dx,dy){
    orient.premultiply(tmpQ.setFromEuler(tmpE.set(dy,dx,0))).normalize();
  }
  function applyState(){
    const showHalves=state.revealed>=1||state.split>0;
    whole.visible=!showHalves;
    if(showHalves){
      const raw=Math.max(0,Math.min(1,state.split)),s=raw*raw*(3-2*raw);
      for(const h of ensureHalves()){
        h.holder.position.set(h.mid.x+(h.to-h.mid.x)*s,h.mid.y,h.mid.z*(1-s));
        h.holder.rotation.y=h.side*s*OPEN_ANGLE;}
      const k=Math.tan(camera.fov*Math.PI/360)*camera.aspect;
      const fit=Math.min(1,1.36/openTall,0.94*k*6.4/(openReach*Math.hypot(1,k)));
      opened.scale.setScalar(1+(fit-1)*s);
      opened.visible=true;
    }else if(opened)opened.visible=false;
    updateCutLine(state.mode==='cut'&&!showHalves);
    const fp=flashVisualParams(state.flashMethod);
    const showFlash=state.mode==='flash'&&state.flashPos&&!showHalves;
    halo.visible=!!showFlash;
    if(showFlash){
      // 光暈貼在手指照到的那一點，石頭轉到哪一面都對得上
      const p=flashHit?body.localToWorld(flashHit.clone())
        :surfacePoint(state.flashPos.x,state.flashPos.y).add(center);
      halo.position.copy(p).add(tmpV.copy(camera.position).sub(p).setLength(0.3));
      halo.lookAt(camera.position);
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
    // 切開後鏡頭略降，兩半的底部才不會貼到畫面下緣
    camera.position.y+=((state.split>0?0.6:1.1)-camera.position.y)*0.25;
  }
  // ---- 指標互動：旋轉/打燈/擦窗都回報 unit 座標給 app 決策 ----
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const pointers=new Map();let lastDist=0,lastPt=null;
  function pickUnit(e){
    const rect=renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX-rect.left)/rect.width)*2-1,
      -((e.clientY-rect.top)/rect.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObject(whole,false)[0];
    flashHit=hit?body.worldToLocal(hit.point.clone()):null;
    if(hit&&hit.uv)return {...uvToUnit(((hit.uv.x%1)+1)%1,hit.uv.y),hit:true,
      px:e.clientX-rect.left,py:e.clientY-rect.top};
    // 沒打中石面時用正面平面近似，打燈邊緣仍可用；擦窗看 hit，不在石頭上就不擦
    return {x:ndc.x*1.05,y:ndc.y*0.78,hit:false,
      px:e.clientX-rect.left,py:e.clientY-rect.top};
  }
  const el=renderer.domElement;
  el.addEventListener('pointerdown',e=>{
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>1){dragging=false;return;}   // 第二指是縮放，先放開的手指不再算拖曳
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
    if((state.mode==='rotate'||state.mode==='cut')&&!state.locked){
      const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
      velY=state.mode==='rotate'?dx*0.00012:0;
      spin(dx*0.008,dy*0.008);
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
    const open=state.split>0;
    if(state.mode!=='cut'&&!dragging&&!reduced){spin(velY,0);velY*=0.94;
      // 切開後不自動轉，讓玩家好好看切面
      if(Math.abs(velY)<0.0004&&state.mode==='rotate'&&!open)spin(dt*0.1,0);}
    group.quaternion.copy(orient);
    // 石頭中心不動，改由桌面讓位，長邊朝下時才不會陷進木桌
    let low=extents().low+center.y;
    if(open&&opened){
      group.updateMatrixWorld(true);low=Infinity;
      for(const h of halves)for(const p of h.pts)low=Math.min(low,tmpV.copy(p).applyMatrix4(h.holder.matrixWorld).y);}
    table.position.y=Math.min(-1.46,low-0.02);
    contact.position.y=table.position.y+0.02;
    applyState();
    renderer.render(scene,camera);
  }
  animate();
  return {
    is3D:true,
    setState(patch){Object.assign(state,patch);},
    getState(){return {...state};},
    cutShare,cutLineOnSkin,
    // 切線上由上到下 t=0..1 的點在畫布上的比例位置，給水花特效用
    cutPoint(t){const e=extents();
      const p=tmpV.set(center.x+cutX(),center.y+e.high+(e.low-e.high)*t,center.z).project(camera);
      return {x:(p.x+1)/2,y:(1-p.y)/2};},
    refreshWindow(){paintSkin();skinTex.needsUpdate=bumpTex.needsUpdate=roughTex.needsUpdate=true;},
    setPolish(gloss){const p=jadeMaterialParams(stone,gloss);
      jadeMat.roughness=p.roughness;jadeMat.clearcoat=p.clearcoat;
      jadeMat.clearcoatRoughness=p.clearcoatRoughness;},
    dispose(){
      disposed=true;cancelAnimationFrame(raf);
      if(ro)ro.disconnect();
      scene.traverse(o=>{
        if(o.geometry)o.geometry.dispose();
        if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];
          ms.forEach(m=>{for(const k of['map','bumpMap','roughnessMap'])if(m[k])m[k].dispose();m.dispose();});}});
      renderer.dispose();
      if(el.parentNode)el.parentNode.removeChild(el);
    }};
}
