// 開玉石 V19 — 3D 鑑定台＋工坊場景渲染模組（Three.js 0.160.0，importmap CDN）。
// V19：原石多尺度凹凸/不規則輪廓依 shapeSeed 差異化、各皮殼粗糙/凹凸/顆粒/色彩分布差異表、
// 切面玉肉依 interior 立體結構（色帶/棉/裂/水頭/霧層）逐像素生成、完整工業風 3D 工坊
// （牆面地面/工作台/切割與拋光設備/工具收納/展示區/環境照明）與設備狀態回饋、
// 切割水霧水滴粉塵粒子。協作者 V18 改動全保留：3D 擦窗 winCanvas、splitMesh 真切割、
// paintFace 逐像素切面、雷射切線 shader、OPEN_ANGLE、神石三色/七彩渲染。
// 只負責渲染：形體/貼圖全由 stone.shapeSeed 與 interior 佈局程序化生成，
// 同一顆石永遠同形，不新增存檔欄位。WebGL/CDN 失敗回傳 null，app 降級 2D。
// 效能預算：手機 DPR≤1.5、原石 detail 18；桌面 DPR≤2、detail 32；低效能裝置自動降級
// （detail/貼圖/粒子上限/陰影/像素比，FPS 監測再降一級）。

import {interior3D,cutPlane,colorAt,faceCracks,skinCracks,translucencyAt,lightInside,faceInside,crackShade,WINDOW_SPAN,stoneFormParams,interiorStructure} from './logic.js?v=42';
import {carveMaterial,mountCarving,mountBench,shoot} from './carve3d.js?v=42';

export const THREE_VERSION='0.160.0';
// 皮殼差異表（V19）：不只換色——grain 砂粒大小、bump 凹凸強度、pits 坑洞密度、
// patch 色斑不均勻度、hueSpread/lightSpread 色彩分布寬度、accentH/accentAmt 次色滲入、
// roughVar 粗糙度斑駁（光反應）、sheen 油性微光、crackle 風化細裂、dust 粉塵覆蓋、
// sparkle 鹽粒/晶粒閃點。h/s/l/rough 為 V10 啞光土色基底，維持不變。
export const SKIN_3D={
 '黑烏沙皮':{h:35,s:12,l:12,rough:0.97,grain:1.15,bump:1.3,pits:1.5,patch:0.55,hueSpread:10,lightSpread:9,accentH:28,accentAmt:0.35,roughVar:0.06,sheen:0.04,crackle:0.85,dust:0.5,sparkle:0.15},
 '蠟皮':{h:42,s:22,l:20,rough:0.62,grain:0.55,bump:0.45,pits:0.35,patch:0.85,hueSpread:16,lightSpread:15,accentH:32,accentAmt:0.55,roughVar:0.42,sheen:0.55,crackle:0.25,dust:0.15,sparkle:0.05},
 '紅沙皮':{h:14,s:30,l:24,rough:0.95,grain:1.3,bump:1.15,pits:1.1,patch:1.0,hueSpread:20,lightSpread:17,accentH:32,accentAmt:0.6,roughVar:0.1,sheen:0.05,crackle:0.6,dust:0.85,sparkle:0.1},
 '水翻沙皮':{h:26,s:22,l:28,rough:0.9,grain:1.55,bump:1.5,pits:1.35,patch:0.9,hueSpread:18,lightSpread:16,accentH:44,accentAmt:0.5,roughVar:0.14,sheen:0.12,crackle:0.5,dust:0.65,sparkle:0.3},
 '黃白皮':{h:44,s:24,l:42,rough:0.94,grain:0.9,bump:0.85,pits:0.7,patch:0.7,hueSpread:14,lightSpread:14,accentH:36,accentAmt:0.4,roughVar:0.08,sheen:0.06,crackle:0.4,dust:0.45,sparkle:0.2},
 '白鹽沙皮':{h:48,s:14,l:46,rough:0.93,grain:0.65,bump:0.6,pits:0.5,patch:0.45,hueSpread:10,lightSpread:11,accentH:40,accentAmt:0.3,roughVar:0.1,sheen:0.1,crackle:0.3,dust:0.35,sparkle:0.85},
 '黃梨皮':{h:40,s:34,l:33,rough:0.95,grain:1.0,bump:1.05,pits:1.7,patch:0.85,hueSpread:16,lightSpread:15,accentH:72,accentAmt:0.45,roughVar:0.09,sheen:0.05,crackle:0.45,dust:0.55,sparkle:0.15},
 '黃沙皮':{h:38,s:30,l:31,rough:0.96,grain:1.25,bump:1.2,pits:1.0,patch:0.95,hueSpread:17,lightSpread:16,accentH:24,accentAmt:0.55,roughVar:0.08,sheen:0.04,crackle:0.55,dust:0.9,sparkle:0.12},
 '灰綠皮':{h:95,s:10,l:27,rough:0.95,grain:0.8,bump:0.75,pits:0.6,patch:0.7,hueSpread:26,lightSpread:13,accentH:130,accentAmt:0.55,roughVar:0.09,sheen:0.07,crackle:0.4,dust:0.4,sparkle:0.1}};
// 皮殼實際渲染參數：皮殼表 × 砂感（粗砂/細砂/脫沙）× 砂緊度。同石穩定、不同皮明顯不同。
export function skinProfile(stone){
  const pal=SKIN_3D[stone&&stone.skin]||{h:42,s:24,l:36,rough:0.92,grain:1,bump:1,pits:1,
    patch:0.7,hueSpread:14,lightSpread:13,accentH:32,accentAmt:0.4,roughVar:0.09,
    sheen:0.06,crackle:0.45,dust:0.5,sparkle:0.15};
  const t=(stone&&stone.traits)||{},tight=Math.max(0,Math.min(1,t.sandTight??0.5));
  const sand=t.sandType==='粗砂'?{grain:1.5,bump:1.35,pits:1.2}
    :t.sandType==='脫沙'?{grain:0.8,bump:0.72,pits:0.7,sheen:0.22}
    :{grain:0.68,bump:0.72,pits:0.8};                       // 細砂
  const r2=v=>Math.round(v*100)/100;
  const form=(stone&&stone.form)||null,tex=form&&form.texture,fskin=form&&form.skin;
  return {...pal,
    grain:r2(pal.grain*sand.grain*(1.18-tight*0.36)*(tex?0.75+tex.grainScale*0.55:1)),
    bump:r2(pal.bump*sand.bump*(1.22-tight*0.44)*(tex?0.7+tex.bumpStrength*0.6:1)),
    pits:r2(pal.pits*sand.pits*(1.1-tight*0.25)),
    patch:r2(pal.patch*(tex?0.6+tex.patchiness*0.8:1)),
    crackle:r2(pal.crackle*(tex?0.55+tex.veinDensity*1.1:1)),
    sheen:r2(Math.min(0.85,Math.max(pal.sheen,fskin?fskin.waxiness*0.85:0)
      +(sand.sheen||0)+tight*0.08)),
    rough:fskin?Math.max(0.35,Math.min(1,fskin.roughness)):pal.rough};
}
// 形體參數：全由 shapeSeed 決定（同石同形），aspect 決定長短軸；
// 不同石在圓潤/稜角、隆起/凹陷、天然平面、底面平整度上明顯不同，非只換色。
export function shapeProfile(stone){
  const seed=((stone&&stone.shapeSeed)||1)>>>0,r=mulberry(seed^0x5eed19);
  const dir=()=>{const z=r()*2-1,a=r()*Math.PI*2,w=Math.sqrt(Math.max(0,1-z*z));
    return [w*Math.cos(a),z,w*Math.sin(a)];};
  const r2=v=>Math.round(v*1000)/1000;
  const aspect=Math.max(0.7,Math.min(1.6,(stone&&stone.aspect)||1.05));
  const base={
    offset:[r()*40,r()*40,r()*40],                          // fbm 取樣偏移（每軸獨立）
    lobeAmp:r2(0.15+r()*0.13),                               // 大尺度起伏
    midAmp:r2(0.07+r()*0.08),                                // 中尺度凹凸
    ridgeAmp:r2(0.03+r()*0.1),                              // 稜線/溝槽
    fineAmp:r2(0.025+r()*0.045),                            // 細尺度
    blocky:r2(r()*r()*0.9),                                 // 塊狀稜角程度（多數偏圓潤）
    bulgeDir:dir(),bulgeAmp:r2(0.03+r()*0.11),bulgeWidth:r2(0.35+r()*0.5),
    dents:[{dir:dir(),depth:r2(0.02+r()*0.09),radius:r2(0.3+r()*0.45)}],
    facetDir:dir(),facetAmt:r2(r()<0.45?0:0.35+r()*0.55),   // 天然風化平面（約半數有）
    facetDist:r2(1.02+r()*0.3),
    axis:[r2(1.16*Math.sqrt(aspect)*(0.93+r()*0.15)),        // 最終軸倍率（含 aspect）
          r2(0.86/Math.sqrt(aspect)*(0.92+r()*0.14)),r2(0.94*(0.93+r()*0.14))],
    lean:[r2((r()-0.5)*0.16),r2((r()-0.5)*0.12)],           // 整體歪斜
    flatY:r2(-0.98+r()*0.14),flatK:r2(0.3+r()*0.3),         // 底面平整
    aspect};
  // 邏輯層 form 存在時以它為準（與 2D/報告同源）：lumpiness/angularity/bulge/dents/axis
  const f=stone&&stone.form;
  if(f&&Array.isArray(f.axis)){
    base.axis=[r2(1.02*f.axis[0]),r2(0.82*f.axis[1]),r2(0.95*f.axis[2])];
    base.lobeAmp=r2(0.07+(f.lumpiness||0.1)*0.72);
    base.midAmp=r2(0.035+(f.lumpiness||0.1)*0.38);
    base.ridgeAmp=r2(0.015+((f.ridge&&f.ridge.strength)||0.3)*0.1);
    base.blocky=r2(Math.min(0.9,(f.angularity||0)*1.15));
    if(f.bulge){base.bulgeDir=f.bulge.dir;base.bulgeAmp=r2(f.bulge.amount||0.05);}
    if(Array.isArray(f.dents)&&f.dents.length)base.dents=f.dents;
    base.facetAmt=r2(base.facetAmt*(0.4+(f.angularity||0.2)));
    base.flatY=r2(-1.0+(f.flatness||0.15)*0.32);
    if(stone.divine){base.lobeAmp=0.07;base.midAmp=0.035;base.blocky=0.03;
      base.facetAmt=0;base.dents=[];}                        // 神石平滑低凹凸
  }
  return base;
}
// 粒子上限（效能預算）：手機/低效能裝置硬上限，spawn 超過直接丟棄最舊的。
export function particleCap(mobile,lowPower){return mobile||lowPower?260:520;}
const clamp01=v=>Math.max(0,Math.min(1,v));
// 棉團、黑點團的平面圖位置 → 立體內部位置（切面與打燈共用）
const clusterAt=(f,c)=>[0,1,2].map(i=>c.cx*f.tx[i]+c.cy*f.ty[i]+(c.cz||0)*f.s[i]);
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
// 打燈三法。reach+grow×透光度＝光在石頭裡散開的半徑；gain＝透光亮度；core＝燈頭貼住的亮點；
// torch/spread＝照在皮面上的光（太強會把透出來的顏色洗白）；dim＝四周燈光壓暗多少；keep＝切面自己的反光留多少。
export function flashVisualParams(method){
  return {far:{reach:0.75,grow:0.45,gain:0.8,core:0,torch:5,spread:0.62,dim:0.3,keep:0.5},
    side:{reach:0.5,grow:0.2,gain:0.7,core:0,torch:15,spread:0.8,dim:0.22,keep:1}}[method]||
    {reach:0.3,grow:0.6,gain:1.5,core:0.8,torch:1.5,spread:0.2,dim:0.16,keep:0.25};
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
// cap=false：只切開、不補切面（網格本身不封閉時用）。
export function splitMesh(pos,norm,uv,d,cap=true){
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
  if(!cap)return halves;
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
// 相鄰的取樣點多半落在同一格，八個角的亂數值算過就留著（結果與直接算完全相同）
const CELLS=4096,cellAt=new Int32Array(CELLS*3).fill(0x7fffffff),cellHash=new Float64Array(CELLS*8);
function cellOf(x,y,z){
  const k=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))>>>20,a=k*3,o=k*8;
  if(cellAt[a]!==x||cellAt[a+1]!==y||cellAt[a+2]!==z){
    cellAt[a]=x;cellAt[a+1]=y;cellAt[a+2]=z;
    for(let i=0;i<8;i++)cellHash[o+i]=hash3(x+(i&1),y+(i>>1&1),z+(i>>2));}
  return o;
}
function noise3(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),
  xf=x-xi,yf=y-yi,zf=z-zi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf),o=cellOf(xi,yi,zi),h=cellHash;
  const a=h[o]+(h[o+1]-h[o])*u,b=h[o+2]+(h[o+3]-h[o+2])*u,c=h[o+4]+(h[o+5]-h[o+4])*u,d=h[o+6]+(h[o+7]-h[o+6])*u;
  const e=a+(b-a)*v,f=c+(d-c)*v;return e+(f-e)*w;}
const fbm=(x,y,z)=>noise3(x,y,z)*0.55+noise3(x*2.1,y*2.1,z*2.1)*0.3+noise3(x*4.3,y*4.3,z*4.3)*0.15;

// 長工作切成小段，段落之間把主執行緒讓出來，畫面和按鈕才不會卡住
// （不用 setTimeout：連續呼叫時每次至少要等 4 毫秒）
const relay=typeof MessageChannel!=='undefined'&&typeof document!=='undefined'?new MessageChannel():null,waiting=[];
if(relay)relay.port1.onmessage=()=>waiting.shift()();
const soon=()=>new Promise(r=>{if(relay){waiting.push(r);relay.port2.postMessage(0);}else setTimeout(r,0);});
const painted=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
function pacer(budget=10){let from=performance.now();
  return async()=>{if(performance.now()-from>budget){await soon();from=performance.now();}};}
function mkTex(THREE,c,srgb=true){const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
// 球面網格只算一次：每顆石頭都從同一個球捏出來。at＝每個三角形頂點對應到哪個不重複的點。
const spheres={};
function sphereOf(THREE,detail){
  if(spheres[detail])return spheres[detail];
  const geo=new THREE.IcosahedronGeometry(1.35,detail),pos=geo.attributes.position,at=new Uint32Array(pos.count),seen=new Map(),dirs=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=Math.round(x*500)+','+Math.round(y*500)+','+Math.round(z*500);
    let n=seen.get(k);if(n===undefined){seen.set(k,n=dirs.length);dirs.push(new THREE.Vector3(x,y,z).normalize());}
    at[i]=n;}
  return spheres[detail]={at,dirs,uv:geo.attributes.uv.array};
}
// 最近看過的幾顆石頭：皮殼底圖、外形、切面留著，鑑定→工作臺→估價來回切換時不必重做
const KEEP_STONES=3,KEEP_PIECES=2,recent=new Map();
function remember(map,key,value,limit){
  map.delete(key);map.set(key,value);
  while(map.size>limit)map.delete(map.keys().next().value);
  return value;
}
// 等顯示卡真的做完手上的工作（最多三秒）。沒等的話，下一次改畫布大小會卡在那裡等它
async function settled(gl){
  if(!gl.fenceSync)return;
  const mark=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  for(let i=0;i<150&&!gl.isContextLost()&&gl.clientWaitSync(mark,0,0)===gl.TIMEOUT_EXPIRED;i++)await new Promise(r=>setTimeout(r,20));
  gl.deleteSync(mark);
}
// 工坊舞台：渲染器、場景、燈光、環境反射只建一次，換石頭時留著重用。
// 著色器編譯最花時間；warm 裡的樣本材質一直留著，編好的程式就不會被丟掉。
let stageJob=null;
const getStage=()=>stageJob??=buildStage().catch(e=>{console.warn('3D 工坊建立失敗',e);return null;})
  .then(s=>{if(!s)stageJob=null;return s;});
