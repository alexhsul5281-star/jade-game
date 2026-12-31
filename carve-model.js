// 雕刻品的立體模型：把 carve-art.js 的圖案變成高低起伏的實體。
// 每一款先算出一張細的高度圖（鼓起的身形＋倒角＋刻槽），網格、法線和平面小圖都從它來。不碰 DOM 與 3D 函式庫。
import {CARVE_ART} from './carve-art.js?v=42';

const N=416,SPAN=104,STEP=SPAN/N;                  // 高度圖蓋住 -52～52，y 向下
const LOW=104;                                     // 身形鼓起只需要粗的格子
// thick 半厚、edge 倒角寬、swell 身形鼓起多少、relief 紋路之間鼓起多少、both 前後都雕
const FORM={
  平安扣:{thick:6.5,edge:15,swell:0,relief:0,both:true},
  手鐲:{thick:6,edge:6,swell:0,relief:0,both:true},
  吊墜:{thick:1.5,edge:2.5,swell:0.86,relief:0.5,both:true},
  玉牌:{thick:4.6,edge:2.6,swell:0,relief:1.5},
  觀音牌:{thick:3.4,edge:3,swell:0.17,relief:2.1},
  貔貅:{thick:2,edge:3.5,swell:0.6,relief:2.5,both:true},
  擺件:{thick:2.5,edge:3,swell:0.5,relief:2.3,both:true},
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
// 像吹氣球一樣鼓起來：圓形會得到半球，長條會得到圓柱
function balloon(inside){
  const u=new Float32Array(LOW*LOW),on=new Uint8Array(LOW*LOW),r=N/LOW,h=SPAN/LOW;
  for(let y=0;y<LOW;y++)for(let x=0;x<LOW;x++)on[y*LOW+x]=inside[Math.floor((y+0.5)*r)*N+Math.floor((x+0.5)*r)];
  for(let t=0;t<160;t++)for(let y=1;y<LOW-1;y++)for(let x=1;x<LOW-1;x++){const k=y*LOW+x;if(!on[k])continue;
    u[k]+=1.9*((u[k-1]+u[k+1]+u[k-LOW]+u[k+LOW]+h*h)/4-u[k]);}
  const out=new Float32Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=y*N+x;if(!inside[k])continue;
    const fx=Math.max(0,Math.min(LOW-1.001,(x+0.5)/r-0.5)),fy=Math.max(0,Math.min(LOW-1.001,(y+0.5)/r-0.5)),a=Math.floor(fx),b=Math.floor(fy),p=fx-a,q=fy-b,i=b*LOW+a;
    out[k]=(u[i]*(1-p)+u[i+1]*p)*(1-q)+(u[i+LOW]*(1-p)+u[i+LOW+1]*p)*q;}
  return soften(out,8);
}
const round=(d,r)=>{const t=1-Math.min(1,d/r);return Math.sqrt(1-t*t);};
const models={};
export const MODEL_SIZE=N;
// {sdf 到外緣的距離（外面是負的）, front/back 高度, groove 刻槽深淺 0～1, normal(side) 法線}
export function carveModel(style){return models[style]??=build(style);}
function build(style){
  const art=CARVE_ART[style],form=FORM[style],body=strokes(art.body);
  const sdf=distances(body,16);
  const inside=insideMask(body),lines=form.relief?distances(strokes(art.line),5):null;
  const swell=form.swell?balloon(inside):null;
  const front=new Float32Array(N*N),back=form.both?front:new Float32Array(N*N),groove=new Float32Array(N*N),cut=new Float32Array(N*N);
  if(lines){for(let k=0;k<cut.length;k++){const l=lines[k];
      cut[k]=form.relief*(round(Math.min(l,5),5)-1)-0.5*Math.exp(-l*l/0.5);groove[k]=Math.exp(-l*l/1.1);}
    soften(cut,2);}
  for(let k=0;k<front.length;k++){
    if(!inside[k]){sdf[k]=-sdf[k];continue;}
    const rim=round(sdf[k],form.edge),bulk=form.thick+(swell?2*form.swell*Math.sqrt(swell[k]):0);
    if(!form.both)back[k]=rim*form.thick;
    front[k]=rim*Math.max(0.6,bulk+cut[k]);}
  const slope=(f,x,y)=>{const k=y*N+x,g=(a,b)=>inside[a]&&inside[b]?(f[b]-f[a])/(2*STEP):inside[k]&&inside[b]?(f[b]-f[k])/STEP:inside[a]&&inside[k]?(f[k]-f[a])/STEP:0;
    return [g(k-1,k+1),g(k-N,k+N)];};
  // 朝外的法線（x 右、y 上、z 朝這一面）；外緣外面沿用外緣的方向，貼圖邊緣才不會漏色
  const normal=(f,x,y)=>{x=Math.max(1,Math.min(N-2,x));y=Math.max(1,Math.min(N-2,y));const k=y*N+x;
    const ex=-(sdf[k+1]-sdf[k-1]),ey=sdf[k+N]-sdf[k-N],el=Math.hypot(ex,ey)||1;
    if(!inside[k])return [ex/el,ey/el,0];
    const [sx,sy]=slope(f,x,y);let a=-sx,b=sy,c=1;
    if(sdf[k]<STEP*2){const m=1-sdf[k]/(STEP*2);a+=ex/el*m*6;b+=ey/el*m*6;}
    const l=Math.hypot(a,b,c);return [a/l,b/l,c/l];};
  return {sdf,front,back,groove,inside,both:Boolean(form.both),normal};
}
const pick=(f,x,y)=>{const u=Math.max(0,Math.min(N-1.001,(x+SPAN/2)/STEP-0.5)),v=Math.max(0,Math.min(N-1.001,(y+SPAN/2)/STEP-0.5)),a=Math.floor(u),b=Math.floor(v),p=u-a,q=v-b,k=b*N+a;
  return (f[k]*(1-p)+f[k+1]*p)*(1-q)+(f[k+N]*(1-p)+f[k+N+1]*p)*q;};
