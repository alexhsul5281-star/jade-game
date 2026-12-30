// 開玉石 Jade Rough — 純遊戲邏輯（不碰 DOM，可用 node --test 測試）。介面在 app.js。
// 娛樂遊戲，非真實賭石投資建議。

export function hashSeed(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
export function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const fmt$=n=>'NT$'+Math.round(n).toLocaleString('zh-TW');
let stoneSeq=0;
export function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const num=(v,d,a,b)=>{const n=Number(v);return Number.isFinite(n)?clamp(n,a,b):d;};

export const SPECIES=[
 {name:'玻璃種',mult:14,weight:3,translucency:0.98},
 {name:'冰種',mult:6.5,weight:12,translucency:0.85},
 {name:'糯種',mult:2.6,weight:32,translucency:0.62},
 {name:'豆種',mult:1.0,weight:38,translucency:0.4},
 {name:'磚頭料',mult:0.12,weight:15,translucency:0.15},
];
export const COLORS=[
 {name:'帝王綠',mult:9,weight:3,hue:150,sat:85},
 {name:'陽綠',mult:4.5,weight:11,hue:135,sat:75},
 {name:'蘋果綠',mult:2.4,weight:20,hue:110,sat:60},
 {name:'紫羅蘭',mult:2.8,weight:10,hue:275,sat:45},
 {name:'春帶彩',mult:3.6,weight:7,hue:160,sat:65},
 {name:'飄花白',mult:1.1,weight:24,hue:150,sat:18},
 {name:'灰白',mult:0.55,weight:25,hue:140,sat:8},
];
export const ORIGINS=[
 {name:'緬甸木那',mult:1.16,skin:['黃白皮','白鹽沙皮','黃梨皮'],feature:'白鹽沙細膩，常見絮狀飄花，皮薄界線清'},
 {name:'緬甸莫灣基',mult:1.1,skin:['黑烏沙皮','蠟皮'],feature:'黑烏沙皮薄，賭性大，常出高色也常切垮'},
 {name:'雲南',mult:0.9,skin:['紅沙皮','水翻沙皮'],feature:'紅沙皮翻沙明顯，價格相對親民'},
 {name:'緬甸帕敢',mult:1.10,skin:['白鹽沙皮','黃沙皮'],feature:'老場口，皮殼多變，種水色分布廣'},
 {name:'緬甸會卡',mult:1.05,skin:['灰綠皮','黃沙皮'],feature:'灰綠皮、霧層較厚，打燈易騙光'},
 {name:'緬甸後江',mult:1.2,skin:['蠟皮','黃白皮'],feature:'小料居多，色濃，水頭變化大'},
];
function pickWeighted(rng,items){const total=items.reduce((s,i)=>s+i.weight,0);let r=rng()*total;for(const i of items){r-=i.weight;if(r<=0)return i}return items[items.length-1]}

// 開窗料的溢價：看得到內部、賭性較低，所以比蒙頭料略貴。
export const LOT_PREMIUM={'半明料':1.0,'明料':1.01}; // 基礎溢價改由窗口表現溢價承擔
// Hidden quality drives hints with noise: hints correlate, never guarantee.
// ---- V12 天工神石：爆率極低（每塊 0.001%）、毫無瑕疵、數據全滿、無價 ----
// 奇特之處：玻璃種帝王綠打底，春帶彩與紫羅蘭三色同體、色根貫穿整石、
// 起瑩起膠、無棉無裂無黑點。無價＝不可出售/切割/雕刻，只能收藏。
export const DIVINE_RATE=0.00001; // 1/100000
export function makeDivineStone(rng,kind='tri'){
  const rainbow=kind==='rainbow';
  const stone={
    id:'divine-'+(++stoneSeq).toString(36)+'-'+Math.floor(rng()*1e9).toString(36),
    divine:true,divineKind:rainbow?'rainbow':'tri',name:rainbow?'七彩神石':'天工神石',
    origin:'傳說中的天工場口',originMult:1.2,skin:'蠟皮',
    weightKg:rainbow?6.6:8.8,species:rainbow?'七彩神石':'天工神石',speciesMult:14,
    color:rainbow?'紅橙黃綠藍靛紫七彩同體':'帝王綠春帶彩紫羅蘭三色',colorMult:9,hue:rainbow?280:150,sat:100,
    water:1,cracks:0,cotton:0,blackSpots:0,carvePotential:1,
    shapeSeed:Math.floor(rng()*1e9),state:'revealed',revealed:1,
    interior:{band:{cx:0,cy:0,angle:0.6,width:0.67,strength:1},crackLines:[],
      fog:0,cottonSeed:Math.floor(rng()*1e9),colorDepth:1,skinPatch:null},
    windowStrokes:[],windowArea:0,windowMult:1,windowPremium:1,cutMult:1,cutNotes:[],
    hints:{songHua:1,mangDai:1,xian:0,skinTight:1},
    originFeature:rainbow?'七彩同體、色帶如虹貫穿整石，傳說中才有的七彩神石':'三色同體、色根貫穿，傳說中才有的天工神石',
    aspect:1.08,prediction:null,lotType:'明料',treated:false,
    risk:'無價之寶',flashSignal:1,price:88888888,askPrice:88888888,priceTier:'無價',
    traits:{fogColor:'白霧',sandType:'脫沙',sandTight:1,skinThick:0.05,skinThickness:0.05,deshaSpots:[],crackTypes:[]},
    boughtFor:0,
  };
  ensureInterior(stone); // V19：神石同樣備齊 form/structure（平滑低凹凸）
  return stone;
}
export function grantDivineStones(state,rng){
  // 測試帳號：天工神石 2 顆 + 七彩神石 1 顆，重複領不增生。
  let added=0;
  const count=k=>state.collection.filter(st=>st.divine&&(st.divineKind||'tri')===k).length;
  while(count('tri')<2){state.collection.push(makeDivineStone(rng,'tri'));added++;}
  while(count('rainbow')<1){state.collection.push(makeDivineStone(rng,'rainbow'));added++;}
  return added;
}

export function generateStone(rng,{tier=1,marketMult=1}={}){
  if(rng()<DIVINE_RATE)return makeDivineStone(rng,rng()<0.25?'rainbow':'tri');
  const species=pickWeighted(rng,SPECIES);
  const color=pickWeighted(rng,COLORS);
  const origin=ORIGINS[Math.floor(rng()*ORIGINS.length)];
  const weightKg=Math.min(60,Math.round((0.4+rng()*rng()*14*Math.min(tier,3))*10)/10);
  const water=clamp(species.translucency+(rng()-0.5)*0.25,0.05,1); // 水頭 0..1
  const cracks=Math.floor(Math.pow(rng(),1.6)*5);        // 0..4 裂
  const cotton=clamp(rng()*rng()*1.4-(species.mult>6?0.25:0),0,1); // 棉
  const blackSpots=Math.floor(Math.pow(rng(),2)*4);
  const carvePotential=clamp(0.35+rng()*0.65-cracks*0.09,0.05,1);
  const stone={
    id:'s'+(++stoneSeq).toString(36)+'-'+Math.floor(rng()*1e9).toString(36),
    origin:origin.name,originMult:origin.mult,
    skin:origin.skin[Math.floor(rng()*origin.skin.length)],
    weightKg,species:species.name,speciesMult:species.mult,
    color:color.name,colorMult:color.mult,hue:color.hue,sat:color.sat,
    water:Math.round(water*100)/100,cracks,cotton:Math.round(cotton*100)/100,
    blackSpots,carvePotential:Math.round(carvePotential*100)/100,
    shapeSeed:Math.floor(rng()*1e9),state:'rough',revealed:0,
    interior:makeInterior(rng,{cracks,colorMult:color.mult,water}),
    windowStrokes:[],windowArea:0,windowMult:1,windowPremium:1,cutMult:1,cutNotes:[],
  };
  // Hints (visible): correlated with hidden quality + noise
  const q=(species.mult/14+color.mult/9+water)/3;
  const hint=(base)=>clamp(base+(rng()-0.5)*0.55,0,1);
  stone.hints={
    songHua:Math.round(hint(color.mult/9)*100)/100,      // 松花 -> color
    mangDai:Math.round(hint(q)*100)/100,                  // 蟒帶 -> overall
    xian:Math.round(hint(1-q*0.7)*100)/100,               // 癬 -> bad sign
    skinTight:Math.round(hint(species.mult/14)*100)/100, // 皮殼緊 -> species
  };
  stone.originFeature=origin.feature;
  stone.aspect=0.82+rng()*0.55;              // shape variety
  stone.prediction=null;                     // player pre-cut judgement
  const lotRoll=rng();
  stone.lotType=lotRoll<0.62?'蒙頭料':lotRoll<0.88?'半明料':'明料';
  stone.treated=rng()<0.035;                 // B貨注膠造假（罕見）
  if(stone.treated){stone.hints.songHua=clamp(stone.hints.songHua+0.25,0,1);
    stone.hints.skinTight=clamp(stone.hints.skinTight+0.2,0,1);}
  stone.risk=stone.hints.mangDai>0.65?'高風險高報酬':stone.hints.mangDai>0.4?'中風險':'低價練手';
  // Seller price from hint-implied value only (seller can't see inside);
  // skilled inspection finds underpriced stones. Blind EV slightly negative.
  const implied=2600*Math.pow(weightKg,0.82)
    *(0.6+Math.pow(stone.hints.skinTight,2)*5)
    *(0.7+Math.pow(stone.hints.songHua,2)*2.2)
    *(0.85+stone.hints.mangDai*0.3)*(1.15-stone.hints.xian*0.45)*origin.mult;
  const flashSignal=translucencyAt(stone,stone.interior.band.cx,stone.interior.band.cy).intensity;
  stone.flashSignal=Math.round(flashSignal*1000)/1000;
  stone.price=Math.max(800,Math.round(implied*5.9*(0.72+rng()*0.62)
    *(0.62+flashSignal*1.15)*marketMult/100)*100);
  // 明料/半明料: 賣家已擦窗，且擦在看起來最好的位置（色帶或靠皮綠處）。
  // 窗口表現好就漲價，但窗口只代表局部——好窗不保證內部真好。
  if(stone.lotType!=='蒙頭料'){
    const band=stone.interior.band,patch=stone.interior.skinPatch;
    const spot=patch&&patch.strength>0.55&&rng()<0.75
      ?{cx:patch.cx,cy:patch.cy}:{cx:band.cx,cy:band.cy};
    const nStrokes=stone.lotType==='明料'?26:12;
    for(let i=0;i<nStrokes;i++){
      const a=rng()*Math.PI*2,rr=rng()*(stone.lotType==='明料'?0.3:0.2);
      stone.windowStrokes.push({x:Math.round((spot.cx+Math.cos(a)*rr)*1000)/1000,
        y:Math.round((spot.cy+Math.sin(a)*rr*0.8)*1000)/1000,r:0.055});}
    stone.windowArea=stone.lotType==='明料'?0.11:0.05;
    const we=windowEffect(stone);
    stone.windowMult=we.mult;stone.windowPremium=we.premium;
    // 賣家只吃到窗口溢價的一部分（買家學乖打折），其餘留給市場判斷。
    stone.price=Math.round(stone.price*LOT_PREMIUM[stone.lotType]
      *(1+(we.premium-1)*WINDOW_PRICE_CAPTURE)/100)*100;
  }
  stone.askPrice=stone.price;
  stone.priceTier=stone.price<15000?'入門':stone.price<60000?'進階':stone.price<180000?'高級':'傳奇';
  ensureInterior(stone); // V19：生成即備齊 form/structure（不消耗 rng，價格不變）
  return stone;
}

// ---- v2 interior layout: color band + crack positions (unit-circle coords) ----
// Quality/layout fixed at generation; inspection & cutting only reveal it.
export function makeInterior(rng,{cracks=0,colorMult=1,water=0.5}={}){
  const bandAngle=rng()*Math.PI;
  const band={cx:(rng()-0.5)*0.7,cy:(rng()-0.5)*0.55,angle:bandAngle,
    width:0.16+rng()*0.26,strength:clamp(0.25+colorMult/9*0.75,0.2,1)};
  const crackLines=[];
  for(let i=0;i<cracks;i++){
    const a=rng()*Math.PI*2,r0=0.15+rng()*0.55;
    const x1=Math.cos(a)*r0,y1=Math.sin(a)*r0*0.8;
    const dir=rng()*Math.PI*2,len=0.45+rng()*0.75;
    crackLines.push({x1,y1,x2:clamp(x1+Math.cos(dir)*len,-0.95,0.95),
      y2:clamp(y1+Math.sin(dir)*len*0.8,-0.8,0.8)});
  }
  // 色根深度：淺＝靠皮綠（窗口濃豔、色不入肉），深＝窗口平淡但內部可能好。
  // 只與色質弱相關，窗口表現因此不能保證內部品質。生成時固定。
  const colorDepth=Math.round(clamp(0.18+colorMult/9*0.42+(rng()-0.5)*0.72,0.05,1)*100)/100;
  // 靠皮綠色斑：皮下薄薄一層綠，與整體色質幾乎無關；擦到它窗口驚艷，切開普通。
  const patchP=clamp(0.34-colorMult/9*0.2,0.12,0.34);
  let skinPatch=null;
  if(rng()<patchP){
    const a=rng()*Math.PI*2,r0=0.15+rng()*0.55;
    skinPatch={cx:Math.round(Math.cos(a)*r0*1000)/1000,
      cy:Math.round(Math.sin(a)*r0*0.8*1000)/1000,
      radius:Math.round((0.17+rng()*0.16)*1000)/1000,
      strength:Math.round((0.55+rng()*0.45)*100)/100};
  }
  return {band,crackLines,fog:Math.round(rng()*100)/100,
    cottonSeed:Math.floor(rng()*1e9),colorDepth,skinPatch};
}
// 舊存檔 interior 缺新欄位時，用 shapeSeed 確定性補齊（不重隨機、不每次變）。
function ensureWindowTraits(stone){
  const it=stone.interior;
  if(it.colorDepth!==undefined&&it.skinPatch!==undefined){
    it.colorDepth=num(it.colorDepth,0.5,0.05,1);
    if(it.skinPatch&&typeof it.skinPatch==='object'){
      it.skinPatch.cx=num(it.skinPatch.cx,0,-1,1);
      it.skinPatch.cy=num(it.skinPatch.cy,0,-0.85,0.85);
      it.skinPatch.radius=num(it.skinPatch.radius,0.22,0.08,0.45);
      it.skinPatch.strength=num(it.skinPatch.strength,0.7,0,1);
    }else it.skinPatch=null;
    return;
  }
  const rng=mulberry32(((stone.shapeSeed||1)^0x51ed270b)>>>0);
  const made=makeInterior(rng,{cracks:0,colorMult:stone.colorMult||1,water:stone.water||0.5});
  if(it.colorDepth===undefined)it.colorDepth=made.colorDepth;
  if(it.skinPatch===undefined)it.skinPatch=made.skinPatch;
}
// ---- V9 看石深化：霧層／砂感／綹裂分類（生成時固定，舊存檔確定性補齊）----
// 霧色意義為行業經驗法則【經驗法則，無科學保證】：白霧多見種老、黃霧次之、
// 紅霧須防底灰、黑霧最易騙光。遊戲只讓它影響線索判讀，不保證品質。
export const FOG_TYPES=[
 {name:'白霧',light:1.06,note:'白霧乾淨，多見於種老的料（經驗法則）'},
 {name:'黃霧',light:0.97,note:'黃霧常見，霧下色易顯偏黃'},
 {name:'紅霧',light:0.9,note:'紅霧須防底灰、色偏暗（經驗法則）'},
 {name:'黑霧',light:0.8,note:'黑霧最易騙光，打燈亮不代表水頭好'},
];
export const SAND_TYPES=['粗砂','細砂','脫沙'];
export const CRACK_TYPES=['大裂','小綹','內綹','夾皮綹'];
export function ensureStoneTraits(stone){
  const it=stone.interior;
  if(stone.traits&&typeof stone.traits==='object'&&stone.traits.fogColor){
    const t=stone.traits;
    if(!FOG_TYPES.some(f=>f.name===t.fogColor))t.fogColor='白霧';
    if(!SAND_TYPES.includes(t.sandType))t.sandType='細砂';
    t.sandTight=num(t.sandTight,0.5,0,1);
    t.skinThickness=num(t.skinThickness,0.5,0.05,1);
    t.deshaSpots=Array.isArray(t.deshaSpots)?t.deshaSpots
      .filter(p=>p&&typeof p==='object').slice(0,6)
      .map(p=>({x:num(p.x,0,-1,1),y:num(p.y,0,-0.85,0.85),r:num(p.r,0.12,0.04,0.3)})):[];
    t.crackTypes=Array.isArray(t.crackTypes)?t.crackTypes
      .filter(c=>CRACK_TYPES.includes(c)).slice(0,8):[];
    return t;
  }
  const rng=mulberry32(((stone.shapeSeed||1)^0x7639a1c5)>>>0);
  const skinTight=stone.hints&&Number.isFinite(stone.hints.skinTight)
    ?stone.hints.skinTight:clamp((stone.speciesMult||1)/14,0,1);
  // 霧色：會卡霧厚偏黑/黃，木那白鹽沙偏白霧；與種只弱相關。
  const fogW={白霧:0.38,黃霧:0.27,紅霧:0.17,黑霧:0.18};
  if(stone.origin==='緬甸會卡'){fogW.黑霧+=0.14;fogW.白霧-=0.12;}
  if(stone.origin==='緬甸木那'){fogW.白霧+=0.14;fogW.黑霧-=0.08;}
  if(stone.origin==='雲南'){fogW.紅霧+=0.12;fogW.黃霧+=0.06;}
  fogW.白霧+=skinTight*0.1;fogW.黑霧+=(1-skinTight)*0.06;
  let fogColor='白霧',roll=rng();
  for(const f of FOG_TYPES){roll-=Math.max(0.02,fogW[f.name]);if(roll<=0){fogColor=f.name;break;}}
  const sandTight=Math.round(clamp(skinTight*0.72+rng()*0.36-0.04,0,1)*100)/100;
  const deshaRoll=rng();
  const sandType=deshaRoll<0.16+sandTight*0.14?'脫沙':sandTight>0.52?'細砂':'粗砂';
  const deshaSpots=[];
  if(sandType==='脫沙'){
    const n=2+Math.floor(rng()*4);
    for(let i=0;i<n;i++){const a=rng()*Math.PI*2,r0=0.2+rng()*0.55;
      deshaSpots.push({x:Math.round(Math.cos(a)*r0*1000)/1000,
        y:Math.round(Math.sin(a)*r0*0.8*1000)/1000,
        r:Math.round((0.08+rng()*0.13)*1000)/1000});}
  }
  const skinBase=stone.skin==='黑烏沙皮'?0.22:stone.skin==='蠟皮'?0.3:
    stone.skin==='灰綠皮'?0.78:stone.skin==='白鹽沙皮'?0.42:0.55;
  const skinThickness=Math.round(clamp(skinBase+(rng()-0.5)*0.34-sandTight*0.12,0.08,1)*100)/100;
  const crackTypes=(it.crackLines||[]).map(c=>{
    const len=Math.hypot(c.x2-c.x1,(c.y2-c.y1)/0.8);
    const edge=Math.max(Math.hypot(c.x1,c.y1/0.8),Math.hypot(c.x2,c.y2/0.8));
    if(len>0.95)return '大裂';
    if(edge>0.82&&rng()<0.65)return '夾皮綹';
    if(rng()<0.34)return '內綹';           // 皮上不顯，切開才知道
    return '小綹';
  });
  stone.traits={fogColor,sandType,sandTight,skinThickness,deshaSpots,crackTypes};
  return stone.traits;
}
export function ensureInterior(stone){
  if(!stone.interior){
    stone.interior=makeInterior(mulberry32((stone.shapeSeed||1)^0x9e3779b9),
      {cracks:stone.cracks||0,colorMult:stone.colorMult||1,water:stone.water||0.5});
  }
  const it=stone.interior;
  if(!it.band||typeof it.band!=='object')
    it.band={cx:0,cy:0,angle:0.6,width:0.28,strength:0.5};
  it.band.cx=num(it.band.cx,0,-1,1);it.band.cy=num(it.band.cy,0,-0.85,0.85);
  it.band.angle=num(it.band.angle,0.6,-7,7);
  it.band.width=num(it.band.width,0.28,0.05,0.6);
  it.band.strength=num(it.band.strength,0.5,0,1);
  if(!Array.isArray(it.crackLines))it.crackLines=[];
  it.crackLines=it.crackLines.filter(c=>c&&typeof c==='object').slice(0,8)
    .map(c=>({x1:num(c.x1,0,-1,1),y1:num(c.y1,0,-0.85,0.85),
      x2:num(c.x2,0,-1,1),y2:num(c.y2,0,-0.85,0.85)}));
  it.fog=num(it.fog,0.4,0,1);
  if(!Number.isFinite(it.cottonSeed))it.cottonSeed=((stone.shapeSeed||1)^0x3c6ef372)>>>0;
  ensureWindowTraits(stone);
  ensureStoneTraits(stone);
  ensureStoneForm(stone);          // V19：形狀/皮殼/紋理（seed 衍生，舊存檔自動補）
  ensureInteriorStructure(stone);  // V19：色帶/棉/裂/色根結構與 hints/traits 同源
  if(!Array.isArray(stone.windowStrokes))stone.windowStrokes=[];
  if(stone.windowArea==null)stone.windowArea=0;
  if(stone.windowMult==null)stone.windowMult=1;
  if(stone.windowPremium==null){stone.windowPremium=1;
    stone.windowPremium=windowEffect(stone).premium;}
  if(stone.cutMult==null)stone.cutMult=1;
  if(!stone.lotType)stone.lotType=stone.windowArea>0.08?'明料':stone.windowArea>0.008?'半明料':'蒙頭料';
  if(stone.aspect==null)stone.aspect=1.05;
  if(stone.prediction===undefined)stone.prediction=null;
  if(stone.treated==null)stone.treated=false;
  if(!stone.originFeature){const o=ORIGINS.find(x=>x.name===stone.origin);
    stone.originFeature=o?o.feature:'';}
  if(!stone.priceTier)stone.priceTier=(stone.price||0)<15000?'入門':(stone.price||0)<60000?'進階':(stone.price||0)<180000?'高級':'傳奇';
  return stone.interior;
}
// Translucency under a surface point (unit coords). Bright/colored near color band.
export function translucencyAt(stone,x,y){
  const {band}=ensureInterior(stone);
  const dx=x-band.cx,dy=y-band.cy;
  const dist=Math.abs(-Math.sin(band.angle)*dx+Math.cos(band.angle)*dy);
  const along=Math.cos(band.angle)*dx+Math.sin(band.angle)*dy;
  const bandFactor=Math.exp(-(dist*dist)/(band.width*band.width))
    *Math.exp(-(along*along)/1.44);
  const r2=x*x+y*y;
  const edge=clamp(1.08-r2*0.42,0.25,1);
  const fog=stone.interior.fog||0;
  // 色根淺（靠皮）表面更濃豔；色根深表面平淡、好料藏在裡面。
  const depth=stone.interior.colorDepth??0.5;
  const surface=1.17-depth*0.52;
  // 靠皮綠色斑：皮下薄綠，打燈與擦窗都亮，但不代表整體色質。
  const patch=stone.interior.skinPatch;
  let patchFactor=0;
  if(patch){
    const pd=Math.hypot(x-patch.cx,(y-patch.cy)/0.85);
    patchFactor=Math.exp(-(pd*pd)/(patch.radius*patch.radius))*patch.strength;
  }
  // V9：皮殼厚薄擋光、霧色影響騙光程度、脫沙處皮薄露出霧/玉肉更透。
  const traits=stone.traits||{};
  const fogType=FOG_TYPES.find(f=>f.name===traits.fogColor)||FOG_TYPES[0];
  let deshaFactor=0;
  for(const p of traits.deshaSpots||[]){
    const pd=Math.hypot(x-p.x,(y-p.y)/0.85);
    deshaFactor=Math.max(deshaFactor,Math.exp(-(pd*pd)/(p.r*p.r)));
  }
  const skinBlock=1-(traits.skinThickness??0.5)*0.2+deshaFactor*0.3;
  const raw=(stone.water*0.5+bandFactor*band.strength*0.72*surface
    +patchFactor*0.42+deshaFactor*0.16)*edge*skinBlock;
  const intensity=clamp(raw*(1-fog*0.5)*fogType.light+fog*0.16,0,1); // 霧層騙光：訊號衰減+假亮
  const warmShift=traits.fogColor==='黃霧'?-14:traits.fogColor==='紅霧'?-24:
    traits.fogColor==='黑霧'?-6:0;
  return {intensity:Math.round(intensity*1000)/1000,bandFactor:Math.round(bandFactor*1000)/1000,
    patchFactor:Math.round(patchFactor*1000)/1000,
    deshaFactor:Math.round(deshaFactor*1000)/1000,
    fogColor:traits.fogColor||'白霧',sandType:traits.sandType||'細砂',
    hue:patchFactor>bandFactor?142:clamp(stone.hue+warmShift*fog,0,360),
    sat:Math.round(clamp(stone.sat*(0.25+bandFactor*0.95)+patchFactor*58+deshaFactor*18,4,94))};
}
// ---- V9 打燈三法：同一位置、不同打法給不同資訊 ----
// 壓燈貼面看透射深度與裂影；遠射光暈大但霧層騙光、色顯豔（燈下不觀色）；
// 側光幾乎不透射，專看砂感翻沙與綹裂起伏。
export const FLASH_METHODS=[
 {id:'press',name:'壓燈',desc:'貼面壓燈：看透射深度、色根與裂影'},
 {id:'far',name:'遠射',desc:'遠距離照：光暈大，霧層易騙光、色顯豔'},
 {id:'side',name:'側光',desc:'斜側打光：看砂感翻沙與綹裂起伏'},
];
// round：在 3D 原石上打燈，裂影跟著皮上看得到的裂痕走；否則用平面圖的裂線。
export function flashReading(stone,x,y,method='press',round=false){
  const t=translucencyAt(stone,x,y);
  const traits=stone.traits||{},fog=stone.interior.fog||0;
  // 裂影：壓燈下近裂線處光被擋，呈暗影；側光下裂口起伏反光。
  let crackShadow=0;
  if(round){
    const p=skinFrame(x,y).s;
    for(const c of roundCracks(stone))for(const q of c.arc)
      crackShadow=Math.max(crackShadow,Math.exp(-((p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2)/0.03));
  }else for(const c of stone.interior.crackLines||[]){
    const vx=c.x2-c.x1,vy=c.y2-c.y1,L2=vx*vx+vy*vy||1e-6;
    const s=clamp(((x-c.x1)*vx+(y-c.y1)*vy)/L2,0,1);
    const d=Math.hypot(x-(c.x1+vx*s),y-(c.y1+vy*s));
    crackShadow=Math.max(crackShadow,Math.exp(-(d*d)/0.012));
  }
  if(method==='far'){
    // 遠射：訊號被霧假亮灌水、飽和度誇大——看起來比真實好。
    return {...t,method,
      intensity:Math.round(clamp(t.intensity*0.82+fog*0.24+0.08,0,1)*1000)/1000,
      sat:Math.round(clamp(t.sat*1.22+8,4,98)),
      radius:0.62,depth:Math.round(t.intensity*0.55*1000)/1000,
      crackShadow:Math.round(crackShadow*0.3*1000)/1000,
      relief:0,note:'遠射光暈大，霧層騙光、色顯豔——燈下不觀色，別只看這一照'};
  }
  if(method==='side'){
    const relief=clamp((traits.sandTight??0.5)*0.55+crackShadow*0.6
      +(traits.sandType==='粗砂'?0.18:traits.sandType==='脫沙'?0.1:0),0,1);
    return {...t,method,
      intensity:Math.round(clamp(t.intensity*0.32,0,1)*1000)/1000,
      sat:Math.round(clamp(t.sat*0.55,4,94)),
      radius:0.5,depth:0,
      crackShadow:Math.round(crackShadow*1000)/1000,
      relief:Math.round(relief*1000)/1000,
      note:`側光看皮：${traits.sandType||'細砂'}砂感${crackShadow>0.45?'，此處有綹裂起伏':'，起伏平緩'}`};
  }
  return {...t,method,radius:0.34,
    depth:Math.round(clamp(t.intensity*(1-fog*0.35),0,1)*1000)/1000,
    crackShadow:Math.round(crackShadow*1000)/1000,relief:0,
    note:crackShadow>0.5?'壓燈下此處有暗影，恐有裂擋光':
      t.intensity>0.62?'壓燈透射深，色與水頭都透得出來':
      t.intensity>0.38?'壓燈透射中等，多照幾個位置比':'壓燈透不進去，皮厚/霧厚或種嫩'};
}
// ---- V9 種水色工分級細化（種、水分開；色正濃陽勻；工看取料與拋光）----
export const ZHONG_GRADES=['磚頭料','粗豆種','豆種','糯種','細糯種','冰糯種','冰種','高冰種','玻璃種'];
export function qualityProfile(stone){
  ensureInterior(stone);
  if(stone.divine)return {zhong:stone.divineKind==='rainbow'?'玻璃種（七彩神石）':'玻璃種（天工神石）',zhongIdx:ZHONG_GRADES.length-1,
    fenShui:3,waterLabel:'三分水・通透起瑩',
    color:{zheng:100,nong:100,yang:100,yun:100,avg:100,note:stone.divineKind==='rainbow'?'色正濃陽勻，七彩同體，世間僅此':'色正濃陽勻，三色同體，世間僅此'},
    gong:100,fogColor:'白霧',sandType:'脫沙',crackTypes:[]};
  const band=stone.interior.band;
  // 種：晶體細膩度，以 speciesMult 為主、水頭與砂緊度微調出八級。
  const zhongScore=clamp(Math.log2(Math.max(0.12,stone.speciesMult)/0.12)/Math.log2(14/0.12),0,1);
  const zhongIdx=clamp(Math.round(zhongScore*(ZHONG_GRADES.length-1)
    +(stone.water-0.5)*0.7+((stone.traits.sandTight??0.5)-0.5)*0.4),0,ZHONG_GRADES.length-1);
  // 水：分水（一分水邊緣透、二分水半透、三分水通透）。
  const fenShui=Math.round(clamp(stone.water*3.4,0,3)*10)/10;
  const waterLabel=fenShui>=2.6?'三分水・通透':fenShui>=1.7?'二分水・半透':
    fenShui>=0.8?'一分水・邊緣透':'水頭短・不透';
  // 色正濃陽勻四維（0..100）：正=色相純、濃=飽和深度、陽=明亮鮮活、勻=分布均勻。
  const hueDist=Math.min(Math.abs(stone.hue-145),Math.abs(stone.hue-275));
  const zheng=Math.round(clamp(100-hueDist*0.9-(stone.color==='灰白'?38:0),4,100));
  const nong=Math.round(clamp(stone.sat*0.72+stone.colorMult*3.4,4,100));
  const yang=Math.round(clamp(28+stone.water*46+stone.sat*0.3-(stone.color==='灰白'?16:0),4,100));
  const yun=Math.round(clamp(band.width*150+(1-band.strength)*26
    -(stone.interior.skinPatch?14:0),4,100));
  const colorAvg=Math.round((zheng+nong+yang+yun)/4);
  const colorNote=colorAvg>=72?'色正濃陽勻，難得':colorAvg>=55?'色尚正，濃陽勻有短板':
    colorAvg>=40?'色偏/偏淡/不均，取料須避':'色弱，靠種水撐場';
  // 工：取料潛力與拋光光澤（未拋光以潛力計）。
  const gloss=stone.workshop&&stone.workshop.polish?stone.workshop.polish.gloss||0:0;
  const gong=Math.round(clamp(stone.carvePotential*72+gloss*28
    +(stone.carvedAs?10:0),0,100));
  return {zhong:ZHONG_GRADES[zhongIdx],zhongIdx,fenShui,waterLabel,
    color:{zheng,nong,yang,yun,avg:colorAvg,note:colorNote},gong,
    fogColor:stone.traits.fogColor,sandType:stone.traits.sandType,
    crackTypes:[...stone.traits.crackTypes]};
}
// 把兩個觸控取樣點之間補滿，擦窗的形狀與費用才不會隨手速改變。
export function strokePath(from,to,step=0.02){
  if(!from)return [{x:to.x,y:to.y}];
  const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/step)),pts=[];
  for(let i=1;i<=n;i++)pts.push({x:from.x+(to.x-from.x)*i/n,y:from.y+(to.y-from.y)*i/n});
  return pts;
}
// ---- 3D 皮殼上的擦窗：距離一律沿石頭表面算，貼圖接縫與兩極才不會變形或亂跳 ----
export const WINDOW_SPAN=2.2;                     // 磨頭 r → 在石頭上的角半徑
export function skinAngle(p,q){
  return Math.acos(clamp(dot3(skinFrame(p.x,p.y).s,skinFrame(q.x,q.y).s),-1,1));
}
export function skinPath(from,to,step=0.05){
  const gap=from?skinAngle(from,to):0;
  if(!from||gap>1)return [{x:to.x,y:to.y}];       // 跳太遠就當成新的一筆
  const a=skinFrame(from.x,from.y).s,b=skinFrame(to.x,to.y).s,n=Math.max(1,Math.ceil(gap/step)),pts=[];
  for(let i=1;i<n;i++){
    const [X,Y,Z]=unit3(mix3([1-i/n,a],[i/n,b]));
    pts.push({x:Math.atan2(Z,-X)/Math.PI,y:Math.asin(clamp(Y,-1,1))/(Math.PI/2)*0.85});}
  pts.push({x:to.x,y:to.y});return pts;
}
// 收費用的小格：在石頭各處大小相近
export const skinCell=p=>skinFrame(p.x,p.y).s.map(v=>Math.round(v/0.07)).join(':');
export const WINDOW_AREA_CAP=0.18;
export function windowFee(areaRatio,weightKg=1){
  const area=clamp(areaRatio,0,WINDOW_AREA_CAP);
  if(area<=0)return 0;
  return Math.ceil(area*30000*(0.8+Math.min(weightKg,10)*0.04)/50)*50;
}
// 窗口表現與溢價：窗口位置看起來越好（透綠、色濃、水頭亮），未切石
// 市場/轉賣價漲越多（最高約 +75%）；但表現只反映局部——靠皮綠、色根淺
// 的石頭窗口驚艷、切開普通，色根深的好料窗口反而平淡。
export const WINDOW_PREMIUM_MAX=1.75;
export const WINDOW_PRICE_CAPTURE=0.32; // 賣家定價只吃一半溢價（買家學乖）
export function windowGrade(look){
  return look>=0.76?'驚艷':look>=0.6?'不錯':look>=0.44?'普通':'差';
}
export function windowEffect(stone){
  ensureInterior(stone);
  const strokes=stone.windowStrokes||[];
  const area=clamp(stone.windowArea||0,0,WINDOW_AREA_CAP);
  if(!strokes.length||area<0.008)
    return {mult:1,premium:1,look:0,grade:null,seen:0,area};
  let seenSum=0,lookSum=0;
  for(const p of strokes){
    const t=translucencyAt(stone,p.x,p.y);
    seenSum+=t.intensity;
    // 表現＝透光水頭＋色濃（飽和度）＋靠皮綠的局部濃豔
    lookSum+=clamp(t.intensity*0.52+(t.sat/94)*0.34+t.patchFactor*0.3,0,1);
  }
  const seen=seenSum/strokes.length,look=lookSum/strokes.length;
  const confidence=clamp(area/0.07,0,1);
  // mult：切開後估價的明料效應（小幅）；premium：未切石的窗口溢價（大幅）。
  const mult=Math.round(clamp(1+(seen-0.46)*0.55*confidence,0.82,1.24)*1000)/1000;
  const premium=Math.round(clamp(1+(look-0.42)*1.35*confidence,0.82,WINDOW_PREMIUM_MAX)*1000)/1000;
  return {mult,premium,look:Math.round(look*1000)/1000,
    grade:windowGrade(look),seen:Math.round(seen*1000)/1000,area};
}
// 平面圖（工坊、2D 備援）沒有立體模型，把石頭當橢球：切在 offset（-1..1）時左側的體積比例。
// 3D 鑑定台會直接量模型的真實體積，放在 line.ratio。
export function splitRatio(offset){
  const o=clamp(offset,-1,1);
  return (2+3*o-o*o*o)/4;
}
// 2D 畫面用：切線固定在畫面上，玩家轉的是玉石。roll=玉石順時針轉的弧度，
// at=切線離中心的左右位置（以石頭較短的半徑為 1，不隨玉石轉動而移動），rx、ry=未轉動時的半寬與半高。
// 回傳石頭自身座標（y 向下）的切線；pos 是切線在目前輪廓中的左右位置（-1..1）。
export function rolledCutLine(roll,at,rx,ry){
  const pos=at*Math.min(rx,ry)/Math.hypot(rx*Math.cos(roll),ry*Math.sin(roll));
  const s=Math.sin(roll)/rx,c=Math.cos(roll)/ry;
  let angle=Math.atan2(c,s),offset=-pos;
  if(angle<0){angle+=Math.PI;offset=-offset;}
  if(angle>=Math.PI){angle-=Math.PI;offset=-offset;}
  return {angle,offset,pos};
}
// ---- 立體內部：石頭縮放成單位球（中心 0、表面 1），切面的花紋與計分都看這一份 ----
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mix3=(...parts)=>[0,1,2].map(i=>parts.reduce((s,[k,v])=>s+k*v[i],0));
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit3=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
// 皮殼 unit 座標 → 該點的方向 s，以及皮面上 x、y 增加的方向 tx、ty（與 3D 貼圖一致）
function skinFrame(x,y){
  const az=Math.PI*x,la=clamp(y/0.85,-1,1)*Math.PI/2;
  const ca=Math.cos(az),sa=Math.sin(az),cl=Math.cos(la),sl=Math.sin(la);
  return {s:[-ca*cl,sl,sa*cl],tx:[sa,0,ca],ty:[ca*sl,cl,-sa*sl],
    kx:Math.PI*cl,ky:Math.PI/2/0.85*0.8};
}
// 皮面上角度 a 的走向 dir，與皮面上垂直於它的方向 nor
function skinDir(f,a){
  const x=Math.cos(a)*f.kx,y=Math.sin(a)*f.ky,l=Math.hypot(x,y)||1;
  return {dir:mix3([x/l,f.tx],[y/l,f.ty]),nor:mix3([-y/l,f.tx],[x/l,f.ty])};
}
const CRACK_DEPTH={大裂:[0.98,1.2],小綹:[0.98,0.62],夾皮綹:[0.98,0.45],內綹:[0.72,0.45]};
const crackType=(stone,i)=>(stone.traits&&stone.traits.crackTypes[i])||'小綹';
// 3D 原石上的裂：皮面上的一段弧 arc（單位球座標），皮上痕跡、燈下暗影與裂面共用
function roundCracks(stone){
  return ensureInterior(stone).crackLines.map((c,i)=>{
    const f=skinFrame((c.x1+c.x2)/2,(c.y1+c.y2)/2);
    const {dir}=skinDir(f,Math.atan2(c.y2-c.y1,c.x2-c.x1));
    const half=clamp(Math.hypot(c.x2-c.x1,c.y2-c.y1),0.35,1.3)*0.55,arc=[];
    for(let k=0;k<=12;k++){const a=half*(k/6-1);arc.push(mix3([Math.cos(a),f.s],[Math.sin(a),dir]));}
    return {type:crackType(stone,i),arc};});
}
// 皮上看得見的裂（內綹不顯）。path＝3D 皮殼 unit 座標（x 已接好接縫，可能超出 ±1）；
// line＝平面圖上的裂線。
export function skinCracks(stone){
  const round=roundCracks(stone);
  return stone.interior.crackLines.map((line,i)=>{
    let last=null;
    const path=round[i].arc.map(([X,Y,Z])=>{
      let x=Math.atan2(Z,-X)/Math.PI;const y=Math.asin(clamp(Y,-1,1))/(Math.PI/2)*0.85;
      if(last!==null){while(x-last>1)x-=2;while(last-x>1)x+=2;}
      last=x;return {x,y};});
    return {type:round[i].type,line,path};}).filter(c=>c.type!=='內綹');
}
// round：在 3D 鑑定台轉著切（裂面由皮上的弧往中心延伸）；平面圖切的則沿平面圖的裂線往內。
export function interior3D(stone,round=false){
  const {band,crackLines,skinPatch}=ensureInterior(stone);
  const f=skinFrame(band.cx,band.cy),{dir,nor}=skinDir(f,band.angle);
  // 色根在皮下：由平面圖上色帶中心的位置，加上往內的深度決定
  const side=-Math.sin(band.angle)*band.cx+Math.cos(band.angle)*band.cy;
  const along=Math.cos(band.angle)*band.cx+Math.sin(band.angle)*band.cy;
  const depth=0.3,core=mix3([side,nor],[along,dir],[depth,f.s]);
  // 色層：包含皮上的色帶走向，並由皮面斜斜穿過色根
  const tilt=Math.atan2(side,1-depth);
  const normal=mix3([Math.cos(tilt),nor],[Math.sin(tilt),f.s]);
  const cracks=round?roundCracks(stone).map(({type,arc})=>{
    const [from,deep]=CRACK_DEPTH[type]||CRACK_DEPTH.小綹,low=Math.max(0.08,from-deep*0.75);
    const at=(p,k)=>p.map(v=>v*k);
    return {type,poly:[at(arc[0],low),...arc.map(p=>at(p,from)),at(arc[12],low)]};
  }):crackLines.map((c,i)=>{
    const type=crackType(stone,i);
    const [from,deep]=CRACK_DEPTH[type]||CRACK_DEPTH.小綹;
    const ends=[[c.x1,c.y1],[c.x2,c.y2]].map(([x,y])=>{
      const r=Math.hypot(x,y),k=r>0.95?0.95/r:1,h=Math.sqrt(1-(r*k)**2);
      return {x:x*k,y:y*k,top:h*from,low:Math.max(-h,h*from-deep)};});
    const at=(e,z)=>mix3([e.x,f.tx],[e.y,f.ty],[z,f.s]),[a,b]=ends;
    return {type,poly:[at(a,a.top),at(a,a.low),at(b,b.low),at(b,b.top)]};
  });
  return {frame:f,core,normal,dist:dot3(normal,core),width:band.width,strength:band.strength,
    wave:(stone.shapeSeed||1)%1000/50,cracks,
    patch:skinPatch?{at:skinFrame(skinPatch.cx,skinPatch.cy).s.map(v=>v*0.95),
      radius:skinPatch.radius,strength:skinPatch.strength}:null};
}
// 某一點的色：band 色帶濃淡、patch 靠皮綠，都是 0..1
export function colorAt(m,p){
  const w=m.wave,bend=0.022*(Math.sin(5.1*p[0]+w)+Math.sin(4.3*p[1]+2*w)+Math.sin(6.7*p[2]+3*w));
  const off=(dot3(m.normal,p)-m.dist+bend)/m.width,c=m.core;
  const far=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;
  const band=Math.exp(-off*off)*(0.4+0.6*Math.exp(-far/0.9));
  if(!m.patch)return {band,patch:0};
  const q=m.patch,d=(p[0]-q.at[0])**2+(p[1]-q.at[1])**2+(p[2]-q.at[2])**2;
  return {band,patch:q.strength*Math.exp(-d/(q.radius*q.radius))};
}
// 切割面 n·p=d（單位球座標）。3D 鑑定台直接給 line.plane；平面圖切的線由角度與位置換算。
export function hasPlane(line){
  const p=line&&line.plane;
  return Boolean(p&&Array.isArray(p.n)&&p.n.length===3&&p.n.every(Number.isFinite)&&Number.isFinite(p.d)
    &&Math.hypot(...p.n)>0.5);
}
export function cutPlane(stone,line,model=interior3D(stone)){
  const p=line&&line.plane;
  if(hasPlane(line))
    return {n:unit3(p.n),d:clamp(p.d,-0.97,0.97)};
  const offset=clamp(num(line&&line.offset,0,-1,1),-0.95,0.95);
  const n=skinDir(model.frame,num(line&&line.angle,Math.PI/2,-7,7)).nor;
  // 平面圖上較大的那一半在左邊，切開後也放左邊
  return line&&line.pos*offset<0?{n:n.map(v=>-v),d:-offset}:{n,d:offset};
}
// 線段落在玉肉內的長度。石頭表面凹凸不平，半徑 0.78 以內才保證在皮殼底下、看得到。
function insideLength(a,b){
  const v=mix3([1,b],[-1,a]),A=dot3(v,v),B=dot3(a,v),D=B*B-A*(dot3(a,a)-0.78**2);
  if(A===0||D<=0)return 0;
  const s=Math.sqrt(D),from=Math.max(0,(-B-s)/A),to=Math.min(1,(-B+s)/A);
  return Math.max(0,to-from)*Math.sqrt(A);
}
// 裂面與切割面的交線：切面上真正看得到的裂紋
export function faceCracks(model,{n,d}){
  const out=[];
  for(const {type,poly} of model.cracks){
    const hit=[];
    poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],u=dot3(n,a)-d,v=dot3(n,b)-d;
      if((u<0)!==(v<0))hit.push(mix3([v/(v-u),a],[-u/(v-u),b]));});
    if(hit.length>=2&&insideLength(hit[0],hit[1])>0.12)out.push({type,a:hit[0],b:hit[1]});
  }
  return out;
}
// 整片切面的平均色帶濃淡（0..1）
export function faceColor(model,{n,d}){
  const u=unit3(cross3(n,Math.abs(n[1])<0.9?[0,1,0]:[1,0,0])),v=cross3(n,u);
  const R=Math.sqrt(1-d*d);let sum=0;const N=240;
  for(let i=0;i<N;i++){const r=R*Math.sqrt((i+0.5)/N),a=i*2.399963;
    sum+=colorAt(model,mix3([d,n],[r*Math.cos(a),u],[r*Math.sin(a),v])).band;}
  return sum/N;
}
const FULL_FACE=0.5;                              // 平均濃淡達到這個值就算滿色
// Score a player-chosen cut line {angle(rad, direction), offset(normal dist)}.
// benchLevel: 工作台等級，固定越穩，穿裂損失越小。
export function scoreCutLine(stone,line,benchLevel=0){
  const {crackLines}=ensureInterior(stone),model=interior3D(stone,hasPlane(line)),plane=cutPlane(stone,line,model);
  const offset=clamp(line.offset||0,-0.95,0.95);
  const bandScore=clamp(faceColor(model,plane)/FULL_FACE,0,1);
  const crackTypesHit=faceCracks(model,plane).map(c=>c.type),crackHits=crackTypesHit.length;
  const pos=clamp(line.pos??offset,-0.95,0.95);  // 畫面上看到的位置，決定會不會切得太薄
  const ratio=Number.isFinite(line.ratio)?clamp(line.ratio,0,1):splitRatio(pos);
  const balance=1-Math.abs(ratio-0.5)*2; // 1 = even split
  const edgePenalty=Math.abs(pos)>0.72?(Math.abs(pos)-0.72)*0.55:0;
  const mult=Math.round(clamp(0.8+bandScore*0.3+balance*0.1-crackHits*0.12*(1-clamp(benchLevel,0,3)*0.2)-edgePenalty,0.55,1.22)*1000)/1000;
  const notes=[];
  if(bandScore>0.62)notes.push('切面正中色帶，色根完整展現，取料價值提升');
  else if(bandScore<0.25)notes.push('切線偏離色帶，切面顏色平淡，色根藏在料內未展現');
  if(crackHits>0)notes.push(`切線穿過 ${crackHits} 處${[...new Set(crackTypesHit)].join('、')}，玉肉沿裂受損，可用料減少`);
  else if(crackLines.length)notes.push('下刀避開了裂紋，玉肉完整');
  if(Math.abs(pos)>0.72)notes.push('切得太偏，一側料太薄難以取貨');
  if(balance>0.8)notes.push('兩半比例均衡，後續取料彈性大');
  return {mult,bandScore:Math.round(bandScore*1000)/1000,crackHits,crackTypesHit,
    ratio:Math.round(ratio*1000)/1000,notes};
}

