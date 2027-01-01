// 雕刻品的立體模型：把 carve-art.js 的圖案變成高低起伏的實體。
// 每一款先算出一張細的高度圖（鼓起的身形＋倒角＋刻槽），網格、法線和平面小圖都從它來。不碰 DOM 與 3D 函式庫。
import {CARVE_ART} from './carve-art.js?v=50';

const N=416,SPAN=104,STEP=SPAN/N;                  // 高度圖蓋住 -52～52，y 向下
// thick 半厚、edge 倒角寬、relief 紋路之間高出多少、puff 紋路旁多寬的斜邊、both 前後都雕、base 平底的位置、legs 左右腳分開的範圍 [從,到,胯的高度]
// 身形三選一：parts 一塊塊的身體 [x,y,橫,直,厚,轉角]、round 圓身壓扁的程度、cone 山坡的斜度
const FORM={
  平安扣:{thick:5.6,edge:15,relief:0,both:true},
  手鐲:{thick:5.6,edge:6,relief:0,both:true},
  吊墜:{thick:0.8,edge:1.6,round:0.66,relief:0.9,puff:1.8,both:true},
  玉牌:{thick:3.8,edge:1.8,relief:1.2,puff:2.2},
  觀音牌:{thick:4.2,edge:2.2,relief:1.9,puff:2.8},
  貔貅:{thick:2.2,edge:2.6,relief:1.3,puff:2.2,both:true,base:32,legs:[[-50,-10,12],[12,50,14]],parts:[
    [-27,-17,15,17,10.5,0],[-38,-9,11,13,7.5,0],[-12,-29,12,6,8,-0.1],[-19,0,15,20,10.5,0.2],[6,7,32,17,10.5,0],
    [29,8,16,22,13.5,0],[-24,17,10,18,13,0.1],[-24,30,15,7,14.5,0],[28,30,17,7,16,0],[43,-9,6,13,4,0]]},
  擺件:{thick:2.4,edge:1.6,cone:0.52,relief:1.3,puff:2.2,both:true,base:42},
};
// 路徑轉成折線；圖案裡的弧都是半圓
export function strokes(d){
  const t=d.match(/[MLCAZ]|-?(?:\d+\.?\d*|\.\d+)/g),out=[];let i=0,cmd='',cur=null;
  const num=()=>Number(t[i++]);
  while(i<t.length){
    if(/[MLCAZ]/.test(t[i]))cmd=t[i++];
    if(cmd==='Z'){cur.push([...cur[0]]);continue;}
    if(cmd==='M'){out.push(cur=[[num(),num()]]);cmd='L';continue;}
    const [a,b]=cur[cur.length-1];
    if(cmd==='L')cur.push([num(),num()]);
    else if(cmd==='C'){const p=Array.from({length:6},num),n=Math.max(4,Math.min(16,Math.ceil(Math.hypot(p[4]-a,p[5]-b)/1.5)));
      for(let k=1;k<=n;k++){const s=k/n,r=1-s;
        cur.push([r*r*r*a+3*r*r*s*p[0]+3*r*s*s*p[2]+s*s*s*p[4],r*r*r*b+3*r*r*s*p[1]+3*r*s*s*p[3]+s*s*s*p[5]]);}}
    else {const r=num();i+=3;const sweep=num(),x=num(),y=num(),cx=(a+x)/2,cy=(b+y)/2,from=Math.atan2(b-cy,a-cx),n=Math.max(8,Math.ceil(r*2.2));
      for(let k=1;k<=n;k++){const w=from+(sweep?1:-1)*Math.PI*k/n;cur.push([cx+r*Math.cos(w),cy+r*Math.sin(w)]);}}
  }
  return out;
}
// 每一格到最近線段的距離，超過 cap 就當作 cap
function distances(lines,cap){
  const out=new Float32Array(N*N).fill(cap*cap),at=v=>(v+SPAN/2)/STEP-0.5;
  for(const line of lines)for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],[c,d]=line[i],u=c-a,v=d-b,l=u*u+v*v||1e-9;
    const x0=Math.max(0,Math.floor(at(Math.min(a,c)-cap))),x1=Math.min(N-1,Math.ceil(at(Math.max(a,c)+cap)));
    const y0=Math.max(0,Math.floor(at(Math.min(b,d)-cap))),y1=Math.min(N-1,Math.ceil(at(Math.max(b,d)+cap)));
    for(let y=y0;y<=y1;y++){const py=(y+0.5)*STEP-SPAN/2-b;
      for(let x=x0,k=y*N+x0;x<=x1;x++,k++){const px=(x+0.5)*STEP-SPAN/2-a;
        let s=(px*u+py*v)/l;s=s<0?0:s>1?1:s;const e=px-u*s,f=py-v*s,q=e*e+f*f;if(q<out[k])out[k]=q;}}}
  for(let k=0;k<out.length;k++)out[k]=Math.sqrt(out[k]);
  return out;
}
function insideMask(lines){
  const out=new Uint8Array(N*N);
  for(let y=0;y<N;y++){const py=(y+0.5)*STEP-SPAN/2,xs=[];
    for(const l of lines)for(let i=1;i<l.length;i++){const [a,b]=l[i-1],[c,d]=l[i];if((b>py)!==(d>py))xs.push((c-a)*(py-b)/(d-b)+a);}
    xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2){const from=Math.max(0,Math.ceil((xs[i]+SPAN/2)/STEP-0.5)),to=Math.min(N-1,Math.floor((xs[i+1]+SPAN/2)/STEP-0.5));
      for(let x=from;x<=to;x++)out[y*N+x]=1;}}
  return out;
}
function soften(f,times){
  const tmp=new Float32Array(f.length);
  for(let t=0;t<times;t++){
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=y*N+x;tmp[k]=(f[x?k-1:k]+2*f[k]+f[x<N-1?k+1:k])/4;}
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=y*N+x;f[k]=(tmp[y?k-N:k]+2*tmp[k]+tmp[y<N-1?k+N:k])/4;}}
  return f;
}
// 一塊塊橢球疊起來的身體，交界處稍微融在一起
function bodyOf(parts,inside){
  const out=new Float32Array(N*N);
  for(const [cx,cy,a,b,c,turn] of parts){const co=Math.cos(turn),si=Math.sin(turn);
    for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k++){if(!inside[k])continue;
      const u=(x+0.5)*STEP-SPAN/2-cx,v=(y+0.5)*STEP-SPAN/2-cy,p=(u*co+v*si)/a,q=(v*co-u*si)/b,z=c*Math.sqrt(Math.max(0,1-p*p-q*q)),h=Math.max(0,1-Math.abs(z-out[k])/1.6);
      out[k]=Math.max(z,out[k])+(z&&out[k]?h*h*0.4:0);}}
  return soften(out,6);
}
// 車出來的圓身：每一排的厚度跟著寬度走，腰細的地方前後也細
function turned(flat,inside){
  const out=new Float32Array(N*N);
  let wide=new Float32Array(N);const mid=(N-1)/2;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(inside[y*N+x])wide[y]=Math.max(wide[y],Math.abs(x-mid)+0.5);
  for(let t=0;t<14;t++)wide=wide.map((v,y)=>v&&wide[y-1]&&wide[y+1]?(wide[y-1]+2*v+wide[y+1])/4:v);       // 抹平逐格的鋸齒，身上才不會有一圈圈細痕
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(inside[y*N+x])out[y*N+x]=flat*STEP*Math.sqrt(Math.max(0,wide[y]**2-(x-mid)**2));
  return soften(out,3);
}
// 山坡：離輪廓越遠越厚，山頂薄、山腳厚
function slopes(k,edge,inside){return soften(Float32Array.from(edge,(d,i)=>inside[i]?d*k:0),10);}
// 左右腳中間的空隙有多寬（一半），往上、往肚子的方向慢慢收掉
const gapOf=legs=>(x,y)=>{let g=0;for(const [a,b,top] of legs)g=Math.max(g,Math.min(1,(x-a)/4,(b-x)/4,(y-top)/9));return g>0?3.4*Math.sqrt(1-(1-g)**2):0;};
// 拿掉底邊的輪廓
const sides=(lines,base)=>lines.flatMap(l=>l.slice(1).map((p,i)=>[l[i],p])).filter(([a,b])=>a[1]<base-0.01||b[1]<base-0.01);
const round=(d,r)=>{const t=1-Math.min(1,d/r);return Math.sqrt(1-t*t);};
const models={};
export const MODEL_SIZE=N;
// {sdf 到外緣的距離（外面是負的）, front/back 高度, groove 刻槽深淺 0～1, normal(side) 法線}
export function carveModel(style){return models[style]??=build(style);}
function build(style){
  const art=CARVE_ART[style],form=FORM[style],body=strokes(art.body);
  const sdf=distances(body,16);
  const inside=insideMask(body),lines=form.relief?distances(strokes(art.line),5):null;
  // 平底的款式，底邊不倒角，厚度一路留到底
  const edge=form.base?distances(sides(body,form.base),form.cone?34:16):sdf;
  const mass=form.parts?bodyOf(form.parts,inside):form.round?turned(form.round,inside):form.cone?slopes(form.cone,edge,inside):null;
  const front=new Float32Array(N*N),back=form.both?front:new Float32Array(N*N),groove=new Float32Array(N*N),cut=new Float32Array(N*N);
  if(lines){for(let k=0;k<cut.length;k++){const l=lines[k];
      cut[k]=form.relief*(round(Math.min(l,form.puff),form.puff)-1)-0.5*Math.exp(-l*l/0.5);groove[k]=Math.exp(-l*l/1.1);}
    soften(cut,2);}
  for(let k=0;k<front.length;k++){
    if(!inside[k]){sdf[k]=-sdf[k];continue;}
    const rim=round(edge[k],form.edge),bulk=form.thick+(mass?mass[k]:0);
    if(!form.both)back[k]=rim*form.thick;
    front[k]=rim*Math.max(0.6,bulk+cut[k]);}
  if(form.base)for(let y=1;y<N;y++)for(let x=0;x<N;x++){const k=y*N+x;if(!inside[k]&&inside[k-N]&&(y+0.5)*STEP-SPAN/2>form.base-0.5)for(let j=0;j<4&&y+j<N;j++)front[k+j*N]=front[k-N];}   // 底邊往下延伸幾格，切平底時才不會塌掉
  const slope=(f,x,y)=>{const k=y*N+x,g=(a,b)=>inside[a]&&inside[b]?(f[b]-f[a])/(2*STEP):inside[k]&&inside[b]?(f[b]-f[k])/STEP:inside[a]&&inside[k]?(f[k]-f[a])/STEP:0;
    return [g(k-1,k+1),g(k-N,k+N)];};
  // 朝外的法線（x 右、y 上、z 朝這一面）；外緣外面沿用外緣的方向，貼圖邊緣才不會漏色
  const normal=(f,x,y)=>{x=Math.max(1,Math.min(N-2,x));y=Math.max(1,Math.min(N-2,y));const k=y*N+x;
    const ex=-(sdf[k+1]-sdf[k-1]),ey=sdf[k+N]-sdf[k-N],el=Math.hypot(ex,ey)||1;
    if(!inside[k])return [ex/el,ey/el,0];
    const [sx,sy]=slope(f,x,y);let a=-sx,b=sy,c=1;
    if(sdf[k]<STEP*2){const m=1-sdf[k]/(STEP*2);a+=ex/el*m*6;b+=ey/el*m*6;}
    const l=Math.hypot(a,b,c);return [a/l,b/l,c/l];};
  return {sdf,front,back,groove,inside,both:Boolean(form.both),base:form.base||0,gap:form.legs?gapOf(form.legs):null,normal};
}
const pick=(f,x,y)=>{const u=Math.max(0,Math.min(N-1.001,(x+SPAN/2)/STEP-0.5)),v=Math.max(0,Math.min(N-1.001,(y+SPAN/2)/STEP-0.5)),a=Math.floor(u),b=Math.floor(v),p=u-a,q=v-b,k=b*N+a;
  return (f[k]*(1-p)+f[k+1]*p)*(1-q)+(f[k+N]*(1-p)+f[k+N+1]*p)*q;};
