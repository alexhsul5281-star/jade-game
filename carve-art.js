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
 吊墜:{body:'M-4,-39C-14,-38 -20,-31 -20,-22C-20,-14 -16,-9 -15,-5C-25,0 -31,9 -31,20C-31,37 -17,47 0,47C17,47 31,37 31,20C31,9 25,0 15,-5C16,-9 20,-14 20,-22C20,-31 14,-38 4,-39C5,-42 6,-44 6,-45C5,-49 -5,-49 -6,-45C-6,-44 -5,-42 -4,-39Z'+dot(0,-44,1.7),
  line:'M-14.5,-5C-6,-1.5 6,-1.5 14.5,-5M-5,-38.5C-2,-36.5 2,-36.5 5,-38.5M-24,17C-24,29 -17,37 -8,40M-14,-23C-14,-29 -11,-32 -7,-33.5'},
 玉牌:{body:'M-22,-47L22,-47C26,-47 28,-45 28.4,-41L34,39C34.4,44 32,47 28,47L-28,47C-32,47 -34.4,44 -34,39L-28.4,-41C-28,-45 -26,-47 -22,-47Z'+dot(0,-41,2.2),
  line:'M-21,-43L-6,-43M6,-43L21,-43C23.5,-43 24.4,-41.5 24.6,-39L29.8,38C30,41.5 29,43 26,43L-26,43C-29,43 -30,41.5 -29.8,38L-24.6,-39C-24.4,-41.5 -23.5,-43 -21,-43M-26,-6C-21,-14 -18,-22 -13,-23C-9,-22 -8,-13 -3,-9C0,-14 3,-16 5,-13C8,-9 10,-5 14,-3M-13,-23C-13,-17 -16,-13 -15,-8M5,-13C5,-9 3,-7 4,-4'+dot(-14,-32,3.6)+pine(12.5,-20,.85)+'M12.5,-9C12,0 20,8 16,16C22,14 26,15 28.4,17M16,16C10,18 8,22 3,24M-29,32C-22,27 -16,29 -10,31C-4,27 3,24 8,27'+hut(-15,17,.72)+'M4,33C9,31 13,35 18,33C22,31 25,33 28,33M-4,38C2,36 7,40 13,38M18,38.5C21,37.5 24,39 27,38'},
 手鐲:{ring:[47,35],body:ring(47,35),line:ring(44.5,38)},
 貔貅:{body:'M-48,5C-51,-2 -49,-11 -43,-15C-43,-26 -34,-33 -23,-32C-13,-36 -3,-32 1,-25C13,-30 30,-28 38,-18C47,-14 51,-1 47,10C50,19 47,28 40,30L-31,30C-39,30 -42,25 -40,20C-46,18 -50,12 -48,5Z',
  line:dot(-33,-11,3.6)+dot(-33.6,-10.6,1.2)+'M-40,-15C-37,-20 -30,-20 -26,-14C-23,-17 -25,-21 -29,-21M-47,-3C-44,-7 -40,-5 -41,-2C-42,0 -45,0 -45,-2M-48,5C-41,2 -34,7 -23,1C-20,-1 -19,-4 -21,-6M-42,4.2L-41,9L-38,4.6M-32,5L-31,9.5L-28,4M-40,20C-34,19 -29,16 -25,12C-22,9 -20,5 -20,2M-38,13C-34,14 -30,12 -27,9M-24,-24C-14,-30 -3,-26 1,-15C-6,-19 -14,-19 -21,-16C-17,-19 -19,-23 -24,-24M-15,-24C-9,-24 -5,-22 -2,-19'
   +curl(-14,-8,.85)+curl(-12,2,.85)+curl(-15,12,.85)+'M-31,30C-33,24 -29,20 -24,20C-18,20 -15,24 -16,30M-27,30L-26.5,26M-22,30L-21.5,26'+dot(-6,22,7.4)+'M-8.4,19.6L-3.6,19.6L-3.6,24.4L-8.4,24.4Z'
   +'M0,2C2,-8 9,-14 20,-15C15,-11 14,-9 14,-6C19,-9 23,-9 27,-8C21,-5 18,-2 17,2C13,0 6,0 0,2M4,-2C8,-6 11,-7 14,-6M17,30C15,17 21,6 32,6C42,7 44,20 36,23C29,25 25,18 30,15C33,13 36,16 34,18M17,30C18,26 22,25 25,26M22,30L22.5,27.5M28,30L28,27M34,30L34,27M7,-26C9,-23 12,-22 14,-24C16,-21 20,-20 22,-23C24,-19 28,-18 31,-21M46,9C41,2 45,-6 40,-11C36,-14 31,-11 33,-7C34,-4 38,-5 37,-8'},
 觀音牌:{body:'M0,-49C16,-49 25,-40 28,-24L35,28C37,42 26,48 0,48C-26,48 -37,42 -35,28L-28,-24C-25,-40 -16,-49 0,-49Z'+dot(0,-45.6,1.6),
  line:dot(0,-20,19)+both('M0,-41C4,-42 6,-38 4,-35C11,-33 14,-24 12.5,-13C15,-8 19,-4 23,2C27,8 29,15 30,21C20,26 9,25 0,25')+dot(0,-35,1.8)+'M-7.5,-24C-7,-31 7,-31 7.5,-24C7.5,-16 4,-11 0,-11C-4,-11 -7.5,-16 -7.5,-24ZM-7,-25C-4,-28 -1,-29 0,-31C1,-29 4,-28 7,-25'
   +both('M1.8,-21C3,-19.8 4.4,-19.8 5.4,-21M1.6,-23C3,-24 4.6,-24 5.8,-23.2M7.5,-22C10,-18 9,-12 7,-9C5,-5 2,-4 0,-3M12.5,-13C12,-5 8,1 3,4M23,2C19,9 13,13 5,14M27,11C20,17 12,19 4,19M30,21C24,17 14,17 0,22')+'M0,-20L-.8,-17L.6,-17M-1.9,-14.4C-.7,-13.5 .7,-13.5 1.9,-14.4M-4,5C-2,3 2,3 4,5C5,8 3,11 0,13C-3,11 -5,8 -4,5'+curl(25,-10,.5)+curl(-25,-10,.5,-1)+petals(36,7,8.6,-10)+petals(43.5,6,9.2,-10)+'M-30.5,36C-28,42 -14,45.5 0,45.5C14,45.5 28,42 30.5,36'},
 擺件:{body:'M-46,40C-48,31 -43,25 -39,18L-35,3C-34,-3 -30,-6 -27,-12L-22,-23C-20,-27 -16,-26 -14,-21L-11,-15L-5,-35C-2,-45 5,-48 9,-40L15,-22C17,-17 18,-17 20,-21C23,-27 28,-25 30,-17L34,-2C38,5 41,13 42,20C47,26 48,34 46,40C30,46 -30,46 -46,40Z',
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
// 兩件有沒有重疊或靠得比 gap 還近。整件放進手鐲內圈不算重疊。
export function tooClose(a,b,gap){
  const far=Math.hypot(a.x-b.x,a.y-b.y);
  if(far>a.reach+b.reach+gap)return false;
  for(const [ring,q] of [[a,b],[b,a]])
    if(ring.hole&&q.poly.every(p=>Math.hypot(p[0]-ring.x,p[1]-ring.y)<ring.hole-gap))return false;
  if(!a.hole&&!b.hole&&far<a.core+b.core)return true;             // 明顯疊在一起，不必細算
  if(inPoly(a.poly[0],b.poly)||inPoly(b.poly[0],a.poly))return true;
  for(const [p,q] of [[a.poly,b.poly],[b.poly,a.poly]])for(const v of p)
    for(let i=0,j=q.length-1;i<q.length;j=i++)if(toEdge(v,q[j],q[i])<gap)return true;
  return false;
}
