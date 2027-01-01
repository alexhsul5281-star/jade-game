// 七款雕刻品的線稿，座標 -50～50、y 向下。body 是外形（含挖空），line 是刻紋；畫面用 Path2D 直接畫。
// 規則只看外形：重疊、有沒有碰到皮殼、用了多少料、裂有沒有落在料上。
const ring=(R,r)=>`M${R},0A${R},${R} 0 1 1 ${-R},0A${R},${R} 0 1 1 ${R},0ZM${r},0A${r},${r} 0 1 0 ${-r},0A${r},${r} 0 1 0 ${r},0Z`;
const dot=(x,y,r)=>`M${x+r},${y}A${r},${r} 0 1 0 ${x-r},${y}A${r},${r} 0 1 0 ${x+r},${y}Z`;
const mir=d=>d.replace(/(-?[\d.]+),(-?[\d.]+)/g,(m,x,y)=>`${-x},${y}`);
const both=d=>d+mir(d);
const petals=(y,n,w,h)=>{let s='';for(let i=0;i<n;i++){const x=(i-(n-1)/2)*w;s+=`M${x-w/2},${y}C${x-w/2},${y+h*.7} ${x-w*.2},${y+h} ${x},${y+h}C${x+w*.2},${y+h} ${x+w/2},${y+h*.7} ${x+w/2},${y}`;}return s;};
const leaf=(x,y,a,l)=>{const c=Math.cos(a),s=Math.sin(a),p=(u,v)=>`${(x+u*c-v*s).toFixed(1)},${(y+u*s+v*c).toFixed(1)}`;return `M${p(0,0)}C${p(l*.3,-l*.2)} ${p(l*.7,-l*.12)} ${p(l,0)}C${p(l*.7,l*.12)} ${p(l*.3,l*.2)} ${p(0,0)}`;};
const pine=(x,y,s)=>{const f=(a,b)=>`${(x+a*s).toFixed(1)},${(y+b*s).toFixed(1)}`;let d='';
  for(const [a,b,w] of [[0,-10,7],[-6,-4,8],[6,-2,8]])d+=`M${f(a-w,b+2)}C${f(a-w,b-3)} ${f(a-w*.4,b-6)} ${f(a,b-5)}C${f(a+w*.4,b-6)} ${f(a+w,b-3)} ${f(a+w,b+2)}C${f(a+w*.4,b+3.5)} ${f(a-w*.4,b+3.5)} ${f(a-w,b+2)}M${f(a-w*.4,b+1)}L${f(a-w*.2,b-3)}M${f(a+w*.4,b+1)}L${f(a+w*.2,b-3)}`;
  return d+`M${f(0,1)}C${f(-2,5)} ${f(2,8)} ${f(0,14)}`;};