// ---- V19 原石差異化：形狀/皮殼/紋理參數 ----
// 全部由 shapeSeed（+既有 skin/traits/hints/interior）確定性衍生，不消耗生成 rng：
// 同 seed 同石、價格與品質判定與 V18 完全相同、舊存檔補齊後永遠一致。
// render3d/app 直接取用這些參數，勿在渲染層另抽隨機，加工前後才是同一顆石。
const r3=v=>Math.round(v*1000)/1000;
// 皮殼類型參數表：roughness 粗糙度、grain 顆粒大小、grainDensity 顆粒密度、
// hue/sat/lightness 皮色、tintHue/tintSat 色彩傾向（翻沙/霧下透出的色）、
// wax 蠟感、speckle 斑點密度、thicknessBias 皮厚傾向（皆 0..1，色相除外）。
export const SKIN_PROFILES={
 '黑烏沙皮':{roughness:0.97,grain:0.8,grainDensity:0.9,hue:35,sat:12,lightness:12,tintHue:140,tintSat:30,wax:0.1,speckle:0.7,thicknessBias:0.22},
 '蠟皮':{roughness:0.62,grain:0.25,grainDensity:0.5,hue:42,sat:22,lightness:20,tintHue:130,tintSat:35,wax:0.9,speckle:0.2,thicknessBias:0.3},
 '紅沙皮':{roughness:0.95,grain:0.85,grainDensity:0.85,hue:14,sat:30,lightness:24,tintHue:25,tintSat:40,wax:0.05,speckle:0.65,thicknessBias:0.55},
 '水翻沙皮':{roughness:0.9,grain:0.7,grainDensity:0.8,hue:26,sat:22,lightness:28,tintHue:90,tintSat:25,wax:0.15,speckle:0.55,thicknessBias:0.5},
 '黃白皮':{roughness:0.94,grain:0.6,grainDensity:0.75,hue:44,sat:24,lightness:42,tintHue:110,tintSat:28,wax:0.1,speckle:0.45,thicknessBias:0.5},
 '白鹽沙皮':{roughness:0.93,grain:0.35,grainDensity:0.95,hue:48,sat:14,lightness:46,tintHue:145,tintSat:30,wax:0.12,speckle:0.6,thicknessBias:0.42},
 '黃梨皮':{roughness:0.95,grain:0.65,grainDensity:0.8,hue:40,sat:34,lightness:33,tintHue:100,tintSat:32,wax:0.08,speckle:0.5,thicknessBias:0.55},
 '黃沙皮':{roughness:0.96,grain:0.75,grainDensity:0.85,hue:38,sat:30,lightness:31,tintHue:95,tintSat:30,wax:0.06,speckle:0.6,thicknessBias:0.55},
 '灰綠皮':{roughness:0.95,grain:0.55,grainDensity:0.7,hue:95,sat:10,lightness:27,tintHue:135,tintSat:26,wax:0.1,speckle:0.4,thicknessBias:0.78},
};
export const SKIN_NAMES=Object.keys(SKIN_PROFILES);
export function skinProfile(skin){
  return SKIN_PROFILES[skin]||{roughness:0.92,grain:0.6,grainDensity:0.75,hue:42,sat:24,
    lightness:34,tintHue:120,tintSat:28,wax:0.1,speckle:0.5,thicknessBias:0.55};
}
function dirFrom(rng){const a=rng()*Math.PI*2,z=rng()*2-1,s=Math.sqrt(Math.max(0,1-z*z));
  return [r3(Math.cos(a)*s),r3(z),r3(Math.sin(a)*s)];}