export const warmStage=async()=>Boolean(await getStage());
async function buildStage(){
  const rest=pacer();
  let THREE;
  try{THREE=await import('three');}catch(e){return null;}
  const mobile=isMobileUA(navigator.userAgent);
  // 低效能降級：手機或核心/記憶體偏低的裝置，detail/貼圖/粒子/陰影/抗鋸齒全降一級。
  const lowPower=mobile||(navigator.hardwareConcurrency||8)<=4||
    (navigator.deviceMemory!==undefined&&navigator.deviceMemory<=4);
  let renderer;
  try{
    renderer=new THREE.WebGLRenderer({antialias:!lowPower,alpha:true,
      powerPreference:lowPower?'low-power':'high-performance'});
  }catch(e){return null;}
  if(!renderer.getContext())return null;
  await soon();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,dprCap(mobile)));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.14;
  renderer.domElement.className='stone3d-canvas';
  renderer.domElement.style.touchAction='none';

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x141c19);
  scene.fog=new THREE.FogExp2(0x141c19,0.016);   // 工坊縱深霧，石頭距離幾乎不受影響
  const camera=new THREE.PerspectiveCamera(42,1.32,0.1,80);
  const key=new THREE.SpotLight(0xfff3e0,70,30,0.5,0.55,1.6);
  key.position.set(3.0,5.2,3.2);key.castShadow=true;
  key.shadow.mapSize.set(lowPower?512:1024,lowPower?512:1024);
  key.shadow.radius=4;scene.add(key);
  const hemi=new THREE.HemisphereLight(0xcfd8d2,0x2c2114,0.58);scene.add(hemi);
  const fill=new THREE.DirectionalLight(0xdfe8ff,0.46);
  fill.position.set(-3.5,1.2,3);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffffff,0.85);
  rim.position.set(-4,2.4,-3.5);scene.add(rim);
  const pendant=new THREE.PointLight(0xffd9a0,44,17,1.8);
  pendant.position.set(0,3.7,0.9);scene.add(pendant);
  const baseLights={key:70,hemi:0.58,fill:0.46,rim:0.85,pendant:44};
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
  await rest();
  const woodTex=new THREE.CanvasTexture(woodCanvas);
  woodTex.wrapS=woodTex.wrapT=THREE.RepeatWrapping;woodTex.repeat.set(2.2,2.2);
  woodTex.colorSpace=THREE.SRGBColorSpace;
  // ---- V19 完整 3D 工坊場景：工業風工作室（深墨綠牆/混凝土/金屬銀/香檳金）----
  // table 群組原點＝工作台面（石頭底部），animate 沿用舊邏輯上下讓位；牆面地面固定。
  const envTex=(w,h,draw,rx=1,ry=1)=>{const c=document.createElement('canvas');
    c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
  const concreteTex=envTex(512,512,(g,w,h)=>{const r=mulberry(777);
    g.fillStyle='#4a504d';g.fillRect(0,0,w,h);
    for(let i=0;i<260;i++){const x=r()*w,y=r()*h,rad=14+r()*90;
      const gr=g.createRadialGradient(x,y,2,x,y,rad);
      gr.addColorStop(0,'hsla('+(100+r()*40)+',6%,'+(16+r()*22)+'%,.5)');
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(x,y,rad,0,7);g.fill();}
    for(let i=0;i<9000;i++){g.fillStyle='hsla(90,5%,'+(12+r()*46)+'%,'+(0.25+r()*0.5)+')';
      g.fillRect(r()*w,r()*h,1+r()*2,1+r()*2);}
    g.strokeStyle='rgba(10,12,11,.85)';g.lineWidth=3;
    g.beginPath();g.moveTo(0,2);g.lineTo(w,2);g.moveTo(2,0);g.lineTo(2,h);g.stroke();
    for(let i=0;i<14;i++){const x=r()*w,y=r()*h;      // 水漬/油漬
      const gr=g.createRadialGradient(x,y,2,x,y,20+r()*60);
      gr.addColorStop(0,'rgba(8,10,9,'+(0.18+r()*0.3)+')');gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,80,0,7);g.fill();}},5,3.4);
  await rest();
  const wallTex=envTex(512,512,(g,w,h)=>{const r=mulberry(4242);
    g.fillStyle='#31463b';g.fillRect(0,0,w,h);
    for(let i=0;i<200;i++){const x=r()*w,y=r()*h,rad=20+r()*110;
      const gr=g.createRadialGradient(x,y,2,x,y,rad);
      gr.addColorStop(0,'hsla('+(140+r()*30)+',14%,'+(10+r()*16)+'%,.45)');
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(x,y,rad,0,7);g.fill();}
    for(let i=0;i<5000;i++){g.fillStyle='hsla(140,10%,'+(8+r()*30)+'%,'+(0.2+r()*0.4)+')';
      g.fillRect(r()*w,r()*h,1.4,1.4);}
    g.strokeStyle='rgba(8,12,10,.8)';g.lineWidth=2.5;   // 牆板接縫
    for(const x of [0,170,341]){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
    g.beginPath();g.moveTo(0,256);g.lineTo(w,256);g.stroke();
    g.fillStyle='rgba(201,168,106,.5)';g.fillRect(0,252,w,2);},4,2);
  await rest();
  const pegTex=envTex(256,256,(g,w,h)=>{g.fillStyle='#2c3833';g.fillRect(0,0,w,h);
    g.fillStyle='rgba(6,9,8,.9)';
    for(let y=12;y<h;y+=24)for(let x=12;x<w;x+=24){
      g.beginPath();g.arc(x,y,3.2,0,7);g.fill();}},2,2);
  await rest();
  const drawSign=text=>(g,w,h)=>{
    g.fillStyle='#10201a';g.fillRect(0,0,w,h);
    g.strokeStyle='#c9a86a';g.lineWidth=6;g.strokeRect(14,14,w-28,h-28);
    g.strokeStyle='rgba(201,168,106,.45)';g.lineWidth=2;g.strokeRect(30,30,w-60,h-60);
    g.fillStyle='#e8d5a8';g.textAlign='center';
    g.font='700 104px "Noto Serif TC",serif';g.fillText(text,w/2,128);
    g.fillStyle='#9fb8a8';g.font='600 34px sans-serif';
    g.fillText('J A D E   W O R K S H O P',w/2,196);};
  let signText='工 作 臺';const signTex=envTex(1024,256,drawSign(signText));
  const setSign=(text='工 作 臺')=>{if(text===signText)return;signText=text;
    drawSign(text)(signTex.image.getContext('2d'),1024,256);signTex.needsUpdate=true;};
  await rest();
  const bladeTex=envTex(512,512,(g,w,h)=>{const r=mulberry(99),cx=256,cy=256;
    g.clearRect(0,0,w,h);
    g.fillStyle='#b9c0c4';g.beginPath();g.arc(cx,cy,248,0,7);g.fill();
    const gr=g.createRadialGradient(cx,cy,40,cx,cy,248);
    gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(0.6,'rgba(120,130,136,.25)');
    gr.addColorStop(1,'rgba(70,78,84,.65)');g.fillStyle=gr;
    g.beginPath();g.arc(cx,cy,248,0,7);g.fill();
    g.strokeStyle='rgba(60,68,74,.8)';g.lineWidth=3;    // 金剛石鋸齒段
    for(let i=0;i<72;i++){const a=i/72*Math.PI*2;
      g.beginPath();g.moveTo(cx+Math.cos(a)*228,cy+Math.sin(a)*228);
      g.lineTo(cx+Math.cos(a)*248,cy+Math.sin(a)*248);g.stroke();}
    g.strokeStyle='rgba(90,100,106,.55)';g.lineWidth=2; // 散熱槽
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2+0.3;
      g.beginPath();g.arc(cx,cy,150,a,a+0.42);g.stroke();}
    for(let i=0;i<1600;i++){const a=r()*7,rad=60+r()*185;
      g.fillStyle='hsla(210,8%,'+(30+r()*55)+'%,.5)';
      g.fillRect(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad,2,2);}
    g.fillStyle='#5a646a';g.beginPath();g.arc(cx,cy,44,0,7);g.fill();
    g.fillStyle='#2e3539';g.beginPath();g.arc(cx,cy,17,0,7);g.fill();});
  const std=(color,rough=0.8,metal=0,extra={})=>{
    const m=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,...extra});
    m.envMapIntensity=metal>0.4?0.9:0.5;return m;};
  const MAT={
    wall:std(0xffffff,0.94,0,{map:wallTex}),floor:std(0xffffff,0.92,0,{map:concreteTex}),
    steel:std(0xaab4b9,0.38,0.85),darkMetal:std(0x4a5751,0.55,0.7),
    charcoal:std(0x333d39,0.7,0.35),greenPaint:std(0x27634a,0.5,0.25),
    gold:std(0xc9a86a,0.32,0.9),wood:std(0xffffff,0.86,0,{map:woodTex}),
    benchTop:std(0x3e4c45,0.42,0.55),rubber:std(0x202624,0.95,0),
    felt:std(0x9c8b6e,0.98,0),red:std(0x9c2b23,0.5,0.2),
    crate:std(0x826842,0.9,0),stoneGrey:std(0x7f786c,0.97,0),
    stoneBrown:std(0x8f7350,0.97,0),paper:std(0xe9e4d4,0.9,0)};
  const box=(parent,w,h,d,x,y,z,mat,o={})=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);if(o.rx)m.rotation.x=o.rx;if(o.ry)m.rotation.y=o.ry;
    if(o.rz)m.rotation.z=o.rz;m.castShadow=Boolean(o.cast);m.receiveShadow=true;
    parent.add(m);return m;};
  const cyl=(parent,rt,rb,h,x,y,z,mat,o={})=>{
    const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,o.seg||20),mat);
    m.position.set(x,y,z);if(o.rx)m.rotation.x=o.rx;if(o.ry)m.rotation.y=o.ry;
    if(o.rz)m.rotation.z=o.rz;m.castShadow=Boolean(o.cast);m.receiveShadow=true;
    parent.add(m);return m;};
  await rest();
  const ws={};                                     // 設備動畫/狀態回饋參照
  { // 牆面、地面、側牆
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(28,17),MAT.floor);
    floor.rotation.x=-Math.PI/2;floor.position.set(0,-3.41,0.6);
    floor.receiveShadow=true;scene.add(floor);
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(28,12),MAT.wall);
    wall.position.set(0,1.7,-5.45);wall.receiveShadow=true;scene.add(wall);
    for(const sx of [-1,1]){const side=new THREE.Mesh(new THREE.PlaneGeometry(15,12),MAT.wall);
      side.rotation.y=sx>0?-Math.PI/2:Math.PI/2;side.position.set(sx*8.4,1.7,-0.6);
      side.receiveShadow=true;scene.add(side);}
    box(scene,28,0.5,0.12,0,-3.05,-5.36,MAT.charcoal);            // 踢腳/防撞帶
    box(scene,28,0.07,0.1,0,-2.76,-5.36,MAT.gold);
    const line=box(scene,15,0.012,0.16,0,-3.4,3.05,std(0xc9a83c,0.9,0)); // 地面安全線
    line.receiveShadow=true;
    const puddle=new THREE.Mesh(new THREE.CircleGeometry(0.85,28),
      std(0x1c2a30,0.08,0.1));puddle.rotation.x=-Math.PI/2;
    puddle.position.set(-2.7,-3.395,1.9);puddle.scale.set(1.35,0.8,1);scene.add(puddle);
    const drain=new THREE.Mesh(new THREE.CircleGeometry(0.3,24),MAT.charcoal);
    drain.rotation.x=-Math.PI/2;drain.position.set(-1.5,-3.395,2.5);scene.add(drain);
    // 牆面管線＋閥門
    cyl(scene,0.09,0.09,17,0,3.95,-5.18,MAT.steel,{rz:Math.PI/2});
    cyl(scene,0.06,0.06,17,0,3.68,-5.22,MAT.darkMetal,{rz:Math.PI/2});
    for(const px of [-5.4,-1.8,2.2,5.6])
      cyl(scene,0.055,0.055,2.4,px,2.7,-5.2,MAT.steel);
    const valve=new THREE.Mesh(new THREE.TorusGeometry(0.17,0.035,8,20),MAT.red);
    valve.position.set(2.2,2.15,-5.05);scene.add(valve);
    // 招牌
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.7,0.93),
      std(0xffffff,0.6,0.1,{map:signTex,emissive:0x554411,emissiveIntensity:0.35,
        emissiveMap:signTex}));
    sign.position.set(0,3.05,-5.38);scene.add(sign);
    // 排風扇（緩轉）
    const fan=new THREE.Group();fan.position.set(-5.5,3.15,-5.32);scene.add(fan);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.52,0.06,8,28),MAT.darkMetal);
    fan.add(ring);ws.fanBlades=new THREE.Group();fan.add(ws.fanBlades);
    for(let i=0;i<5;i++){const b=box(ws.fanBlades,0.16,0.44,0.03,0,0.24,0,MAT.steel);
      const hold=new THREE.Group();hold.rotation.z=i/5*Math.PI*2;
      ws.fanBlades.remove(b);hold.add(b);ws.fanBlades.add(hold);}
    cyl(fan,0.11,0.11,0.09,0,0,0.03,MAT.charcoal,{rx:Math.PI/2});
    // 吊燈 ×2
    ws.bulbMats=[];
    for(const lx of [-2.65,2.65]){
      cyl(scene,0.018,0.018,2.4,lx,4.85,-0.6,MAT.charcoal);
      cyl(scene,0.13,0.5,0.48,lx,3.66,-0.6,std(0x1e4d38,0.55,0.3),{seg:26});
      const bm=std(0xfff2d8,0.4,0,{emissive:0xffc978,emissiveIntensity:2.2});
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.13,16,12),bm);
      bulb.position.set(lx,3.4,-0.6);scene.add(bulb);ws.bulbMats.push(bm);}
    // 左後：原石存放架＋LED 燈條
    const shelf=new THREE.Group();shelf.position.set(-3.35,0,-4.95);scene.add(shelf);
    for(const sy of [1.55,2.45]){box(shelf,4.4,0.09,0.85,0,sy,0,MAT.darkMetal,{cast:true});
      for(const bx of [-2,-0.7,0.7,2])box(shelf,0.08,0.5,0.7,bx,sy-0.28,-0.05,MAT.charcoal);}
    ws.ledMat=std(0xfff6e0,0.4,0,{emissive:0xffe9bb,emissiveIntensity:1.6});
    box(shelf,4.3,0.045,0.06,0,2.38,0.42,ws.ledMat);
    {const r=mulberry(31337);
     for(let i=0;i<9;i++){const st=new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.24+r()*0.17,1),
        r()<0.5?MAT.stoneGrey:MAT.stoneBrown);
       st.position.set(-1.95+i*0.48+(r()-0.5)*0.14,(i%2?2.45:1.55)+0.3,(r()-0.5)*0.3);
       st.scale.set(1+r()*0.5,0.75+r()*0.4,0.9);st.rotation.set(r()*3,r()*3,r()*3);
       st.castShadow=true;shelf.add(st);}
     for(let i=0;i<4;i++)cyl(shelf,0.13,0.13,0.42,-1.7+i*0.42,1.82,0.24,
       i%2?MAT.steel:MAT.greenPaint);
     box(shelf,0.8,0.5,0.6,1.65,1.86,0,MAT.crate);}
    // 右後：展示櫃（玻璃＋玉件＋金邊＋櫃燈）
    const disp=new THREE.Group();disp.position.set(3.65,0,-4.72);scene.add(disp);
    box(disp,3.3,1.5,0.95,0,-2.66,0,MAT.greenPaint,{cast:true});
    box(disp,3.4,0.09,1.02,0,-1.87,0,MAT.gold);
    const glass=new THREE.Mesh(new THREE.BoxGeometry(3.15,1.65,0.88),
      new THREE.MeshStandardMaterial({color:0xcfe8dd,transparent:true,opacity:0.15,
        roughness:0.08,metalness:0,depthWrite:false}));
    glass.material.envMapIntensity=1.1;glass.position.set(0,-1.0,0);disp.add(glass);
    box(disp,3.3,0.1,0.98,0,-0.14,0,MAT.darkMetal);
    ws.displayMat=std(0xfff6e0,0.4,0,{emissive:0xffe9bb,emissiveIntensity:1.2});
    box(disp,3.0,0.05,0.07,0,-0.22,0.4,ws.displayMat);
    {const jadeCols=[0x1d9e6a,0x37c98a,0x8a5fb0,0xd8e8dc,0x2a7a5c];
     for(let i=0;i<5;i++){const px=-1.25+i*0.62;
       cyl(disp,0.17,0.2,0.3+i%3*0.14,px,-1.68+(i%3)*0.07,0,MAT.charcoal);
       const jm=std(jadeCols[i],0.16,0,{emissive:jadeCols[i],emissiveIntensity:0.22});
       const piece=new THREE.Mesh(i%2?new THREE.SphereGeometry(0.19,20,14)
         :new THREE.BoxGeometry(0.3,0.42,0.14),jm);
       piece.position.set(px,-1.28+(i%3)*0.14,0);piece.rotation.y=i*0.5;
       disp.add(piece);}}
    // 左牆洞洞板＋工具收納
    const peg=new THREE.Mesh(new THREE.PlaneGeometry(2.7,2.3),
      std(0xffffff,0.85,0.1,{map:pegTex}));
    peg.position.set(-4.85,0.55,-5.36);peg.receiveShadow=true;scene.add(peg);
    if(!lowPower){
      const tool=(x,y)=>{const g=new THREE.Group();g.position.set(x,y,-5.2);scene.add(g);return g;};
      let t=tool(-5.65,1.15);cyl(t,0.07,0.085,0.55,0,0,0,MAT.charcoal);
      cyl(t,0.1,0.07,0.16,0,0.35,0,MAT.steel);                    // 手電筒
      t=tool(-5.15,1.05);box(t,0.07,0.62,0.05,0,0,0,MAT.crate);
      box(t,0.3,0.13,0.09,0,0.36,0,MAT.steel);                    // 錘
      t=tool(-4.6,1.1);box(t,0.045,0.66,0.04,-0.09,0,0,MAT.steel,{rz:0.16});
      box(t,0.045,0.66,0.04,0.09,0,0,MAT.steel,{rz:-0.16});       // 卡尺
      t=tool(-4.1,1.0);cyl(t,0.035,0.035,0.5,0,0.05,0,MAT.crate);
      box(t,0.16,0.24,0.07,0,-0.32,0,MAT.felt);                   // 刷子
      t=tool(-5.4,0.1);box(t,0.55,0.4,0.12,0,0,0,MAT.red);        // 工具箱
      box(t,0.3,0.06,0.06,0,0.26,0,MAT.charcoal);
      t=tool(-4.55,0.05);const coil=new THREE.Mesh(
        new THREE.TorusGeometry(0.3,0.055,8,26),std(0x2a5a7a,0.8,0));
      t.add(coil);                                                // 水管捲
      t=tool(-3.95,0.0);cyl(t,0.16,0.16,0.5,0,0,0,MAT.steel);
      cyl(t,0.05,0.05,0.2,0,0.34,0,MAT.charcoal);}                // 噴壺
    // 地面道具：石箱、水桶、滅火器、圓凳
    for(const [cx,cz,ry] of [[-4.7,1.6,0.3],[4.85,1.35,-0.25]]){
      const crate=box(scene,1.5,0.85,1.1,cx,-2.98,cz,MAT.crate,{ry,cast:true});
      box(scene,1.56,0.09,1.16,cx,-2.58,cz,MAT.darkMetal,{ry});
      const r=mulberry(cx*100|0);
      for(let i=0;i<4;i++){const st=new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.24+r()*0.13,1),MAT.stoneBrown);
        st.position.set(cx-0.45+i*0.3,-2.42,cz+(r()-0.5)*0.5);
        st.rotation.set(r()*3,r()*3,0);st.castShadow=true;scene.add(st);}}
    cyl(scene,0.34,0.27,0.62,-2.15,-3.1,2.35,std(0x2a5a7a,0.7,0.1),{cast:true});
    cyl(scene,0.15,0.15,0.72,5.35,-3.05,-3.6,MAT.red,{cast:true});
    cyl(scene,0.045,0.045,0.22,5.35,-2.6,-3.6,MAT.charcoal);
    cyl(scene,0.42,0.42,0.09,3.15,-2.28,2.75,MAT.greenPaint,{cast:true});
    cyl(scene,0.05,0.05,1.05,3.15,-2.85,2.75,MAT.steel);
    cyl(scene,0.34,0.38,0.06,3.15,-3.38,2.75,MAT.charcoal);
  }
  // 工作台（table 群組）：台面/木板/櫃體/抽屜/切割機/拋光機/控制台/台面小物
  await rest();
  const table=new THREE.Group();table.position.y=-1.46;scene.add(table);
  {box(table,8.8,0.16,4.0,0,-0.15,-0.35,MAT.benchTop,{cast:true});       // 金屬台面
   box(table,8.8,0.05,0.06,0,-0.05,1.66,MAT.gold);                        // 台面前緣金邊
   box(table,4.6,0.05,2.95,0,-0.045,-0.05,MAT.rubber);                     // 防滑墊
   const board=box(table,4.35,0.07,2.7,0,-0.035,-0.05,MAT.wood,{cast:true});
   board.receiveShadow=true;                                              // 木板（woodTex）
   box(table,8.8,0.34,0.1,0,0.1,-2.3,MAT.darkMetal);                      // 後擋板
   for(const ox of [-2.6,-2.2,2.2,2.6])
     box(table,0.22,0.16,0.05,ox,0.1,-2.24,MAT.paper);                    // 電源座
   for(const sx of [-1,1]){                                               // 櫃體＋抽屜
     box(table,2.3,1.52,3.3,sx*3.05,-0.99,-0.35,MAT.greenPaint,{cast:true});
     for(let i=0;i<3;i++){box(table,2.05,0.4,0.05,sx*3.05,-0.48-i*0.5,1.32,MAT.darkMetal);
       box(table,0.7,0.045,0.05,sx*3.05,-0.48-i*0.5,1.37,MAT.gold);}
     box(table,2.3,0.24,3.3,sx*3.05,-1.86,-0.35,MAT.charcoal);}
   box(table,3.6,0.14,3.0,0,-1.82,-0.35,MAT.darkMetal);                   // 中央下層板
   cyl(table,0.3,0.24,0.55,-0.9,-1.47,0.7,std(0x2a5a7a,0.7,0.1));         // 桶
   box(table,1.1,0.62,0.85,0.95,-1.44,0.55,MAT.crate,{ry:0.15});          // 邊角料箱
   // 左：切割機（底座/立柱/搖臂/鋸片/護罩/冷卻噴嘴＋水管）
   const saw=new THREE.Group();saw.position.set(-2.95,0,-0.62);table.add(saw);ws.sawBaseX=-2.95;
   box(saw,1.65,0.3,1.6,0,0.15,0,MAT.darkMetal,{cast:true});
   box(saw,1.45,0.1,1.4,0,0.35,0,MAT.steel);
   box(saw,0.3,1.65,0.34,-0.62,1.1,-0.45,MAT.greenPaint,{cast:true});
   cyl(saw,0.09,0.09,0.5,-0.62,1.95,-0.45,MAT.steel,{rz:Math.PI/2});
   ws.sawArm=new THREE.Group();ws.sawArm.position.set(-0.1,1.92,-0.1);saw.add(ws.sawArm);
   box(ws.sawArm,1.15,0.52,0.78,0,0,0,MAT.greenPaint,{cast:true});
   box(ws.sawArm,1.17,0.1,0.8,0,-0.3,0,MAT.gold);
   cyl(ws.sawArm,0.17,0.17,0.85,0.42,0.05,0,MAT.charcoal,{rx:Math.PI/2}); // 馬達
   ws.blade=new THREE.Mesh(new THREE.CircleGeometry(0.64,44),
     std(0xffffff,0.42,0.5,{map:bladeTex,transparent:true,side:THREE.DoubleSide}));
   ws.blade.position.set(0.18,-0.78,0.44);ws.sawArm.add(ws.blade);
   cyl(ws.sawArm,0.09,0.09,0.12,0.18,-0.78,0.44,MAT.charcoal,{rx:Math.PI/2});
   const guard=new THREE.Mesh(new THREE.TorusGeometry(0.7,0.085,8,26,Math.PI*0.95),
     std(0xd87f2e,0.55,0.3));
   guard.position.copy(ws.blade.position);guard.rotation.z=0.08;
   ws.sawArm.add(guard);
   cyl(ws.sawArm,0.035,0.05,0.3,0.52,-0.55,0.44,MAT.steel,{rz:0.7});      // 冷卻噴嘴
   // 噴嘴位置在 sprayCoolant 依搖臂即時計算
   {const hose=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62,1.7,-0.45),new THREE.Vector3(-0.3,2.25,-0.2),
      new THREE.Vector3(0.25,2.15,0.25),new THREE.Vector3(0.42,1.45,0.34)]),
      20,0.04,7),std(0x2a5a7a,0.8,0));saw.add(hose);}
   // 右：拋光機（馬達/羊毛輪/擋水板/玉件托）
   const pol=new THREE.Group();pol.position.set(3.0,0,-0.62);table.add(pol);
   box(pol,1.5,0.3,1.45,0,0.15,0,MAT.darkMetal,{cast:true});
   box(pol,0.26,1.0,0.3,0.55,0.8,-0.42,MAT.greenPaint,{cast:true});
   cyl(pol,0.3,0.3,0.95,0.1,1.12,-0.1,MAT.charcoal,{rx:Math.PI/2,cast:true});
   ws.polishWheel=new THREE.Group();ws.polishWheel.position.set(-0.18,1.12,0.42);
   pol.add(ws.polishWheel);
   const wheel=new THREE.Mesh(new THREE.TorusGeometry(0.4,0.135,12,30),MAT.felt);
   wheel.castShadow=true;ws.polishWheel.add(wheel);
   cyl(ws.polishWheel,0.1,0.1,0.14,0,0,0,MAT.steel,{rx:Math.PI/2});
   box(pol,1.15,1.15,0.06,-0.18,1.05,-0.28,std(0x9fc4b8,0.15,0,
     {transparent:true,opacity:0.28,depthWrite:false}));                  // 擋水板
   box(pol,0.7,0.08,0.5,-0.18,0.55,0.42,MAT.steel);
   const polJade=new THREE.Mesh(new THREE.SphereGeometry(0.17,18,12),
     std(0x2fae74,0.15,0,{emissive:0x1d7a52,emissiveIntensity:0.3}));
   polJade.position.set(-0.18,0.66,0.8);polJade.scale.y=0.75;pol.add(polJade);
   // 控制台（螢幕＋紅/黃/綠指示燈＋按鈕）：設備狀態回饋
   const panel=new THREE.Group();panel.position.set(-1.95,0,-1.95);
   panel.rotation.x=-0.28;table.add(panel);
   box(panel,0.12,0.75,0.12,0,-0.1,0,MAT.charcoal);
   box(panel,1.05,0.72,0.12,0,0.55,0,MAT.darkMetal,{cast:true});
   ws.screenMat=std(0x0d2b26,0.35,0,{emissive:0x1d9e8a,emissiveIntensity:0.55});
   const screen=new THREE.Mesh(new THREE.PlaneGeometry(0.82,0.42),ws.screenMat);
   screen.position.set(0,0.64,0.065);panel.add(screen);
   ws.indicators={};
   for(const [name,col,x] of [['red',0xff3b30,-0.3],['amber',0xffb02e,0],['green',0x2ee66b,0.3]]){
     const m=std(0x222222,0.4,0,{emissive:col,emissiveIntensity:0.15});
     const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.055,14,10),m);
     lamp.position.set(x,0.3,0.075);panel.add(lamp);ws.indicators[name]=m;}
   for(let i=0;i<3;i++)cyl(panel,0.04,0.04,0.05,-0.3+i*0.3,0.13,0.07,
     [MAT.red,MAT.charcoal,MAT.greenPaint][i],{rx:Math.PI/2});
   // 台面小物：手電筒/卡尺/噴瓶/筆記本/馬克杯/石屑
   if(!lowPower){
     const torchProp=new THREE.Group();torchProp.position.set(2.05,0.07,1.05);
     torchProp.rotation.set(Math.PI/2,0,0.7);table.add(torchProp);
     cyl(torchProp,0.065,0.075,0.5,0,0,0,MAT.charcoal);
     cyl(torchProp,0.095,0.07,0.15,0,0.32,0,MAT.steel);
     box(table,0.05,0.02,0.72,-2.05,0.02,1.15,MAT.steel,{ry:0.5});
     box(table,0.05,0.02,0.72,-1.92,0.02,1.22,MAT.steel,{ry:0.28});
     cyl(table,0.11,0.13,0.42,2.45,0.21,-1.55,std(0xd8e2e6,0.5,0));
     cyl(table,0.035,0.035,0.18,2.45,0.5,-1.55,MAT.red);
     box(table,0.72,0.025,0.95,-2.35,0.015,-1.5,MAT.paper,{ry:-0.22});
     cyl(table,0.11,0.09,0.24,1.95,0.12,-1.72,std(0x8a3b2e,0.6,0));
     const r=mulberry(2026);
     for(let i=0;i<16;i++){const chip=new THREE.Mesh(
         new THREE.TetrahedronGeometry(0.035+r()*0.05),
         r()<0.4?std(0x3f8a64,0.5,0):MAT.stoneGrey);
       const side=r()<0.5?-1:1;
       chip.position.set(side*(1.9+r()*1.9),0.03,-1.4+r()*2.9);
       chip.rotation.set(r()*3,r()*3,r()*3);table.add(chip);}}
  }
  const contact=new THREE.Mesh(new THREE.CircleGeometry(1.45,40),
    new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.34,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;contact.position.y=-1.44;scene.add(contact);
  // 環境反射（桌面）：小房間 PMREM，給金屬/蠟皮/玉肉一致的光反應；低效能跳過。
  await rest();
  if(!lowPower){try{
    const envScene=new THREE.Scene();
    const room=new THREE.Mesh(new THREE.BoxGeometry(20,12,20),
      new THREE.MeshBasicMaterial({side:THREE.BackSide}));
    room.material.color.setRGB(0.16,0.2,0.18);envScene.add(room);
    const glow=(w,h,x,y,z,r,g,b,ry=0,rx=0)=>{const m=new THREE.Mesh(
      new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial());
      m.material.color.setRGB(r,g,b);m.position.set(x,y,z);
      m.rotation.set(rx,ry,0);envScene.add(m);};
    glow(9,4,0,5.8,0,3.2,2.9,2.4,0,Math.PI/2);          // 天花燈箱
    glow(6,3,-9.8,2,0,1.2,1.5,1.7,Math.PI/2);           // 左冷光窗
    glow(6,3,9.8,2,0,2.0,1.5,0.9,-Math.PI/2);           // 右暖光
    glow(10,3,0,2,-9.8,0.5,1.1,0.8);                    // 後牆翡翠綠反光
    const pmrem=new THREE.PMREMGenerator(renderer);
    scene.environment=pmrem.fromScene(envScene,0.06).texture;
    pmrem.dispose();
  }catch(e){}}

  // 打燈：聚光 + 透光暈（壓燈深透、遠射大暈、側光弱）
  const torch=new THREE.SpotLight(0xffffff,0,14,0.42,0.7,1.2);
  scene.add(torch);scene.add(torch.target);
  // 石頭會用到的每一種材質各放一個小樣本，先編好著色器
  const warm=new THREE.Group();warm.position.z=1;scene.add(warm);
  {const dot=document.createElement('canvas');dot.width=dot.height=4;
   const tex=mkTex(THREE,dot),geo=new THREE.PlaneGeometry(0.01,0.01),L=laserUniforms(),G=glowUniforms(THREE),jp=jadeMaterialParams({},0);
   const face=jadeMaterial(THREE,tex,jp,0.5);face.onBeforeCompile=faceShader(L,G,{value:null});
   for(const m of [skinMaterial(THREE,tex,tex,tex,L,G),jadeMaterial(THREE,tex,jp,0.5),face,carveMaterial(THREE,tex,mkTex(THREE,dot,false))])warm.add(new THREE.Mesh(geo,m));
   const pts=new THREE.BufferGeometry();
   for(const n of ['position','color'])pts.setAttribute(n,new THREE.BufferAttribute(new Float32Array(3),3));
   warm.add(new THREE.Points(pts,dustMaterial(THREE,0.01,1,tex)));}
  sphereOf(THREE,mobile?geometryDetail(true):lowPower?24:geometryDetail(false));await soon();
  renderer.setSize(720,540,false);camera.position.set(0,1.1,6.4);
  await renderer.compileAsync(scene,camera);
  // 先畫過一次，著色器、貼圖與網格就都送進顯示卡了。一次只多畫幾件，畫面才不會停住。
  const parts=[];scene.traverse(o=>{if(o.isMesh||o.isPoints)parts.push(o);});
  for(const o of parts)o.visible=false;
  for(let i=0;i<parts.length;i+=6){
    const some=parts.slice(i,i+6);for(const o of some)o.visible=true;
    renderer.render(scene,camera);await soon();
    for(const o of some)o.visible=false;}
  for(const o of parts)o.visible=true;
  warm.visible=false;renderer.render(scene,camera);
  await settled(renderer.getContext());
  const stage={THREE,mobile,lowPower,renderer,scene,camera,key,hemi,fill,rim,pendant,baseLights,ws,table,contact,torch,setSign,drop:0,lost:false};
  // 顯示卡把畫布收回去時，下次開啟重建一個
  renderer.domElement.addEventListener('webglcontextlost',()=>{stage.lost=true;stageJob=null;});
  return stage;
}
// ---- 石頭的材質 ----
// 切線＝一個垂直的切割平面（世界座標 x=laserX）。皮殼上離平面夠近的點才發紅光，
// 所以只有碰到玉石的地方看得到，線也會貼著表面起伏；其餘部分根本不會畫出來。
const laserUniforms=()=>({laserX:{value:0},laserOn:{value:0}});
// 打燈＝皮殼自己發出「皮下透上來的光」：顏色取自 glowMap，亮度由離燈頭的距離決定。
const glowUniforms=THREE=>({glowMap:{value:null},glowAt:{value:new THREE.Vector3()},glowOn:{value:0},
  glowR:{value:1},glowGain:{value:1},glowCore:{value:0},glowKeep:{value:1}});