// 網格：輪廓用內插切得平順，前後兩面在外緣接起來。座標縮成 -1.04～1.04，y 向上。
export function carveMesh(style,cells=150){
  const m=carveModel(style),h=SPAN/cells,S=1/50,sides=[[],[]],uvs=[[],[]],d=new Float32Array((cells+1)**2);
  for(let y=0;y<=cells;y++)for(let x=0;x<=cells;x++)d[y*(cells+1)+x]=pick(m.sdf,x*h-SPAN/2,y*h-SPAN/2);
  for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
    const c=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([a,b])=>[a*h-SPAN/2,b*h-SPAN/2,d[b*(cells+1)+a]]),poly=[];
    for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4];
      if(a[2]>0)poly.push([a[0],a[1],0]);
      if((a[2]>0)!==(b[2]>0)){const t=a[2]/(a[2]-b[2]);poly.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,1]);}}
    for(let i=2;i<poly.length;i++)for(const s of [0,1])
      for(const p of s?[poly[0],poly[i-1],poly[i]]:[poly[0],poly[i],poly[i-1]]){
        const z=p[2]?0:pick(s?m.back:m.front,p[0],p[1]);
        sides[s].push(p[0]*S,-p[1]*S,(s?-z:z)*S);uvs[s].push((p[0]+SPAN/2)/SPAN,1-(p[1]+SPAN/2)/SPAN);}}
  return sides.map((pos,s)=>({pos:new Float32Array(pos),uv:new Float32Array(uvs[s])}));
}
// 畫面要用的全部資料：兩面的網格、法線貼圖（半精度，朝外的方向壓到 0～1），以及畫平面小圖用的明暗
const bits=new Float32Array(1),word=new Uint32Array(bits.buffer);
const half=v=>{if(v<6.2e-5)return 0;bits[0]=v;return Math.min(0x3c00,(word[0]-0x38000000+0x1000)>>>13);};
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
  return {sides,normals,light,shine,alpha,groove};
}