// 形狀+紋理生成參數。由 seed 衍生：竄改存檔（新物件）改不了石頭長相；
// WeakMap 快取避免 translucencyAt 等熱路徑每次重衍生，輸入欄位變了才重算。
const formCache=new WeakMap(),structureCache=new WeakMap();
export function ensureStoneForm(stone){
  const traits=stone.traits||{};
  const key=[stone.shapeSeed,stone.skin,stone.aspect,stone.divine?1:0,
    traits.sandTight,traits.skinThickness].join('|');
  if(stone.form&&formCache.get(stone)===key)return stone.form;
  formCache.set(stone,key);
  const rng=mulberry32(((stone.shapeSeed||1)^0x19f0a11)>>>0);
  const prof=skinProfile(stone.skin);
  const aspect=num(stone.aspect,1.05,0.6,1.8),divine=!!stone.divine;
  const lumpiness=divine?0.03:r3(0.04+rng()*0.18);
  const dents=[];const nDents=divine?0:2+Math.floor(rng()*3);
  for(let i=0;i<nDents;i++)dents.push({dir:dirFrom(rng),
    depth:r3(0.02+rng()*0.09),radius:r3(0.18+rng()*0.3)});
  stone.form={
    seed:stone.shapeSeed||1,aspect:r3(aspect),
    axis:[r3(clamp(aspect*(0.92+rng()*0.16),0.6,1.7)),
      r3(clamp((1/Math.sqrt(aspect))*(0.9+rng()*0.2),0.55,1.3)),
      r3(clamp(0.72+rng()*0.4,0.6,1.15))],
    lumpiness,angularity:divine?0.05:r3(rng()*0.55),
    flatness:r3(rng()*0.4),roundness:r3(clamp(1-lumpiness*2.2-rng()*0.25,0.15,1)),
    bulge:{dir:dirFrom(rng),amount:divine?0.02:r3(0.02+rng()*0.11)},
    dents,ridge:{angle:r3(rng()*Math.PI),strength:r3(rng()*0.6)},
    shapeLabel:aspect>1.22?'修長':aspect<0.92?'圓潤':lumpiness>0.16?'凹凸多變':'勻稱',
    texture:{seed:((stone.shapeSeed||1)^0x77cd)>>>0, // 與既有皮殼貼圖 seed 對齊
      grainScale:r3(prof.grain*(0.7+rng()*0.7)),
      grainDensity:r3(clamp(prof.grainDensity*(0.75+rng()*0.5),0,1)),
      speckleDensity:r3(clamp(prof.speckle*(0.6+rng()*0.8),0,1)),
      patchiness:r3(0.15+rng()*0.65),veinDensity:r3(rng()*0.5),
      bumpStrength:r3(clamp(prof.roughness*(0.75+rng()*0.45),0,1))},
    skin:{name:stone.skin||'',
      roughness:r3(clamp(prof.roughness-(traits.sandTight??0.5)*0.07+(rng()-0.5)*0.04,0.35,1)),
      grain:r3(clamp(prof.grain*(0.8+rng()*0.45),0,1)),
      grainDensity:r3(clamp(prof.grainDensity*(0.8+rng()*0.4),0,1)),
      hue:r3(prof.hue+(rng()-0.5)*10),sat:r3(clamp(prof.sat+(rng()-0.5)*8,0,100)),
      lightness:r3(clamp(prof.lightness+(rng()-0.5)*8,2,80)),
      tintHue:prof.tintHue,tintSat:prof.tintSat,waxiness:prof.wax,
      thickness:num(traits.skinThickness,prof.thicknessBias,0.05,1)},
  };
  return stone.form;
}
export function stoneFormParams(stone){ensureInterior(stone);return stone.form;}
// ---- V19 內部結構：色帶/色根/棉/裂/黑點與 hints、traits 同源衍生 ----
// 主色帶就是 interior.band 本人（不另抽），棉團數∝cotton、裂面∝crackLines+traits.crackTypes、
// 松花斑沿色帶走向∝hints.songHua、蟒帶走向=色帶角、癬斑∝hints.xian。
export function ensureInteriorStructure(stone){
  const it=stone.interior;if(!it||!it.band)return null;
  const band=it.band,h=stone.hints||{},traits=stone.traits||{};
  const sp=it.skinPatch,cl=it.crackLines||[];
  const key=[stone.shapeSeed,it.cottonSeed,band.cx,band.cy,band.angle,band.width,
    band.strength,it.colorDepth,sp?sp.cx+','+sp.cy+','+sp.radius+','+sp.strength:'',it.fog,
    stone.cotton,stone.blackSpots,stone.cracks,stone.hue,stone.sat,stone.colorMult,
    stone.divine?1:0,h.songHua,h.mangDai,h.xian,traits.fogColor,
    (traits.crackTypes||[]).join(','),cl.length,
    cl.length?cl[0].x1+','+cl[cl.length-1].x2:''].join('|');
  if(it.structure&&structureCache.get(stone)===key)return it.structure;
  structureCache.set(stone,key);
  const rng=mulberry32((((stone.shapeSeed||1)^0x19b3c7)^(it.cottonSeed||0))>>>0);
  const along=[Math.cos(band.angle),Math.sin(band.angle)];
  const perp=[-Math.sin(band.angle),Math.cos(band.angle)];
  const disc=(cx,cy)=>{const r=Math.hypot(cx,cy/0.85),k=r>0.82?0.82/r:1;
    return {cx:r3(cx*k),cy:r3(cy*k)};};
  const bands=[{cx:band.cx,cy:band.cy,angle:band.angle,width:band.width,
    strength:band.strength,hueShift:0,main:true}];
  const nSat=stone.divine?2:1+Math.floor(rng()*3);
  for(let i=0;i<nSat;i++){const off=(rng()-0.5)*0.85;
    bands.push({...disc(band.cx+perp[0]*off,band.cy+perp[1]*off*0.85),
      angle:r3(band.angle+(rng()-0.5)*0.35),width:r3(band.width*(0.35+rng()*0.5)),
      strength:r3(band.strength*(0.25+rng()*0.45)),hueShift:Math.round((rng()-0.5)*36),
      main:false});}
  const cluster=(density)=>{const a=rng()*Math.PI*2,r0=Math.sqrt(rng())*0.68;
    return {cx:r3(Math.cos(a)*r0),cy:r3(Math.sin(a)*r0*0.85),
      cz:r3((rng()-0.5)*0.85),radius:r3(0.08+rng()*0.15),density:r3(density)};};
  const cottonClusters=[];
  const nCotton=stone.divine?0:Math.round(clamp(stone.cotton||0,0,1)*6);
  for(let i=0;i<nCotton;i++)cottonClusters.push(cluster(clamp((stone.cotton||0)*(0.5+rng()*0.8),0,1)));
  const blackSpotClusters=[];
  for(let i=0;i<(stone.divine?0:clamp(Math.floor(stone.blackSpots||0),0,10));i++)
    blackSpotClusters.push(cluster(0.45+rng()*0.5));
  const crackPlanes=(it.crackLines||[]).map((c,i)=>{
    const type=(traits.crackTypes&&traits.crackTypes[i])||'小綹';
    return {type,visible:type!=='內綹',
      length:r3(Math.hypot(c.x2-c.x1,(c.y2-c.y1)/0.85)),
      depth:(CRACK_DEPTH[type]||CRACK_DEPTH.小綹)[1],
      mid:{x:r3((c.x1+c.x2)/2),y:r3((c.y1+c.y2)/2)}};});
  const songHua=[];const nSong=Math.round(clamp(h.songHua??0.3,0,1)*14);
  for(let i=0;i<nSong;i++){const t=(rng()-0.5)*1.35,off=(rng()-0.5)*band.width*2.4;
    songHua.push({...disc(band.cx+along[0]*t+perp[0]*off,
      band.cy+(along[1]*t+perp[1]*off)*0.85),r:r3(0.03+rng()*0.07),
      strength:r3(clamp((h.songHua??0.3)*(0.5+rng()*0.8),0,1))});}
  const xian=[];const nXian=Math.round(clamp(h.xian??0.3,0,1)*6);
  for(let i=0;i<nXian;i++){const base=blackSpotClusters[i%Math.max(1,blackSpotClusters.length)];
    xian.push(base?{cx:r3(clamp(base.cx+(rng()-0.5)*0.3,-0.9,0.9)),
        cy:r3(clamp(base.cy+(rng()-0.5)*0.25,-0.8,0.8)),r:r3(0.04+rng()*0.09)}
      :{...disc((rng()-0.5)*1.3,(rng()-0.5)*1.1),r:r3(0.04+rng()*0.09)});}
  const fogType=FOG_TYPES.find(f=>f.name===traits.fogColor)||FOG_TYPES[0];
  it.structure={
    bands,
    colorRoot:{cx:band.cx,cy:band.cy,angle:band.angle,width:band.width,
      strength:band.strength,depth:it.colorDepth??0.5,
      reach:r3(clamp(0.35+(it.colorDepth??0.5)*0.65,0,1)),
      hue:stone.hue,sat:stone.sat,skinPatch:it.skinPatch||null},
    cottonClusters,blackSpotClusters,crackPlanes,
    fogLayer:{color:traits.fogColor||'白霧',thickness:it.fog??0.4,light:fogType.light},
    surfaceMarks:{songHua,
      mangDai:{cx:band.cx,cy:band.cy,angle:band.angle,
        prominence:r3(clamp(h.mangDai??0.3,0,1))},
      xian},
    consistency:{
      cotton:r3(1-Math.abs(nCotton/6-clamp(stone.cotton||0,0,1))),
      cracks:crackPlanes.length===(stone.cracks??crackPlanes.length)?1:
        r3(clamp(1-Math.abs(crackPlanes.length-(stone.cracks||0))/4,0,1)),
      colorRoot:r3(clamp(1-Math.abs(band.strength-clamp(0.25+(stone.colorMult||1)/9*0.75,0.2,1)),0,1)),
      hints:r3(clamp(1-(Math.abs(nSong/14-clamp(h.songHua??0.3,0,1))
        +Math.abs(nXian/6-clamp(h.xian??0.3,0,1)))/2,0,1))},
  };
  return it.structure;
}
export function interiorStructure(stone){ensureInterior(stone);return stone.interior.structure;}
// ---- V19 切面分布：依切割位置（{angle,offset} 或 3D {plane}）算切面呈現 ----
// 與 scoreCutLine/faceColor 同一 interior3D 模型：切前預覽、切後報告、3D 塗色同源，
// identity 帶 id+shapeSeed，加工前後同一顆石。cells 為切面局部座標（u,v∈-1..1）粗格。
export function cutFaceDistribution(stone,line){
  line=line||{angle:Math.PI/2,offset:0};
  const structure=interiorStructure(stone);
  const model=interior3D(stone,hasPlane(line)),plane=cutPlane(stone,line,model);
  const {n,d}=plane,R=Math.sqrt(Math.max(0,1-d*d));
  const u=unit3(cross3(n,Math.abs(n[1])<0.9?[0,1,0]:[1,0,0])),v=cross3(n,u);
  const at=(gu,gv)=>mix3([d,n],[R*gu,u],[R*gv,v]);
  let bandSum=0,patchSum=0,coverage=0,maxBand=0;const N=240;
  for(let i=0;i<N;i++){const r=Math.sqrt((i+0.5)/N),a=i*2.399963;
    const c=colorAt(model,at(r*Math.cos(a),r*Math.sin(a)));
    bandSum+=c.band;patchSum+=c.patch;if(c.band>0.35)coverage++;
    if(c.band>maxBand)maxBand=c.band;}
  const meanBand=bandSum/N,patchMean=patchSum/N;
  const f=model.frame;
  const exposureOf=clusters=>{let sum=0,hit=0;
    for(const c of clusters){const p=mix3([c.cx,f.tx],[c.cy,f.ty],[c.cz||0,f.s]);
      const dist=Math.abs(dot3(n,p)-d),w=clamp(1-dist/(c.radius+0.05),0,1)*c.density;
      if(w>0.05)hit++;sum+=w;}
    return {exposure:r3(clamp(sum/(1+sum),0,1)),hit};};
  const cotton=exposureOf(structure.cottonClusters);
  const impurities=exposureOf(structure.blackSpotClusters);
  const hits=faceCracks(model,plane);
  const crackLen=hits.reduce((s,c)=>s+Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1],c.b[2]-c.a[2]),0);
  const crackExposure=r3(clamp(crackLen/1.6,0,1));
  const rootDistance=Math.abs(dot3(n,model.core)-d);
  const cells=[];
  for(let gy=-4;gy<=4;gy++)for(let gx=-4;gx<=4;gx++){
    const gu=gx/4,gv=gy/4;if(gu*gu+gv*gv>1)continue;
    const p=at(gu,gv),c=colorAt(model,p);let cot=0;
    for(const cl of structure.cottonClusters){
      const q=mix3([cl.cx,f.tx],[cl.cy,f.ty],[cl.cz||0,f.s]);
      const dd=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;
      cot+=cl.density*Math.exp(-dd/(cl.radius*cl.radius));}
    cells.push({u:gu,v:gv,band:r3(clamp(c.band,0,1)),patch:r3(clamp(c.patch,0,1)),
      cotton:r3(clamp(cot,0,1))});}
  const offset=clamp(line.offset||0,-0.95,0.95);
  const pos=clamp(line.pos??offset,-0.95,0.95);
  return {identity:{id:stone.id,shapeSeed:stone.shapeSeed},
    plane:{n:n.map(r3),d:r3(d)},offset:r3(d),
    angle:Number.isFinite(line.angle)?r3(line.angle):null,
    ratio:r3(Number.isFinite(line.ratio)?clamp(line.ratio,0,1):splitRatio(pos)),
    radius:r3(R),
    color:{meanBand:r3(meanBand),coverage:r3(coverage/N),maxBand:r3(maxBand),
      hue:stone.hue,sat:Math.round(clamp(stone.sat*(0.35+0.75*meanBand)+patchMean*40,4,98)),
      patchMean:r3(patchMean),rootDistance:r3(rootDistance),
      rootExposed:r3(Math.exp(-(rootDistance*rootDistance)/(model.width*model.width)))},
    transparency:{water:stone.water,
      mean:r3(clamp(stone.water*(0.6+0.4*meanBand)-cotton.exposure*0.22
        -crackExposure*0.08+patchMean*0.05,0,1))},
    cotton:{exposure:cotton.exposure,clustersHit:cotton.hit,
      clusterCount:structure.cottonClusters.length},
    cracks:{hits:hits.length,types:hits.map(c=>c.type),
      exposure:crackExposure,totalLength:r3(crackLen)},
    impurities:{exposure:impurities.exposure,count:stone.blackSpots||0},
    cells};
}
// ---- V19 工坊設備狀態機：待機 idle / 操作中 operating / 完成 done ----
// 抽象模擬，不扣款不改石：實際切割/拋光仍走 applyCut/applyPolish，成功時同步標記 done。
export const EQUIPMENT_STATES=['idle','operating','done'];
export const EQUIPMENT_STATE_LABELS={idle:'待機',operating:'操作中',done:'完成'};
export const EQUIPMENT_JOBS={observe:'observe',fix:'bench',cut:'cutter',
  polish:'polisher',appraise:'appraiser'};