const hut=(x,y,s)=>{const f=(a,b)=>`${(x+a*s).toFixed(1)},${(y+b*s).toFixed(1)}`;return `M${f(-12,0)}C${f(-7,-2)} ${f(-3,-6)} ${f(0,-11)}C${f(3,-6)} ${f(7,-2)} ${f(12,0)}ZM${f(0,-11)}L${f(0,-14)}M${f(-8,0)}L${f(-8,11)}M${f(8,0)}L${f(8,11)}M${f(-3,0)}L${f(-3,11)}M${f(3,0)}L${f(3,11)}M${f(-11,11)}L${f(11,11)}`;};
const curl=(x,y,s,k=1)=>{const f=(a,b)=>`${(x+a*s*k).toFixed(1)},${(y+b*s).toFixed(1)}`;return `M${f(6,3)}C${f(7,-4)} ${f(-1,-7)} ${f(-4,-2)}C${f(-6,2)} ${f(-1,5)} ${f(1,2)}C${f(2,0)} ${f(0,-1)} ${f(-1,0)}`;};
export const CARVE_ART={
 平安扣:{ring:[46,11],body:ring(46,11),line:ring(43.5,14)},
 吊墜:{body:'M-4,-39C-12,-38 -16.5,-32 -16.5,-25C-16.5,-17 -10.5,-13 -9.5,-7C-10,-1 -27,5 -27,22C-27,37 -15,47 0,47C15,47 27,37 27,22C27,5 10,-1 9.5,-7C10.5,-13 16.5,-17 16.5,-25C16.5,-32 12,-38 4,-39C5,-42 6,-44 6,-45C5,-49 -5,-49 -6,-45C-6,-44 -5,-42 -4,-39Z'+dot(0,-44,1.7),
  line:'M-9.5,-7C-4,-4.5 4,-4.5 9.5,-7M-4.5,-38.5C-2,-36.5 2,-36.5 4.5,-38.5M1,-6C5,-1 2,4 -2,7M-2,7C-4,-1 -14,2 -18,10C-19,15 -16,19 -18,25C-12,25 -9,22 -7,19C-3,19 0,13 -2,7M-2,7C-7,10 -11,14 -14,19M-7,11L-12,9M-9.5,13.5L-9,18.5M-2,7C5,6 10,10 8,15C6,19 1,17 3,14'},
 玉牌:{body:'M-22,-47L22,-47C26,-47 28,-45 28.4,-41L34,39C34.4,44 32,47 28,47L-28,47C-32,47 -34.4,44 -34,39L-28.4,-41C-28,-45 -26,-47 -22,-47Z'+dot(0,-41,2.2),
  line:'M-21,-43L-6,-43M6,-43L21,-43C23.5,-43 24.4,-41.5 24.6,-39L29.8,38C30,41.5 29,43 26,43L-26,43C-29,43 -30,41.5 -29.8,38L-24.6,-39C-24.4,-41.5 -23.5,-43 -21,-43M-26,-6C-21,-14 -18,-22 -13,-23C-9,-22 -8,-13 -3,-9C0,-14 3,-16 5,-13C8,-9 10,-5 14,-3M-13,-23C-13,-17 -16,-13 -15,-8M5,-13C5,-9 3,-7 4,-4'+dot(-14,-32,3.6)+pine(12.5,-20,.85)+'M12.5,-9C12,0 20,8 16,16C22,14 26,15 28.4,17M16,16C10,18 8,22 3,24M-29,32C-22,27 -16,29 -10,31C-4,27 3,24 8,27'+hut(-15,17,.72)+'M4,33C9,31 13,35 18,33C22,31 25,33 28,33M-4,38C2,36 7,40 13,38M18,38.5C21,37.5 24,39 27,38'},
 手鐲:{ring:[47,35],body:ring(47,35),line:ring(44.5,38)},
 貔貅:{body:'M-47,-13C-48,-18 -45,-21 -40,-23C-38,-31 -31,-36 -23,-35C-15,-38 -7,-35 -2,-29C-6,-28 -8,-26 -8,-23C-4,-15 3,-11 12,-12C19,-20 32,-20 38,-10C39,-16 42,-21 48,-21C46,-17 49,-13 47,-7C46,-2 44,1 42,3C45,10 45,18 43,25C46,27 46,32 43,32L13,32C10,32 9,29 11,26C4,24 -4,24 -9,26C-7,29 -8,32 -11,32L-36,32C-40,32 -40,27 -36,26C-33,20 -32,13 -33,7C-38,7 -43,5 -44,1C-45,-2 -44,-5 -42,-6C-45,-8 -46,-10 -47,-13Z',
  line:dot(-33,-20,3)+dot(-33.5,-19.7,1)+'M-40,-23C-37,-28 -30,-28 -26,-22C-24,-25 -26,-28 -29,-29M-46,-14C-43,-17 -40,-15 -41,-12M-42,-6C-36,-9 -31,-4 -24,-9C-21,-11 -21,-15 -23,-17M-38,-7L-37,-3L-34.5,-6.2M-29.5,-6L-28.5,-2.5L-26,-7.6M-44,1C-38,3 -31,2 -27,-2M-2,-29C-11,-31 -19,-28 -22,-20M-8,-23C-13,-25 -18,-23 -22,-20'
   +curl(-16,-12,.7)+curl(-13,-2,.7)+curl(-19,6,.7)+curl(-26,8,.55)
   +'M-10,9C-10,16 -14,22 -13,26M-36,26C-30,24 -20,23 -13,26M-31,32L-30.5,28.5M-25,32L-24.5,28M-19,32L-18.5,28.5M-5,2C0,-8 9,-9 22,-9C17,-6 15,-4 15,-1C10,-2 8,1 7,4C3,2 -1,1 -5,2M0,-1C6,-5 12,-7 18,-8M13,26C12,13 18,0 29,-1C38,0 41,10 36,16C31,21 23,17 26,11C28,7 33,8 32,12M13,26C22,23 32,24 43,25M20,32L20.5,28.5M27,32L27.5,28M34,32L34.5,28.5M38,-10C41,-7 42,-3 42,3M47,-7C44,-9 42,-13 43,-17'},
 觀音牌:{body:'M0,-49C16,-49 25,-40 28,-24L35,28C37,42 26,48 0,48C-26,48 -37,42 -35,28L-28,-24C-25,-40 -16,-49 0,-49Z'+dot(0,-45.6,1.6),
  line:dot(0,-20,19)+both('M0,-41C4,-42 6,-38 4,-35C11,-33 14,-24 12.5,-13C15,-8 19,-4 23,2C27,8 29,15 30,21C20,26 9,25 0,25')+dot(0,-35,1.8)+'M-7.5,-24C-7,-31 7,-31 7.5,-24C7.5,-16 4,-11 0,-11C-4,-11 -7.5,-16 -7.5,-24ZM-7,-25C-4,-28 -1,-29 0,-31C1,-29 4,-28 7,-25'
   +both('M1.8,-21C3,-19.8 4.4,-19.8 5.4,-21M1.6,-23C3,-24 4.6,-24 5.8,-23.2M7.5,-22C10,-18 9,-12 7,-9C5,-5 2,-4 0,-3M12.5,-13C12,-5 8,1 3,4M23,2C19,9 13,13 5,14M27,11C20,17 12,19 4,19M30,21C24,17 14,17 0,22')+'M0,-20L-.8,-17L.6,-17M-1.9,-14.4C-.7,-13.5 .7,-13.5 1.9,-14.4M-4,5C-2,3 2,3 4,5C5,8 3,11 0,13C-3,11 -5,8 -4,5'+curl(25,-10,.5)+curl(-25,-10,.5,-1)+petals(36,7,8.6,-10)+petals(43.5,6,9.2,-10)+'M-30.5,36C-28,42 -14,45.5 0,45.5C14,45.5 28,42 30.5,36'},
 擺件:{body:'M-45,42C-48,32 -43,25 -39,18L-35,3C-34,-3 -30,-6 -27,-12L-22,-23C-20,-27 -16,-26 -14,-21L-11,-15L-5,-35C-2,-45 5,-48 9,-40L15,-22C17,-17 18,-17 20,-21C23,-27 28,-25 30,-17L34,-2C38,5 41,13 42,20C47,26 48,34 45,42L-45,42Z',
  line:'M-20,-25C-21,-15 -26,-9 -25,0C-24,6 -29,9 -30,15M-14,-20C-16,-13 -13,-8 -16,-1M3,-45C0,-33 -5,-26 -4,-15C-3,-8 -8,-5 -7,2M9,-39C8,-29 13,-23 11,-14C10,-10 12,-7 12,-4M4,-32C3,-24 6,-20 4,-13M24,-24C22,-15 27,-10 25,-3M30,-16C28,-11 32,-6 30,0M-11,-15C-12,-10 -9,-8 -10,-4M0,-6C-2,4 2,10 -1,18C-3,26 1,30 -3,37M5,-6C5,4 8,10 5,18C4,26 8,30 6,37M2.5,0L2.5,8M2,16L1.5,26M-3,37C-8,38 -12,36 -16,39M6,37C12,39 16,36 21,39M9,33C14,30 18,31 22,31'+pine(-24,19,.8)+pine(-12,26,.62)+hut(24,17,.8)+pine(35,31,.42)+'M-41,33C-36,29 -31,34 -26,32'}};
