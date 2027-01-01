// 玉肉在石頭裡任何一點的顏色。切面和雕好的成品都問這一份，所以成品的色一定和它被挖出來的地方相同。
import {colorAt} from './logic.js?v=50';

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
export const fbm=(x,y,z)=>noise3(x,y,z)*0.55+noise3(x*2.1,y*2.1,z*2.1)*0.3+noise3(x*4.3,y*4.3,z*4.3)*0.15;
const clamp01=v=>Math.max(0,Math.min(1,v));
// 棉雲：棉量決定覆蓋門檻，位置由 cottonSeed 的 3D 噪聲固定（切面與打燈共用）
export function cottonField(stone){
  const cotton=clamp01(stone.cotton||0),off=((stone.interior.cottonSeed||stone.shapeSeed||1)%997)/61;
  return p=>{const t=clamp01((fbm(p[0]*4.2,p[1]*4.2+off,p[2]*4.2)-0.62+cotton*0.34)/(0.3+cotton*0.34));
    return cotton*t*t*(3-2*t)*0.75;};
}
const hsl=(h,s,l)=>{h=((h%360)+360)%360;s=Math.min(100,s)/100;l=Math.min(100,l)/100;
  const a=s*Math.min(l,1-l),f=k=>{const t=(k+h/30)%12;
    return 255*(l-a*Math.max(-1,Math.min(t-3,9-t,1)));};return [f(0),f(8),f(4)];};
// 回傳 p（單位球座標）→ [r,g,b]
export function fleshOf(stone,model){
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
  const milky=cottonField(stone);
  const seedOff=((stone.interior.cottonSeed||stone.shapeSeed||1)%997)/61;
  const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  return p=>{
    const r=Math.min(1,Math.hypot(...p)),c=colorAt(model,p),out=[0,0,0];
    // 色帶不均勻：3D 噪聲調制濃淡（色根成團、邊緣暈開），不改變色帶位置
    const grain=fbm(p[0]*3.1+seedOff,p[1]*3.1,p[2]*3.1);
    const kb=Math.min(0.96,(0.42+0.6*model.strength)*c.band*(0.68+0.62*grain));
    const kDeep=Math.min(0.85,Math.max(0,c.band-0.42)*1.5*(0.6+0.7*grain)); // 色根核心
    const kp=0.85*c.patch;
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
      x+=(milk[k]-x)*kMilk;x+=(fogCol[k]-x)*kFog;out[k]=x;}
    return out;};
}
// 副色帶：切面上主色帶以外的那幾道色。x、y、z 是切面的三個方向，算法和切面上畫的線一致
export function veinsOf(stone,model,x,y,z){
  const bands=stone.divine?[]:((stone.interior.structure||{}).bands||[]).slice(1),f=model.frame,L=16+stone.water*36;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const n=cross(x,y),far=Math.hypot(...n),yz=cross(y,z),zx=cross(z,x),det=dot(x,yz),flat=p=>[dot(p,yz)/det,dot(p,zx)/det];
  const lines=bands.map(b=>{const at=(u,v)=>[0,1,2].map(i=>u*f.tx[i]+v*f.ty[i]),q=at(b.cx,b.cy),d=at(Math.cos(b.angle),Math.sin(b.angle));
    return {q,a:flat(q.map((v,i)=>v-d[i]*0.85)),b:flat(q.map((v,i)=>v+d[i]*0.85)),width:b.width,power:b.strength||0.3,
      rgb:hsl(stone.hue+(b.hueShift||0),Math.min(92,stone.sat+10),L+14)};});
  return (p,rgb)=>{const [u,v]=flat(p);
    for(const l of lines){const off=Math.abs(dot(l.q,n)-dot(p,n))/far;if(off>0.6)continue;
      const dx=l.b[0]-l.a[0],dy=l.b[1]-l.a[1],t=Math.max(0,Math.min(1,((u-l.a[0])*dx+(v-l.a[1])*dy)/(dx*dx+dy*dy||1)));
      const away=Math.hypot(u-l.a[0]-dx*t,v-l.a[1]-dy*t)/l.width;
      for(const [w,al] of [[1,0.16],[0.55,0.3],[0.26,0.42]]){const k=clamp01((w-away)/0.08+0.5)*l.power*(1-off/0.6)*al;for(let i=0;i<3;i++)rgb[i]+=(l.rgb[i]-rgb[i])*k;}}
    return rgb;};
}