const EQUIP_IDS=['bench','observe','cutter','polisher','appraiser'];
export function freshEquipmentState(){
  const out={};for(const id of EQUIP_IDS)
    out[id]={status:'idle',job:null,progress:0,stoneId:null,day:null};
  return out;
}
export function ensureEquipmentState(state){
  if(!state.workshop||typeof state.workshop!=='object')state.workshop=freshWorkshop();
  const w=state.workshop;
  if(!w.machines||typeof w.machines!=='object'||Array.isArray(w.machines))
    w.machines=freshEquipmentState();
  for(const id of EQUIP_IDS){const m=w.machines[id];
    if(!m||typeof m!=='object'||Array.isArray(m)){w.machines[id]=freshEquipmentState()[id];continue;}
    if(!EQUIPMENT_STATES.includes(m.status))m.status='idle';
    if(m.status==='idle'){m.job=null;m.progress=0;}
    else{m.progress=num(m.progress,m.status==='done'?1:0,0,1);
      if(m.status==='done')m.progress=1;}
    if(typeof m.job!=='string')m.job=null;
    if(typeof m.stoneId!=='string')m.stoneId=null;
    m.day=Number.isFinite(m.day)?Math.floor(m.day):null;}
  for(const k of Object.keys(w.machines))if(!EQUIP_IDS.includes(k))delete w.machines[k];
  return w.machines;
}
export function equipmentSnapshot(state){
  const machines=ensureEquipmentState(state);
  return EQUIP_IDS.map(id=>({id,status:machines[id].status,
    label:EQUIPMENT_STATE_LABELS[machines[id].status],
    job:machines[id].job,progress:machines[id].progress,
    stoneId:machines[id].stoneId,
    level:state.workshop.equipment?state.workshop.equipment[id]||0:0}));
}
export function startEquipmentJob(state,job,stone=null){
  const equipId=EQUIPMENT_JOBS[job];
  if(!equipId)return {ok:false,reason:'未知加工工作'};
  const m=ensureEquipmentState(state)[equipId];
  if(m.status==='operating')return {ok:false,reason:'設備操作中，須等完成',equipId,status:m.status};
  Object.assign(m,{status:'operating',job,progress:0,
    stoneId:stone&&typeof stone.id==='string'?stone.id:null,
    day:Number.isFinite(state.day)?state.day:null});
  return {ok:true,equipId,status:m.status,progress:0};
}
export function advanceEquipmentJob(state,equipId,amount=0.34){
  const m=ensureEquipmentState(state)[equipId];
  if(!m)return {ok:false,reason:'未知設備'};
  if(m.status!=='operating')return {ok:false,reason:'設備未在操作中',status:m.status};
  m.progress=r3(clamp(m.progress+num(amount,0.34,0,1),0,1));
  if(m.progress>=1)m.status='done';
  return {ok:true,equipId,status:m.status,progress:m.progress};
}
export function finishEquipmentJob(state,equipId){
  const m=ensureEquipmentState(state)[equipId];
  if(!m)return {ok:false,reason:'未知設備'};
  if(m.status!=='operating')return {ok:false,reason:'設備未在操作中',status:m.status};
  m.progress=1;m.status='done';
  return {ok:true,equipId,status:m.status,progress:1};
}
export function resetEquipment(state,equipId){
  const m=ensureEquipmentState(state)[equipId];
  if(!m)return {ok:false,reason:'未知設備'};
  if(m.status==='operating')return {ok:false,reason:'設備操作中，不能重置',status:m.status};
  Object.assign(m,{status:'idle',job:null,progress:0,stoneId:null,day:null});
  return {ok:true,equipId,status:'idle'};
}
export function markEquipmentDone(state,job,stone=null){
  const equipId=EQUIPMENT_JOBS[job];if(!equipId)return {ok:false,reason:'未知加工工作'};
  const m=ensureEquipmentState(state)[equipId];
  Object.assign(m,{status:'done',job,progress:1,
    stoneId:stone&&typeof stone.id==='string'?stone.id:m.stoneId,
    day:Number.isFinite(state.day)?state.day:m.day});
  return {ok:true,equipId,status:'done'};
}
// 工坊階段對應的設備工作（UI 提示/動畫銜接用）。
export function workshopJobForStage(stage){
  return {prepare:null,observe:'observe',fixed:'cut','cut-done':'polish',
    polished:'appraise',appraised:null}[stage]??null;
}
// 依石頭目前階段同步設備完成標記；操作中且屬於別顆石的設備不覆寫。
export function syncEquipmentWithWorkshop(state,stone){
  const machines=ensureEquipmentState(state);
  const stage=ensureWorkshopStone(stone).stage;
  const order=['prepare','observe','fixed','cut-done','polished','appraised'];
  const idx=Math.max(0,order.indexOf(stage));
  const doneAt={observe:1,fix:2,cut:3,polish:4,appraise:5};
  for(const [job,at] of Object.entries(doneAt)){
    const m=machines[EQUIPMENT_JOBS[job]];
    if(idx>=at&&!(m.status==='operating'&&m.stoneId&&m.stoneId!==stone.id))
      Object.assign(m,{status:'done',job,progress:1,stoneId:stone.id});
  }
  return equipmentSnapshot(state);
}