const LASER_GLSL=`#include <dithering_fragment>
      if(laserOn>0.5){
        float d=abs(vLaserX-laserX),w=max(0.013,fwidth(vLaserX)*0.9);
        float glow=exp(-d*d/0.0055)*0.55+exp(-d*d/0.04)*0.16;
        gl_FragColor.rgb+=vec3(1.0,0.05,0.04)*glow;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0,0.13,0.1),1.0-smoothstep(w,w*2.0,d));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.0,0.78,0.72),1.0-smoothstep(0.0,w*0.8,d));
      }`;
const GLOW_GLSL=`#include <emissivemap_fragment>
      if(glowOn>0.5){
        float gd=distance(vStone,glowAt),spread=exp(-gd*gd/(glowR*glowR));
        float grain=clamp(0.72+dot(diffuseColor.rgb,vec3(1.4)),0.72,1.3);   // 皮殼砂粒仍隱約可見
        totalEmissiveRadiance+=texture2D(glowMap,vMapUv).rgb*spread*glowGain*grain;
        totalEmissiveRadiance+=vec3(1.0,0.96,0.86)*exp(-gd*gd/0.004)*glowCore;
      }`;
function skinMaterial(THREE,map,bumpMap,roughnessMap,laser,glow,bumpScale=1,roughness=0.9){
  const m=new THREE.MeshStandardMaterial({map,bumpMap,roughnessMap,bumpScale,roughness,metalness:0});
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,laser,glow);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vLaserX;\nvarying vec3 vStone;')
      .replace('#include <project_vertex>',
        '#include <project_vertex>\nvLaserX=(modelMatrix*vec4(transformed,1.0)).x;\nvStone=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',
      `#include <common>
      varying float vLaserX;varying vec3 vStone;uniform float laserX,laserOn;
      uniform sampler2D glowMap;uniform vec3 glowAt;uniform float glowOn,glowR,glowGain,glowCore;`)
      .replace('#include <emissivemap_fragment>',GLOW_GLSL)
      .replace('#include <dithering_fragment>',LASER_GLSL);
  };
  return m;
}
// 雷射與打燈也要照在切面上
const faceShader=(laser,glow,glowMap)=>sh=>{
  Object.assign(sh.uniforms,laser,glow,{glowMap});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vLaserX;varying vec3 vStone;')
    .replace('#include <project_vertex>','#include <project_vertex>\nvLaserX=(modelMatrix*vec4(transformed,1.0)).x;vStone=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
    varying float vLaserX;varying vec3 vStone;uniform float laserX,laserOn;
    uniform sampler2D glowMap;uniform vec3 glowAt;uniform float glowOn,glowR,glowGain,glowCore,glowKeep;`)
    // 切面本來就亮，不先壓暗的話，底下透上來的色會被洗成一片白
    .replace('#include <emissivemap_fragment>',GLOW_GLSL.replace('if(glowOn>0.5){','if(glowOn>0.5){diffuseColor.rgb*=glowKeep;totalEmissiveRadiance*=glowKeep;')
      .replace('*glowGain*grain','*glowGain*0.62').replace('*glowCore','*glowCore*0.4'))
    .replace('#include <dithering_fragment>',LASER_GLSL);};
const jadeMaterial=(THREE,tex,jp,water)=>new THREE.MeshPhysicalMaterial({map:tex,roughness:jp.roughness,
  metalness:0,clearcoat:jp.clearcoat,clearcoatRoughness:jp.clearcoatRoughness,
  ior:jp.ior,emissive:new THREE.Color(0xffffff),
  emissiveMap:tex,emissiveIntensity:jp.emissiveIntensity*0.42,side:THREE.DoubleSide,
  envMapIntensity:0.35+water*0.35});              // 水頭越高越吃環境光（起膠感）
const dustMaterial=(THREE,size,opacity,map)=>new THREE.PointsMaterial({size,transparent:true,opacity,map,
  vertexColors:true,depthWrite:false,sizeAttenuation:true});

export async function mountStone3D(container,stone,opts={}){
  const cover=opts.cover;                          // 只拍一張封面：不上臺、不接事件，用較小的貼圖
  if(!cover)await painted();                       // 版面先出來，再準備石頭
  const stage=await getStage();if(!stage)return null;
  if(stone.carved)return mountCarving(stage,container,stone,opts);
  const {THREE,mobile,lowPower,renderer,scene,camera,key,hemi,fill,rim,pendant,baseLights,ws,table,contact,torch}=stage;
  const rest=pacer(cover?6:10);
  // 拍封面時有人打開石頭：馬上丟下手邊的，不必等這一段畫完
  const pace=cover?async()=>{await rest();if(!opts.wanted())throw new Error('封面讓路');}:rest;
  // 每一段之間讓一下；版面關了或換了一顆就不用做完。石頭最後才放進場景，半途停下不必收拾。
  const stopped=async()=>{await pace();return stage.lost||!(opts.wanted?opts.wanted():container.isConnected);};
  if(await stopped())return null;
  const light=mobile||Boolean(cover);
  const detail=light?geometryDetail(true):lowPower?24:geometryDetail(false);
  const texSize=light?512:lowPower?768:1024;
  // 換畫布大小要趁顯示卡還沒收到一堆貼圖工作時做，排在後面會等上半秒
  if(!cover)renderer.setSize(container.clientWidth||540,container.clientHeight||410,false);
  const root=new THREE.Group();let camZ=6.4;
  // ---- 程序化貼圖（seeded，與邏輯層同一份 interior 佈局）----
  try{stoneFormParams(stone);interiorStructure(stone);}catch(e){}  // 與邏輯層同源參數
  const structure=(stone.interior&&stone.interior.structure)||null;
  const pal=SKIN_3D[stone.skin]||{h:42,s:24,l:36,rough:0.92};
  const prof=skinProfile(stone);            // V19 皮殼差異表 × 砂感
  const traits=stone.traits||{};
  function makeCanvas(){const c=document.createElement('canvas');
    c.width=c.height=texSize;return c;}
  const skinCanvas=makeCanvas(),bumpCanvas=makeCanvas(),inCanvas=makeCanvas();
  // 外觀只看這些欄位；任何一項變了就當成另一顆重做
  const lookKey=JSON.stringify([texSize,stone.shapeSeed,stone.skin,stone.aspect,stone.divine,stone.form,stone.traits,stone.hints,stone.interior,stone.hue,stone.sat,stone.water]);
  const known=recent.get(lookKey),look=known||{skin:makeCanvas(),bump:makeCanvas(),rough:makeCanvas(),geo:null,pieces:new Map()};
  const baseSkin=look.skin,baseBump=look.bump,baseRough=look.rough,winCanvas=makeCanvas(),flatCanvas=makeCanvas(),roughCanvas=makeCanvas();
  async function paintBaseSkin(){
    const g=baseSkin.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x77cd)>>>0);
    g.fillStyle=`hsl(${pal.h},${pal.s}%,${pal.l}%)`;g.fillRect(0,0,S,S);
    // 不均勻色彩：大尺度色斑（強度/色相寬度依皮殼）＋次色滲入（如灰綠的綠、紅沙的鏽）
    const blob=(x,y,r,style)=>{for(const sh of (x<r||x>S-r)?[-S,0,S]:[0]){
      const gr=g.createRadialGradient(x+sh,y,2,x+sh,y,r);
      gr.addColorStop(0,style);gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(x+sh,y,r,0,7);g.fill();}};
    const patchN=Math.round(150+prof.patch*170);
    for(let i=0;i<patchN;i++){if(i%30===0)await pace();const x=rng()*S,y=rng()*S,r=24+rng()*120;
      const accent=rng()<prof.accentAmt*0.42;
      blob(x,y,r,`hsla(${accent?prof.accentH:pal.h+(rng()-0.5)*prof.hueSpread*2},${pal.s}%,${pal.l+(rng()-0.5)*prof.lightSpread*2}%,${0.34+prof.patch*0.3})`);}
    // 風化水痕：沿重力方向的垂流紋（UV 的 v 向），粉塵多的皮殼更明顯
    g.lineCap='round';
    for(let i=0;i<Math.round(10+prof.dust*34);i++){
      const x=rng()*S,y=rng()*S,len=(40+rng()*170)*(S/1024),w=(2+rng()*7)*(S/1024);
      for(const sh of (x<24||x>S-24)?[-S,0,S]:[0]){
        const gr=g.createLinearGradient(x+sh,y,x+sh,y+len);
        const dark=rng()<0.62;
        gr.addColorStop(0,dark?`rgba(18,14,10,${0.16+prof.dust*0.22})`
          :`hsla(${pal.h},${pal.s}%,${Math.min(80,pal.l+30)}%,${0.14+prof.dust*0.2})`);
        gr.addColorStop(1,'transparent');g.strokeStyle=gr;g.lineWidth=w;
        g.beginPath();g.moveTo(x+sh,y);
        g.quadraticCurveTo(x+sh+(rng()-0.5)*14,y+len*0.55,x+sh+(rng()-0.5)*20,y+len);
        g.stroke();}}
    // 礦物脈紋：細而蜿蜒的淺色/深色脈（風化殼常見），非裂紋
    for(let i=0;i<Math.round(6+prof.crackle*16);i++){
      let x=rng()*S,y=rng()*S,a=rng()*Math.PI*2;
      g.strokeStyle=rng()<0.55?`rgba(228,220,200,${0.16+rng()*0.24})`
        :`rgba(24,19,13,${0.2+rng()*0.28})`;
      g.lineWidth=(0.8+rng()*1.6)*(S/1024);g.beginPath();g.moveTo(x,y);
      const steps=5+(rng()*7|0);
      for(let k=0;k<steps;k++){a+=(rng()-0.5)*1.1;
        x+=Math.cos(a)*(16+rng()*44)*(S/1024);y+=Math.sin(a)*(16+rng()*44)*(S/1024);
        g.lineTo(x,y);}
      g.stroke();}
    // 砂感顆粒：大小/密度/對比依皮殼與砂型，雙色粒（暗粒＋亮粒）才有砂感
    const grainN=Math.round((light?12000:24000)*(0.55+prof.grain*0.45));
    const coarse=2.3*prof.grain*(S/1024);
    for(let i=0;i<grainN;i++){if(i%1500===0)await pace();
      const bright=rng()<0.42;
      g.fillStyle=bright
        ?`hsla(${pal.h+(rng()-0.5)*prof.hueSpread},${Math.max(4,pal.s-6)}%,${Math.min(80,pal.l+8+rng()*17)}%,${0.32+rng()*0.42})`
        :`hsla(${pal.h+(rng()-0.5)*prof.hueSpread*1.4},${pal.s}%,${Math.max(3,pal.l-15+rng()*17)}%,${0.34+rng()*0.44})`;
      const gs=0.7+rng()*coarse;
      g.fillRect(rng()*S,rng()*S,gs,gs*(0.7+rng()*0.6));}
    // 鹽粒/晶粒閃點（白鹽沙最明顯）與蠟皮油光斑
    if(prof.sparkle>0.25)for(let i=0;i<prof.sparkle*2600;i++){
      g.fillStyle=`rgba(255,252,240,${0.35+rng()*0.6})`;
      g.fillRect(rng()*S,rng()*S,1+rng()*1.6,1+rng()*1.6);}
    if(prof.sheen>0.2)for(let i=0;i<prof.sheen*90;i++){
      blob(rng()*S,rng()*S,18+rng()*66,
        `hsla(${pal.h+6},${pal.s+8}%,${Math.max(6,pal.l-7)}%,${0.2+prof.sheen*0.3})`);}
    // 松花：聚集在色帶投影附近（structure 位置優先，與 hints 同源）
    const band=stone.interior.band;
    const marks=structure&&structure.surfaceMarks;
    if(marks&&Array.isArray(marks.songHua))for(const m of marks.songHua){
      const {u,v}=unitToUV(Math.max(-1,Math.min(1,m.cx)),Math.max(-0.85,Math.min(0.85,m.cy)));
      for(let k=0;k<9;k++){const a=rng()*7,rr=rng()*m.r*S*0.5;
        g.fillStyle=`hsla(142,${58+rng()*28}%,${20+rng()*18}%,${(0.3+rng()*0.5)*(m.strength||0.6)})`;
        g.beginPath();g.ellipse(u*S+Math.cos(a)*rr,(1-v)*S+Math.sin(a)*rr,
          2.5+rng()*9,2+rng()*6,rng()*3,0,7);g.fill();}}
    const nSong=marks?Math.round((stone.hints.songHua||0)*60)
      :Math.round((stone.hints.songHua||0)*150);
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
    // 癬斑（structure 位置優先）
    if(marks&&Array.isArray(marks.xian))for(const m of marks.xian){
      const {u,v}=unitToUV(Math.max(-1,Math.min(1,m.cx)),Math.max(-0.85,Math.min(0.85,m.cy)));
      const r=m.r*S*0.55,gr=g.createRadialGradient(u*S,(1-v)*S,1,u*S,(1-v)*S,r);
      gr.addColorStop(0,'rgba(22,18,13,.88)');gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(u*S,(1-v)*S,r,0,7);g.fill();}
    for(let i=0;i<(stone.hints.xian||0)*(marks?26:70);i++){
      const x=rng()*S,y=rng()*S,r=6+rng()*30;
      const gr=g.createRadialGradient(x,y,1,x,y,r);
      gr.addColorStop(0,'rgba(22,18,13,.85)');gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    // 脫沙：皮薄露霧/玉肉的淺色斑
    for(const p of traits.deshaSpots||[]){
      const {u,v}=unitToUV(p.x,p.y),r=p.r*S*0.5;
      const gr=g.createRadialGradient(u*S,(1-v)*S,1,u*S,(1-v)*S,r);
      gr.addColorStop(0,`hsla(${stone.hue},${Math.max(18,stone.sat*0.6)}%,${44+stone.water*22}%,.68)`);
      gr.addColorStop(0.65,`hsla(${pal.h},${pal.s}%,${pal.l+22}%,.55)`);
      gr.addColorStop(1,'transparent');g.fillStyle=gr;
      g.beginPath();g.arc(u*S,(1-v)*S,r,0,7);g.fill();}
    // 坑洞與刮痕、白色礦物殘留（真實風化殼；坑洞密度依皮殼，黃梨/黑烏沙最多）
    for(let i=0;i<Math.round(260*prof.pits);i++){const x=rng()*S,y=rng()*S,r=(1.5+rng()*5)*(0.7+prof.grain*0.35);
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
    // 粉塵覆蓋：淺色塵膜斑（黃沙/紅沙最重），壓低局部對比
    for(let i=0;i<Math.round(prof.dust*70);i++)
      blob(rng()*S,rng()*S,26+rng()*90,
        `hsla(${pal.h+8},${Math.max(6,pal.s-8)}%,${Math.min(78,pal.l+24)}%,${0.1+prof.dust*0.16})`);
    // 風化細裂網絡：髮絲裂（比真裂紋細淡，不與 paintCracks 的真裂混淆）
    g.lineCap='round';
    for(let i=0;i<Math.round(prof.crackle*110);i++){
      let x=rng()*S,y=rng()*S,a=rng()*Math.PI*2;
      g.strokeStyle=`rgba(16,12,8,${0.18+rng()*0.3})`;
      g.lineWidth=(0.6+rng()*0.9)*(S/1024);g.beginPath();g.moveTo(x,y);
      const steps=2+(rng()*4|0);
      for(let k=0;k<steps;k++){a+=(rng()-0.5)*1.5;
        x+=Math.cos(a)*(7+rng()*22)*(S/1024);y+=Math.sin(a)*(7+rng()*22)*(S/1024);
        g.lineTo(x,y);
        if(rng()<0.3){g.moveTo(x,y);           // 分叉
          g.lineTo(x+Math.cos(a+1.1)*(6+rng()*14)*(S/1024),
                   y+Math.sin(a+1.1)*(6+rng()*14)*(S/1024));g.moveTo(x,y);}}
      g.stroke();}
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
    h.drawImage(baseRough,0,0);h.drawImage(flatCanvas,0,0);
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
    const line=opts.cutLine;if(line&&!line.cut3d&&!line.plane||stone.piece&&!stone.piece.round)return;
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
      stroke(w*2.0,c.type==='夾皮綹'?'rgba(110,64,30,.34)':'rgba(222,208,180,.4)',w*0.35,w*0.45);
      stroke(w,'rgba(10,7,5,.95)',0,0);
    }
  }
  async function paintBaseBump(){
    const g=baseBump.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x3f11)>>>0);
    g.fillStyle='#808080';g.fillRect(0,0,S,S);
    // 大尺度起伏：寬緩的隆起/凹陷，讓光影先有體積感
    for(let i=0;i<130;i++){const x=rng()*S,y=rng()*S,r=40+rng()*150;
      const up=rng()<0.5,v=up?205:52;
      for(const sh of (x<r||x>S-r)?[-S,0,S]:[0]){
        const gr=g.createRadialGradient(x+sh,y,2,x+sh,y,r);
        gr.addColorStop(0,`rgba(${v},${v},${v},${0.1+prof.bump*0.09})`);
        gr.addColorStop(1,'transparent');g.fillStyle=gr;
        g.beginPath();g.arc(x+sh,y,r,0,7);g.fill();}}
    // 中尺度：砂粒團簇（大小依皮殼砂粒）
    const n=Math.round((light?7000:14000)*(0.6+prof.grain*0.4));
    for(let i=0;i<n;i++){if(i%1500===0)await pace();const v=64+rng()*138|0;
      g.fillStyle=`rgb(${v},${v},${v})`;
      const gs=(1+rng()*3.6)*(0.6+prof.grain*0.45)*(S/1024);
      g.fillRect(rng()*S,rng()*S,gs,gs);}
    // 坑洞（密度依皮殼）＋坑緣隆起
    for(let i=0;i<Math.round(420*prof.pits);i++){const x=rng()*S,y=rng()*S,r=(2+rng()*8)*(0.7+prof.grain*0.3);
      const gr=g.createRadialGradient(x,y,0.5,x,y,r);
      gr.addColorStop(0,'rgba(0,0,0,.95)');gr.addColorStop(0.72,'rgba(60,60,60,.55)');
      gr.addColorStop(0.88,'rgba(215,215,215,.5)');gr.addColorStop(1,'transparent');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    // 蟒帶隆起：與色帶同位置的帶狀凸起（bump 與貼圖明暗一致）
    if((stone.hints.mangDai||0)>0.22){
      const band=stone.interior.band,{u,v}=unitToUV(band.cx,band.cy);
      g.save();g.lineCap='round';
      for(let layer=3;layer>=1;layer--){
        g.strokeStyle=`rgba(235,235,235,${stone.hints.mangDai*(0.2+layer*0.14)})`;
        g.lineWidth=(5+stone.hints.mangDai*13)*layer/2.2*(S/1024);
        g.beginPath();
        g.moveTo(u*S-Math.cos(band.angle)*S*0.34,(1-v)*S+Math.sin(band.angle)*S*0.3);
        g.quadraticCurveTo(u*S,(1-v)*S,u*S+Math.cos(band.angle)*S*0.34,(1-v)*S-Math.sin(band.angle)*S*0.3);
        g.stroke();}
      g.restore();}
    // 風化細裂在 bump 上是淺溝
    g.lineCap='round';
    for(let i=0;i<Math.round(prof.crackle*70);i++){
      let x=rng()*S,y=rng()*S,a=rng()*Math.PI*2;
      g.strokeStyle=`rgba(30,30,30,${0.35+rng()*0.4})`;
      g.lineWidth=(0.8+rng()*1.2)*(S/1024);g.beginPath();g.moveTo(x,y);
      for(let k=0;k<3;k++){a+=(rng()-0.5)*1.4;
        x+=Math.cos(a)*(8+rng()*20)*(S/1024);y+=Math.sin(a)*(8+rng()*20)*(S/1024);
        g.lineTo(x,y);}
      g.stroke();}
  }
  // 粗糙度斑駁圖：蠟皮油光斑（低粗糙）、粉塵區全啞光、鹽粒微閃。
  // roughnessMap 與 material.roughness 相乘；窗口在 paintWindow 再壓到 #a4。
  function paintBaseRough(){
    const g=baseRough.getContext('2d'),S=texSize,rng=mulberry((stone.shapeSeed^0x9e37)>>>0);
    const base=Math.round(255*(1-prof.sheen*0.22));
    g.fillStyle=`rgb(${base},${base},${base})`;g.fillRect(0,0,S,S);
    for(let i=0;i<Math.round(40+prof.roughVar*220);i++){
      const x=rng()*S,y=rng()*S,r=20+rng()*110;
      const oily=rng()<prof.sheen+0.18;
      const v=oily?Math.round(255*(0.62+rng()*0.2)):255;
      for(const sh of (x<r||x>S-r)?[-S,0,S]:[0]){
        const gr=g.createRadialGradient(x+sh,y,2,x+sh,y,r);
        gr.addColorStop(0,`rgba(${v},${v},${v},${0.35+prof.roughVar*0.5})`);
        gr.addColorStop(1,'transparent');g.fillStyle=gr;
        g.beginPath();g.arc(x+sh,y,r,0,7);g.fill();}}
    const n=light?5000:10000;                     // 砂粒級粗糙變化
    for(let i=0;i<n;i++){const v=170+rng()*85|0;
      g.fillStyle=`rgba(${v},${v},${v},.55)`;
      const gs=(1+rng()*2.6)*prof.grain*(S/1024);
      g.fillRect(rng()*S,rng()*S,gs,gs);}
  }
  // 棉雲：棉量決定覆蓋門檻，位置由 cottonSeed 的 3D 噪聲固定（切面與打燈共用）
  function cottonField(){
    const cotton=clamp01(stone.cotton||0),off=((stone.interior.cottonSeed||stone.shapeSeed||1)%997)/61;
    return p=>{const t=clamp01((fbm(p[0]*4.2,p[1]*4.2+off,p[2]*4.2)-0.62+cotton*0.34)/(0.3+cotton*0.34));
      return cotton*t*t*(3-2*t)*0.75;};
  }
  // 切面：turn＝下刀時的角度，d＝切割面離中心的距離。每個像素都換算回石頭內部的位置取色，
  // 所以切哪裡就露出哪裡；色帶、裂紋與計分用的是 logic.js 的同一份立體內部。
  // off＝旋轉中心離原石中心多遠（切過的石塊以自己的中心旋轉）。
  function* faceSteps(turn,d,round,off=new THREE.Vector3(),canvas=inCanvas,tex=inTex){
    const g=canvas.getContext('2d'),S=texSize,model=interior3D(stone,round);
    const back=turn.clone().invert(),v=new THREE.Vector3();
    const n=new THREE.Vector3(1,0,0).applyQuaternion(back).multiply(half),len=n.length();n.divideScalar(len);
    const plane={n:n.toArray(),d:d/len+n.clone().divide(half).dot(off)};
    const rng=mulberry((stone.shapeSeed^0x51ab^Math.round((plane.d+plane.n[0]*3+plane.n[1]*7)*1e4))>>>0);
    const toStone=(y,z)=>{v.set(d,y,z).applyQuaternion(back).add(off).divide(half);return [v.x,v.y,v.z];};
    const toCanvas=q=>{v.set(q[0],q[1],q[2]).multiply(half).sub(off).applyQuaternion(turn);
      return [(0.5+v.z/4)*S,(0.5-v.y/4)*S];};
    const hsl=(h,s,l)=>{h=((h%360)+360)%360;s=Math.min(100,s)/100;l=Math.min(100,l)/100;
      const a=s*Math.min(l,1-l),f=k=>{const t=(k+h/30)%12;
        return 255*(l-a*Math.max(-1,Math.min(t-3,9-t,1)));};return [f(0),f(8),f(4)];};
    const L=16+stone.water*36,sat=stone.sat;
    const inner=hsl(stone.hue,Math.max(6,sat*0.34),L+13),outer=hsl(stone.hue,Math.max(4,sat*0.2),Math.max(9,L-2));
    const rich=hsl(stone.hue,Math.min(96,sat+16),L+6),skinGreen=hsl(142,82,L+9);
    // V19 玉肉層次（全由立體內部座標 p 決定，切不同位置自然不同分布）：
    // deep＝色根核心深色、pale＝水頭透光區、milk＝棉雲、grey＝底灰、fogCol＝霧層色。
    const deep=hsl(stone.hue-6,Math.min(96,sat+24),Math.max(8,L-1));
    const pale=hsl(stone.hue+8,Math.max(10,sat*0.45),Math.min(82,L+24));
    const milk=hsl(stone.hue,Math.max(4,sat*0.14),Math.min(92,L+44));
    const grey=hsl(stone.hue,Math.max(3,sat*0.1),Math.max(14,L+4));
    const fogName=(stone.traits&&stone.traits.fogColor)||'白霧';
    const fogCol=fogName==='黃霧'?hsl(42,42,52):fogName==='紅霧'?hsl(16,40,40)
      :fogName==='黑霧'?hsl(90,10,20):hsl(70,14,74);
    const fogAmt=Math.max(0,Math.min(1,stone.interior.fog??0.4));
    const milky=cottonField();
    const seedOff=((stone.interior.cottonSeed||stone.shapeSeed||1)%997)/61;
    const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    const N=light?160:256,small=document.createElement('canvas');small.width=small.height=N;
    const sg=small.getContext('2d'),img=sg.createImageData(N,N);
    for(let j=0;j<N;j++){if(j%8===0)yield;for(let i=0;i<N;i++){
      const p=toStone((0.5-(j+0.5)/N)*4,((i+0.5)/N-0.5)*4),r=Math.min(1,Math.hypot(...p)),c=colorAt(model,p);
      // 色帶不均勻：3D 噪聲調制濃淡（色根成團、邊緣暈開），不改變色帶位置
      const grain=fbm(p[0]*3.1+seedOff,p[1]*3.1,p[2]*3.1);
      const kb=Math.min(0.96,(0.42+0.6*model.strength)*c.band*(0.68+0.62*grain));
      const kDeep=Math.min(0.85,Math.max(0,c.band-0.42)*1.5*(0.6+0.7*grain)); // 色根核心
      const kp=0.85*c.patch,o=(j*N+i)*4;
      // 底色不均：大尺度明暗 + 水頭高的透光區 / 水頭低的底灰區
      const baseN=fbm(p[0]*1.6+seedOff*2,p[1]*1.6,p[2]*1.6);
      const kPale=stone.water*sstep(0.52,0.85,baseN)*0.42;
      const kGrey=(1-stone.water)*sstep(0.55,0.9,1-baseN)*0.5;
      const kMilk=milky(p);
      // 霧層：近皮殼（r→1）漸入霧色，與外部霧層線索一致
      const kFog=fogAmt*sstep(0.66,0.92,r)*0.7;
      for(let k=0;k<3;k++){
        let x=inner[k]+(outer[k]-inner[k])*r*r;
        x+=(pale[k]-x)*kPale;x+=(grey[k]-x)*kGrey;
        x+=(rich[k]-x)*kb;x+=(deep[k]-x)*kDeep;x+=(skinGreen[k]-x)*kp;
        x+=(milk[k]-x)*kMilk;x+=(fogCol[k]-x)*kFog;img.data[o+k]=x;}
      img.data[o+3]=255;}}
    sg.putImageData(img,0,0);
    if(stone.divine){ // 神石玉肉：三色/七彩放射漸層
      const dg=sg.createRadialGradient(N*0.42,N*0.4,4,N/2,N/2,N*0.72);
      if(stone.divineKind==='rainbow')
        [0,40,60,130,210,260,300].forEach((h,i,a)=>dg.addColorStop(i/(a.length-1),`hsla(${h},92%,${L+5}%,.9)`));
      else{dg.addColorStop(0,`hsla(150,90%,${L+13}%,.9)`);
        dg.addColorStop(0.55,`hsla(160,80%,${L+2}%,.88)`);
        dg.addColorStop(1,`hsla(275,55%,${L-2}%,.9)`);}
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
    // 黃褐雜質/鏽點：水頭越差、棉越多越常見（固定位置，切近才看得到）
    scatter(Math.round(30+(1-stone.water)*70+stone.cotton*40),0.055,(x,y,size,k)=>{
      g.fillStyle=`rgba(122,84,40,${0.5*k})`;
      g.beginPath();g.ellipse(x,y,(2+size*5)*k*px+0.4,(1.4+size*3.4)*k*px+0.3,size*3,0,7);g.fill();});
    // structure 棉團/黑點團：切面夠近才顯現，位置與邏輯層 cutFaceDistribution 同源
    if(structure){const f=model.frame;
      const drawCluster=(c,style,scale)=>{const q=clusterAt(f,c);
        const off=(q[0]*plane.n[0]+q[1]*plane.n[1]+q[2]*plane.n[2]-plane.d)/(c.radius+0.04);
        if(Math.abs(off)>=1)return;
        const [x,y]=toCanvas(q),k=Math.sqrt(1-off*off),r=(c.radius*S*0.42)*k*scale+2;
        const gr=g.createRadialGradient(x,y,0.5,x,y,r);
        gr.addColorStop(0,style(k*(c.density||0.6)));gr.addColorStop(1,'transparent');
        g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();};
      for(const c of structure.cottonClusters||[])
        drawCluster(c,a=>`rgba(255,255,255,${0.5*a})`,1);
      for(const c of structure.blackSpotClusters||[])
        drawCluster(c,a=>`rgba(16,20,17,${0.7*a})`,0.4);
      // 副色帶（structure.bands 非主帶）：切面離它越近越顯色，色相微偏
      g.lineCap='round';
      for(const b of stone.divine?[]:(structure.bands||[]).slice(1)){
        const q=clusterAt(f,{cx:b.cx,cy:b.cy,cz:0});
        const off=Math.abs(q[0]*plane.n[0]+q[1]*plane.n[1]+q[2]*plane.n[2]-plane.d);
        if(off>0.6)continue;
        const ax=Math.cos(b.angle),ay=Math.sin(b.angle);
        const dir=[ax*f.tx[0]+ay*f.ty[0],ax*f.tx[1]+ay*f.ty[1],ax*f.tx[2]+ay*f.ty[2]];
        const p1=q.map((v,i)=>v-dir[i]*0.85),p2=q.map((v,i)=>v+dir[i]*0.85);
        const [x1,y1]=toCanvas(p1),[x2,y2]=toCanvas(p2);
        const a=(b.strength||0.3)*(1-off/0.6);
        for(const [w,al] of [[1,0.16],[0.55,0.3],[0.26,0.42]]){
          g.strokeStyle=`hsla(${stone.hue+(b.hueShift||0)},${Math.min(92,sat+10)}%,${L+14}%,${a*al})`;
          g.lineWidth=Math.max(2,b.width*S*0.5*w);
          g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();}}}
    // 裂紋：裂面與切面的交線
    g.lineCap=g.lineJoin='round';
    const bend=mulberry((stone.shapeSeed^0x4e21)>>>0);   // 同一面每次畫都彎得一樣
    for(const c of faceCracks(model,plane)){
      const [x1,y1]=toCanvas(c.a),[x2,y2]=toCanvas(c.b),big=c.type==='大裂';
      const path=[[x1,y1]],jag=Math.min(16*px,Math.hypot(x2-x1,y2-y1)*0.08);
      const l=Math.hypot(x2-x1,y2-y1)||1;
      for(let k=1;k<7;k++){const s=(bend()-0.5)*jag*2.6;path.push([x1+(x2-x1)*k/7-(y2-y1)/l*s,y1+(y2-y1)*k/7+(x2-x1)/l*s]);}
      path.push([x2,y2]);
      for(const [w,style] of [[big?30:20,'rgba(150,104,52,.16)'],   // 裂邊沁色暈
          [big?15:11,'rgba(235,240,228,.3)'],[big?7:5,'rgba(16,22,18,.92)']]){
        g.lineWidth=w*px;g.strokeStyle=style;g.beginPath();
        path.forEach((p,k)=>k?g.lineTo(...p):g.moveTo(...p));g.stroke();}}
    // 晶體感：種老（水頭高）細膩微閃、種嫩粗晶大粒啞光
    const crys=Math.round(2600-(stone.water*1500));
    const crysSize=0.8+(1-stone.water)*2.4;
    for(let i=0;i<crys;i++){const x=rng()*S,y=rng()*S;
      g.fillStyle=rng()<0.55?`rgba(255,255,255,${0.08+rng()*(0.16+stone.water*0.2)})`:
        `hsla(${stone.divineKind==='rainbow'?(i*47)%360:stone.hue},${sat*0.6}%,${L+30+rng()*20}%,${0.1+rng()*0.25})`;
      g.fillRect(x,y,1+rng()*crysSize,1+rng()*crysSize);}
    // 棉絮拉絲：固定 3D 位置的棉團拉出絲（切不同位置看到不同棉絮，非隨機貼圖）
    scatter(stone.cotton*170,0.13,(x,y,size,k)=>{
      const a=size*Math.PI*2,l=(18+size*70)*k*px;
      g.strokeStyle=`rgba(255,255,255,${0.14*k})`;g.lineWidth=(1+size*2.6)*px;
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+Math.cos(a)*l*0.5,y+Math.sin(a)*l*0.5+(size-0.5)*18*px,
        x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();});
    // 鋸痕：極淡平行紋（拋光後幾乎消失），切面濕潤感由材質 clearcoat 呈現
    const sawA=0.028*(1-Math.max(0,Math.min(1,opts.polish||0)));
    if(sawA>0.004){g.lineWidth=Math.max(1,1.4*px);
      for(let y=0;y<S;y+=Math.max(3,4*px)){
        g.strokeStyle=(y/(4*px)|0)%2?`rgba(255,255,255,${sawA})`:`rgba(10,16,12,${sawA})`;
        g.beginPath();g.moveTo(0,y);g.lineTo(S,y);g.stroke();}}
    if(tex)tex.needsUpdate=true;
  }
  if(!known){
    await paintBaseSkin();if(await stopped())return null;
    await paintBaseBump();if(await stopped())return null;
    paintBaseRough();if(await stopped())return null;
  }
  const skinTex=mkTex(THREE,skinCanvas),bumpTex=mkTex(THREE,bumpCanvas,false),roughTex=mkTex(THREE,roughCanvas,false),inTex=mkTex(THREE,inCanvas);
  const bumpScale=Math.round(Math.max(0.5,Math.min(1.12,0.85*prof.bump))*100)/100;   // 凹凸強度依皮殼×砂感
  const laser=laserUniforms(),glow=glowUniforms(THREE);
  const skinMat=skinMaterial(THREE,skinTex,bumpTex,roughTex,laser,glow,bumpScale,prof.rough);
  skinMat.envMapIntensity=0.2+prof.sheen*0.34;         // 蠟皮吃環境光、啞光皮不吃
  const jp=jadeMaterialParams(stone,opts.polish||0);
  const makeJade=tex=>jadeMaterial(THREE,tex,jp,stone.water);
  const jadeMat=makeJade(inTex),jadeMats=[jadeMat];   // 每一面切面各有自己的花紋

  // ---- 形體：seeded 多尺度 fbm 位移（V19 差異化），同一顆石永遠同形 ----
  const shape=shapeProfile(stone),[ox,oy,oz]=shape.offset;
  const bulge=new THREE.Vector3(...shape.bulgeDir);
  const dents=shape.dents.map(d=>({dir:new THREE.Vector3(...d.dir),
    depth:d.depth,radius:d.radius}));
  const facet=new THREE.Vector3(...shape.facetDir);
  // 單位方向 n → 石頭表面上的點
  function displace(n,v=new THREE.Vector3()){
      // 多尺度凹凸：大起伏（輪廓）/中凹凸/稜線溝槽/細砂起伏，幅度依 shapeSeed
      let d=1+(fbm(n.x*1.35+ox,n.y*1.35+oy,n.z*1.35+oz)-0.5)*2*shape.lobeAmp
        +(fbm(n.x*3.4+oy,n.y*3.4+oz,n.z*3.4+ox)-0.5)*2*shape.midAmp
        +(Math.abs(fbm(n.x*2.2+oz,n.y*2.2+ox,n.z*2.2+oy)-0.5)-0.25)*2*shape.ridgeAmp
        +(fbm(n.x*8+ox,n.y*8+oy,n.z*8+oz)-0.5)*2*shape.fineAmp*(0.5+prof.bump*0.28);
      // 塊狀稜角：把大尺度起伏往階梯推，稜角石與圓潤石明顯不同
      if(shape.blocky>0.03){
        const q=Math.round(d*3.2)/3.2;
        d+=(q-d)*shape.blocky*0.42;}
      // 單側隆起與凹陷（高斯），每顆石位置/強度不同
      const db=n.angleTo(bulge);
      d+=shape.bulgeAmp*Math.exp(-(db*db)/(shape.bulgeWidth*shape.bulgeWidth));
      for(const dent of dents){const dd=n.angleTo(dent.dir);
        d-=dent.depth*Math.exp(-(dd*dd)/(dent.radius*dent.radius));}
      v.copy(n).multiplyScalar(1.35*Math.max(0.62,Math.min(1.42,d)));
      v.x*=shape.axis[0];v.y*=shape.axis[1];v.z*=shape.axis[2];
      v.x+=Math.sin(n.y*2.1+ox)*0.07+shape.lean[0]*n.y;   // 整體歪斜
      v.z+=Math.cos(n.x*1.8+oy)*0.05+shape.lean[1]*n.x;
      // 天然風化平面：約半數石頭有一面被磨平
      if(shape.facetAmt>0){const t=v.dot(facet);
        if(t>shape.facetDist)v.addScaledVector(facet,-(t-shape.facetDist)*shape.facetAmt);}
      if(v.y<shape.flatY)v.y=shape.flatY+(v.y-shape.flatY)*shape.flatK; // 底面略平，穩坐木板
      return v;
  }
  async function stoneGeometry(){
    const {at,dirs,uv}=sphereOf(THREE,detail),pts=[],sum=dirs.map(()=>new THREE.Vector3());
    const pos=new Float32Array(at.length*3),nor=new Float32Array(at.length*3),e=new THREE.Vector3(),f=new THREE.Vector3();
    for(let i=0;i<dirs.length;i++){if(i%400===0)await pace();pts.push(displace(dirs[i]));}
    // 同一點相鄰各面的法線取平均，表面才平滑
    for(let i=0;i<at.length;i+=3){const a=pts[at[i]],b=pts[at[i+1]],c=pts[at[i+2]];
      e.subVectors(c,b).cross(f.subVectors(a,b)).normalize();
      for(let k=0;k<3;k++)sum[at[i+k]].add(e);}
    for(const s of sum)s.normalize();
    for(let i=0;i<at.length;i++){pts[at[i]].toArray(pos,i*3);sum[at[i]].toArray(nor,i*3);}
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(uv.slice(),2));
    return geo;
  }
  look.geo??=await stoneGeometry();
  const whole=new THREE.Mesh(look.geo,skinMat);
  whole.castShadow=true;whole.geometry.computeBoundingBox();
  if(await stopped())return null;
  // group 的原點就是石頭中心：怎麼轉，中心都留在原地。
  const center=whole.geometry.boundingBox.getCenter(new THREE.Vector3());
  const half=whole.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const toGeo=p=>{const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p.pos,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(p.norm,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(p.uv,2));return g;};
  const cutGeo=(g,d,cap)=>splitMesh(g.attributes.position.array,g.attributes.normal.array,g.attributes.uv.array,d,cap);
  // 皮殼加上所有切面，合起來才是封閉的形狀：補新切面、量體積都要用它
  const joinGeo=list=>{const all={pos:[],norm:[],uv:[]};
    for(const g of list)for(const [k,name] of [['pos','position'],['norm','normal'],['uv','uv']])
      for(const v of g.attributes[name].array)all[k].push(v);
    return toGeo(all);};
  // 切過的石塊：從整顆原石依序切掉不要的部分，留下的切面各自上花紋
  const pivot=center.clone(),pieceFaces=[],cuts=stone.piece?stone.piece.cuts:[];   // pivot＝旋轉中心
  let solid=whole.geometry;
  const pieceKey=JSON.stringify([cuts,stone.piece&&stone.piece.round,opts.polish||0]),made=cuts.length?look.pieces.get(pieceKey):null;
  if(!cover)remember(recent,lookKey,look,KEEP_STONES);
  const addFace=f=>{                              // 每一面切面有自己的花紋與透光圖
    const mat=makeJade(mkTex(THREE,f.canvas)),glowMap={value:null};jadeMats.push(mat);
    mat.onBeforeCompile=faceShader(laser,glow,glowMap);
    pieceFaces.push({...f,mat,glowMap,maps:{},cells:null});};
  if(cuts.length&&!made){
    let skin=whole.geometry.clone().translate(-center.x,-center.y,-center.z);
    for(const cut of cuts){
      const n=new THREE.Vector3(...cut.n).divide(half),len=n.length(),d=cut.d/len;
      const turn=new THREE.Quaternion().setFromUnitVectors(n.divideScalar(len),new THREE.Vector3(1,0,0)),back=turn.clone().invert();
      const parts=[skin,...pieceFaces.map(f=>f.geo)].map(g=>g.applyQuaternion(turn)),side=cut.side<0?0:1;
      if(await stopped())return null;
      const closed=joinGeo(parts);await pace();
      const face=cutGeo(closed,d,true)[side].face,kept=[];
      for(const g of parts){await pace();kept.push(cutGeo(g,d,false)[side].skin);}
      closed.dispose();parts.forEach(g=>g.dispose());
      const next=kept.map(p=>toGeo(p).applyQuaternion(back));skin=next.shift();
      pieceFaces.forEach((f,i)=>{f.geo=next[i];});
      const canvas=makeCanvas();
      if(await stopped())return null;
      for(const step of faceSteps(turn,d,stone.piece.round,undefined,canvas,null))await pace();
      if(await stopped())return null;
      addFace({geo:toGeo(face).applyQuaternion(back),canvas,back,d,out:new THREE.Vector3(1,0,0).applyQuaternion(back).multiplyScalar(-cut.side)});
    }
    for(const g of [skin,...pieceFaces.map(f=>f.geo)])g.translate(center.x,center.y,center.z);
    whole.geometry=skin;await pace();
    solid=joinGeo([skin,...pieceFaces.map(f=>f.geo)]);
    remember(look.pieces,pieceKey,{skin,solid,faces:pieceFaces.map(({geo,canvas,back,d,out})=>({geo,canvas,back,d,out}))},KEEP_PIECES);
  }else if(made){remember(look.pieces,pieceKey,made,KEEP_PIECES);made.faces.forEach(addFace);whole.geometry=made.skin;solid=made.solid;}
  if(cuts.length){
    for(const f of pieceFaces){const m=new THREE.Mesh(f.geo,f.mat);m.castShadow=true;whole.add(m);f.mesh=m;}
    solid.computeBoundingBox();solid.boundingBox.getCenter(pivot);
  }
  if(await stopped())return null;
  const pivotOff=pivot.clone().sub(center);
  const group=new THREE.Group(),body=new THREE.Group();
  group.position.copy(center);body.position.copy(pivot).negate();
  group.add(body);root.add(group);body.add(whole);
  // 切割面：turn=下刀時石頭的角度，d=雷射離石頭中心的左右距離。
  // 解石檔口與舊存檔切的石頭沒有這份資料，改由切線的角度與位置推回。
  function cutPlaneOf(line){
    const c=line&&line.cut3d,turn=new THREE.Quaternion();
    if(c&&Array.isArray(c.q)&&c.q.length===4&&c.q.every(Number.isFinite)&&Number.isFinite(c.d)
      &&Math.hypot(...c.q)>0.5)
      return {turn:turn.fromArray(c.q).normalize(),d:c.d};
    if(!line)return {turn,d:0};
    // 單位球座標的切割面 → 石頭實際尺寸
    const p=cutPlane(stone,line),n=new THREE.Vector3(...p.n).divide(half),len=n.length();
    n.divideScalar(len);
    return {turn:turn.setFromUnitVectors(n,new THREE.Vector3(1,0,0)),d:p.d/len-n.dot(pivotOff)};
  }
  let halves=null,opened=null,openReach=0,openTall=0;
  let halfJob=null;                               // 鋸片走的時候就先一點一點切好，張開時才不會頓住
  function ensureHalves(){
    if(!halves){halfJob??=halfSteps(state.cutLine);while(!halfJob.next().done);}
    return halves;}
  function growHalves(budget){
    if(halves||!state.sawLine)return;
    halfJob??=halfSteps(state.sawLine);
    const until=performance.now()+budget;while(!halfJob.next().done&&performance.now()<until);
  }
  function* halfSteps(line){
    const plane=cutPlaneOf(line);
    const turned=g=>g.clone().translate(-pivot.x,-pivot.y,-pivot.z).applyQuaternion(plane.turn);
    const geo=turned(solid);
    geo.computeBoundingBox();const reach=geo.boundingBox;
    const d=Math.max(reach.min.x*0.97,Math.min(reach.max.x*0.97,plane.d));
    yield;const parts=cutGeo(geo,d,true);yield;
    // 石塊原有的切面也要跟著切開，各自保留花紋
    const old=pieceFaces.length?[{geo:whole.geometry,mat:skinMat},...pieceFaces].map(f=>{const g=turned(f.geo),cut=cutGeo(g,d,false);g.dispose();
      return {mat:f.mat,cut};}):null;
    geo.dispose();yield* faceSteps(plane.turn,d,stone.piece?stone.piece.round:Boolean(line&&(line.cut3d||line.plane)),pivotOff);yield;
    // opened 內的座標就是下刀當時的畫面方向，切面永遠朝左右
    opened=new THREE.Group();opened.quaternion.copy(plane.turn).invert();group.add(opened);
    halves=parts.map((p,i)=>{
      const skin=new THREE.Mesh(toGeo(p.skin),skinMat),face=new THREE.Mesh(toGeo(p.face),jadeMat);
      skin.castShadow=true;skin.geometry.computeBoundingBox();
      const mid=skin.geometry.boundingBox.getCenter(new THREE.Vector3());
      const size=skin.geometry.boundingBox.getSize(new THREE.Vector3());
      const holder=new THREE.Group();holder.add(skin,face);
      if(old){holder.remove(skin);for(const f of old){const m=new THREE.Mesh(toGeo(f.cut[i].skin),f.mat);m.castShadow=true;
        m.position.copy(mid).negate();holder.add(m);}}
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
  }
  const OPEN_ANGLE=1.05;                          // 兩半各轉約 60°，切面朝向玩家
  // 透光圖：皮面每一點往石頭裡取幾層色，混出打燈時透上來的光。色帶、棉、裂、黑點
  // 都與切面同一份資料，所以燈下看到的和切開後對得上。
  // 往內取樣很花時間：掛載後每一幀算幾列（growGlow），三種打法共用這一份。
  const GLOW_W=128,GLOW_H=64,GLOW_N=6;             // 每格：線性色 3、透光度、黑點、晶體不均
  const glowMaps={},fogLevel=clamp01(stone.interior.fog??0.4);
  let glowJob=null,glowCells=null;
  const skinDirOf=(x,y,v)=>{const az=Math.PI*x,la=y/0.85*Math.PI/2;
    return v.set(-Math.cos(az)*Math.cos(la),Math.sin(la),Math.sin(az)*Math.cos(la));};
  const linearTone=(h,s,l)=>{const c=new THREE.Color().setHSL((((h%360)+360)%360)/360,
    Math.max(0,Math.min(1,s/100)),l/100);return [c.r,c.g,c.b];};
  // 沿光線逐層混色（皮殼與切面共用）
  function layerMixer(model){
    const sat=stone.sat,pale=linearTone(stone.hue,Math.max(8,sat*0.4),58),rich=linearTone(stone.hue,Math.min(96,sat+16),44);
    const green=linearTone(142,82,44),milk=linearTone(stone.hue,sat*0.14,74),milky=cottonField();
    const spots=(structure&&structure.blackSpotClusters||[]).map(c=>({at:clusterAt(model.frame,c),r:c.radius+0.03}));
    return ()=>{const m={sum:[0,0,0],black:0};let km=0,layer=0;
      m.add=(p,c,w)=>{
        if(layer++%2===0)km=milky(p);               // 棉雲變化緩，隔層取樣就夠
        const kb=Math.min(0.96,(0.42+0.6*model.strength)*c.band),kp=0.85*c.patch;
        for(let k=0;k<3;k++){let v=pale[k];v+=(rich[k]-v)*kb;v+=(green[k]-v)*kp;v+=(milk[k]-v)*km;m.sum[k]+=v*w;}
        for(const q of spots){const d=(p[0]-q.at[0])**2+(p[1]-q.at[1])**2+(p[2]-q.at[2])**2;
          m.black=Math.max(m.black,0.75*Math.exp(-d/(q.r*q.r)));}};
      return m;};
  }
  function* sampleInside(){
    // 切面朝著玩家，先算；最新的一面最先
    for(let i=pieceFaces.length-1;i>=0;i--)yield* sampleFace(pieceFaces[i],i);
    const cells=new Float32Array(GLOW_W*GLOW_H*GLOW_N),inside=lightInside(stone),mixer=layerMixer(inside.model);
    const dir=new THREE.Vector3(),at=new THREE.Vector3();
    for(let j=0;j<GLOW_H;j++){
      for(let i=0;i<GLOW_W;i++){
        const {x,y}=uvToUnit((i+0.5)/GLOW_W,(j+0.5)/GLOW_H),s=skinDirOf(x,y,dir).toArray();
        const from=displace(dir,at).sub(center).divide(half).toArray(),m=mixer(),t=inside.at(x,y,from,m.add);
        cells.set([...m.sum,t.intensity,m.black,0.86+0.28*fbm(s[0]*3.2+9,s[1]*3.2,s[2]*3.2)],(j*GLOW_W+i)*GLOW_N);
      }
      yield;
    }
    glowCells=cells;
  }
  // 切面的透光圖：貼圖位置與 paintFace 相同，每格往石塊裡面走
  const FACE_N=mobile?96:144;                      // 每格：線性色 3、透光度、黑點、切面上的裂、底下的裂
  function* sampleFace(f,index){
    const cells=new Float32Array(FACE_N*FACE_N*7),inside=faceInside(stone,index),mixer=layerMixer(inside.model),v=new THREE.Vector3();
    for(let j=0;j<FACE_N;j++){
      for(let i=0;i<FACE_N;i++){
        const p=v.set(f.d,((j+0.5)/FACE_N-0.5)*4,((i+0.5)/FACE_N-0.5)*4).applyQuaternion(f.back).divide(half).toArray();
        if(Math.hypot(...p)>1.4)continue;
        const m=mixer(),t=inside.at(p,m.add);
        cells.set([...m.sum,t.intensity,m.black,t.onFace,t.below],(j*FACE_N+i)*7);
      }
      yield;
    }
    f.cells=cells;
  }
  const glowByte=v=>255*(v<=0.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-0.055);
  const glowTexture=(data,w,h)=>{const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
    tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;return tex;};
  function faceGlowOf(f,method){
    if(f.maps[method]||!f.cells)return f.maps[method]||null;
    const data=new Uint8Array(FACE_N*FACE_N*4),far=method==='far',side=method==='side';
    for(let q=0;q<FACE_N*FACE_N;q++){const c=f.cells.subarray(q*7,q*7+7);
      const I=clamp01(far?c[3]*0.9+0.1:side?c[3]*0.32:c[3]),dark=far?Math.max(c[5],c[6])*0.3:side?c[5]:Math.max(c[5],c[6]);
      const k=Math.pow(I,1.35)*1.25*(1-dark)*(1-c[4]*(far?0.4:1)),grey=(c[0]+c[1]+c[2])/3;
      for(let n=0;n<3;n++)data[q*4+n]=glowByte(clamp01(Math.max(0,grey+(c[n]-grey)*(far?1.9:1.5))*k));   // 沒有皮殼擋，色更清楚
      data[q*4+3]=255;}
    return f.maps[method]=glowTexture(data,FACE_N,FACE_N);
  }
  function growGlow(budget){                       // 每幀最多花 budget 毫秒
    if(glowCells)return;
    if(!glowJob)glowJob=sampleInside();
    const until=performance.now()+budget;
    while(!glowJob.next().done&&performance.now()<until);
  }
  let shade=null;                                  // 裂影要細，另外用較高解析度算
  const SHADE_W=mobile?256:384,SHADE_H=SHADE_W/2;
  function shadeMap(){
    if(shade)return shade;
    shade=new Float32Array(SHADE_W*SHADE_H);const model=lightInside(stone).model,dir=new THREE.Vector3();
    // 每條裂先圈出範圍，範圍外不用算
    const near=model.cracks.map(c=>{const arc=c.poly.slice(1,-1).map(p=>new THREE.Vector3(...p).normalize());
      const mid=arc[arc.length>>1];return {mid,reach:Math.cos(mid.angleTo(arc[0])+0.3),one:{cracks:[c]}};});
    if(near.length)for(let j=0;j<SHADE_H;j++)for(let i=0;i<SHADE_W;i++){
      const {x,y}=uvToUnit((i+0.5)/SHADE_W,(j+0.5)/SHADE_H);skinDirOf(x,y,dir);let s=null,dark=0;
      for(const c of near){if(dir.dot(c.mid)<c.reach)continue;
        if(!s){const jag=(fbm(dir.x*7+3,dir.y*7,dir.z*7)-0.5)*0.05;s=[dir.x+jag,dir.y-jag,dir.z+jag];}   // 裂不是筆直的
        dark=Math.max(dark,crackShade(c.one,s));}
      shade[j*SHADE_W+i]=dark;}
    return shade;
  }
  function glowMapOf(method){
    if(glowMaps[method])return glowMaps[method];
    if(!glowCells)return null;
    const W=SHADE_W,H=SHADE_H,data=new Uint8Array(W*H*4),cracks=shadeMap(),far=method==='far',side=method==='side';
    const haze=linearTone(...({黃霧:[42,60,52],紅霧:[16,55,42],黑霧:[90,10,16]}[stone.traits.fogColor]||[70,14,66]));
    const veil=fogLevel*(far?0.5:0.22),c=new Float32Array(GLOW_N);
    for(let j=0;j<H;j++){const fy=Math.max(0,Math.min(GLOW_H-1,(j+0.5)/H*GLOW_H-0.5)),y0=Math.floor(fy),y1=Math.min(GLOW_H-1,y0+1),ky=fy-y0;
      for(let i=0;i<W;i++){const fx=(i+0.5)/W*GLOW_W-0.5,xf=Math.floor(fx),kx=fx-xf,x0=(xf+GLOW_W)%GLOW_W,x1=(xf+1)%GLOW_W;
        for(let k=0;k<GLOW_N;k++){const g=(a,b)=>glowCells[(b*GLOW_W+a)*GLOW_N+k];
          c[k]=(g(x0,y0)*(1-kx)+g(x1,y0)*kx)*(1-ky)+(g(x0,y1)*(1-kx)+g(x1,y1)*kx)*ky;}
        const I=clamp01(far?c[3]*0.82+fogLevel*0.24+0.08:side?c[3]*0.32:c[3]);
        const k=Math.pow(I,1.35)*1.25*c[5]*(1-cracks[j*W+i]*(far?0.3:1))*(1-c[4]*(far?0.4:1));
        const grey=(c[0]+c[1]+c[2])/3,o=(j*W+i)*4;
        for(let n=0;n<3;n++){let v=far?Math.max(0,grey+(c[n]-grey)*1.3):c[n];   // 遠射色顯豔
          v+=(haze[n]-v)*veil;data[o+n]=glowByte(Math.min(1,v*k));}
        data[o+3]=255;}}
    const tex=glowTexture(data,W,H);tex.wrapS=THREE.RepeatWrapping;
    return glowMaps[method]=tex;
  }
  // ---- V19 粒子：切割冷卻水滴/水霧/擦窗粉塵（池化、硬上限、dispose 完整）----
  const pCap=particleCap(mobile,lowPower);
  let particleScale=stage.drop>=3?0.45:1;                       // FPS 降級時再砍半
  const spriteCanvas=document.createElement('canvas');
  spriteCanvas.width=spriteCanvas.height=64;
  {const g=spriteCanvas.getContext('2d');
   const gr=g.createRadialGradient(32,32,2,32,32,32);
   gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.55,'rgba(255,255,255,.55)');
   gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);}
  const spriteTex=new THREE.CanvasTexture(spriteCanvas);
  function makeParticles(size,opacity){
    const pos=new Float32Array(pCap*3),col=new Float32Array(pCap*3);
    for(let i=0;i<pCap;i++)pos[i*3+1]=-999;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    const mat=dustMaterial(THREE,size,opacity,spriteTex);
    const points=new THREE.Points(geo,mat);
    points.frustumCulled=false;root.add(points);
    return {points,pos,col,vel:new Float32Array(pCap*3),
      life:new Float32Array(pCap),grav:new Float32Array(pCap),head:0};}
  const drops=makeParticles(0.06,0.9);     // 冷卻水滴
  const mist=makeParticles(0.3,0.13);       // 水霧
  const dustP=makeParticles(0.075,0.5);      // 粉塵
  function spawnP(sys,x,y,z,vx,vy,vz,life,r,g,b,grav){
    const i=sys.head;sys.head=(sys.head+1)%pCap;   // 滿了覆寫最舊，永不超上限
    sys.pos.set([x,y,z],i*3);sys.vel.set([vx,vy,vz],i*3);
    sys.col.set([r,g,b],i*3);sys.life[i]=life;sys.grav[i]=grav;}
  function updateParticles(sys,dt){
    let any=false;
    for(let i=0;i<pCap;i++){if(sys.life[i]<=0)continue;any=true;
      sys.life[i]-=dt;const k=i*3;
      sys.vel[k+1]-=sys.grav[i]*dt;
      sys.pos[k]+=sys.vel[k]*dt;sys.pos[k+1]+=sys.vel[k+1]*dt;sys.pos[k+2]+=sys.vel[k+2]*dt;
      if(sys.life[i]<=0)sys.pos[k+1]=-999;}
    if(any){sys.points.geometry.attributes.position.needsUpdate=true;
      sys.points.geometry.attributes.color.needsUpdate=true;}}
  const rnd=(a,b)=>a+Math.random()*(b-a);
  function sprayCoolant(){                   // 噴嘴→切線的水柱＋撞擊水霧
    const ox=ws.sawBaseX+ws.sawArm.position.x+0.52,
      oy=table.position.y+ws.sawArm.position.y-0.55,oz=-0.18;
    const tx=center.x+cutX()+rnd(-0.08,0.08),ty=center.y+rnd(-0.85,0.85),tz=center.z+1.05;
    spawnP(drops,ox,oy,oz,(tx-ox)*2.6+rnd(-0.5,0.5),(ty-oy)*2.6+rnd(0.4,1.1),
      (tz-oz)*2.6+rnd(-0.4,0.4),rnd(0.32,0.5),0.82,0.93,1.0,5.5);
    if(Math.random()<0.4)spawnP(mist,tx,ty,tz,rnd(-0.35,0.35),rnd(0.15,0.55),
      rnd(0.1,0.6),rnd(0.7,1.4),0.85,0.93,0.95,0.25);
    if(Math.random()<0.25)spawnP(dustP,tx,ty,tz,rnd(-0.7,0.7),rnd(-0.2,0.5),
      rnd(0.3,0.9),rnd(0.5,1.0),0.78,0.74,0.66,1.6);}
  function burstMist(n){                     // 切面揭曉時水霧散開
    for(let i=0;i<n;i++)spawnP(mist,center.x+rnd(-0.7,0.7),center.y+rnd(-0.7,0.7),
      center.z+rnd(0.4,1.1),rnd(-0.5,0.5),rnd(0.1,0.6),rnd(0.2,0.8),
      rnd(0.8,1.6),0.86,0.94,0.95,0.2);}
  function puffDust(pt,n){                   // 擦窗/敲擊粉塵
    for(let i=0;i<n;i++)spawnP(dustP,pt.x,pt.y,pt.z+0.06,
      rnd(-0.35,0.35),rnd(0.05,0.5),rnd(0.25,0.75),
      rnd(0.45,0.95),0.8,0.75,0.66,1.1);}

  // 目前角度下，石頭相對中心的左右與上下範圍（取樣約 400 個頂點）
  const probe=[];
  {const a=solid.attributes.position,step=Math.max(1,Math.floor(a.count/400));
   for(let i=0;i<a.count;i+=step)probe.push(new THREE.Vector3().fromBufferAttribute(a,i).sub(pivot));}
  const tmpV=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),tmpE=new THREE.Euler();
  function extents(){
    let left=0,right=0,low=0,high=0;
    for(const p of probe){tmpV.copy(p).applyQuaternion(orient);
      left=Math.min(left,tmpV.x);right=Math.max(right,tmpV.x);
      low=Math.min(low,tmpV.y);high=Math.max(high,tmpV.y);}
    return {left,right,low,high};
  }
  // 切線只看拉桿，與石頭的角度無關。
  // 石塊可能又扁又長，取中間那一邊，長邊朝左右時才切得到靠外的位置。
  const cutReach=cuts.length?solid.boundingBox.getSize(new THREE.Vector3()).toArray().sort((a,b)=>a-b)[1]/2:Math.min(half.x,half.y,half.z);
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
    return volumeShare(solid.attributes.position.array,m.toArray(),cutX(),pivot.toArray());
  }
  const FORWARD=new THREE.Vector3(0,0,-1);
  // 只留下跨過切割平面的三角形：切線上的光線只可能打到它們，不必每次比對兩萬多個
  function cutRim(){
    const g=whole.geometry.attributes,pos=g.position.array,uv=g.uv.array,P=[],U=[];
    const m=tmpV.set(1,0,0).applyQuaternion(tmpQ.copy(orient).invert()),x=m.x,y=m.y,z=m.z,d=cutX()+m.dot(pivot);
    for(let i=0,k=0;i<pos.length;i+=9,k+=6){
      const a=x*pos[i]+y*pos[i+1]+z*pos[i+2]-d,b=x*pos[i+3]+y*pos[i+4]+z*pos[i+5]-d,c=x*pos[i+6]+y*pos[i+7]+z*pos[i+8]-d;
      if(Math.min(a,b,c)>1e-4||Math.max(a,b,c)<-1e-4)continue;
      for(let j=0;j<9;j++)P.push(pos[i+j]);for(let j=0;j<6;j++)U.push(uv[k+j]);}
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    const rim=new THREE.Mesh(geo,skinMat);rim.matrixWorld.copy(whole.matrixWorld);return rim;
  }
  function cutLineOnSkin(){
    const e=extents(),pts=[];
    group.quaternion.copy(orient);group.updateMatrixWorld(true);
    const rim=cutRim();
    for(let i=0;i<=30;i++){
      // 在切割平面內由前往後打，取到的正是雷射照到的那些點
      ray.set(tmpV.set(center.x+cutX(),center.y+e.high+(e.low-e.high)*i/30,center.z+10),FORWARD);
      const hit=ray.intersectObject(rim,false)[0];
      if(hit&&hit.uv)pts.push(uvToUnit(hit.uv.x,hit.uv.y));}
    const r=v=>Math.round(v*1e4)/1e4;
    // 換算成單位球座標的切割面，計分直接看這一面
    const n=tmpV.set(1,0,0).applyQuaternion(tmpQ.copy(orient).invert()),at=cutX()+n.dot(pivotOff);
    const len=n.multiply(half).length(),plane={n:n.divideScalar(len).toArray().map(r),d:r(at/len)};
    return {...fitCutLine(pts,cutRel()),plane,ratio:r(cutShare()),cut3d:{q:orient.toArray().map(r),d:r(cutX())}};
  }
  let state={mode:opts.mode||'rotate',revealed:opts.revealed||0,
    split:opts.split||0,cutLine:opts.cutLine||null,cutPos:0,locked:false,
    flashMethod:opts.flashMethod||'press',flashPos:null,magnifier:null,
    equipment:opts.equipment||null};
  // 角度用四元數記錄：上下左右都能一直轉，沒有上限，也不會卡住。
  const poseOf=(x,y)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,0));
  const orient=poseOf(0.12,-0.4);
  if(state.split>0)orient.copy(cutPlaneOf(state.cutLine).turn);   // 重看切開的石頭：切面先朝向玩家
  else if(pieceFaces.length)orient.setFromUnitVectors(pieceFaces[pieceFaces.length-1].out,new THREE.Vector3(0.34,0.16,0.93).normalize());
  if(cuts.length)camZ*=Math.max(0.78,Math.min(1,solid.boundingBox.getSize(new THREE.Vector3()).length()/half.length()/2));   // 小塊拉近看
  let posed=false;                                 // 玩家用按鈕調過角度就不再自動轉，免得跑掉
  let velY=0,dragging=false,disposed=false,flashHit=null,lightHit=null,flashOut=null,lightOut=null;   // lightHit：燈頭貼住的那一點；lightOut：照切面時切面的朝向
  let curPolish=opts.polish||0,bladeSpeed=0,spawnAcc=0,elapsed=0,wasOpening=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 繞畫面的水平、垂直軸轉，石頭跟著手指走
  function spin(dx,dy){
    orient.premultiply(tmpQ.setFromEuler(tmpE.set(dy,dx,0))).normalize();
  }
  const noGlow=glowTexture(new Uint8Array(4),1,1);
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
    const showFlash=state.mode==='flash'&&state.flashPos&&lightHit&&!showHalves;
    const lit=showFlash?glowMapOf(state.flashMethod):null;      // 還沒算完時先只有手電筒的光
    // 皮殼與切面各自算好就先亮；還沒算好的部分用空白圖
    const ready=showFlash&&pieceFaces.map(f=>f.glowMap.value=faceGlowOf(f,state.flashMethod)||noGlow).some(m=>m!==noGlow);
    glow.glowOn.value=lit||ready?1:0;
    if(showFlash){
      // 光暈貼在手指照到的那一點，石頭轉到哪一面都對得上
      const p=body.localToWorld(lightHit.clone()),out=lightOut?tmpV.copy(lightOut).applyQuaternion(orient):tmpV.copy(p).sub(center).normalize();
      glow.glowMap.value=lit||noGlow;glow.glowAt.value.copy(lightHit);
      glow.glowR.value=fp.reach+fp.grow*(state.flashIntensity||0);
      glow.glowKeep.value=fp.keep;glow.glowGain.value=fp.gain;glow.glowCore.value=fp.core;
      // 側光貼著皮面從左上掃過，砂粒與裂口才有影子；其餘兩法從正面照
      if(state.flashMethod==='side')torch.position.set(-1.5,0.9,0).addScaledVector(out,0.55).add(p);
      else torch.position.copy(p).addScaledVector(out,2.6);
      torch.target.position.copy(p);
      torch.angle=fp.spread;torch.intensity=fp.torch*(lightOut?fp.keep:1);
      const dim=fp.dim??1;
      key.intensity=baseLights.key*dim;hemi.intensity=baseLights.hemi*dim;
      fill.intensity=baseLights.fill*dim;rim.intensity=baseLights.rim*dim;
      pendant.intensity=baseLights.pendant*dim;
      for(const bm of ws.bulbMats)bm.emissiveIntensity=2.2*dim;
      ws.ledMat.emissiveIntensity=1.6*dim;ws.displayMat.emissiveIntensity=1.2*dim;
    }else{torch.intensity=0;
      key.intensity=baseLights.key;hemi.intensity=baseLights.hemi;
      fill.intensity=baseLights.fill;rim.intensity=baseLights.rim;
      pendant.intensity=baseLights.pendant;
      for(const bm of ws.bulbMats)bm.emissiveIntensity=2.2;
      ws.ledMat.emissiveIntensity=1.6;
      ws.displayMat.emissiveIntensity=state.split>=1||state.revealed>=1?2.3:1.2;}
    // 切面逐漸顯露：揭曉途中切面帶水（低粗糙＋透光增強），打開後回復
    {const cur=jadeMaterialParams(stone,curPolish),opening=state.split>0&&state.split<1;
     for(const m of jadeMats){m.roughness=opening?cur.roughness*0.45:cur.roughness;
       m.emissiveIntensity=cur.emissiveIntensity*(opening?0.85:0.42);}
     if(opening&&!wasOpening)burstMist(Math.round(26*particleScale));
     wasOpening=opening;}
    const targetZ=state.mode==='mag'&&state.magnifier?4.1:camZ;
    camera.position.z+=(targetZ-camera.position.z)*0.25;
    // 切開後鏡頭略降，兩半的底部才不會貼到畫面下緣
    camera.position.y+=((state.split>0?0.6:cuts.length?0.75:1.1)-camera.position.y)*0.25;
  }
  // ---- 指標互動：旋轉/打燈/擦窗都回報 unit 座標給 app 決策 ----
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const pointers=new Map();let lastDist=0,lastPt=null;
  function pickUnit(e){
    const rect=renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX-rect.left)/rect.width)*2-1,
      -((e.clientY-rect.top)/rect.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObject(whole,true)[0];
    flashHit=hit?body.worldToLocal(hit.point.clone()):null;
    const face=hit?pieceFaces.findIndex(f=>f.mesh===hit.object):-1;
    flashOut=face<0?null:pieceFaces[face].out;
    if(face>=0){                                   // 指到切面：at 是切面上的實際位置，x、y 是那個方向的皮面位置
      const p=tmpV.copy(flashHit).sub(center).divide(half),at=p.toArray();p.normalize();
      return {x:Math.atan2(p.z,-p.x)/Math.PI,y:Math.asin(Math.max(-1,Math.min(1,p.y)))/(Math.PI/2)*0.85,hit:true,face,at,
        px:e.clientX-rect.left,py:e.clientY-rect.top};}
    if(hit&&hit.uv)return {...uvToUnit(((hit.uv.x%1)+1)%1,hit.uv.y),hit:true,
      px:e.clientX-rect.left,py:e.clientY-rect.top};
    // 沒打中石面：給個近似位置，擦窗與打燈看 hit，不在石頭上就不動作
    return {x:ndc.x*1.05,y:ndc.y*0.78,hit:false,
      px:e.clientX-rect.left,py:e.clientY-rect.top};
  }
  if(state.revealed>=1||state.split>0){halfJob=halfSteps(state.cutLine);while(!halfJob.next().done)await pace();if(await stopped())return null;}
  paintSkin();if(await stopped())return null;
  if(cover){const shot=takeCover();release();return shot;}
  if(opts.bench)return mountBench(stage,container,benchParts());
  // 從這裡到第一張畫面一口氣做完：石頭上臺、接上指標事件
  stage.setSign(opts.sign);scene.add(root);camera.position.set(0,1.1,6.4);
  const el=renderer.domElement,off=new AbortController(),on=(type,fn,o)=>el.addEventListener(type,fn,{...o,signal:off.signal});
  container.appendChild(el);
  on('pointerdown',e=>{
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size>1){dragging=false;return;}   // 第二指是縮放，先放開的手指不再算拖曳
    dragging=true;lastPt={x:e.clientX,y:e.clientY};
    const pt=pickUnit(e);if(flashHit){lightHit=flashHit;lightOut=flashOut;}
    if(state.mode==='tap'&&pt.hit&&flashHit)
      puffDust(body.localToWorld(flashHit.clone()),Math.round(5*particleScale));
    if(opts.onPointer)opts.onPointer('down',pt);});
  on('pointermove',e=>{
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
    const pt=pickUnit(e);if(flashHit){lightHit=flashHit;lightOut=flashOut;}
    if(state.mode==='window'&&pt.hit&&flashHit)
      puffDust(body.localToWorld(flashHit.clone()),Math.round(2*particleScale));
    if(opts.onPointer)opts.onPointer('move',pt);
  });
  const endPointer=e=>{
    pointers.delete(e.pointerId);lastDist=0;
    if(pointers.size===0){dragging=false;
      if(opts.onPointer)opts.onPointer('up',pickUnit(e));}};
  on('pointerup',endPointer);
  on('pointercancel',endPointer);
  on('wheel',e=>{e.preventDefault();
    camZ=Math.max(3.6,Math.min(9,camZ*(e.deltaY<0?0.92:1.09)));},{passive:false});

  // 封面：只留石頭和燈光，背景透明，鏡頭對準石頭
  function takeCover(){
    scene.add(root);group.quaternion.copy(orient);applyState();
    return shoot(stage,root,opened&&opened.visible?opened:whole,cover,cuts.length||state.revealed>=1?0.95:1.45);   // 皮殼要亮一點才看得清，玉肉太亮會泛白
  }
  // 雕刻排版用：把每一面切面攤平，給出輪廓、花紋，以及切面上的位置對應到石頭內部哪裡
  function sheetFaces(){
    const list=cuts.length?pieceFaces.map((f,i)=>({turn:f.back.clone().invert(),back:f.back,d:f.d,off:new THREE.Vector3(),canvas:f.canvas,
        pos:f.geo.clone().translate(-center.x,-center.y,-center.z).applyQuaternion(f.back.clone().invert()).attributes.position.array,side:cuts[i].side}))
      :[-1,1].map((side,i)=>{const back=opened.quaternion,face=halves[i].holder.children[1].geometry.attributes.position.array;
        return {back,d:face[0],off:pivotOff,canvas:inCanvas,pos:face,side};});
    return list.map(f=>{
      // 平面 x=d：留在左邊的那塊從右邊看，左右相反
      const flip=f.side<0?-1:1,tris=[];let area=0,cx=0,cy=0;
      for(let i=0;i<f.pos.length;i+=9){const t=[0,3,6].map(k=>[flip*f.pos[i+k+2],-f.pos[i+k+1]]),[a,b,c]=t;
        const s=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]));if(s<1e-9)continue;
        tris.push(t);area+=s;cx+=s*(a[0]+b[0]+c[0])/3;cy+=s*(a[1]+b[1]+c[1])/3;}
      const c=[cx/area,cy/area],polar=new Array(96).fill(0.02);
      for(const t of tris)for(let e=0;e<3;e++){const [ax,ay]=t[e],[bx,by]=t[(e+1)%3],ux=ax-c[0],uy=ay-c[1],vx=bx-ax,vy=by-ay;
        for(let k=0;k<96;k++){const w=k*Math.PI/48,dx=Math.cos(w),dy=Math.sin(w),det=dx*vy-dy*vx;if(Math.abs(det)<1e-9)continue;
          const r=(ux*vy-uy*vx)/det,s=(ux*dy-uy*dx)/det;if(s>=-1e-6&&s<=1+1e-6&&r>polar[k])polar[k]=r;}}
      const unit=(x,y,w=1)=>new THREE.Vector3(w*f.d,-y,flip*x).applyQuaternion(f.back).addScaledVector(f.off,w).divide(half).toArray();
      const S=f.canvas.width,img=document.createElement('canvas');img.width=img.height=S;   // 整張圖蓋住 -2～2
      const g=img.getContext('2d');if(flip<0){g.translate(S,0);g.scale(-1,1);}g.drawImage(f.canvas,0,0);
      return {c,polar,o:unit(0,0),x:unit(1,0,0),y:unit(0,1,0),
        into:new THREE.Vector3(1,0,0).applyQuaternion(f.back).multiply(half).normalize().multiplyScalar(f.side).toArray(),img,d:f.d,back:f.back,flip};});
  }
  // 雕刻檯：把石頭從會轉的架子上拆下來，每一面各算好「正對鏡頭」的方向和位置
  function benchParts(){
    const faces=opts.bench(sheetFaces()),axis=new THREE.Matrix4(),views=faces.map(({c,d,back,flip},i)=>{
      const out=flip<0?1:-1,q=new THREE.Quaternion().setFromRotationMatrix(axis.set(0,0,flip,0, 0,1,0,0, out,0,0,0, 0,0,0,1)),t=new THREE.Vector3(-c[0],c[1],-out*d);
      if(cuts.length){q.multiply(back.clone().invert());t.sub(center.clone().applyQuaternion(q));return {obj:whole,q,t};}
      const obj=new THREE.Group();for(const m of halves[i].holder.children.slice()){m.position.set(0,0,0);obj.add(m);}
      root.add(obj);return {obj,q,t};});
    if(cuts.length){whole.visible=true;whole.position.set(0,0,0);root.add(whole);}
    group.visible=false;scene.add(root);
    return {views,faces,water:stone.water??0.5,opts,release:()=>{for(const m of [glowMaps,...pieceFaces.map(f=>f.maps),{noGlow}])for(const x of Object.values(m))x.dispose();release();},
      puff:puffDust,stir:dt=>{updateParticles(dustP,dt);return dustP.life.some(v=>v>0);}};
  }
  function release(){
    scene.remove(root);
    root.traverse(o=>{
      if(o.geometry)o.geometry.dispose();
      if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];
        ms.forEach(m=>{for(const k of['map','bumpMap','roughnessMap','emissiveMap'])
          if(m[k])m[k].dispose();m.dispose();});}});
  }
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
  let frameEMA=16,framesSinceDrop=0;                // 降級程度記在 stage，換石頭不必重新降一次
  const dprSteps=[...new Set([dprCap(mobile),1.5,1.25,1])];
  function animate(){
    if(disposed)return;
    raf=requestAnimationFrame(animate);
    const rawDt=clock.getDelta(),dt=Math.min(rawDt,0.05);
    elapsed+=dt;
    // FPS 自適應降級：持續慢就降像素比→關陰影→砍粒子（只降不升，避免抖動）
    frameEMA=frameEMA*0.95+Math.min(rawDt*1000,100)*0.05;framesSinceDrop++;
    if(frameEMA>27&&framesSinceDrop>150&&stage.drop<3){
      stage.drop++;framesSinceDrop=0;frameEMA=16;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,
        dprSteps[Math.min(stage.drop,dprSteps.length-1)]));resize();
      if(stage.drop===2){                       // 關陰影：清空陰影圖後不再更新。直接關燈光的陰影會讓著色器全部重編，停頓一兩秒
        scene.traverse(o=>{o.castShadow=o===key;});renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;}
      if(stage.drop>=3)particleScale=0.45;}
    const open=state.split>0;
    if(state.mode!=='cut'&&!dragging&&!reduced){spin(velY,0);velY*=0.94;
      // 切開後不自動轉，讓玩家好好看切面
      if(Math.abs(velY)<0.0004&&state.mode==='rotate'&&!open&&!posed)spin(dt*0.1,0);}
    group.quaternion.copy(orient);
    // 石頭中心不動，改由桌面讓位，長邊朝下時才不會陷進木桌
    let low=extents().low+center.y;
    if(open&&opened){
      group.updateMatrixWorld(true);low=Infinity;
      for(const h of halves)for(const p of h.pts)low=Math.min(low,tmpV.copy(p).applyMatrix4(h.holder.matrixWorld).y);}
    table.position.y=cuts.length?low-0.02:Math.min(-1.46,low-0.02);   // 小塊比較矮，桌面跟著升上來
    contact.position.y=table.position.y+0.02;
    if(state.sawLine&&!halves)growHalves(6);
    else if(whole.visible)growGlow(state.mode==='flash'?16:5);
    applyState();
    // ---- 設備狀態視覺回饋（待機/操作/切割中/完成）----
    const equip=state.equipment||{};
    const cutting=(state.locked&&state.mode==='cut'&&state.split===0)
      ||equip.cutter==='operating';
    const opening=state.split>0&&state.split<1;
    const done=state.split>=1||state.revealed>=1
      ||Object.values(equip).includes('done');
    const targetBlade=cutting?40:state.mode==='cut'?2.4:0;
    bladeSpeed+=(targetBlade-bladeSpeed)*Math.min(1,dt*2.2);
    ws.blade.rotation.z-=bladeSpeed*dt;
    const armX=-0.1+(cutting?0.36:state.mode==='cut'?0.13:0);
    ws.sawArm.position.x+=(armX-ws.sawArm.position.x)*Math.min(1,dt*3);
    ws.sawArm.position.y=1.92-(cutting?0.1:0)+(cutting?Math.sin(elapsed*85)*0.006:0);
    ws.polishWheel.rotation.z+=dt*(equip.polisher==='operating'?6
      :done?(curPolish>0?3.2:0.7):0);
    if(ws.fanBlades)ws.fanBlades.rotation.z+=dt*(cutting?7.5:2.3);
    const pulse=0.75+0.45*Math.sin(elapsed*3.2);
    ws.indicators.red.emissiveIntensity=cutting?(Math.sin(elapsed*10)>0?2.6:0.25):0.12;
    ws.indicators.amber.emissiveIntensity=
      !cutting&&!done&&state.mode!=='rotate'?1.9*pulse:0.12;
    ws.indicators.green.emissiveIntensity=
      done?2.4:state.mode==='rotate'&&!cutting?1.5*pulse:0.15;
    ws.screenMat.emissiveIntensity=cutting?1.15+0.25*Math.sin(elapsed*23)
      :done?0.95:0.55;
    if(cutting){spawnAcc+=dt*(lowPower?110:220)*particleScale;
      while(spawnAcc>=1){spawnAcc-=1;sprayCoolant();}}
    if(opening&&Math.random()<dt*22*particleScale)burstMist(2);
    updateParticles(drops,dt);updateParticles(mist,dt);updateParticles(dustP,dt);
    renderer.render(scene,camera);
  }
  animate();
  return {
    is3D:true,
    setState(patch){Object.assign(state,patch);},
    getState(){return {...state};},
    // 按鈕轉動（弧度）：dx 左右、dy 上下，方向同拖曳；roll 正值為畫面上順時針
    turn(dx,dy,roll){posed=true;velY=0;spin(dx,dy);
      if(roll)orient.premultiply(tmpQ.setFromEuler(tmpE.set(0,0,-roll))).normalize();},
    cutShare,cutLineOnSkin,
    // 切線上由上到下 t=0..1 的點在畫布上的比例位置，給水花特效用
    cutPoint(t){const e=extents();
      const p=tmpV.set(center.x+cutX(),center.y+e.high+(e.low-e.high)*t,center.z).project(camera);
      return {x:(p.x+1)/2,y:(1-p.y)/2};},
    refreshWindow(){paintSkin();skinTex.needsUpdate=bumpTex.needsUpdate=roughTex.needsUpdate=true;},
    setPolish(gloss){curPolish=gloss||0;const p=jadeMaterialParams(stone,gloss);
      for(const m of jadeMats){m.roughness=p.roughness;m.clearcoat=p.clearcoat;
        m.clearcoatRoughness=p.clearcoatRoughness;}},
    dispose(){
      disposed=true;cancelAnimationFrame(raf);off.abort();
      for(const m of [glowMaps,...pieceFaces.map(f=>f.maps),{noGlow}])for(const t of Object.values(m))t.dispose();
      if(ro)ro.disconnect();
      release();
      if(el.parentNode===container)el.remove();
    }};
}