// ---- 外形的幾何計算（不碰 DOM，規則與畫面共用）----
// 外形的第一圈轉成多邊形
function flatten(d){
  const t=d.match(/[MLCZ]|-?[\d.]+/g),out=[];let i=0,cmd='';
  const num=()=>Number(t[i++]);
  while(i<t.length){
    if(/[MLCZ]/.test(t[i]))cmd=t[i++];
    if(cmd==='Z')break;
    if(cmd==='C'){const [a,b]=out[out.length-1],p=[num(),num(),num(),num(),num(),num()];
      for(let k=1;k<=5;k++){const s=k/5,r=1-s;
        out.push([r*r*r*a+3*r*r*s*p[0]+3*r*s*s*p[2]+s*s*s*p[4],r*r*r*b+3*r*r*s*p[1]+3*r*s*s*p[3]+s*s*s*p[5]]);}}
    else out.push([num(),num()]);}
  return out.filter((p,k)=>{const q=out[(k+1)%out.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>0.3;});
}
export const polyArea=pts=>Math.abs(pts.reduce((s,[x,y],i)=>{const [u,v]=pts[(i+1)%pts.length];return s+x*v-u*y;},0))/2;
export function inPoly([x,y],pts){let hit=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [a,b]=pts[i],[c,d]=pts[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}
  return hit;}
const toEdge=([x,y],[a,b],[c,d])=>{const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)));
  return Math.hypot(x-a-u*t,y-b-v*t);};