export function appraise(stone,marketMult=1){
  if(stone.divine)return {total:Infinity,priceless:true,
    breakdown:[{label:(stone.name||'神石')+'・無價（不可出售）',value:Infinity}]};
  const speciesVal=2600*Math.pow(stone.weightKg,0.82)*stone.speciesMult;
  // 逐項累加並以累計值取整，明細加總必定等於總價。
  const breakdown=[];let run=0;
  const add=(label,delta,always=false)=>{const before=Math.round(run);run+=delta;
    const value=Math.round(run)-before;if(value!==0||always)breakdown.push({label,value});};
  const scale=(label,mult)=>add(label,run*((mult||1)-1));
  const qp=qualityProfile(stone);
  add(`種（${qp.zhong}・${stone.weightKg} kg）`,speciesVal,true);
  add(`水（${qp.waterLabel}）`,speciesVal*stone.water*0.9,true);
  add(`色（${stone.color}・正${qp.color.zheng}濃${qp.color.nong}陽${qp.color.yang}勻${qp.color.yun}）`,
    speciesVal*(stone.colorMult-1)*0.55,true);
  add(`工（取料潛力 ${qp.gong}/100）`,speciesVal*stone.carvePotential*0.35,true);
  add('瑕疵扣減（棉/裂/黑點）',-speciesVal*(stone.cracks*0.13+stone.cotton*0.22+stone.blackSpots*0.05),true);
  scale(`場口（${stone.origin}）`,stone.originMult);
  scale('擦窗明料效應',stone.windowMult);
  scale('下刀位置效應',stone.cutMult);
  scale('拋光光澤',stone.polishMult);
  if(run<150)add('殘料保底',150-run);
  scale(`雕刻成品（${stone.carvedAs||''}）`,stone.carveMult);
  if(stone.treated)scale('B貨折扣',0.3);
  scale('市場行情',marketMult);
  return {total:Math.round(run),breakdown};
}

// Inspection signals: noisy readings of hidden traits.

export function tapReading(stone,rng){
  // More cracks -> duller, lower pitch.
  const pitch=Math.round(2100-stone.cracks*330+(rng()-0.5)*260);
  const label=stone.cracks===0?'清脆如磬':stone.cracks<=1?'尚算清脆':stone.cracks<=2?'略帶悶聲':'沉悶，恐有大裂';
  return {pitch:clamp(pitch,500,2600),label};
}
export function magnifierReading(stone,rng){
  const grain=stone.speciesMult>=6?'晶體細膩，幾乎看不見顆粒':stone.speciesMult>=2.5?'顆粒較細，結構尚勻':'顆粒粗大，豆性明顯';
  const lines=[];
  if(stone.hints.songHua>0.55)lines.push('松花濃豔，色根可能深入');
  if(stone.hints.mangDai>0.6)lines.push('蟒帶隆起緊實，底下或有色');
  if(stone.hints.xian>0.6)lines.push('癬斑明顯，須防黑點與吃色');
  if(stone.hints.skinTight>0.6)lines.push('皮殼緊湊翻沙均勻，種老');
  if(!lines.length)lines.push('皮殼表現平平，無明顯亮點');
  return {grain,lines};
}


export const BUYERS=[
 {name:'老周（玉商）',style:'出價穩健，看種水',bias:0.84,negotiate:0.5,line:'種水到了，價錢好談。'},
 {name:'林小姐（設計師）',style:'愛鮮豔色與春帶彩',bias:0.90,negotiate:0.4,line:'這顏色做成吊墜一定亮眼。'},
 {name:'陳先生（收藏家）',style:'只收冰種以上精品',bias:0.92,negotiate:0.25,line:'精品難求，我願意多出一些。'},
 {name:'吳師傅（雕刻師）',style:'看重取料與雕刻潛力',bias:0.80,negotiate:0.65,line:'這料子能取貨，裂避得開。'},
 {name:'阿凱（轉售商）',style:'出價快但壓價狠',bias:0.72,negotiate:0.55,line:'現金馬上給，別家不會更高了。'},
];
export function buyerOffers(stone,value,rng,reputation=0,appraiserLevel=0){appraiserLevel=clamp(appraiserLevel,0,3);reputation=clamp(reputation,0,20);
  return BUYERS.map(b=>{
    let bias=b.bias+(rng()-0.5)*0.16+reputation*0.002+appraiserLevel*0.02;
    if(b.name.includes('林小姐')&&stone.colorMult>=2.8)bias+=0.10;
    if(b.name.includes('吳師傅'))bias+=stone.carvePotential*0.14;
    if(b.name.includes('陳先生')&&stone.speciesMult>=6)bias+=0.12;
    if(b.name.includes('陳先生')&&stone.speciesMult<2.6)bias-=0.25;
    if(b.name.includes('老周')&&stone.speciesMult>=6)bias+=0.05;
    return {buyer:b.name,style:b.style,line:b.line,offer:Math.max(100,Math.round(value*bias/100)*100),negotiateChance:b.negotiate};
  }).sort((a,b)=>b.offer-a.offer);
}
// ---- 議價對話 ----
// 玩家開價並選一種說法；買家依個性、開價高低與說法，同意、還價、拒絕，極少數會翻臉。
export const HAGGLE_ROUNDS=3;                     // 同一位買家最多談三回
export const HAGGLE_MAX=0.3;                      // 開價最多比原出價高三成
export const HAGGLE_TONES=[
 {id:'polite',name:'客氣商量',hint:'最不得罪人'},
 {id:'reason',name:'講料說理',hint:'說中買家在意的才有用'},
 {id:'firm',name:'強硬喊價',hint:'被拒就沒得談，也較易惹火對方'},
];
const HAGGLE_SAY={
 polite:['您是行家，{p} 您看方便嗎？','我也很想跟您結個緣，{p} 可以嗎？','麻煩您再添一點，{p} 我就讓給您。'],
 firm:['{p}，少一毛都不賣。','後面還有人等著看，{p}，要就要。','我的底價就是 {p}，您自己決定。'],
};
// fits：這塊料真的符合該買家在意的點，講道理才站得住腳
const HAGGLERS={
 '老周（玉商）':{fits:s=>s.water>=0.55,
  reason:'您看這水頭，種水都到位，{p} 很合理。',
  accept:['行，種水擺在這裡，{p} 我認了。','好，做生意講長久，就 {p}。'],
  counter:['{p} 我實在下不了手，{q} 還可以談。','各退一步，{q}，怎麼樣？','看在老交情，{q}。'],
  refuse:['價錢再高，我轉手就沒利潤了。','不行，這種水只值我開的價。','你再想想，我這價很實在了。'],
  bluff:['你說種水好？我看了三十年料，別唬我。'],
  angry:['獅子大開口！這生意不做了。','我誠心來談，你把我當外行？告辭。']},
 '林小姐（設計師）':{fits:s=>s.colorMult>=2.8,
  reason:'這顏色多鮮，做成首飾一定搶眼，{p} 不算多。',
  accept:['這顏色我真的喜歡，{p}，成交。','好吧，靈感難得，就 {p}。'],
  counter:['我的預算有限，{q} 好不好？','{q} 吧，再高成品就不好賣了。','我再擠一點，{q}，真的到頂了。'],
  refuse:['超出預算了，我只能維持原價。','抱歉，這個價我做不出設計的利潤。','喜歡歸喜歡，帳還是要算的。'],
  bluff:['顏色鮮？我怎麼看都偏淡呢。'],
  angry:['你這樣講話，我沒辦法合作，再見。','算了，我不喜歡被人這樣逼。']},
 '陳先生（收藏家）':{fits:s=>s.speciesMult>=6,
  reason:'這種料子難得一見，收藏級的，{p} 值得。',
  accept:['有眼光。{p}，我收了。','精品不等人，{p} 就 {p}。'],
  counter:['{q}，這是我給精品的價。','東西不錯，但只到 {q}。','為這塊料破例，{q}。'],
  refuse:['我出價一向不改。','收藏看緣分，不看喊價。','不急，好東西我見得多了。'],
  bluff:['收藏級？這種等級的我家倉庫一堆。'],
  angry:['沒有誠意，不必再談了。','你在浪費我的時間。送客。']},
 '吳師傅（雕刻師）':{fits:s=>s.carvePotential>=0.6,
  reason:'這料子好取材，裂也避得開，{p} 您還有得賺。',
  accept:['哈，被你看出來了。{p}，拿來吧。','行，手藝人不囉唆，{p}。'],
  counter:['扣掉工錢，我最多 {q}。','{q} 吧，我還得冒崩口的險。','這樣啦，{q}，大家都好做。'],
  refuse:['雕工也要成本，這價真的不行。','再加我就白做工了。','料是不錯，可是我荷包不夠深。'],
  bluff:['好取材？你看這邊，下刀的地方都難找。'],
  angry:['你不懂手藝人的辛苦，這料我不要了。','講成這樣就傷感情了，不做了！']},
 '阿凱（轉售商）':{fits:(s,mult)=>mult>=1.05,
  reason:'行情正熱，您轉手就有利潤，{p} 不虧。',
  accept:['行啦行啦，{p}，現金馬上給。','算你會講，{p}，快簽。'],
  counter:['{q}，現在就點鈔，要不要？','別鬧了，{q}，多一塊都沒有。','好啦 {q}，當交個朋友。'],
  refuse:['別家不會更高啦，愛賣不賣。','我也要吃飯的好嗎？原價。','你去問問別家，問完還是會回來。'],
  bluff:['行情熱？你是不是沒看今天的盤啊。'],
  angry:['耍我啊？不收了，走人！','這種價你留著自己戴吧，掰。']},
};
const HAGGLE_LAST='我話說到這裡，要賣就是 {p}。';
const fill=(line,p,q)=>line.replaceAll('{p}',fmt$(p)).replaceAll('{q}',fmt$(q));
// 開價範圍：比目前出價高，最多比第一次出價高三成
export function haggleRange(offer){
  const base=offer.base||offer.offer,step=base<5000?10:100;
  const min=offer.offer+step;
  return {base,step,min,max:Math.max(min,Math.floor(base*(1+HAGGLE_MAX)/step)*step)};
}
export const haggleOpen=offer=>!offer.left&&!offer.negotiated;
// 回傳 {result:'accept'|'counter'|'refuse'|'angry', say, reply}；結果直接寫進 offer。
export function haggle(offer,stone,{tone='polite',price},rng,marketMult=1){
  if(!haggleOpen(offer))return {ok:false,reason:offer.left?'對方已經離開了':'對方不願意再談了'};
  const who=HAGGLERS[offer.buyer]||HAGGLERS['老周（玉商）'],{base,step,min,max}=haggleRange(offer);
  if(!Number.isFinite(price))return {ok:false,reason:'請先開價'};
  if(!HAGGLE_TONES.some(t=>t.id===tone))tone='polite';
  const ask=clamp(Math.round(price/step)*step,min,max),pct=(ask-base)/base;
  const fits=who.fits(stone,marketMult),bluff=tone==='reason'&&!fits;
  offer.base=base;offer.rounds=(offer.rounds||0)+1;
  // 每一回換下一句，同一次對話不重複
  const pickOne=list=>list[(offer.rounds+Math.floor(base/step))%list.length];
  const say=fill(tone==='reason'?who.reason:pickOne(HAGGLE_SAY[tone]),ask,ask);
  const temper={polite:0.3,reason:bluff?2:1,firm:3}[tone];
  const angry=clamp((0.003+Math.max(0,pct-0.1)*0.05)*temper,0,0.03);
  const agree=clamp((offer.negotiateChance??0.5)*0.9+{polite:0,reason:bluff?-0.12:0.14,firm:0.06}[tone]-pct*3.4,0.01,0.85);
  const roll=rng();
  const end=(result,reply)=>({ok:true,result,say,reply,ask,price:offer.offer});
  if(roll<angry){offer.left=true;return end('angry',pickOne(who.angry));}
  if(roll<angry+(1-angry)*agree){offer.offer=ask;offer.negotiated=true;return end('accept',fill(pickOne(who.accept),ask,ask));}
  const last=offer.rounds>=HAGGLE_ROUNDS;
  if(rng()<(bluff||pct>0.18?0.08:0.26)){
    const raise=(ask-offer.offer)*(0.25+rng()*0.25),cap=base*1.08;
    const mid=Math.floor(Math.min(cap,offer.offer+raise)/step)*step;
    if(mid>offer.offer){
      offer.offer=mid;if(last)offer.negotiated=true;
      return end('counter',fill(pickOne(who.counter),ask,mid)+(last?fill(HAGGLE_LAST,mid,mid):''));}
  }
  if(last||tone==='firm')offer.negotiated=true;
  return end('refuse',pickOne(bluff?who.bluff:who.refuse)+(offer.negotiated?fill(HAGGLE_LAST,offer.offer,offer.offer):''));
}

export const CARVE_PRODUCTS=[
 {name:'平安扣',days:2,mult:1.15,risk:0.1,needKg:0.15},
 {name:'吊墜',days:2,mult:1.25,risk:0.16,needKg:0.1},
 {name:'玉牌',days:3,mult:1.24,risk:0.2,needKg:0.3},
 {name:'貔貅',days:4,mult:1.32,risk:0.26,needKg:0.6},
 {name:'觀音牌',days:4,mult:1.36,risk:0.28,needKg:0.4},
 {name:'手鐲',days:3,mult:1.30,risk:0.26,needKg:0.5},
 {name:'擺件',days:5,mult:1.44,risk:0.32,needKg:1.5},
];
// 實際崩裂機率：裂越多越危險，取料條件好則降低。
export function carveRisk(stone,product){
  return clamp(product.risk+stone.cracks*0.09-stone.carvePotential*0.12,0.03,0.85);
}
export function carveOutcome(stone,product,rng){
  if(rng()<carveRisk(stone,product))
    return {broke:true,mult:0.25,note:'雕刻中沿裂崩口，只能改做小件'};
  const craft=0.75+rng()*0.4+stone.carvePotential*0.25;
  return {broke:false,mult:Math.round(product.mult*craft*1000)/1000,
    note:craft>1.2?'師傅手藝精湛，成品驚艷':'成品完成，品相不錯'};
}