// 網格：輪廓用內插切得平順，前後兩面在外緣接起來。座標縮成 -1.04～1.04，y 向上。
export function carveMesh(style,cells=150){
  const m=carveModel(style),h=SPAN/cells,S=1/50,sides=[[],[]],uvs=[[],[]],d=new Float32Array((cells+1)**2);
  const gap=p=>m.gap?m.gap(p[0],p[1]):0,top=(p,s)=>Math.max(gap(p),pick(s?m.back:m.front,p[0],p[1]));
  const foot=(p,s)=>m.base&&p[1]>m.base-0.5?top(p,s):gap(p);
  const put=(s,p,z,low)=>{sides[s].push(p[0]*S,-p[1]*S,(s?-z:z)*S);uvs[s].push((p[0]+SPAN/2)/SPAN,1-(p[1]+low+SPAN/2)/SPAN);};
  for(let y=0;y<=cells;y++)for(let x=0;x<=cells;x++)d[y*(cells+1)+x]=pick(m.sdf,x*h-SPAN/2,y*h-SPAN/2);
  for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
    const c=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([a,b])=>[a*h-SPAN/2,b*h-SPAN/2,d[b*(cells+1)+a]]),poly=[];
    for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4];
      if(a[2]>0)poly.push([a[0],a[1],0]);
      if((a[2]>0)!==(b[2]>0)){const t=a[2]/(a[2]-b[2]);poly.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,1]);}}
    for(let i=2;i<poly.length;i++)for(const s of [0,1])
      for(const p of s?[poly[0],poly[i-1],poly[i]]:[poly[0],poly[i],poly[i-1]]){
        put(s,p,p[2]?foot(p,s):top(p,s),0);}
    // 兩腳之間的內側面：朝向另一面，所以放進另一面的網格
    if(poly.some(p=>gap(p)>0))for(let i=2;i<poly.length;i++)for(const s of [0,1])
      for(const p of s?[poly[0],poly[i-1],poly[i]]:[poly[0],poly[i],poly[i-1]])put(s,p,-gap(p),0);
    // 平底：把前後兩面之間的底封起來
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if(!a[2]||!b[2])continue;
      for(const s of [0,1]){const u=foot(a,s),v=foot(b,s),g=gap(a),h=gap(b);if(u===g&&v===h)continue;
        for(const [p,z] of s?[[b,v],[a,u],[a,g],[b,v],[a,g],[b,h]]:[[a,u],[b,v],[b,h],[a,u],[b,h],[a,g]])put(s,p,z,1.5);}}}
  return sides.map((pos,s)=>({pos:new Float32Array(pos),uv:new Float32Array(uvs[s])}));
}
// 畫面要用的全部資料：兩面的網格、法線貼圖（半精度，朝外的方向壓到 0～1），以及畫平面小圖用的明暗
const bits=new Float32Array(1),word=new Uint32Array(bits.buffer);
const half=v=>{if(v<6.2e-5)return 0;bits[0]=v;return Math.min(0x3c00,(word[0]-0x38000000+0x1000)>>>13);};
// 量出身形：前後各多厚、體積，以及每隔 8 單位一點的前後高度。規則用的 carve-body.js 就是它的輸出（測試會核對）
export function measureModel(style){
  const m=carveModel(style),r=v=>Math.round(v*10)/10,pts=[];let front=0,back=0,volume=0;
  for(let k=0;k<N*N;k++)if(m.inside[k]){front=Math.max(front,m.front[k]);back=Math.max(back,m.back[k]);volume+=(m.front[k]+m.back[k])*STEP*STEP;}
  const at=v=>Math.round((v+SPAN/2)/STEP-0.5);
  for(let y=-48;y<=48;y+=8)for(let x=-48;x<=48;x+=8){const k=at(y)*N+at(x);if(m.inside[k])pts.push([x,y,r(m.front[k]),r(m.back[k])]);}
  return {front:r(front),back:r(back),volume:Math.round(volume),pts};
}
export function carveKit(style,cells){
  const m=carveModel(style),byte=()=>new Uint8Array(N*N),light=byte(),shine=byte(),alpha=byte(),groove=byte();
  let front=null,depth=null;
  const normals=[m.front,m.back].map((f,side)=>{const out=new Uint16Array(N*N*4);
    if(side&&m.both){out.set(front);for(let i=0;i<N*N;i++)out[i*4+2]=half(1-depth[i]);return out;}   // 前後一樣雕，背面只差方向相反
    if(!side){front=out;depth=new Float32Array(N*N);}
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const [a,b,c]=m.normal(f,x,y),k=((N-1-y)*N+x)*4,i=y*N+x;
      out[k]=half(a/2+0.5);out[k+1]=half(b/2+0.5);out[k+2]=half((side?-c:c)/2+0.5);out[k+3]=0x3c00;if(!side)depth[(N-1-y)*N+x]=c/2+0.5;
      if(!side&&m.inside[i]){light[i]=(0.34+Math.max(0,a*-0.45+b*0.6+c*0.66)*0.86)*200;shine[i]=Math.max(0,a*-0.25+b*0.36+c*0.9)**46*105;
        alpha[i]=Math.min(1,m.sdf[i]/0.35)*255;groove[i]=m.groove[i]*255;}}
    return out;});
  const sides=carveMesh(style,cells).map(({pos,uv},side)=>{const norm=new Float32Array(pos.length),f=side?m.back:m.front;
    for(let i=0,j=0;i<pos.length;i+=3,j+=2){const [a,b,c]=m.normal(f,Math.floor(uv[j]*N),Math.floor((1-uv[j+1])*N));norm[i]=a;norm[i+1]=b;norm[i+2]=side?-c:c;}
    return {pos,uv,norm};});
  // 前後兩面每一點的高度（壓成 0～255）和最高點，讓畫面知道表面在石頭裡多深
  const top=[m.front,m.back].map(f=>f.reduce((a,b)=>Math.max(a,b),0)),rise=[m.front,m.back].map((f,i)=>Uint8Array.from(f,v=>v/top[i]*255));
  return {sides,normals,light,shine,alpha,groove,both:m.both,top,rise};
}