const CORE_KEPT=0.4;                               // 手鐲挖出來的鐲心，四成算還能用
for(const a of Object.values(CARVE_ART)){
  a.outline=a.ring?Array.from({length:40},(_,i)=>[a.ring[0]*Math.cos(i*Math.PI/20),a.ring[0]*Math.sin(i*Math.PI/20)]):flatten(a.body);
  const hole=a.ring?Math.PI*a.ring[1]**2:0;
  a.area=polyArea(a.outline)-hole*(a.ring&&a.ring[1]>20?CORE_KEPT:1);
  a.reach=Math.max(...a.outline.map(p=>Math.hypot(...p)));
  a.core=Math.min(...a.outline.map((p,i)=>toEdge([0,0],p,a.outline[(i+1)%a.outline.length])));   // 內切圓半徑
  a.dots=[];                                       // 料上均勻的取樣點，用來看這一件的色
  for(let x=-45;x<=45;x+=10)for(let y=-45;y<=45;y+=10)
    if(inPoly([x,y],a.outline)&&!(a.ring&&Math.hypot(x,y)<a.ring[1]))a.dots.push([x,y]);
}
// 擺好的一件：{style,x,y,rot,k}，k 是圖案一單位等於切面上多長
export function placed(item){
  const a=CARVE_ART[item.style],c=Math.cos(item.rot||0)*item.k,s=Math.sin(item.rot||0)*item.k;
  const at=([x,y])=>[item.x+x*c-y*s,item.y+x*s+y*c];
  return {at,poly:a.outline.map(at),reach:a.reach*item.k,core:a.core*item.k,hole:a.ring?a.ring[1]*item.k:0,dots:a.dots.map(at),x:item.x,y:item.y};
}
// 點在不在這一件的料上（挖空的地方不算）
export const onJade=(p,q)=>Math.hypot(p[0]-q.x,p[1]-q.y)>q.hole&&inPoly(p,q.poly);
// 兩條線段有沒有交叉
const side=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const cross=(a,b,c,d)=>side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0;
// 兩件有沒有重疊或靠得比 gap 還近。只能雕表面，料再厚也不能疊著雕；整件放進手鐲內圈不算重疊。
export function tooClose(a,b,gap){
  const far=Math.hypot(a.x-b.x,a.y-b.y);
  if(far>a.reach+b.reach+gap)return false;
  for(const [ring,q] of [[a,b],[b,a]])
    if(ring.hole&&q.poly.every(p=>Math.hypot(p[0]-ring.x,p[1]-ring.y)<ring.hole-gap))return false;
  if(!a.hole&&!b.hole&&far<a.core+b.core)return true;             // 明顯疊在一起，不必細算
  if(inPoly(a.poly[0],b.poly)||inPoly(b.poly[0],a.poly))return true;
  for(const [p,q] of [[a.poly,b.poly],[b.poly,a.poly]])for(const v of p)
    for(let i=0,j=q.length-1;i<q.length;j=i++)if(toEdge(v,q[j],q[i])<gap)return true;
  // 長直邊交叉時，兩件的轉角可能都離對方很遠，要直接看邊線
  for(let i=0,j=a.poly.length-1;i<a.poly.length;j=i++)for(let m=0,n=b.poly.length-1;m<b.poly.length;n=m++)
    if(cross(a.poly[j],a.poly[i],b.poly[n],b.poly[m]))return true;
  return false;
}