export const MARKET_EVENTS=[
 {text:'緬甸礦區雨季停採，原石供應緊縮，行情上漲',mult:1.22},
 {text:'玉石公盤開標，帝王綠拍出天價，市場沸騰',mult:1.3},
 {text:'直播帶貨熱潮，鮮豔色料需求暴增',mult:1.15},
 {text:'經濟降溫，買家出手保守，行情回落',mult:0.82},
 {text:'新礦口出貨，市場供過於求',mult:0.88},
 {text:'和田玉文化節開幕，收藏需求升溫',mult:1.12},
 {text:'市場平穩，買賣雙方觀望',mult:1.0},
 {text:'緬甸公盤延後，商家惜售毛料',mult:1.18},
 {text:'春帶彩在拍賣會創高價，紫綠雙色受追捧',mult:1.14},
 {text:'網路直播翻車事件，買家信心受挫',mult:0.9},
 {text:'玉雕大師作品展出，雕刻料需求上升',mult:1.1},
];
export const QUESTS=[
 // 入門
 {id:'first',cat:'入門',name:'初試啼聲',desc:'開出第一塊玉石',reward:2000,check:s=>s.stats.opened>=1},
 {id:'buy1',cat:'入門',name:'第一次出手',desc:'買入第一塊毛料',reward:1000,check:s=>s.stats.opened+s.inventory.length+s.collection.length>=1},
 {id:'day7',cat:'入門',name:'撐過一週',desc:'來到第 7 天',reward:3000,check:s=>s.day>=7},
 {id:'rep50',cat:'入門',name:'小有名氣',desc:'聲望達 50',reward:3000,check:s=>s.rep>=50},
 // 探索
 {id:'open5',cat:'探索',name:'五石開門',desc:'累計開石 5 塊',reward:3000,check:s=>s.stats.opened>=5},
 {id:'open10',cat:'探索',name:'十石俱開',desc:'累計開石 10 塊',reward:5000,check:s=>s.stats.opened>=10},
 {id:'veteran',cat:'探索',name:'老江湖',desc:'累計開石 30 塊',reward:10000,check:s=>s.stats.opened>=30},
 {id:'open60',cat:'探索',name:'賭石大師',desc:'累計開石 60 塊',reward:25000,check:s=>s.stats.opened>=60},
 {id:'day30',cat:'探索',name:'月度玩家',desc:'來到第 30 天',reward:8000,check:s=>s.day>=30},
 // 品質
 {id:'bigwin',cat:'品質',name:'大漲',desc:'單塊獲利超過 NT$50,000',reward:8000,check:s=>s.stats.bestProfit>=50000},
 {id:'bigwin2',cat:'品質',name:'一刀暴富',desc:'單塊獲利超過 NT$200,000',reward:30000,check:s=>s.stats.bestProfit>=200000},
 {id:'wins5',cat:'品質',name:'眼光毒辣',desc:'大漲 5 次',reward:12000,check:s=>s.stats.bigWin>=5},
 {id:'collector',cat:'品質',name:'收藏家',desc:'收藏櫃達 5 件',reward:5000,check:s=>s.collection.length>=5},
 {id:'collector10',cat:'品質',name:'私人博物館',desc:'收藏櫃達 10 件',reward:15000,check:s=>s.collection.length>=10},
 {id:'glass',cat:'品質',name:'玻璃種現世',desc:'收藏一塊玻璃種',reward:20000,check:s=>s.collection.some(x=>x.species==='玻璃種')},
 {id:'imperial',cat:'品質',name:'帝王綠',desc:'收藏一塊帝王綠',reward:20000,check:s=>s.collection.some(x=>x.color==='帝王綠')},
 // 經營
 {id:'rich',cat:'經營',name:'百萬富翁',desc:'現金達 NT$1,000,000',reward:20000,check:s=>s.money>=1000000},
 {id:'rich2',cat:'經營',name:'玉石大亨',desc:'現金達 NT$3,000,000',reward:60000,check:s=>s.money>=3000000},
 {id:'profit100k',cat:'經營',name:'穩健獲利',desc:'累計損益達 NT$100,000',reward:8000,check:s=>s.stats.totalProfit>=100000},
 {id:'profit500k',cat:'經營',name:'日進斗金',desc:'累計損益達 NT$500,000',reward:25000,check:s=>s.stats.totalProfit>=500000},
 {id:'rep200',cat:'經營',name:'名聲在外',desc:'聲望達 200',reward:10000,check:s=>s.rep>=200},
 {id:'rep500',cat:'經營',name:'業界傳奇',desc:'聲望達 500',reward:30000,check:s=>s.rep>=500},
 // 雕刻
 {id:'carver',cat:'雕刻',name:'巧奪天工',desc:'完成 3 件雕刻',reward:6000,check:s=>s.stats.carved>=3},
 {id:'carver10',cat:'雕刻',name:'玉雕工坊',desc:'完成 10 件雕刻',reward:18000,check:s=>s.stats.carved>=10},
 {id:'carver25',cat:'雕刻',name:'大師門下',desc:'完成 25 件雕刻',reward:40000,check:s=>s.stats.carved>=25},
 // 隱藏
 {id:'loss5',cat:'隱藏',name:'學費繳好繳滿',desc:'大垮 5 次仍不放棄',reward:10000,check:s=>s.stats.bigLoss>=5},
 {id:'comeback',cat:'隱藏',name:'東山再起',desc:'大垮後現金重回 NT$200,000',reward:15000,check:s=>s.stats.bigLoss>=1&&s.money>=200000},
 {id:'hoard',cat:'隱藏',name:'囤料大王',desc:'同時持有 8 塊原石',reward:8000,check:s=>s.inventory.length>=8},
 {id:'spring',cat:'隱藏',name:'春帶彩緣分',desc:'收藏一塊春帶彩',reward:12000,check:s=>s.collection.some(x=>x.color==='春帶彩')},
 {id:'violet',cat:'隱藏',name:'紫氣東來',desc:'收藏一塊紫羅蘭',reward:12000,check:s=>s.collection.some(x=>x.color==='紫羅蘭')},
 {id:'level10',cat:'隱藏',name:'登峰造極',desc:'等級達 Lv.10',reward:50000,check:s=>levelFromRep(s.rep)>=10},
];
// 六項 100 分評估：種25 水20 色25 底10 裂10 可用料10
export function score100(stone){
  const parts=[
    {label:'種',max:25,value:Math.round(clamp(stone.speciesMult/14,0,1)*25)},
    {label:'水',max:20,value:Math.round(stone.water*20)},
    {label:'色',max:25,value:Math.round(clamp(stone.colorMult/9,0,1)*25)},
    {label:'底',max:10,value:Math.round((1-stone.cotton)*10)},
    {label:'裂',max:10,value:Math.max(0,10-stone.cracks*3)},
    {label:'工',max:10,value:Math.round(stone.carvePotential*10)},
  ];
  return {total:parts.reduce((a,b)=>a+b.value,0),parts};
}
export const GLOSSARY=[
 ['毛料','未切開的翡翠原石，也叫原石。'],
 ['皮殼','毛料外層風化皮，緊度與翻沙反映種的老嫩。'],
 ['松花','皮殼上的綠色斑點，暗示內部可能有色。'],
 ['蟒帶','皮殼上隆起的帶狀紋路，下方常有色根。'],
 ['癬','皮殼上的黑色斑塊，可能吃色或帶黑點。'],
 ['霧','皮殼與玉肉之間的過渡層，霧厚難判色。'],
 ['開窗／擦口','在毛料上磨一小口看內部，叫擦窗。'],
 ['明料','已切開、品質明朗的玉料，賭性低價高。'],
 ['解石','把毛料切開看玉肉的過程。'],
 ['種','翡翠晶體細膩程度：玻璃種、冰種、糯種、豆種。'],
 ['水（水頭）','透明度與光澤，水頭長代表通透。'],
 ['色','顏色：帝王綠、陽綠、紫羅蘭、春帶彩等。'],
 ['底','玉肉底子的乾淨程度，棉多則底髒。'],
 ['裂','內部裂紋，影響取料與價值。'],
 ['棉','內部白色絮狀物，降低通透感。'],
 ['色根','顏色最濃的源頭部位。'],
 ['取料','規劃從玉料切出成品的位置與大小。'],
 ['起貨','雕刻完成、成品出來的行話。'],
 ['打燈判斷','手電貼皮照：透綠多半近色帶，透光強水頭好；霧厚會騙光，要多照幾個位置自己比。'],
 ['擦窗判斷','自己磨一小口看玉肉：窗口只代表局部，擦得越大越明料、費用越高，露醜也會被買家扣價。'],
 ['窗口溢價','窗口看起來越好（透綠、色濃、水頭亮），未切原石轉賣價漲越多，最高約 +75%；但買家會打折，好窗不保證內部真好。'],
 ['靠皮綠','綠只在皮下薄薄一層、色根淺：擦窗驚艷，切開整體普通。反之色根深的好料，窗口可能平平無奇。'],
 ['B貨／C貨','B貨酸洗漂白注膠、C貨染色，皆為處理翡翠，價值遠低於天然A貨。'],
 ['神仙難斷寸玉','皮殼表現只是線索，沒有任何外觀能保證內部品質。'],
 ['燈下不觀色','強光下綠色顯得更大更豔，看色先在自然光下判斷。'],
 ['蒙頭料／半明料','蒙頭料未開窗賭性最大；半明料已擦口；明料已切開，賭性低價高。'],
 ['下刀判斷','切線穿過色帶能展現色根，穿過裂紋會傷料；太偏一側太薄難取貨。先打燈找色、敲聲避裂，再轉石頭對準切線。'],
 ['霧色','霧分白/黃/紅/黑：白霧多見種老、黑霧最易騙光（經驗法則，無科學保證）。擦窗先露霧再露肉。'],
 ['砂感','摸皮殼的砂粒感：粗砂種多嫩、細砂緊實種較老、脫沙處皮薄露霧或玉肉，是看石的重要線索。'],
 ['綹裂','裂分大裂/小綹/內綹/夾皮綹：不怕大裂怕小綹——大裂好避，小綹密布毀取料；內綹皮上不顯，切開才知道。皮上看得到的裂痕就是裂的走向，轉動玉石讓切線避開它。'],
 ['打燈三法','壓燈貼面看透射深度與裂影；遠射光暈大但霧層騙光、色顯豔；側光看砂感翻沙與綹裂起伏。三法對照才準。'],
 ['種水色工','種=晶體細膩（豆→糯→冰→玻璃）、水=透明度（分水）、色看正濃陽勻、工看取料與雕刻拋光。四者分開評。'],
 ['正濃陽勻','色正（色相純）、濃（飽和深）、陽（明亮鮮活）、勻（分布均勻），四者俱佳的色最值錢。'],
 ['分水','水頭以分水計：一分水邊緣透、二分水半透、三分水通透。'],
];
export function levelFromRep(rep){return Math.floor(Math.sqrt(rep/40))+1}


// ---- v3: observation, prediction judging, clue review, collection ----
export function observationNotes(stone){
  ensureInterior(stone);const h=stone.hints,notes=[];
  notes.push(h.skinTight>0.66?'皮殼砂粒細而緊，翻沙均勻':h.skinTight>0.4?'皮殼砂感中等，局部翻沙':'皮殼粗鬆，砂粒粗大');
  notes.push(h.songHua>0.66?'松花濃密成片，邊界較清':h.songHua>0.4?'松花點狀分布，濃淡不一':'松花稀疏，幾乎不見綠痕');
  notes.push(h.mangDai>0.66?'蟒帶隆起緊實，走向明確':h.mangDai>0.4?'蟒帶隱約，隆起不明顯':'未見明顯蟒帶');
  notes.push(h.xian>0.66?'癬斑明顯，邊界不整':h.xian>0.4?'有零星癬點':'皮面乾淨，少癬');
  const fog=stone.interior.fog,t=stone.traits;
  const fogType=FOG_TYPES.find(f=>f.name===t.fogColor);
  notes.push(`${t.fogColor}霧層${fog>0.66?'偏厚，打燈易騙光（燈下不觀色）':fog>0.4?'中等':'薄，透光較實'}——${fogType?fogType.note:''}`);
  notes.push(t.sandType==='脫沙'?'局部脫沙，皮薄處露出霧層/玉肉，值得壓燈細看':
    t.sandType==='細砂'?'細砂緊實，翻沙均勻，砂感扎手':'粗砂鬆散，砂粒粗大，種恐嫩');
  notes.push(t.skinThickness>0.68?'皮殼厚，打燈穿透弱，判讀要保守':
    t.skinThickness<0.32?'皮殼薄，透光訊號較實':'皮殼厚薄中等');
  const visibleCracks=t.crackTypes.filter(c=>c!=='內綹');
  notes.push(visibleCracks.length?
    `皮面可見${[...new Set(visibleCracks)].join('、')}跡象（${visibleCracks.length} 處），內綹皮上不顯`:
    '皮面未見明顯綹裂跡象（內綹仍可能藏在裡面）');
  if(stone.treated)notes.push('皮面光澤略不自然，窗口顏色浮於表面——留意處理痕跡');
  const form=stone.form; // V19 形狀/皮殼參數（ensureInterior 已備齊）
  if(form)notes.push(`石形${form.shapeLabel}，${form.skin.name||stone.skin}顆粒${
    form.skin.grain>0.65?'粗':form.skin.grain>0.4?'中等':'細'}、粗糙度約 ${
    Math.round(form.skin.roughness*100)}%`);
  return notes;
}

export function judgePrediction(stone){
  const p=stone.prediction;if(!p)return null;
  const speciesIdx=SPECIES.findIndex(x=>x.name===stone.species);
  const predIdx=SPECIES.findIndex(x=>x.name===p.species);
  const speciesScore=predIdx<0?0:Math.max(0,50-Math.abs(speciesIdx-predIdx)*18);
  const colorScore=p.color===stone.color?50:
    (COLORS.find(c=>c.name===p.color)&&COLORS.find(c=>c.name===stone.color)&&
     Math.abs(COLORS.find(c=>c.name===p.color).hue-stone.hue)<45?22:0);
  return {speciesScore,colorScore,total:speciesScore+colorScore,
    speciesHit:p.species===stone.species,colorHit:p.color===stone.color,
    actualSpecies:stone.species,actualColor:stone.color,
    predSpecies:p.species,predColor:p.color};
}
export function clueReview(stone){
  const h=stone.hints,out=[];
  // 窗口回顧：好窗是否騙人，切開才知道。
  if(stone.windowArea>0.008){
    const we=windowEffect(stone),score=score100(stone).total;
    const shallow=(stone.interior.colorDepth??0.5)<0.35;
    if(we.premium>=1.32&&score<55)
      out.push(`窗口表現${we.grade}（溢價約 +${Math.round((we.premium-1)*100)}%）但內部普通——${shallow?'靠皮綠、色根淺，綠只在皮下薄薄一層':'色只集中在窗口一小塊'}，窗口騙了你`);
    else if(we.premium>=1.32&&score>=70)
      out.push(`窗口表現${we.grade}且內部相符——好窗真好料，色根深入`);
    else if(we.premium<=1.02&&score>=70)
      out.push('窗口表現普通卻藏好料——色根深，窗口沒照出真本事，神仙難斷寸玉');
    else if(we.premium<0.95&&score<40)
      out.push('窗口露醜、內部也差——窗口這次沒騙人');
  }
  if(h.songHua>0.6&&stone.colorMult<2)out.push('松花濃卻色不入肉——綠只在表面，松花騙了你');
  if(h.songHua<0.35&&stone.colorMult>=4)out.push('松花不明顯卻藏高色——色根深藏，皮上不顯');
  if(h.mangDai>0.65&&stone.speciesMult<2.6)out.push('蟒帶強但種嫩——蟒下未必有種');
  if(h.mangDai<0.35&&stone.speciesMult>=6)out.push('無蟒帶卻出冰種以上——神仙難斷寸玉');
  if(h.skinTight>0.65&&stone.speciesMult<2.6)out.push('皮緊卻種粗——皮殼表現與內部不一致');
  if(h.xian>0.6&&stone.blackSpots>=2)out.push('癬斑應驗：黑點入肉，癬吃色');
  if(h.xian>0.6&&stone.colorMult>=4)out.push('有癬也有綠——黑癬帶綠，行話不假');
  if(stone.cracks>=3)out.push('裂多傷料：敲聲與表面髮絲裂早有暗示');
  const ct=stone.traits?stone.traits.crackTypes:[];
  if(ct.includes('內綹'))out.push('有內綹：皮上不顯、切開才現形——寧賭色不賭綹');
  if(ct.includes('夾皮綹')&&stone.cracks<=2)out.push('夾皮綹多在表層，取料避開皮層即可，傷害有限');
  if(stone.traits&&stone.traits.fogColor==='黑霧'&&stone.water<0.45)
    out.push('黑霧騙光：打燈看似透，實際水頭短——遠射最容易被騙，壓燈才實');
  if(stone.traits&&stone.traits.sandType==='脫沙'&&stone.speciesMult>=2.6)
    out.push('脫沙處露肉與內部相符：皮薄訊號實，值得細看');
  if(stone.treated)out.push('此料經酸洗注膠（B貨）：光澤浮、色浮於表面，價值大打折扣');
  if(!out.length)out.push('表現與內部大致相符，這次線索沒騙人');
  return out;
}
export function collectionSummary(collection,marketMult=1){
  const values=collection.map(st=>appraise(st,marketMult).total);
  const pricelessCount=collection.filter(st=>st.divine).length;
  const total=values.filter(Number.isFinite).reduce((a,b)=>a+b,0);
  let best=null,bestVal=0;
  collection.forEach((st,i)=>{if(values[i]>bestVal){bestVal=values[i];best=st;}});
  return {count:collection.length,total,best,bestVal,pricelessCount,
    avg:collection.length?Math.round(total/collection.length):0};
}
export function sortStones(stones,key='value',marketMult=1){
  const arr=[...stones];
  const val=st=>appraise(st,marketMult).total;
  if(key==='value')arr.sort((a,b)=>val(b)-val(a));
  else if(key==='weight')arr.sort((a,b)=>b.weightKg-a.weightKg);
  else if(key==='score')arr.sort((a,b)=>score100(b).total-score100(a).total);
  else if(key==='price')arr.sort((a,b)=>(b.price||0)-(a.price||0));
  return arr;
}
export const LEVEL_TITLES=['初入玉門','看皮學徒','打燈行家','擦窗能手','下刀老手',
  '玉石商人','場口通','鑑玉師','翡翠大亨','玉石傳奇'];
export function levelTitle(rep){return LEVEL_TITLES[Math.min(LEVEL_TITLES.length-1,levelFromRep(rep)-1)];}

// ---- v4 Jade Cutting Workshop: zones, state machine, equipment, report ----
export const WORKSHOP_ZONES=[
 {id:'prepare',name:'A 原石準備區',desc:'從庫存選石上工作台'},
 {id:'observe',name:'B 觀察鑑定區',desc:'燈光觀察與預判紀錄'},
 {id:'cut',name:'C 切割加工區',desc:'固定、啟動、解石'},
 {id:'polish',name:'D 拋光處理區',desc:'拋光提升表面光澤'},
 {id:'appraise',name:'E 成品檢查區',desc:'鑑定報告與收藏'},
];
export const CAMERA_VIEWS=['全景','工作台','機具','原石特寫','成品展示'];
export const EQUIPMENT=[
 {id:'bench',name:'工作台',desc:'固定更穩，每級減少切線穿裂損失 20%',baseCost:8000},
 {id:'observe',name:'觀察設備',desc:'工坊觀察區可判讀的線索更多',baseCost:12000},
 {id:'cutter',name:'切割設備',desc:'每級切割費降低 15%',baseCost:20000},
 {id:'polisher',name:'拋光設備',desc:'拋光光澤上限提升、費用降低（不改變種水）',baseCost:15000},
 {id:'appraiser',name:'鑑定設備',desc:'鑑定書更有公信力，每級買家出價約 +2%',baseCost:18000},
];
export const EQUIP_MAX=3;
export function freshWorkshop(){return {zone:'prepare',selectedId:null,view:'全景',
  camera:{yaw:0,zoom:1,panX:0,panY:0},
  equipment:{bench:0,observe:0,cutter:0,polisher:0,appraiser:0},
  machines:freshEquipmentState()};} // V19 設備狀態機（待機/操作中/完成）
export function ensureWorkshopState(state){
  if(!state.workshop)state.workshop=freshWorkshop();
  const w=state.workshop,f=freshWorkshop();
  for(const k of Object.keys(f))if(w[k]===undefined)w[k]=f[k];
  for(const k of Object.keys(f.equipment))if(w.equipment[k]===undefined)w.equipment[k]=0;
  for(const k of Object.keys(f.camera))if(w.camera[k]===undefined)w.camera[k]=f.camera[k];
  ensureEquipmentState(state);
  return w;
}
export function upgradeCost(equipId,level){
  const e=EQUIPMENT.find(x=>x.id===equipId);if(!e||level>=EQUIP_MAX)return null;
  return Math.round(e.baseCost*Math.pow(2.2,level)/100)*100;
}
export function applyUpgrade(state,equipId){
  const w=ensureWorkshopState(state);
  const level=w.equipment[equipId];
  if(level===undefined)return {ok:false,reason:'未知設備'};
  if(w.machines[equipId]&&w.machines[equipId].status==='operating')
    return {ok:false,reason:'設備操作中，無法升級'};
  const cost=upgradeCost(equipId,level);
  if(cost===null)return {ok:false,reason:'已達最高等級'};
  if(state.money<cost)return {ok:false,reason:'現金不足',cost};
  state.money-=cost;w.equipment[equipId]=level+1;
  return {ok:true,cost,level:level+1};
}
export function ensureWorkshopStone(stone){
  ensureInterior(stone);
  if(!stone.workshop)stone.workshop={stage:stone.state==='rough'?'prepare':'cut-done',
    cutLine:stone.cutLine||null,cutRecord:null,polish:{done:false,gloss:0},
    prediction:null,report:null,light:'自然光'};
  const w=stone.workshop;
  if(!w.polish)w.polish={done:false,gloss:0};
  if(stone.polishMult===undefined)stone.polishMult=1;
  // 階段必須與石頭實際狀態一致（舊存檔可能不同步）。
  if(stone.state==='rough'){if(w.stage==='cutting')w.stage='fixed';}
  else if(['prepare','observe','fixed','cutting'].includes(w.stage))w.stage='cut-done';
  // V19：舊存檔切面報告補 distribution（依原切線重算，同一顆石身份連續）。
  if(w.cutRecord&&w.cutRecord.face&&!w.cutRecord.face.distribution)
    w.cutRecord.face.distribution=cutFaceDistribution(stone,w.cutRecord.line);
  return w;
}
// State machine: prepare -> observe -> fixed -> cut-done -> polished -> appraised
export const WORKSHOP_TRANSITIONS={
  'prepare':['observe'],
  'observe':['prepare','fixed'],
  'fixed':['observe','cut-done'],
  'cut-done':['polished','appraised'],
  'polished':['appraised'],
  'appraised':[],
};
export function canWorkshopTransition(stone,next){
  const w=ensureWorkshopStone(stone);
  return (WORKSHOP_TRANSITIONS[w.stage]||[]).includes(next);
}
export function advanceWorkshop(stone,next){
  const w=ensureWorkshopStone(stone);
  if(!canWorkshopTransition(stone,next))
    return {ok:false,reason:`不能從 ${w.stage} 直接到 ${next}`,stage:w.stage};
  w.stage=next;return {ok:true,stage:next};
}
// Cut face profile from fixed interior + chosen line: consistent, never re-rolled.
export function cutFaceProfile(stone,line,benchLevel=0){
  const sc=scoreCutLine(stone,line||{angle:Math.PI/2,offset:0},benchLevel);
  const colorCoverage=Math.round(clamp(sc.bandScore*stone.interior.band.strength,0,1)*100);
  return {bandScore:sc.bandScore,crackHits:sc.crackHits,crackTypesHit:sc.crackTypesHit,
    distribution:cutFaceDistribution(stone,line||{angle:Math.PI/2,offset:0}), // V19 切面分布
    crackTypes:[...stone.traits.crackTypes],quality:qualityProfile(stone),
    ratio:sc.ratio,mult:sc.mult,
    colorCoverage,
    transparency:Math.round(stone.water*100),
    cottonVisible:Math.round(stone.cotton*100),
    impurities:stone.blackSpots,
    species:stone.species,color:stone.color,
    faceNote:colorCoverage>=55?'切面色帶完整，顏色集中展現':
      colorCoverage>=28?'切面見色，色根分布不均':'切面顏色平淡，色根未展現',
    notes:sc.notes};
}
export function polishOutcome(stone,equipLevel=0){equipLevel=clamp(Math.floor(equipLevel)||0,0,EQUIP_MAX);
  // Polish improves surface gloss only; species/water/color never change.
  const w=ensureWorkshopStone(stone);
  const glossCap=0.55+equipLevel*0.13;               // better machine, higher cap
  const gloss=Math.round(clamp(0.25+stone.water*0.55,0,glossCap)*100)/100;
  const mult=Math.round((1+gloss*0.14)*1000)/1000;  // max ~+13% value
  return {gloss,mult,fee:Math.round((1200+stone.weightKg*350)*(1-equipLevel*0.12)/50)*50,
    speciesAfter:stone.species,waterAfter:stone.water};
}

export const MARKET_FLASH_FEE=600;
// 市場未購石打燈：每顆每天收一次鑑定費（賣家陪看），買下後免費。
export function marketFlashBlocked(state,stone){
  if(ownsStone(state,stone))return null;
  if(stone.flashPaidDay===state.day)return null;
  return state.money<MARKET_FLASH_FEE?'現金不足支付市場打燈鑑定費':null;
}
export function payMarketFlash(state,stone){
  if(ownsStone(state,stone)||stone.flashPaidDay===state.day)return {ok:true,fee:0};
  if(state.money<MARKET_FLASH_FEE)return {ok:false,reason:'現金不足支付市場打燈鑑定費'};
  state.money-=MARKET_FLASH_FEE;stone.flashPaidDay=state.day;
  return {ok:true,fee:MARKET_FLASH_FEE};
}
// ---- 工坊鏡頭 ----
export const ZOOM_MIN=0.6,ZOOM_MAX=2.4;
// 放大越多，可平移範圍越大，剛好能看到場景邊緣。
export function panLimit(zoom,W,H){
  const k=Math.max(0,zoom-1)/2;return {x:W*k,y:Math.max(70,H*k)};
}
// 以 from 為準縮放，並讓原本在 from 的景物移到 to（畫布座標）。
export function zoomCamera(cam,ratio,from,to,W,H){
  const zoom=clamp(cam.zoom*ratio,ZOOM_MIN,ZOOM_MAX),k=zoom/cam.zoom,lim=panLimit(zoom,W,H);
  cam.panX=clamp(to.x-W/2-(from.x-W/2-cam.panX)*k,-lim.x,lim.x);
  cam.panY=clamp(to.y-H/2-(from.y-H/2-cam.panY)*k,-lim.y,lim.y);
  cam.zoom=zoom;return cam;
}
// ---- 狀態與交易：所有會動到金錢、庫存、收藏的規則集中在這裡 ----
export function freshState(){return {money:100000,debt:0,rep:0,day:1,marketMult:1,event:'市場平穩',
  market:[],inventory:[],collection:[],doneQuests:[],seenTutorial:false,
  stats:{opened:0,bigWin:0,bigLoss:0,bestProfit:0,carved:0,totalProfit:0,
    openedToday:0,dailyClaimed:false,judgeTotal:0,judgeScore:0},
  records:[],discovered:{species:[],colors:[]},workshop:freshWorkshop(),log:[]};}
function fillDefaults(target,defaults){
  for(const k of Object.keys(defaults)){const v=target[k],d=defaults[k];
    if(v===undefined||v===null||(d!==null&&(typeof v!==typeof d||Array.isArray(v)!==Array.isArray(d))))target[k]=d;}
  return target;
}
// 補齊舊存檔欄位，並修復舊版錯誤留下的資料。
export function normalizeState(raw){
  const f=freshState();
  const s=fillDefaults(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},f);
  fillDefaults(s.stats,f.stats);fillDefaults(s.discovered,f.discovered);
  fillDefaults(s.workshop,f.workshop);
  fillDefaults(s.workshop.equipment,f.workshop.equipment);
  fillDefaults(s.workshop.camera,f.workshop.camera);
  // 數值全面 clamp：竄改/舊版異常值不得刷錢或崩潰。
  s.money=num(s.money,100000,0,1e12);s.debt=num(s.debt,0,0,1e12);s.rep=num(s.rep,0,0,1e6);
  s.day=Math.floor(num(s.day,1,1,100000));s.marketMult=num(s.marketMult,1,0.5,2);
  if(typeof s.event!=='string')s.event=f.event;
  for(const k of Object.keys(f.workshop.equipment))
    s.workshop.equipment[k]=Math.floor(num(s.workshop.equipment[k],0,0,EQUIP_MAX));
  ensureEquipmentState(s); // V19：舊存檔補設備狀態；操作中視為中斷，讀檔回待機
  for(const m of Object.values(s.workshop.machines))
    if(m.status==='operating')Object.assign(m,{status:'idle',job:null,progress:0});
  for(const k of Object.keys(f.stats))
    s.stats[k]=typeof f.stats[k]==='boolean'?!!s.stats[k]:num(s.stats[k],f.stats[k],0,1e12);
  s.doneQuests=Array.isArray(s.doneQuests)?s.doneQuests.filter(x=>typeof x==='string'):[];
  s.records=Array.isArray(s.records)?s.records.filter(x=>typeof x==='string').slice(0,40):[];
  s.log=Array.isArray(s.log)?s.log.filter(x=>typeof x==='string').slice(0,100):[];
  for(const k of ['species','colors'])
    s.discovered[k]=Array.isArray(s.discovered[k])?s.discovered[k].filter(x=>typeof x==='string'):[];
  const isStone=st=>st&&typeof st==='object'&&!Array.isArray(st);
  for(const k of ['market','inventory','collection'])
    s[k]=(Array.isArray(s[k])?s[k]:[]).filter(isStone);
  const seen=new Set();                       // 舊版「重複收藏」會複製同一顆石頭
  const unique=st=>{const k=st.id+':'+st.shapeSeed;if(seen.has(k))return false;seen.add(k);return true;};
  s.collection=s.collection.filter(unique);s.inventory=s.inventory.filter(unique);
  // ID 碰撞修復：重複 id 重新編號，避免賣一顆消失兩顆。
  const ids=new Set();
  for(const st of [...s.market,...s.inventory,...s.collection]){
    if(typeof st.id!=='string'||!st.id||ids.has(st.id))
      st.id='s'+(++stoneSeq).toString(36)+'-fix'+Math.floor(Math.random()*1e9).toString(36);
    ids.add(st.id);
  }
  for(const st of [...s.market,...s.inventory,...s.collection]){
    st.weightKg=num(st.weightKg,1,0.05,60);
    st.price=num(st.price,1000,100,1e9);st.askPrice=num(st.askPrice,st.price,100,1e9);
    if(st.boughtFor!==undefined)st.boughtFor=num(st.boughtFor,st.price,0,1e9);
    st.speciesMult=num(st.speciesMult,1,0.05,20);st.colorMult=num(st.colorMult,1,0.1,15);
    st.originMult=num(st.originMult,1,0.5,2);st.water=num(st.water,0.5,0,1);
    st.cracks=Math.floor(num(st.cracks,0,0,8));st.cotton=num(st.cotton,0,0,1);
    st.blackSpots=Math.floor(num(st.blackSpots,0,0,10));
    st.carvePotential=num(st.carvePotential,0.5,0,1);
    st.hue=num(st.hue,140,0,360);st.sat=num(st.sat,30,0,100);
    st.windowArea=num(st.windowArea,0,0,WINDOW_AREA_CAP);
    st.windowMult=num(st.windowMult,1,0.5,1.5);st.cutMult=num(st.cutMult,1,0.3,1.5);
    if(st.windowPremium!==undefined)st.windowPremium=num(st.windowPremium,1,0.7,WINDOW_PREMIUM_MAX);
    if(st.buyWindowPremium!==undefined)st.buyWindowPremium=num(st.buyWindowPremium,1,0.7,WINDOW_PREMIUM_MAX);
    if(st.polishMult!==undefined)st.polishMult=num(st.polishMult,1,0.8,1.3);
    if(st.carveMult!==undefined)st.carveMult=num(st.carveMult,1,0.1,3);
    if(!st.hints||typeof st.hints!=='object')st.hints={songHua:0.3,mangDai:0.3,xian:0.3,skinTight:0.3};
    for(const k of ['songHua','mangDai','xian','skinTight'])st.hints[k]=num(st.hints[k],0.3,0,1);
    for(const k of ['origin','skin','species','color','risk','lotType','priceTier','originFeature'])
      if(typeof st[k]!=='string')st[k]='';
    if(st.state==='cut')st.state='revealed';      // 舊版的已切開狀態，要在過濾未知狀態之前轉換
    if(!['rough','revealed','carved'].includes(st.state))st.state='rough';
    st.revealed=st.state==='rough'?0:1;st.treated=!!st.treated;st.divine=!!st.divine;if(st.divine&&st.divineKind!=='rainbow')st.divineKind='tri';
    if(st.workshop&&st.workshop.stage==='cutting'&&st.state==='rough')
      s.money+=cutFee(s.workshop.equipment.cutter);  // 舊版切到一半中斷：退費
    ensureInterior(st);ensureWorkshopStone(st);
    // 擦窗筆跡抽稀，防存檔膨脹超 localStorage 上限。
    if(Array.isArray(st.windowStrokes)&&st.windowStrokes.length>400)
      st.windowStrokes=st.windowStrokes.filter((_,i)=>i%Math.ceil(st.windowStrokes.length/400)===0);
    if(st.carvedValue!==undefined){           // 舊版雕刻只記金額，換算成倍率
      if(st.carveMult===undefined)
        st.carveMult=clamp(st.carvedValue/Math.max(1,appraise(st).total),0.1,3);
      delete st.carvedValue;}
  }
  for(const st of s.inventory){
    if(st.buyWindowMult===undefined)
      st.buyWindowMult=st.lotType==='蒙頭料'?1:st.windowMult;
    // 舊存檔不知買入時窗口溢價，以目前值為準，不追溯給溢價。
    if(st.buyWindowPremium===undefined)st.buyWindowPremium=st.windowPremium||1;
  }
  return s;
}
export function refreshMarket(state,rng,first=false){
  if(!first){const ev=MARKET_EVENTS[Math.floor(rng()*MARKET_EVENTS.length)];
    state.event=ev.text;state.marketMult=ev.mult;}
  state.market=Array.from({length:9},()=>
    generateStone(rng,{tier:1+Math.min(state.day,60)*0.03,marketMult:state.marketMult}));
}
export const DAY_COST_BASE=400; // 攤位/倉儲：過天不再免費
export function dayCost(state,days=1){
  const held=state.inventory.length+state.collection.length;
  return Math.round((DAY_COST_BASE+held*120)*days);
}
export function advanceDays(state,days,rng){
  const cost=dayCost(state,days);
  state.money=Math.max(0,state.money-cost);
  state.day+=days;state.stats.openedToday=0;state.stats.dailyClaimed=false;
  refreshMarket(state,rng);
  return cost;
}
const without=(list,stone)=>{const i=list.indexOf(stone);
  return i>=0?list.filter((_,j)=>j!==i):list.filter(x=>x.id!==stone.id);};
export const inCollection=(state,stone)=>state.collection.some(x=>x.id===stone.id);
export const ownsStone=(state,stone)=>inCollection(state,stone)||state.inventory.some(x=>x.id===stone.id);
export function buyStone(state,stone){
  if(!Number.isFinite(stone.price)||stone.price<=0)return {ok:false,reason:'價格異常，無法購買'};
  if(!state.market.some(x=>x.id===stone.id))return {ok:false,reason:'這塊原石已不在市場上'};
  if(state.money<stone.price)return {ok:false,reason:'現金不足！可到統計頁申請救援貸款'};
  state.money-=stone.price;stone.boughtFor=stone.price;stone.buyWindowMult=stone.windowMult||1;
  stone.buyWindowPremium=stone.windowPremium||1;
  state.market=without(state.market,stone);state.inventory.push(stone);
  return {ok:true};
}
export function sellStone(state,stone,amount){
  if(stone.divine)return false; // 無價之寶不可出售
  if(!Number.isFinite(amount)||amount<0)return false;
  if(!ownsStone(state,stone))return false;
  state.inventory=without(state.inventory,stone);
  state.collection=without(state.collection,stone);
  state.money+=amount;return true;
}
export function collectStone(state,stone){
  if(inCollection(state,stone)||!ownsStone(state,stone))return false;
  state.inventory=without(state.inventory,stone);
  state.collection.push(stone);state.rep+=5;return true;
}
// 每塊石頭的轉賣係數只抽一次，取消後再問價格不變。
// 窗口表現漲價：溢價比買入時高多少，轉賣價跟著漲；但買家學乖——
// 溢價只認八成半（靠皮綠看多了），再乘轉賣折扣，擦窗轉賣不是必賺。
export function resaleOffer(stone,rng){
  if(stone.resaleFactor===undefined)stone.resaleFactor=Math.round((0.7+rng()*0.28)*1000)/1000;
  const premiumRatio=(stone.windowPremium||1)/(stone.buyWindowPremium||1);
  const recognized=1+(premiumRatio-1)*0.85;
  return Math.round(stone.boughtFor*recognized*stone.resaleFactor/100)*100;
}
// 同一天、同一估價下，買家出價與議價結果固定；翻臉離開的買家，當天不會再回來。
export function currentOffers(state,stone,rng){
  if(stone.divine)return []; // 無價，無人敢出價
  const total=appraise(stone,state.marketMult).total;
  const level=ensureWorkshopState(state).equipment.appraiser;
  const key=[state.day,total,level].join('|');
  if(!stone.offers||stone.offers.key!==key){
    const old=stone.offers&&String(stone.offers.key).split('|')[0]===String(state.day)?stone.offers.list:[];
    const gone=new Set(old.filter(o=>o.left).map(o=>o.buyer));
    stone.offers={key,list:buyerOffers(stone,total,rng,levelFromRep(state.rep),level)};
    for(const o of stone.offers.list)if(gone.has(o.buyer))o.left=true;
  }
  return stone.offers.list;
}
// ---- V20 手動進給模型（純函數，不碰 DOM/金錢/存檔）----
// 玩家按住拖曳推進機床：累積有效進給約 1400px 完成，可多次拖曳、放開停住。
// 速度（px/s）分區：慢速 <120｜穩速 120–420｜偏快 420–750｜危險 >750。
// 推太快機床有阻力（有效進給打折）且累積崩口風險；完成品質修正幅度小且有界：
// 切割穩速加成上限 +3%、危險崩口扣減上限 -6%；拋光 +2% / -4%。
export const FEED_TOTAL_PX=1400;
export const FEED_STEADY_MIN=120,FEED_STEADY_MAX=420,FEED_DANGER_MIN=750;
export const FEED_ZONE_LABELS={idle:'待進給',slow:'慢速',steady:'穩速',fast:'偏快',danger:'危險・崩口風險'};
const FEED_CAPS={cut:{bonus:0.03,penalty:0.06},polish:{bonus:0.02,penalty:0.04}};
export function feedZone(speed){
  if(!Number.isFinite(speed)||speed<=0)return 'idle';
  if(speed<FEED_STEADY_MIN)return 'slow';
  if(speed<=FEED_STEADY_MAX)return 'steady';
  if(speed<=FEED_DANGER_MIN)return 'fast';
  return 'danger';
}
// 阻力：穩速/慢速全效，偏快打七五折，危險只剩四成五（推再快也進不去）。
export function feedEfficiency(speed){
  const z=feedZone(speed);
  return z==='danger'?0.45:z==='fast'?0.75:1;
}
export function createFeed(kind='cut'){
  return {kind:kind==='polish'?'polish':'cut',totalPx:FEED_TOTAL_PX,
    progress:0,rawPx:0,effectivePx:0,
    zonePx:{slow:0,steady:0,fast:0,danger:0},
    risk:0,speed:0,zone:'idle',efficiency:1,done:false};
}
// 推進一步：deltaPx 為本次拖曳距離（只計前進，倒拖不退鋸），dtMs 為耗時。
// 直接更新並回傳 feed；完成後再推無效。異常輸入（NaN/負值/零時間）不推進。
export function feedStep(feed,deltaPx,dtMs){
  if(!feed||feed.done)return feed;
  const delta=Number(deltaPx),dt=Number(dtMs);
  if(!Number.isFinite(delta)||!Number.isFinite(dt)||delta<=0||dt<=0)return feed;
  const speed=delta/(dt/1000),zone=feedZone(speed),eff=feedEfficiency(speed);
  const remaining=feed.totalPx-feed.effectivePx;
  const effective=Math.min(remaining,delta*eff);
  feed.rawPx+=delta;feed.effectivePx+=effective;feed.zonePx[zone]+=effective;
  // 崩口風險累積：以有效進給占比計，偏快緩增、危險陡增，上限 1。
  const share=effective/feed.totalPx;
  if(zone==='fast')feed.risk=clamp(feed.risk+share*0.25,0,1);
  else if(zone==='danger')feed.risk=clamp(feed.risk+share*1.2,0,1);
  feed.speed=Math.round(speed);feed.zone=zone;feed.efficiency=eff;
  feed.progress=clamp(feed.effectivePx/feed.totalPx,0,1);
  feed.done=feed.progress>=1;
  return feed;
}
// 完成品質修正係數：穩速占比給小加成、累積風險扣減，結果 clamp 在有界範圍。
export function feedQuality(feed){
  const caps=FEED_CAPS[feed&&feed.kind==='polish'?'polish':'cut'];
  if(!feed||!(feed.effectivePx>0))return 1;
  const steadyShare=clamp((feed.zonePx.steady||0)/feed.effectivePx,0,1);
  const q=1+caps.bonus*steadyShare*clamp(feed.progress,0,1)
    -caps.penalty*clamp(feed.risk||0,0,1);
  return Math.round(clamp(q,1-caps.penalty,1+caps.bonus)*1000)/1000;
}
// 進給評價（寫入 cutNotes / 拋光回傳），依風險與穩速占比判定。
export function feedVerdict(feed){
  const polish=feed&&feed.kind==='polish';
  if(!feed||!(feed.effectivePx>0))return polish?'拋光進給平穩':'進給平穩';
  const steadyShare=(feed.zonePx.steady||0)/feed.effectivePx;
  const fastShare=((feed.zonePx.fast||0)+(feed.zonePx.danger||0))/feed.effectivePx;
  if(feed.risk>=0.45)return polish?'推太快，邊緣發霧、光澤不均':'推太快，邊緣崩口，切面粗糙';
  if(feed.risk>=0.15||fastShare>=0.4)return polish?'進給偏快，光澤略不均':'進給偏快，切面略粗';
  if(steadyShare>=0.6)return polish?'穩速拋光，光澤均勻':'穩速進給，切面平整';
  return polish?'進給緩慢，光澤尚均勻':'進給緩慢，切面尚平整';
}
// 正規化外部傳入的進給修正：接受數字或 {quality,verdict,risk}，一律 clamp。
function normalizeFeedQuality(input,kind){
  const caps=FEED_CAPS[kind];
  if(input===undefined||input===null)return null;
  const raw=typeof input==='object'?Number(input.quality):Number(input);
  if(!Number.isFinite(raw))return null;
  return {quality:Math.round(clamp(raw,1-caps.penalty,1+caps.bonus)*1000)/1000,
    verdict:typeof input==='object'&&typeof input.verdict==='string'?input.verdict:null,
    risk:typeof input==='object'&&Number.isFinite(input.risk)?clamp(input.risk,0,1):null};
}
export const cutFee=(cutterLevel=0)=>Math.round(3000*(1-clamp(cutterLevel,0,3)*0.15));
// 回傳不能切的原因；可以切則回傳 null。
export function cutBlocked(state,stone){
  if(stone.divine)return '神石無價，不可切割';
  if(!ownsStone(state,stone))return '這塊原石不在庫存';
  if(stone.state!=='rough')return '這塊已經切開，不能重切';
  if(state.money<cutFee(ensureWorkshopState(state).equipment.cutter))return '現金不足支付切割費';
  return null;
}
// 扣款與揭露一次完成，中途關閉網頁不會只扣錢。
// V20：feedQuality 為可選手動進給修正（數字或 {quality,verdict,risk}），
// 乘入 cutMult 並 clamp 在既有存檔範圍 0.3–1.5；未傳入時行為與舊版完全相同。
export function applyCut(state,stone,line,feedQualityInput){
  const reason=cutBlocked(state,stone);if(reason)return {ok:false,reason};
  const eq=ensureWorkshopState(state).equipment,w=ensureWorkshopStone(stone);
  state.money-=cutFee(eq.cutter);
  const face=cutFaceProfile(stone,line,eq.bench);
  const fq=normalizeFeedQuality(feedQualityInput,'cut');
  stone.cutMult=fq?Math.round(clamp(face.mult*fq.quality,0.3,1.5)*1000)/1000:face.mult;
  stone.cutNotes=fq&&fq.verdict?[...face.notes,fq.verdict]:face.notes;
  stone.cutLine={...line};
  stone.state='revealed';stone.revealed=1;
  w.cutRecord={line:{...line},face,day:state.day,
    ...(fq?{feed:{quality:fq.quality,verdict:fq.verdict,risk:fq.risk}}:{})};
  w.stage='cut-done';
  markEquipmentDone(state,'cut',stone); // V19 設備狀態機銜接
  return {ok:true,face,...(fq?{feedQuality:fq.quality,feedVerdict:fq.verdict}:{})};
}
export function polishBlocked(state,stone){
  const w=ensureWorkshopStone(stone);
  if(!ownsStone(state,stone))return '這塊原石不在庫存';
  if(stone.state==='rough')return '須先解石才能拋光';
  if(w.polish.done)return '已經拋光過了';
  if(state.money<polishOutcome(stone,ensureWorkshopState(state).equipment.polisher).fee)return '現金不足支付拋光費';
  return null;
}
// V20：可選手動進給修正乘入光澤與 polishMult（±2%/−4% 有界），未傳入行為不變。
export function applyPolish(state,stone,feedQualityInput){
  const reason=polishBlocked(state,stone);if(reason)return {ok:false,reason};
  const w=ensureWorkshopStone(stone);
  const out=polishOutcome(stone,ensureWorkshopState(state).equipment.polisher);
  const fq=normalizeFeedQuality(feedQualityInput,'polish');
  const gloss=fq?Math.round(clamp(out.gloss*fq.quality,0,1)*100)/100:out.gloss;
  const mult=fq?Math.round(clamp(out.mult*fq.quality,0.8,1.3)*1000)/1000:out.mult;
  state.money-=out.fee;
  w.polish={done:true,gloss,...(fq?{feed:{quality:fq.quality,verdict:fq.verdict,risk:fq.risk}}:{})};
  stone.polishMult=mult;
  if(w.stage==='cut-done')w.stage='polished';
  markEquipmentDone(state,'polish',stone); // V19 設備狀態機銜接
  return {ok:true,...out,gloss,mult,
    ...(fq?{feedQuality:fq.quality,feedVerdict:fq.verdict}:{})};
}
export function carveBlocked(state,stone,product){
  if(stone.divine)return '神石無價，不可雕刻';
  if(!ownsStone(state,stone))return '這塊玉料不在庫存';
  if(stone.state==='carved')return '已雕刻過，不能重複雕刻';
  if(stone.state!=='revealed')return '須先解石才能雕刻';
  if(product&&stone.weightKg<product.needKg)return '重量不足';
  return null;
}
export const carveFee=stone=>Math.round((800+stone.weightKg*300)/50)*50; // 雕刻工費
export function applyCarve(state,stone,product,rng){
  const reason=carveBlocked(state,stone,product);if(reason)return {ok:false,reason};
  const fee=carveFee(stone);
  if(state.money<fee)return {ok:false,reason:'現金不足支付雕刻工費'};
  state.money-=fee;
  const out=carveOutcome(stone,product,rng);
  stone.carvedAs=product.name;stone.carveMult=out.mult;stone.state='carved';
  state.stats.carved++;state.rep+=out.broke?1:6;
  advanceDays(state,product.days,rng);
  return {ok:true,...out,fee,value:appraise(stone,state.marketMult).total};
}

export function judgeWorkshopPrediction(stone){
  const w=ensureWorkshopStone(stone),p=w.prediction;
  if(!p)return null;
  const base=judgePrediction({...stone,prediction:{species:p.species,color:p.color}});
  const crackScore=p.cracks===undefined?0:
    Math.max(0,25-Math.abs(p.cracks-stone.cracks)*9);
  const qualityScore=p.quality===undefined?0:
    Math.max(0,25-Math.abs(p.quality-score100(stone).total)/4);
  const total=Math.round((base?base.total*0.5:0)+crackScore+qualityScore);
  return {total,speciesHit:base?base.speciesHit:false,colorHit:base?base.colorHit:false,
    crackScore:Math.round(crackScore),qualityScore:Math.round(qualityScore),
    actual:{species:stone.species,color:stone.color,cracks:stone.cracks,
      quality:score100(stone).total}};
}
export function workshopReport(stone,marketMult=1){
  const w=ensureWorkshopStone(stone);
  const ap=appraise(stone,marketMult);
  const processedWeight=Math.round(stone.weightKg*
    (w.cutRecord?0.86:1)*(w.polish.done?0.98:1)*100)/100;
  const sc=score100(stone);
  const grade=sc.total>=85?'收藏級':sc.total>=70?'精品':sc.total>=55?'優良':
    sc.total>=40?'普通':'價值偏低';
  return {id:stone.id,origin:stone.origin,skin:stone.skin,
    originalWeight:stone.weightKg,processedWeight,
    species:stone.species,transparency:Math.round(stone.water*100),
    quality:qualityProfile(stone),
    color:stone.color,
    colorDistribution:w.cutRecord?w.cutRecord.face.faceNote:'尚未切割',
    cracks:stone.cracks,cotton:Math.round(stone.cotton*100),
    impurities:stone.blackSpots,treated:!!stone.treated,
    completeness:Math.round(clamp(stone.carvePotential*(w.polish.done?1.05:0.92),0,1)*100),
    score:sc.total,grade,value:ap.total,
    prediction:judgeWorkshopPrediction(stone),
    polishGloss:w.polish.gloss||0};
}
export function observationByLight(stone,light='自然光',equipLevel=0){
  ensureInterior(stone);
  const notes=observationNotes(stone),h=stone.hints,t=stone.traits;
  const band=stone.interior.band;
  const press=flashReading(stone,band.cx,band.cy,'press');
  const far=flashReading(stone,band.cx,band.cy,'far');
  const side=flashReading(stone,band.cx,band.cy,'side');
  const extra={
    '自然光':'自然光下看色最實，燈下不觀色——先自然光，再打燈對照',
    '壓燈':`壓燈貼面：透射深度約 ${Math.round(press.depth*100)}%，${press.note}`,
    '遠射':`遠射光暈大（亮度約 ${Math.round(far.intensity*100)}%），但${t.fogColor}霧層騙光、色顯豔，別只看這一照`,
    '側光':`側光看皮：${side.note}；蟒帶${h.mangDai>0.5?'隆起陰影清楚，走向可追':'起伏平緩，不顯'}`,
    // 舊版燈光名稱相容
    '白光':h.songHua>0.5?'白光下松花綠意較明顯，仍須多角度確認':'白光下皮面綠痕不明顯',
    '放大':magnifierReading(stone,()=>0.5).grain,
    '紋理':h.skinTight>0.6?'紋理細密緊湊，翻沙均勻':'紋理較粗，顆粒感明顯',
  };
  const shown=equipLevel>=2?notes:notes.slice(0,3+equipLevel);
  return {light,notes:[...shown,extra[light]||extra['自然光']]};
}

// 救援貸款（V11 修復無限刷錢）：現金見底且無未清債務才可借，借 5 萬欠 5.5 萬，須還清才能再借。
export const LOAN_AMOUNT=50000,LOAN_DEBT=55000,LOAN_CASH_LIMIT=10000;
export function canLoan(state){return state.money<LOAN_CASH_LIMIT&&!(state.debt>0);}
export function applyLoan(state){
  if(!canLoan(state))return {ok:false,reason:state.debt>0?'尚有未清貸款，還清後才能再借':'現金尚足，不需救援貸款'};
  state.money+=LOAN_AMOUNT;state.debt=(state.debt||0)+LOAN_DEBT;
  state.rep=Math.max(0,state.rep-10);return {ok:true};}
export function applyRepay(state){
  if(!(state.debt>0))return {ok:false,reason:'目前沒有貸款'};
  const pay=Math.min(state.money,state.debt);
  if(pay<=0)return {ok:false,reason:'現金不足，無法還款'};
  state.money-=pay;state.debt-=pay;return {ok:true,paid:pay,remaining:state.debt};}
