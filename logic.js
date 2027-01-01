// 開玉石 Jade Rough — 純遊戲邏輯（不碰 DOM，可用 node --test 測試）。介面在 app.js。
// 娛樂遊戲，非真實賭石投資建議。

import {PLAYER_LINES,REASON_LINES,OFFER_LINES,FINAL_LINES,BUYER_LINES} from './haggle-lines.js?v=25';
import {CARVE_ART,polyArea,placed,onJade,tooClose} from './carve-art.js?v=52';
import {CARVE_BODY} from './carve-body.js?v=52';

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
  // V31：石頭固定價位帶，不依玩家資產定價（scaleMult 僅保留給 V30 已買入的舊石估價）。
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
  // 靠皮綠色斑：皮下薄綠，打燈與擦窗都亮，但不代表整體色質。
  const patch=stone.interior.skinPatch;
  let patchFactor=0;
  if(patch){
    const pd=Math.hypot(x-patch.cx,(y-patch.cy)/0.85);
    patchFactor=Math.exp(-(pd*pd)/(patch.radius*patch.radius))*patch.strength;
  }
  return throughSkin(stone,x,y,bandFactor,patchFactor,edge);
}
// 皮下的色帶與靠皮綠，隔著皮殼與霧層看起來是什麼樣子（擦窗與打燈共用）
function throughSkin(stone,x,y,bandFactor,patchFactor,edge){
  const {band}=stone.interior,fog=stone.interior.fog||0;
  // 色根淺（靠皮）表面更濃豔；色根深表面平淡、好料藏在裡面。
  const depth=stone.interior.colorDepth??0.5;
  const surface=1.17-depth*0.52;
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
  const t=round?lightInside(stone).at(x,y):translucencyAt(stone,x,y);
  const [deep,some]=round?[0.45,0.28]:[0.62,0.38];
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
      t.intensity>deep?'壓燈透射深，色與水頭都透得出來':
      t.intensity>some?'壓燈透射中等，多照幾個位置比':'壓燈透不進去，皮厚/霧厚或種嫩'};
}
// 3D 原石打燈：光從皮面往中心走，沿路收集切面用的同一份立體內部，水頭越好走得越深。
// at(x,y) 是皮面 unit 座標的讀數；from 可指定該點在單位球座標的實際位置，visit 逐層取得 (位置, 色, 權重)。
export const LIGHT_STEPS=9,LIGHT_REACH=0.62;
export function lightInside(stone){
  const model=interior3D(stone,true),fade=5.2-3.8*clamp(stone.water??0.5,0,1);
  const layers=[];let total=0;
  for(let k=0;k<LIGHT_STEPS;k++){const depth=0.03+LIGHT_REACH*k/(LIGHT_STEPS-1),w=Math.exp(-depth*fade);
    layers.push([1-depth,w]);total+=w;}
  return {model,at(x,y,from=null,visit=null){
    const s=from||skinFrame(x,y).s;let band=0,patch=0;
    for(const [k,w] of layers){
      const p=[s[0]*k,s[1]*k,s[2]*k],c=colorAt(model,p);
      band+=c.band*w/total;patch=Math.max(patch,c.patch);
      if(visit)visit(p,c,w/total);}
    return throughSkin(stone,x,y,band,patch,1);
  }};
}
// 某點到一條裂面的距離（裂面是平的凸多邊形）
function crackSheet({type,poly}){
  const n=unit3(cross3(mix3([1,poly[1]],[-1,poly[0]]),mix3([1,poly[poly.length-1]],[-1,poly[0]])));
  return {type,dist(p){
    const h=dot3(n,mix3([1,p],[-1,poly[0]]));if(Math.abs(h)>0.3)return 1;
    let plus=0,minus=0,edge=9;
    poly.forEach((a,i)=>{const e=mix3([1,poly[(i+1)%poly.length]],[-1,a]),q=mix3([1,p],[-1,a]),q0=mix3([1,q],[-h,n]);
      if(dot3(cross3(n,e),q0)>0)plus++;else minus++;
      const d=mix3([1,q0],[-clamp(dot3(q0,e)/(dot3(e,e)||1e-6),0,1),e]);edge=Math.min(edge,Math.hypot(...d));});
    return plus&&minus?Math.hypot(h,edge):Math.abs(h);}};
}
// 切面打燈：沒有皮殼和霧層擋光，光從切面直接往石塊裡走，水頭越好看得越深。
// at(p) 的 p 是切面上的點（單位球座標）；visit 逐層取得 (位置, 色, 權重)。
export function faceInside(stone,index){
  const {cuts,round}=stone.piece,cut=cuts[index],model=interior3D(stone,round),n=unit3(cut.n);
  const inward=n.map(v=>v*(cut.side<0?-1:1)),others=cuts.filter((c,i)=>i!==index),sheets=model.cracks.map(crackSheet);
  const water=clamp(stone.water??0.5,0,1),fade=5.2-3.8*water,strength=stone.interior.band.strength;
  return {model,at(p,visit=null){
    const layers=[];let total=0;
    for(let k=0;k<LIGHT_STEPS;k++){const t=0.02+LIGHT_REACH*k/(LIGHT_STEPS-1),q=mix3([1,p],[t,inward]);
      if(k&&(Math.hypot(...q)>1||!inPiece(others,q)))break;        // 光從另一面穿出去了
      const w=Math.exp(-t*fade);layers.push([t,w,q]);total+=w;}
    let band=0,patch=0,deep=0,deepW=0,onFace=0,below=0,surface=0;
    layers.forEach(([t,w,q],k)=>{const c=colorAt(model,q);
      band+=c.band*w/total;patch=Math.max(patch,c.patch*Math.exp(-t*fade*0.5));
      if(!k)surface=c.band;if(t>=0.15){deep+=c.band*w;deepW+=w;}
      for(const s of sheets){const wide=0.035+t*0.09,d=s.dist(q);     // 越深的裂，影子越糊越淡
        const dark=0.9*Math.exp(-(d*d)/(wide*wide))*Math.exp(-t*fade*0.45);
        if(t<0.1)onFace=Math.max(onFace,dark);else below=Math.max(below,dark);}
      if(visit)visit(q,c,w/total);});
    return {intensity:r3(clamp(water*0.55+band*strength*0.6+patch*0.35,0,1)),bandFactor:r3(band),patchFactor:r3(patch),
      surface:r3(surface),deep:r3(deepW?deep/deepW:band),onFace:r3(onFace),below:r3(below),
      hue:patch>band?142:stone.hue,sat:Math.round(clamp(stone.sat*(0.25+band*0.95)+patch*58,4,94))};
  }};
}
export function faceReading(stone,index,p,method='press'){
  const t=faceInside(stone,index).at(p),water=clamp(stone.water??0.5,0,1),dark=Math.max(t.onFace,t.below);
  if(method==='far')return {...t,method,intensity:r3(clamp(t.intensity*0.9+0.1,0,1)),sat:Math.round(clamp(t.sat*1.22+8,4,98)),
    depth:r3(t.intensity*0.55),crackShadow:r3(dark*0.3),relief:0,note:'遠射照切面：整片都亮，色會顯得比實際豔，別只看這一照'};
  if(method==='side')return {...t,method,intensity:r3(t.intensity*0.32),sat:Math.round(clamp(t.sat*0.55,4,94)),
    depth:0,crackShadow:t.onFace,relief:t.onFace,note:t.onFace>0.45?'側光照切面：這裡有裂口起伏':'側光照切面：這一處平整，沒有裂口'};
  const {surface:s,deep:d}=t;
  const color=water<0.25?'種嫩，光只進到表層，底下看不準':d>s+0.12?'底下的色比切面濃，往裡還有料':
    s>0.3&&d<s-0.2?'色浮在切面，往裡就淡了':d>0.35?'色一路往裡吃進去':'往裡看不到什麼色';
  const crack=t.onFace>0.45?'；這條裂往裡面延伸':t.below>0.3?'；底下有暗影，恐有裂還沒露出來':'';
  return {...t,method,depth:t.intensity,crackShadow:r3(dark),relief:0,note:'壓燈照切面：'+color+crack};
}
// 皮面某點離各條裂多近：0 沒有、1 正在裂上。內綹在皮下，影子比較糊。
export function crackShade(model,s){
  let dark=0;
  for(const {type,poly} of model.cracks){
    const hidden=type==='內綹',wide=hidden?0.075:0.036;
    for(let i=1;i+2<poly.length;i++){          // 頭尾兩點是往中心的邊，中間才是沿皮面的弧
      const a=unit3(poly[i]),v=mix3([1,unit3(poly[i+1])],[-1,a]),u=mix3([1,s],[-1,a]);
      const t=clamp(dot3(u,v)/(dot3(v,v)||1e-6),0,1),d=mix3([1,u],[-t,v]);
      dark=Math.max(dark,(hidden?0.6:0.92)*Math.exp(-dot3(d,d)/(wide*wide)));}
  }
  return dark;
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
    crackTypes:contents(stone).crackTypes};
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
// 平面圖（2D 備援）沒有立體模型，把石頭當橢球：切在 offset（-1..1）時左側的體積比例。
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
    if(hit.length>=2&&insideLength(hit[0],hit[1])>0.12)out.push({type,poly,a:hit[0],b:hit[1]});
  }
  return out;
}
// 成品正面會有的裂：只有下刀前切面上看得到的那些。藏在底下的裂不會從正面冒出來，只會露在背面
export const frontCracks=(model,{o,x,y})=>{const n=unit3(cross3(x,y));return new Set(faceCracks(model,{n,d:dot3(n,o)}).map(c=>c.poly));};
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

// ---- 逐刀切：石塊＝原石的一部分 ----
// 石塊沿用原石的內部資料（種水色、色帶、裂、棉的位置都不變），只多記 stone.piece：
// cuts 是切過的每一面（n·p<d 為 side -1 那一側），share 是佔原石體積的比例，
// color、cotton 是這塊的濃度與整顆平均的比值，cracks、black 是分到原石各條裂、各團黑點的比例。
export const MAX_CUTS=3;
export const cutsByWeight=kg=>kg>=3?3:kg>=1?2:kg>=0.3?1:0;
// 還能切幾刀。完整的原石至少能切一刀。
export const cutsLeft=stone=>stone.state==='part'?stone.piece.left:stone.state==='rough'?Math.max(1,cutsByWeight(stone.weightKg)):0;
// 內部還沒完全看清楚的石頭：未切的原石，與切過但還沒收刀的石塊
export const isRaw=stone=>stone.state==='rough'||stone.state==='part';
const onSide=(c,p)=>dot3(c.n,p)<c.d===c.side<0;
export const inPiece=(cuts,p)=>cuts.every(c=>onSide(c,p));
let ballPoints=null;                              // 單位球內均勻的固定取樣點
function ball(){
  if(!ballPoints){ballPoints=[];const N=3000;
    for(let i=0;i<N;i++){const z=1-2*(i+0.5)/N,a=i*2.399963,h=Math.sqrt(1-z*z),r=Math.cbrt((i*0.7548776662+0.5)%1);
      ballPoints.push([r*h*Math.cos(a),r*h*Math.sin(a),r*z]);}}
  return ballPoints;
}
const clusterSpots=(model,list)=>(list||[]).map(c=>({r:c.radius,density:c.density,
  at:mix3([c.cx,model.frame.tx],[c.cy,model.frame.ty],[c.cz||0,model.frame.s])}));
// 裂面上均勻的取樣點，用來算一條裂有多少落在石塊裡
function crackPoints(poly){
  const mid=mix3(...poly.map(p=>[1/poly.length,p])),out=[];
  poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],area=Math.hypot(...cross3(mix3([1,a],[-1,mid]),mix3([1,b],[-1,mid])));
    for(let u=0;u<4;u++)for(let v=0;v<4-u;v++){const x=(u+1/3)/4,y=(v+1/3)/4;
      out.push({p:mix3([1-x-y,mid],[x,a],[y,b]),w:area});}});
  return out;
}
// 一組切割面圍出來的石塊裡有什麼
function pieceContents(stone,model,cuts){
  const it=stone.interior.structure,cotton=clusterSpots(model,it.cottonClusters),black=clusterSpots(model,it.blackSpotClusters);
  let n=0,band=0,fluff=0;
  for(const p of ball()){if(!inPiece(cuts,p))continue;
    n++;band+=colorAt(model,p).band;fluff+=0.1;
    for(const c of cotton){const d=(p[0]-c.at[0])**2+(p[1]-c.at[1])**2+(p[2]-c.at[2])**2;fluff+=c.density*Math.exp(-d/(c.r*c.r));}}
  const cracks=model.cracks.map(c=>{let all=0,own=0;
    for(const {p,w} of crackPoints(c.poly)){all+=w;if(inPiece(cuts,p))own+=w;}return all?own/all:0;});
  return {n,band:n?band/n:0,fluff:n?fluff/n:0,cracks,black:black.map(c=>inPiece(cuts,c.at)?1:0)};
}
// 濃度越集中越值錢（指數 >1），瑕疵越集中越不礙事（指數 <1）；平均分配時剛好等於原石，所以亂切不會多賺。
const COLOR_FOCUS=2,FLAW_FOCUS=0.5;
const sum=list=>list.reduce((a,b)=>a+b,0);
function pieceFlaw(stone){
  const {share,cotton,cracks,black}=stone.piece;
  const part=list=>list.length?(sum(list)/list.length/share)**FLAW_FOCUS:1;
  return stone.cracks*0.13*part(cracks)+stone.cotton*0.22*cotton**FLAW_FOCUS+stone.blackSpots*0.05*part(black);
}
// 這塊料自己的裂、棉、黑點；沒切過的石頭就是整顆的數字
export function contents(stone){
  if(stone.carved&&stone.carved.own){const {cracks,cotton,black,dark=0}=stone.carved.own;return {dark,cracks:cracks.length,cotton,blackSpots:black,crackTypes:[...cracks],color:1};}
  const types=(stone.traits&&stone.traits.crackTypes)||[];
  if(!stone.piece)return {cracks:stone.cracks,cotton:stone.cotton,blackSpots:stone.blackSpots,crackTypes:[...types],color:1};
  const {cracks,black,cotton,color}=stone.piece,own=cracks.map((f,i)=>f>0.1?i:-1).filter(i=>i>=0);
  return {cracks:own.length,cotton:Math.round(clamp(stone.cotton*cotton,0,1)*100)/100,blackSpots:sum(black),
    crackTypes:own.map(i=>types[i]||'小綹'),color};
}
export const colorFocus=stone=>{const c=stone.piece?stone.piece.color:1;
  return !stone.piece?'':c>=1.2?'色集中':c>=0.8?'色普通':c>=0.4?'色偏少':'幾乎沒色';};
const sliceModel=(stone,line)=>interior3D(stone,stone.piece?stone.piece.round:hasPlane(line));
// 切割面左側（n·p<d）佔這塊石頭的體積比例；3D 會直接量模型，這裡是沒有模型時的估算
export function sliceShare(stone,line){
  if(line&&Number.isFinite(line.ratio))return clamp(line.ratio,0,1);
  const {n,d}=cutPlane(stone,line,sliceModel(stone,line)),cuts=stone.piece?stone.piece.cuts:[];
  let all=0,low=0;for(const p of ball())if(inPiece(cuts,p)){all++;if(dot3(n,p)<d)low++;}
  return all?low/all:0;
}
// 這一刀切出來的面：只有落在石塊裡的部分才看得到
export function sliceFace(stone,line){
  const model=sliceModel(stone,line),plane=cutPlane(stone,line,model),{n,d}=plane,cuts=stone.piece?stone.piece.cuts:[];
  const u=unit3(cross3(n,Math.abs(n[1])<0.9?[0,1,0]:[1,0,0])),v=cross3(n,u),R=Math.sqrt(1-d*d);let band=0,seen=0;
  for(let i=0;i<400;i++){const r=R*Math.sqrt((i+0.5)/400),a=i*2.399963,p=mix3([d,n],[r*Math.cos(a),u],[r*Math.sin(a),v]);
    if(inPiece(cuts,p)){seen++;band+=colorAt(model,p).band;}}
  const crackTypes=faceCracks(model,plane).filter(c=>{let in1=0;
    for(let k=0;k<=8;k++)if(inPiece(cuts,mix3([1-k/8,c.a],[k/8,c.b])))in1++;return in1>=3;}).map(c=>c.type);
  const color=seen?band/seen:0,notes=[];
  notes.push(color>0.32?'切面見色，色帶就在這一面':color>0.16?'切面帶色，但不集中':'切面顏色平淡');
  if(crackTypes.length)notes.push(`切面露出 ${crackTypes.length} 條${[...new Set(crackTypes)].join('、')}，下刀時沿裂崩了一些料`);
  else notes.push('切面沒有露裂');
  return {plane:{n:n.map(r4),d:r4(d)},color:r3(color),crackTypes,notes};
}
const r4=v=>Math.round(v*1e4)/1e4;
export const SLICE_LOSS=0.02,CRACK_LOSS=0.05,THIN_SLICE=0.05;
// 切成兩塊後各自的 piece。兩塊的色與棉按體積加權後等於切之前，不會憑空多出來。
function splitPiece(stone,line){
  const face=sliceFace(stone,line),model=sliceModel(stone,line),ratio=sliceShare(stone,line);
  const from=stone.piece||{round:hasPlane(line),rootId:stone.id,rootKg:stone.weightKg,cuts:[],share:1,color:1,cotton:1};
  const parts=[-1,1].map(side=>{const cuts=[...from.cuts,{...face.plane,side}];
    return {share:from.share*(side<0?ratio:1-ratio),cuts,has:pieceContents(stone,model,cuts)};});
  const even=(key,before)=>{const total=parts.reduce((a,p)=>a+p.share*p.has[key],0),k=total?from.share*before/total:0;
    return parts.map(p=>total?p.has[key]*k:before);};
  const color=even('band',from.color),cotton=even('fluff',from.cotton),left=cutsLeft(stone)-1;
  return {face,ratio,pieces:parts.map((p,i)=>({round:from.round,rootId:from.rootId,rootKg:from.rootKg,cuts:p.cuts,
    share:p.share,color:color[i],cotton:cotton[i],cracks:p.has.cracks,black:p.has.black,left,
    face:{color:face.color,crackTypes:face.crackTypes,notes:face.notes}}))};
}
// 存檔裡的 piece 壞掉就回傳 null
function checkPiece(p,stone){
  if(!p||typeof p!=='object'||!Array.isArray(p.cuts)||!p.cuts.length||p.cuts.length>MAX_CUTS||typeof p.rootId!=='string')return null;
  if(!p.cuts.every(c=>c&&hasPlane({plane:c})&&Math.abs(c.side)===1))return null;
  const list=(a,n)=>Array.from({length:n},(_,i)=>num(Array.isArray(a)?a[i]:0,0,0,1)),f=p.face&&typeof p.face==='object'?p.face:{};
  const text=a=>Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,8):[];
  return {round:p.round!==false,rootId:p.rootId,rootKg:num(p.rootKg,stone.weightKg,0.05,60),
    cuts:p.cuts.map(c=>({n:c.n,d:clamp(c.d,-0.97,0.97),side:c.side})),share:num(p.share,0.5,0.0001,1),
    color:num(p.color,1,0,20),cotton:num(p.cotton,1,0,20),
    cracks:list(p.cracks,stone.interior.crackLines.length),black:list(p.black,stone.interior.structure.blackSpotClusters.length),
    left:Math.floor(num(p.left,0,0,MAX_CUTS-1)),face:{color:num(f.color,0,0,1),crackTypes:text(f.crackTypes),notes:text(f.notes)}};
}
// 平面圖上石塊被切掉的邊：nx·x+ny·y 與 off 比較，side 是留下的那一側（unit 座標）
export function flatCuts(stone){
  if(!stone.piece)return [];
  const f=interior3D(stone).frame;
  return stone.piece.cuts.map(c=>{
    const a=Math.atan2(-dot3(c.n,f.tx)/f.ky,dot3(c.n,f.ty)/Math.max(0.05,f.kx));
    return {nx:-Math.sin(a),ny:Math.cos(a),off:clamp(c.d,-0.6,0.6),side:c.side};});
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
export function appraise(stone,marketMult=1){
  if(stone.divine)return {total:Infinity,priceless:true,
    breakdown:[{label:(stone.name||'神石')+'・無價（不可出售）',value:Infinity}]};
  if(stone.carved){                                // 雕刻成品有自己的價格，雕好時定下底價，再隨款式行情走
    const {style,net,base,quote}=stone.carved,rows=[];let run=0;
    const add=(label,to)=>{const value=Math.round(to)-Math.round(run);run=to;rows.push({label,value});};
    add(`淨料（${style}）`,net);add('取料與雕工',base);add(`${style}行情 ×${quote.toFixed(2)}`,base*quote);
    if(marketMult!==1)add('市場行情',base*quote*marketMult);
    return {total:Math.round(run),breakdown:rows};}
  // 石塊按佔原石的體積比例分攤原石的價值，不用自己的重量重算（否則切越碎越貴）
  const piece=stone.piece,own=contents(stone);
  const speciesVal=2600*Math.pow(piece?piece.rootKg:stone.weightKg,0.82)*stone.speciesMult*(piece?piece.share:1);
  const colorVal=(stone.colorMult-1)*0.55*(piece&&stone.colorMult>1?piece.color**COLOR_FOCUS:1);
  const flaw=piece?(piece.flaw??pieceFlaw(stone)):stone.cracks*0.13+stone.cotton*0.22+stone.blackSpots*0.05;
  // 逐項累加並以累計值取整，明細加總必定等於總價。
  const breakdown=[];let run=0;
  const add=(label,delta,always=false)=>{const before=Math.round(run);run+=delta;
    const value=Math.round(run)-before;if(value!==0||always)breakdown.push({label,value});};
  const scale=(label,mult)=>add(label,run*((mult||1)-1));
  const qp=qualityProfile(stone);
  add(`種（${qp.zhong}・${stone.weightKg} kg）`,speciesVal,true);
  add(`水（${qp.waterLabel}）`,speciesVal*stone.water*0.9,true);
  add(`色（${stone.color}・正${qp.color.zheng}濃${qp.color.nong}陽${qp.color.yang}勻${qp.color.yun}${piece?'・'+colorFocus(stone):''}）`,
    speciesVal*colorVal,true);
  add(`工（取料潛力 ${qp.gong}/100）`,speciesVal*stone.carvePotential*0.35,true);
  add(`瑕疵扣減（棉 ${Math.round(own.cotton*100)}%/裂 ${own.cracks}/黑點 ${own.blackSpots}）`,-speciesVal*flaw,true);
  scale(`場口（${stone.origin}）`,stone.originMult);
  scale('擦窗明料效應',stone.windowMult);
  scale(piece?'鋸路與崩裂損耗':'下刀位置效應',stone.cutMult);
  scale('拋光光澤',stone.polishMult);
  if(run<150)add('殘料保底',150-run);
  scale(`雕刻成品（${stone.carvedAs||''}）`,stone.carveMult);
  if(stone.scaleMult&&stone.scaleMult!==1)scale('大料規模',stone.scaleMult);
  if(stone.treated)scale('B貨折扣',0.3);
  scale('市場行情',marketMult);
  return {total:Math.round(run),breakdown};
}

// 還沒收刀的石塊只看得到切面，給一個大概的範圍：色與瑕疵都往好、壞各抓一點，不透露真正的內容
export function guessPiece(stone,marketMult=1){
  const seen=stone.piece.face.crackTypes.length,at=(color,flaw)=>appraise({...stone,piece:{...stone.piece,color,flaw}},marketMult).total;
  const tidy=v=>v<10000?Math.round(v/100)*100:Math.round(v/1000)*1000;
  return {low:tidy(at(0.4,0.5+seen*0.1)),high:tidy(at(1.4,0))};
}

// Inspection signals: noisy readings of hidden traits.

export function tapReading(stone,rng){
  // More cracks -> duller, lower pitch.
  const {cracks}=contents(stone),pitch=Math.round(2100-cracks*330+(rng()-0.5)*260);
  const label=cracks===0?'清脆如磬':cracks<=1?'尚算清脆':cracks<=2?'略帶悶聲':'沉悶，恐有大裂';
  return {pitch:clamp(pitch,500,2600),label};
}


export const BUYERS=[
 {name:'老周（玉商）',style:'出價穩健，看種水',bias:0.84,negotiate:0.5},
 {name:'林小姐（設計師）',style:'愛鮮豔色與春帶彩',bias:0.90,negotiate:0.4},
 {name:'陳先生（收藏家）',style:'只收冰種以上精品',bias:0.92,negotiate:0.25},
 {name:'吳師傅（雕刻師）',style:'看重取料與雕刻潛力',bias:0.80,negotiate:0.65},
 {name:'阿凱（轉售商）',style:'出價快但壓價狠',bias:0.72,negotiate:0.55},
];
export function buyerOffers(stone,value,rng,reputation=0,appraiserLevel=0){appraiserLevel=clamp(appraiserLevel,0,3);reputation=clamp(reputation,0,20);
  return BUYERS.map(b=>{
    let bias=b.bias+(rng()-0.5)*0.16+reputation*0.002+appraiserLevel*0.02;
    if(b.name.includes('林小姐')&&stone.colorMult>=2.8)bias+=0.10;
    if(b.name.includes('吳師傅'))bias+=stone.carvePotential*0.14;
    if(b.name.includes('陳先生')&&stone.speciesMult>=6)bias+=0.12;
    if(b.name.includes('陳先生')&&stone.speciesMult<2.6)bias-=0.25;
    if(b.name.includes('老周')&&stone.speciesMult>=6)bias+=0.05;
    return {buyer:b.name,style:b.style,offer:Math.max(100,Math.round(value*bias/100)*100),negotiateChance:b.negotiate};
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
// 這塊料真的符合該買家在意的點，講道理才站得住腳
const BUYER_FITS={
 '老周（玉商）':s=>s.water>=0.55,'林小姐（設計師）':s=>s.colorMult>=2.8,'陳先生（收藏家）':s=>s.speciesMult>=6,
 '吳師傅（雕刻師）':s=>s.carvePotential>=0.6,'阿凱（轉售商）':(s,mult)=>mult>=1.05,
};
const buyerKey=offer=>BUYER_LINES[offer.buyer]?offer.buyer:'老周（玉商）';
function lineTags(offer,stone,mult){
  const {cracks,cotton}=contents(stone),c=stone.color||'',kg=stone.weightKg||1,fits=BUYER_FITS[buyerKey(offer)](stone,mult);
  return new Set([fits?'fit':'weak',stone.carvedAs?'carved':'raw',/綠|春帶彩/.test(c)&&'green',/紫|春帶彩/.test(c)&&'purple',
    /白/.test(c)&&'pale',cracks>=2&&'crack',cracks===0&&'clean',cotton>=0.5&&'cotton',
    kg>=5&&'big',kg<=1&&'small',mult>=1.05&&'hot',mult<=0.95&&'cold']);
}
// 挑一句沒說過的；全都說過了，就從最久沒說的三分之一裡挑。貼合當下情況的句子優先。
// said 記在存檔裡：每一組台詞說過的編號，舊的在前。
export function pickLine(said,key,lines,tags,rng){
  const used=Array.isArray(said[key])?said[key]:[],able=[];
  lines.forEach((line,i)=>{const at=line.indexOf('|');
    if(at<0||line.slice(0,at).split('+').every(t=>tags.has(t)))able.push({i,text:line.slice(at+1),apt:at>=0});});
  let from=able.filter(l=>!used.includes(l.i));
  if(!from.length)from=able.sort((a,b)=>used.indexOf(a.i)-used.indexOf(b.i)).slice(0,Math.ceil(able.length/3));
  const apt=from.filter(l=>l.apt);
  if(apt.length&&rng()<0.5)from=apt;
  const one=from[Math.min(from.length-1,Math.floor(rng()*from.length))];
  said[key]=[...used.filter(i=>i!==one.i),one.i];
  return one.text;
}
const fillLine=(line,stone,p,q,o)=>line.replaceAll('{p}',fmt$(p)).replaceAll('{q}',fmt$(q)).replaceAll('{o}',fmt$(o))
  .replaceAll('{物}',stone.carvedAs?'這件'+stone.carvedAs:'這塊料').replaceAll('{件}',stone.carvedAs||'')
  .replaceAll('{色}',stone.color||'').replaceAll('{種}',stone.species||'').replaceAll('{地}',(stone.origin||'').replace('緬甸',''));
// 打開議價時買家的第一句；同一塊料第二次再談，不會又從頭自我介紹
export function haggleGreeting(offer,stone,rng,marketMult=1,said={}){
  const key=buyerKey(offer),tags=lineTags(offer,stone,marketMult);
  const open=offer.met||!offer.line?fillLine(pickLine(said,key+'again',BUYER_LINES[key].again,tags,rng),stone):offer.line;
  offer.met=true;
  return open+fillLine(pickLine(said,'offer',OFFER_LINES,tags,rng),stone,0,0,offer.offer);
}
// 成交後買家的道別
export function buyerFarewell(offer,rng,said={}){
  const key=buyerKey(offer);
  return `${offer.buyer.split('（')[0]}：「${pickLine(said,key+'deal',BUYER_LINES[key].deal,new Set(),rng)}」`;
}
// 開價範圍：比目前出價高，最多比第一次出價高三成
export function haggleRange(offer){
  const base=offer.base||offer.offer,step=base<5000?10:100;
  const min=offer.offer+step;
  return {base,step,min,max:Math.max(min,Math.floor(base*(1+HAGGLE_MAX)/step)*step)};
}
export const haggleOpen=offer=>!offer.left&&!offer.negotiated;
// 回傳 {result:'accept'|'counter'|'refuse'|'angry', say, reply}；結果直接寫進 offer。
// said：說過的台詞（state.haggleSaid），用來避免重複。
export function haggle(offer,stone,{tone='polite',price},rng,marketMult=1,said={}){
  if(!haggleOpen(offer))return {ok:false,reason:offer.left?'對方已經離開了':'對方不願意再談了'};
  const key=buyerKey(offer),who=BUYER_LINES[key],{base,step,min,max}=haggleRange(offer);
  if(!Number.isFinite(price))return {ok:false,reason:'請先開價'};
  if(!HAGGLE_TONES.some(t=>t.id===tone))tone='polite';
  const ask=clamp(Math.round(price/step)*step,min,max),pct=(ask-base)/base;
  const tags=lineTags(offer,stone,marketMult),fits=tags.has('fit'),bluff=tone==='reason'&&!fits;
  offer.base=base;offer.rounds=(offer.rounds||0)+1;
  const last=offer.rounds>=HAGGLE_ROUNDS;
  tags.add(offer.rounds>1?'later':'first');if(!last&&tone!=='firm')tags.add('open');
  if(offer.lastAsk)tags.add(ask<offer.lastAsk?'down':ask>offer.lastAsk?'up':'same');
  if(pct>0.18)tags.add('high');else if(pct<=0.06)tags.add('low');
  offer.lastAsk=ask;
  const line=(name,lines,q=ask)=>fillLine(pickLine(said,name,lines,tags,rng),stone,ask,q,offer.offer);
  const say=tone==='reason'?line(key+'say',REASON_LINES[key]):line(tone,PLAYER_LINES[tone]);
  // 買家的話＝（有時）先回應你的口氣＋正題
  const talk=(kind,q)=>(kind!=='bluff'&&rng()<0.45?line(key+'to-'+tone+(bluff?'-':''),bluff?who.firm:who[tone]):'')+line(key+kind,who[kind],q);
  const temper={polite:0.3,reason:bluff?2:1,firm:3}[tone];
  const angry=clamp((0.003+Math.max(0,pct-0.1)*0.05)*temper,0,0.03);
  const agree=clamp((offer.negotiateChance??0.5)*0.9+{polite:0,reason:bluff?-0.12:0.14,firm:0.06}[tone]-pct*3.4,0.01,0.85);
  const roll=rng();
  const end=(result,reply)=>({ok:true,result,say,reply,ask,price:offer.offer});
  if(roll<angry){offer.left=true;return end('angry',line(key+'angry',who.angry));}
  if(roll<angry+(1-angry)*agree){offer.offer=ask;offer.negotiated=true;return end('accept',talk('accept'));}
  if(rng()<(bluff||pct>0.18?0.08:0.26)){
    const raise=(ask-offer.offer)*(0.25+rng()*0.25),cap=base*1.08;
    const mid=Math.floor(Math.min(cap,offer.offer+raise)/step)*step;
    if(mid>offer.offer){
      offer.offer=mid;if(last)offer.negotiated=true;
      return end('counter',talk('counter',mid)+(last?line('final',FINAL_LINES):''));}
  }
  if(last||tone==='firm')offer.negotiated=true;
  return end('refuse',talk(bluff?'bluff':'refuse')+(offer.negotiated?line(key+'last',who.last):''));
}

// ---- 雕刻：在切面上排圖案，一塊玉石可以雕出好幾件 ----
// lo～hi 是款式行情的固定範圍，每天在裡面變動；fees 是小、中、大件的工費；needs 是這款看重的玉質（0～1）。
// risk 是款式本身的崩口機率，畫面只顯示低中高；其他風險與位置好壞都不告訴玩家。
export const CARVE_PRODUCTS=[
 {name:'平安扣',show:1,lo:1.00,hi:1.20,risk:0.04,level:'低',fees:[400,800,1700],wants:'水、底',needs:q=>(q.water+q.base)/2},
 {name:'吊墜',show:0.75,lo:1.00,hi:1.30,risk:0.06,level:'低',fees:[500,1000,2200],wants:'色',needs:q=>q.color},
 {name:'玉牌',show:0.75,lo:1.05,hi:1.25,risk:0.08,level:'低',fees:[600,1200,2600],wants:'底、少裂',needs:q=>(q.base+q.crack)/2},
 {name:'手鐲',show:1,lo:1.05,hi:1.45,risk:0.12,level:'中',fees:[750,1500,3200],wants:'水、少裂',needs:q=>(q.water+q.crack)/2},
 {name:'貔貅',show:0.5,lo:1.05,hi:1.45,risk:0.12,level:'中',fees:[900,1800,3900],wants:'色、種',needs:q=>(q.color+q.species)/2},
 {name:'觀音牌',show:0.75,lo:1.05,hi:1.55,risk:0.14,level:'高',fees:[1000,2000,4300],wants:'種、水',needs:q=>(q.species+q.water)/2},
 {name:'擺件',show:0.5,lo:1.00,hi:1.70,risk:0.18,level:'高',fees:[1250,2500,5400],wants:'不挑料',needs:()=>0.5},
];
export const carveStyle=name=>CARVE_PRODUCTS.find(p=>p.name===name);
export const CARVE_SIZES=['小','中','大'];
export const CARVE_PER_FACE=6,CARVE_YIELD=0.53,CARVE_FAME=0.5;
const CARVE_FILL=[0.09,0.17,0.34];                 // 小、中、大件各佔切面多少
const CARVE_RIM=0.955,CARVE_GAP=0.03;              // 離皮殼、兩件之間要留的鋸路（以切面半徑計）
// 款式行情：同一天固定，和前兩天連著走，不會一天一個樣
export function carveQuote(name,day){
  const p=carveStyle(name),u=d=>mulberry32(hashSeed('carve'+name+d))();
  const at=clamp((u(day)*0.5+u(day-1)*0.3+u(day-2)*0.2-0.5)*1.5+0.5,0,1);
  return Math.round((p.lo+(p.hi-p.lo)*at)*100)/100;
}
// 收著的成品跟著當天行情走
export function syncCarveQuotes(state){
  for(const st of [...state.inventory,...state.collection])if(st.carved){
    if(carveStyle(st.carved.style))st.carved.quote=carveQuote(st.carved.style,state.day);else delete st.carved;}
}
export const carveFitOf=(stone,name)=>0.85+0.3*clamp(carveStyle(name).needs(qualityRatio(stone)),0,1);
export const carveFitLabel=(stone,name)=>{const f=carveFitOf(stone,name);return f>=1.05?'適合':f>=0.97?'普通':'不適合';};

// 切面：polar 是輪廓（從 c 往外每隔一個角度的距離），o、x、y 把切面上的位置換成石頭內部的單位球座標，
// z 是往料裡走一單位、into 是切面的朝向，walls 是這塊料的其他切面，share 是這一面底下的料佔這塊玉石的比例。3D 會給真正的輪廓，沒有 3D 時用球面估算。
export function carveFaces(stone){
  const cuts=stone.piece?stone.piece.cuts:null,round=stone.piece?stone.piece.round:hasPlane(stone.cutLine),model=interior3D(stone,round);
  const make=(key,name,{n,d},side,share)=>{
    const u=unit3(cross3(n,Math.abs(n[1])<0.9?[0,1,0]:[1,0,0])),v=cross3(n,u),R=Math.sqrt(1-d*d),others=(cuts||[]).filter((c,i)=>i!==key);
    const o=n.map(a=>a*d),at=(x,y)=>mix3([1,o],[x,u],[y,v]);
    let c=[0,0],k=0;for(let i=0;i<300;i++){const r=R*Math.sqrt((i+0.5)/300),a=i*2.399963,p=[r*Math.cos(a),r*Math.sin(a)];
      if(inPiece(others,at(...p))){c=[c[0]+p[0],c[1]+p[1]];k++;}}
    c=c.map(a=>a/(k||1));
    const polar=Array.from({length:96},(_,i)=>{const a=i*Math.PI/48;let r=0;
      while(r<2){const p=[c[0]+(r+0.02)*Math.cos(a),c[1]+(r+0.02)*Math.sin(a)];
        if(Math.hypot(...p)>R*0.92||!inPiece(others,at(...p)))break;r+=0.02;}return Math.max(0.02,r);});
    return {key,name,c,polar,o,x:u,y:v,z:n.map(a=>a*(side<0?-1:1)),into:n.map(a=>a*(side<0?-1:1)),walls:others,share};};
  if(cuts)return cuts.map((c,i)=>make(i,`切面 ${i+1}`,{n:unit3(c.n),d:c.d},c.side,1));
  const plane=cutPlane(stone,stone.cutLine,model),ratio=clamp(sliceShare(stone,stone.cutLine),0.03,0.97);
  return [make(0,'左半',plane,-1,ratio),make(1,'右半',plane,1,1-ratio)];
}
const rimAt=(face,a)=>{const n=face.polar.length,i=((a/(Math.PI*2)*n)%n+n)%n,k=Math.floor(i);
  return face.polar[k]+(face.polar[(k+1)%n]-face.polar[k])*(i-k);};
const rimPoly=face=>face.polar.map((r,i)=>{const a=i*Math.PI*2/face.polar.length;return [face.c[0]+r*Math.cos(a),face.c[1]+r*Math.sin(a)];});
const faceSizes=new WeakMap();
const faceSize=face=>{let s=faceSizes.get(face);if(!s){const area=polyArea(rimPoly(face));faceSizes.set(face,s={area,R:Math.sqrt(area/Math.PI)});}return s;};
// 圖案一單位等於切面上多長：同樣是中件，每一款用的料一樣多
export const carveScale=(face,item)=>Math.sqrt(CARVE_FILL[item.size]*faceSize(face).area/CARVE_ART[item.style].area);
const layItem=(face,item)=>placed({...item,k:carveScale(face,item)});
const insideRim=(face,q)=>q.poly.every(([x,y])=>{const u=x-face.c[0],v=y-face.c[1];return Math.hypot(u,v)<=rimAt(face,Math.atan2(v,u))*CARVE_RIM;});
// 這一件不能放在這裡的原因；others 是同一面的其他件
export function carveClash(face,item,others){
  const q=layItem(face,item);
  if(!insideRim(face,q))return '超出玉肉';
  const gap=CARVE_GAP*faceSize(face).R;
  if(others.some(o=>tooClose(q,layItem(face,o),gap)))return '和別件重疊';
  return deepEnough(face,item,q)?null:'底下玉肉不夠厚';
}
// ---- 成品的身形：carve-body.js 是從 3D 模型量出來的，一單位等於圖案一單位 ----
// 最高點貼著切面，往料裡挖 front＋back 這麼深
const bodyGrid={};
const bodyAt=(style,u,v)=>{const g=bodyGrid[style]??=new Map(CARVE_BODY[style].pts.map(p=>[p[0]+p[1]*1000,p]));
  return g.get(Math.round(u/8)*8+Math.round(v/8)*8000);};
const intoStone=(face,x,y,t)=>mix3([1,face.o],[x,face.x],[y,face.y],[t,face.z]);
// 皮殼離石頭中心多遠：切面邊緣看得到皮殼的地方直接量；邊緣是另一個切面時用保守值
const skinAt=new WeakMap();
const skinRim=(face,a)=>{let s=skinAt.get(face);
  if(!s)skinAt.set(face,s=face.polar.map((r,i)=>{const w=i*Math.PI*2/face.polar.length,at=k=>intoStone(face,face.c[0]+r*k*Math.cos(w),face.c[1]+r*k*Math.sin(w),0);
    return inPiece(face.walls||[],at(1.05))?Math.hypot(...at(1)):0.92;}));
  const n=s.length;return s[((Math.round(a/(Math.PI*2)*n)%n)+n)%n];};
// 整件的前後表面都要落在玉肉裡
function deepEnough(face,item,q){
  const b=CARVE_BODY[item.style],k=carveScale(face,item);
  const ok=([x,y],t)=>{const p=intoStone(face,x,y,t*k);return Math.hypot(...p)<=skinRim(face,Math.atan2(y-face.c[1],x-face.c[0]))*0.99&&inPiece(face.walls||[],p);};
  return q.poly.every(p=>ok(p,b.front))&&b.pts.every(([u,v,f,g])=>{const p=q.at([u,v]);return ok(p,b.front-f)&&ok(p,b.front+g);});
}
// 實際尺寸：由原石重量與翡翠密度換算。長寬厚是公分，net 成品淨重、block 挖出來的坯料都是公斤
const JADE_DENSITY=3.33;                           // 每立方公分幾克
export function carveSize(stone,face,item){
  const a=CARVE_ART[item.style],b=CARVE_BODY[item.style],kg=stone.piece?stone.piece.rootKg:stone.weightKg;
  const cube=Math.abs(dot3(face.x,cross3(face.y,face.z)))*kg*1000/JADE_DENSITY/(Math.PI*4/3*(face.fill||1)),c=carveScale(face,item)*Math.cbrt(cube);
  const span=i=>{const v=a.outline.map(p=>p[i]);return (Math.max(...v)-Math.min(...v))*c;},heavy=c**3*JADE_DENSITY/1000,deep=b.front+b.back;
  return {size:[span(0),span(1),deep*c].map(v=>Math.round(v*10)/10),net:b.volume*heavy,block:a.area*deep*heavy};
}
// 新圖案放哪裡：大件放中間；中、小件從外圍開始靠邊放，留出空位給下一件。直的放不下就轉個角度，都不行回傳 null
export function carveSpot(face,item,others){
  const R=faceSize(face).R;
  for(let step=0;step<=16;step++){const ring=item.size===2?step:16-step;for(let i=0;i<(ring?ring*6:1);i++){
    const a=i*Math.PI*2/(ring*6||1)-Math.PI/2,x=face.c[0]+ring*R*0.08*Math.cos(a),y=face.c[1]+ring*R*0.08*Math.sin(a);
    for(const rot of [0,Math.PI/2,Math.PI/4,-Math.PI/4]){const at={...item,x,y,rot};if(!carveClash(face,at,others))return at;}}}
  return null;
}
const CRACK_HARM={大裂:1,小綹:0.6,夾皮綹:0.6,內綹:0.6};
const faceTone=(model,face,p)=>{const c=colorAt(model,mix3([1,face.o],[p[0],face.x],[p[1],face.y]));return Math.min(1.2,c.band+c.patch);};
// 每一件的用料、表面的色、穿過它的裂，全部照它在石頭裡的真實位置讀。只給規則用，畫面不顯示。
const SPOT_HARM=12;                                // 黑點每多蓋住表面 1% 扣 12%
// 玉肉裡的黑點和棉：小點散在各處，另外有幾個大團。位置、大小和切面、成品上畫出來的是同一批。
// r 是正切過去時的半徑，thick 是離表面多近才看得到，w 是濃度，soft 表示越偏越淡；大團都長在石頭中間，often 是碰到的機會為平均的幾倍（實測）
function blotchesOf(stone,model){
  const next=mulberry32((stone.shapeSeed^0x2b7d)>>>0),it=stone.interior.structure,cuts=stone.piece?stone.piece.cuts:[],share=stone.piece?stone.piece.share:1;
  const some=(n,make)=>{const out=[];for(let i=0;i<n;i++){const h=next()*2-1,a=next()*Math.PI*2,r=Math.cbrt(next()),w=Math.sqrt(1-h*h);out.push({at:[r*w*Math.cos(a),r*h,r*w*Math.sin(a)],...make(next()),part:1});}return out;};
  const big=(list,size,w,often)=>clusterSpots(model,list).filter(c=>inPiece(cuts,c.at)).map(c=>({at:c.at,r:c.r*size/256,thick:c.r+0.04,w:w*(c.density||0.6),soft:true,part:share/often}));
  const cotton=some(stone.cotton*300,s=>({r:(8+s*30)/256,thick:0.09,w:0.45,soft:true})),black=some(stone.blackSpots*110,s=>({r:(1.6+s*4)/256,thick:0.06,w:0.85}));
  return {cotton:cotton.concat(big(it.cottonClusters,430,0.5,2.1)),black:black.concat(big(it.blackSpotClusters,172,0.7,3.1))};
}
const DISC=[[0,0],...Array.from({length:12},(_,i)=>{const r=i<4?0.45:0.85,a=i*2.4;return [r*Math.cos(a),r*Math.sin(a)];})];
// 一批黑點或棉蓋住成品表面多少（0～1）：大的蓋得多、小的蓋得少。usual 是同一塊料隨便擺會蓋到多少。flat：只看還沒雕的切面
function coverOn(blotches,f,item,k,b,flat){
  const C=f.z.map(v=>v*k),yz=cross3(f.y,C),zx=cross3(C,f.x),xy=cross3(f.x,f.y),det=dot3(f.x,yz),long=Math.hypot(...C),co=Math.cos(item.rot||0),si=Math.sin(item.rot||0),sides=[0,0];
  let count=0,usual=0;
  for(const q of blotches){usual+=q.r*q.r*q.thick*q.w*(q.soft?0.88:1)*Math.hypot(...xy)/q.part;
    const w=mix3([1,q.at],[-1,f.o]),t=dot3(w,xy)/det,X=dot3(w,yz)/det-item.x,Y=dot3(w,zx)/det-item.y,u=(X*co+Y*si)/k,v=(Y*co-X*si)/k,r=q.r/k;
    if(Math.abs(u)>60||Math.abs(v)>60)continue;
    const h=bodyAt(item.style,u,v)||[0,0,0,0];let any=false;
    (flat?[t]:[t-b.front+h[2],t-b.front-h[3]]).forEach((d,side)=>{const off=d*long/q.thick;if(Math.abs(off)>=1)return;
      const a=Math.sqrt(1-off*off),on=DISC.filter(([x,y])=>bodyAt(item.style,u+x*r*a,v+y*r*a)).length/DISC.length;
      if(on){any=true;sides[side]+=Math.PI*(r*a)**2*on*q.w*(q.soft?a:1);}});
    if(any)count++;}
  const area=b.pts.length*64;
  return {count,front:sides[0]/area,back:sides[1]/area,all:(sides[0]+sides[1])/area/(flat?1:2),usual};
}
export function carveReadings(stone,faces,items){
  const usualCotton=contents(stone).cotton;
  const round=stone.piece?stone.piece.round:hasPlane(stone.cutLine),model=interior3D(stone,round);
  const spots=blotchesOf(stone,model);
  const toneOf=p=>{const c=colorAt(model,p);return Math.min(1.2,c.band+c.patch);};
  let mean=0,seen=0;
  for(const f of faces)for(let i=0;i<120;i++){const r=Math.sqrt((i+0.5)/120),a=i*2.399963,k=rimAt(f,a)*r;
    mean+=faceTone(model,f,[f.c[0]+k*Math.cos(a),f.c[1]+k*Math.sin(a)]);seen++;}
  mean/=seen||1;
  return items.map(item=>{
    const f=faces.find(x=>x.key===item.face),q=layItem(f,item),k=carveScale(f,item),b=CARVE_BODY[item.style],deep=b.front+b.back;
    const at=(u,v,t)=>{const [x,y]=q.at([u,v]);return intoStone(f,x,y,t*k);};
    const shown=b.pts.flatMap(([u,v,h,g])=>[at(u,v,b.front-h),at(u,v,b.front+g)]);          // 前後表面上的點
    const locOf=ps=>clamp(0.5+0.5*(ps.reduce((s,p)=>s+toneOf(p),0)/ps.length+0.08)/(mean+0.08),0.6,1.5),loc=locOf(shown);
    // 裂：在件的厚度裡切五層，看裂面落在料上的長度
    const n=unit3(f.into),step=dot3(n,f.z)*k,xx=dot3(f.x,f.x),yy=dot3(f.y,f.y),xy=dot3(f.x,f.y),det=xx*yy-xy*xy||1e-9,co=Math.cos(item.rot||0),si=Math.sin(item.rot||0);
    const on=(p,t)=>{const w=mix3([1,p],[-1,f.o],[-t*k,f.z]),a=dot3(w,f.x),c=dot3(w,f.y),x=(a*yy-c*xy)/det,y=(c*xx-a*xy)/det;
      if(!onJade([x,y],q))return false;
      const u=((x-item.x)*co+(y-item.y)*si)/k,v=((y-item.y)*co-(x-item.x)*si)/k,h=bodyAt(item.style,u,v);
      return h?t>=b.front-h[2]&&t<=b.front+h[3]:Math.abs(t-b.front)<deep*0.3;};
    const over=p=>{const w=mix3([1,p],[-1,f.o]),a=dot3(w,f.x),c=dot3(w,f.y),dx=(a*yy-c*xy)/det-item.x,dy=(c*xx-a*xy)/det-item.y;return !!bodyAt(item.style,(dx*co+dy*si)/k,(dy*co-dx*si)/k);};
    const wide=p=>{const a=dot3(p,f.x),c=dot3(p,f.y);return Math.hypot((a*yy-c*xy)/det,(c*xx-a*xy)/det);};
    // 一層裡的裂總共多長（佔這件的寬度）。最上面那層是還沒雕的切面：看得到的裂會留在成品正面，所以一定要算
    const kinds=new Map(),along=(t,inside)=>{let sum=0;
      for(const c of faceCracks(model,{n,d:dot3(n,f.o)+t*step})){let hit=0;
        for(let i=0;i<=60;i++)if(inside(mix3([1-i/60,c.a],[i/60,c.b]),t))hit++;
        if(hit){kinds.set(model.cracks.findIndex(m=>m.type===c.type&&m.poly===c.poly),c.type);sum+=(CRACK_HARM[c.type]||0.6)*hit/61*wide(mix3([1,c.b],[-1,c.a]))/(q.reach*2);}}
      return sum;};
    const top=along(0,over),layers=[top,...[0.1,0.3,0.5,0.7,0.9].map(part=>along(part*deep,on))];
    // 長度為主：越長越傷；條數為輔：每多一條就多一個容易裂開的起點
    const crack=clamp(Math.max(...layers)*0.6+layers.reduce((a,c)=>a+c,0)/6*0.4+kinds.size*0.04,0,1);
    // 乾淨程度：看黑點、棉蓋住多少表面，和整塊的平均比，比較乾淨就加價、比較髒就扣。素面的藏不住，紋路多的能把瑕疵藏進刻痕
    const cottonOf=m=>clamp(usualCotton*(m.usual?m.all/m.usual:1),0,1);
    const tidyOf=(d,m)=>1+(clamp((usualCotton-cottonOf(m))*0.5,-0.2,0.1)+clamp((d.usual-d.all)*SPOT_HARM,-0.3,0.05))*carveStyle(item.style).show;
    const dark=coverOn(spots.black,f,item,k,b),milk=coverOn(spots.cotton,f,item,k,b),cotton=Math.round(cottonOf(milk)*100)/100,tidy=tidyOf(dark,milk);
    // 玩家看得到的部分：只看圖案底下那塊切面，不讀內部。提示只能用這一份，實際價格和崩口照整件算
    const faceDark=coverOn(spots.black,f,item,k,b,true),faceMilk=coverOn(spots.cotton,f,item,k,b,true);
    const look={loc:locOf(b.pts.map(([u,v])=>at(u,v,0))),tidy:tidyOf(faceDark,faceMilk),
      crack:top>0};
    const size=carveSize(stone,f,item),r6=v=>Math.round(v*1e6)/1e6+0;
    return {look,tidy,cottony:cotton-usualCotton,dark,milk,share:f.share*CARVE_FILL[item.size],used:size.block/stone.weightKg,net:size.net,block:size.block,size3:size.size,loc,crack,hits:kinds.size,fit:carveFitOf(stone,item.style),
      own:{cracks:[...kinds.values()],cotton,black:dark.count,dark:Math.round(dark.all*1e4)/1e4},
      from:{o:f.o.map(r6),x:f.x.map(r6),y:f.y.map(r6),z:f.z.map(r6),at:[item.x,item.y,item.rot||0,k].map(r6),round},
      tint:Array.from({length:25},(_,i)=>{const u=(i%5-2)*22,v=(Math.floor(i/5)-2)*22,h=bodyAt(item.style,u,v);return Math.round(clamp(toneOf(at(u,v,h?b.front-h[2]:b.front)),0,1)*99);})};
  });
}
// 存檔裡成品的出處：在原石裡的位置、真實尺寸、自己的裂棉黑點。舊成品沒有，或資料壞掉就整份不用
function carvedOrigin(c){
  const f=c.from,o=c.own,nums=(a,n,lim)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=lim);
  if(!f||!o||!['o','x','y','z'].every(k=>nums(f[k],3,9))||!nums(f.at,4,9)||!(f.at[3]>0)||!nums(c.size3,3,999)||!Array.isArray(o.cracks))return {};
  return {size3:c.size3.map(Math.abs),block:num(c.block,0,0,60),
    own:{cracks:o.cracks.filter(t=>t in CRACK_HARM).slice(0,8),cotton:num(o.cotton,0,0,1),black:Math.floor(num(o.black,0,0,999)),dark:num(o.dark,0,0,1)},
    from:{o:f.o,x:f.x,y:f.y,z:f.z,at:f.at,round:f.round!==false}};
}
// 成品＝料價＋工價。料價看佔多少料，再依取料好壞（落在色上、款式對味、避開裂）拉開差距；工價把付的工費照手藝收回來。
// 行情另外乘。取料好壞用平方，所以隨便擺大約打平，挑好位置才賺，和雕幾件無關
const CARVE_JADE=0.7,CARVE_CRAFT=0.8;
export function carveWorth(whole,r,item){
  const good=r.loc*r.fit,clean=(1-0.4*r.crack)*r.tidy,plain=whole*r.share/CARVE_YIELD*CARVE_JADE;
  return {plain,worth:plain*good*good*clean+carveStyle(item.style).fees[item.size]*CARVE_CRAFT*good*Math.sqrt(clean)};
}
// 邊料越完整越值錢：幾乎沒動過的收九成，雕滿剩碎料只收兩成；永遠低於原價，賣邊料不會賺
export const scrapRate=reads=>0.2+0.7*(1-Math.min(1,reads.reduce((s,r)=>s+r.share,0)/CARVE_YIELD));
// 排圖案時給玩家看的取料好壞，只憑切面上看得到的
export const carveGrade=({look})=>{const q=look.loc*look.tidy*(look.crack?0.9:1);return q>=1.2?'佳':q>=0.95?'普通':'差';};
export const carveRisk=(style,crack)=>clamp(carveStyle(style).risk+crack*0.5,0,0.85);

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
export const rootId=stone=>stone.carved&&stone.carved.root?stone.carved.root:stone.piece?stone.piece.rootId:stone.id;
const rootCount=stones=>new Set(stones.map(rootId)).size;
// at：目前做到多少；need：目標。達到就算完成
export const QUESTS=[
 // 入門
 {id:'first',cat:'入門',name:'初試啼聲',desc:'開出第一塊玉石',reward:2000,need:1,at:s=>s.stats.opened},
 {id:'buy1',cat:'入門',name:'第一次出手',desc:'買入第一塊毛料',reward:1000,need:1,at:s=>s.stats.opened+s.inventory.length+s.collection.length},
 {id:'day7',cat:'入門',name:'撐過一週',desc:'來到第 7 天',reward:3000,need:7,at:s=>s.day},
 {id:'rep50',cat:'入門',name:'小有名氣',desc:'聲望達 50',reward:3000,need:50,at:s=>s.rep},
 // 探索
 {id:'open5',cat:'探索',name:'五石開門',desc:'累計開石 5 塊',reward:3000,need:5,at:s=>s.stats.opened},
 {id:'open10',cat:'探索',name:'十石俱開',desc:'累計開石 10 塊',reward:5000,need:10,at:s=>s.stats.opened},
 {id:'veteran',cat:'探索',name:'老江湖',desc:'累計開石 30 塊',reward:10000,need:30,at:s=>s.stats.opened},
 {id:'open60',cat:'探索',name:'賭石大師',desc:'累計開石 60 塊',reward:25000,need:60,at:s=>s.stats.opened},
 {id:'day30',cat:'探索',name:'月度玩家',desc:'來到第 30 天',reward:8000,need:30,at:s=>s.day},
 // 品質
 {id:'bigwin',cat:'品質',name:'大漲',desc:'單塊獲利超過 NT$50,000',reward:8000,need:50000,at:s=>s.stats.bestProfit},
 {id:'bigwin2',cat:'品質',name:'一刀暴富',desc:'單塊獲利超過 NT$200,000',reward:30000,need:200000,at:s=>s.stats.bestProfit},
 {id:'wins5',cat:'品質',name:'眼光毒辣',desc:'大漲 5 次',reward:12000,need:5,at:s=>s.stats.bigWin},
 {id:'collector',cat:'品質',name:'收藏家',desc:'收藏櫃達 5 件（同一顆原石切出的算一件）',reward:5000,need:5,at:s=>rootCount(s.collection)},
 {id:'collector10',cat:'品質',name:'私人博物館',desc:'收藏櫃達 10 件（同一顆原石切出的算一件）',reward:15000,need:10,at:s=>rootCount(s.collection)},
 {id:'glass',cat:'品質',name:'玻璃種現世',desc:'收藏一塊玻璃種',reward:20000,need:1,at:s=>Number(s.collection.some(x=>x.species==='玻璃種'))},
 {id:'imperial',cat:'品質',name:'帝王綠',desc:'收藏一塊帝王綠',reward:20000,need:1,at:s=>Number(s.collection.some(x=>x.color==='帝王綠'))},
 // 經營
 {id:'rich',cat:'經營',name:'百萬富翁',desc:'現金達 NT$1,000,000',reward:20000,need:1000000,at:s=>s.money},
 {id:'rich2',cat:'經營',name:'玉石大亨',desc:'現金達 NT$3,000,000',reward:60000,need:3000000,at:s=>s.money},
 {id:'profit100k',cat:'經營',name:'穩健獲利',desc:'累計損益達 NT$100,000',reward:8000,need:100000,at:s=>s.stats.totalProfit},
 {id:'profit500k',cat:'經營',name:'日進斗金',desc:'累計損益達 NT$500,000',reward:25000,need:500000,at:s=>s.stats.totalProfit},
 {id:'rep200',cat:'經營',name:'名聲在外',desc:'聲望達 200',reward:10000,need:200,at:s=>s.rep},
 {id:'rep500',cat:'經營',name:'業界傳奇',desc:'聲望達 500',reward:30000,need:500,at:s=>s.rep},
 // 雕刻
 {id:'carver',cat:'雕刻',name:'巧奪天工',desc:'雕刻 3 塊玉石',reward:6000,need:3,at:s=>s.stats.carved},
 {id:'carver10',cat:'雕刻',name:'玉雕工坊',desc:'雕刻 10 塊玉石',reward:18000,need:10,at:s=>s.stats.carved},
 {id:'carver25',cat:'雕刻',name:'大師門下',desc:'雕刻 25 塊玉石',reward:40000,need:25,at:s=>s.stats.carved},
 // 隱藏
 {id:'loss5',cat:'隱藏',name:'學費繳好繳滿',desc:'大垮 5 次仍不放棄',reward:10000,need:5,at:s=>s.stats.bigLoss},
 {id:'comeback',cat:'隱藏',name:'東山再起',desc:'大垮後現金重回 NT$200,000',reward:15000,need:200000,at:s=>s.stats.bigLoss>=1&&s.money},
 {id:'hoard',cat:'隱藏',name:'囤料大王',desc:'同時持有 8 塊原石（同一顆切出的算一塊）',reward:8000,need:8,at:s=>rootCount(s.inventory)},
 {id:'spring',cat:'隱藏',name:'春帶彩緣分',desc:'收藏一塊春帶彩',reward:12000,need:1,at:s=>Number(s.collection.some(x=>x.color==='春帶彩'))},
 {id:'violet',cat:'隱藏',name:'紫氣東來',desc:'收藏一塊紫羅蘭',reward:12000,need:1,at:s=>Number(s.collection.some(x=>x.color==='紫羅蘭'))},
 {id:'level10',cat:'隱藏',name:'登峰造極',desc:'等級達 Lv.10',reward:50000,need:10,at:s=>levelFromRep(s.rep)},
].map(q=>({...q,check:s=>q.at(s)>=q.need}));
// 五項玉質的得分比例（0～1），總體評分和個別評分共用
function qualityRatio(stone){
  const own=contents(stone);
  return {color:clamp(Math.sqrt(stone.colorMult/9)*clamp(own.color,0,1.4),0,1),species:clamp(Math.sqrt(stone.speciesMult/14),0,1),
    water:stone.water,crack:clamp(1-own.cracks*0.4,0,1),base:1-own.cotton};
}
// 總體評分：只看玉質，不看大小。鑑定書、預判和檔口聲望都用這個；畫面上只給整顆原石的（先過 wholeStone）
export function score100(stone){
  const q=qualityRatio(stone),parts=[
    {label:'色',max:35,value:Math.round(q.color*35)},
    {label:'種',max:30,value:Math.round(q.species*30)},
    {label:'水',max:15,value:Math.round(q.water*15)},
    {label:'裂',max:12,value:Math.round(q.crack*12)},
    {label:'底',max:8,value:Math.round(q.base*8)},
  ];
  return {total:parts.reduce((a,b)=>a+b.value,0),parts};
}
// 工作臺切出的石塊的個別評分，不顯示給玩家：大小 40（占原石的比例）、色 25 種 10 水 5 裂 12 底 8
export const PIECE_SIZE_MAX=40;
export function pieceScore(stone){
  const q=qualityRatio(stone),share=stone.piece?stone.piece.share:1;
  const quality=q.color*25+q.species*10+q.water*5+q.crack*12+q.base*8;
  return {total:PIECE_SIZE_MAX*share+quality,quality,share};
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
 ['逐刀切','工作臺一次切一刀，大塊留著、小塊入庫。3 公斤以上可切 3 刀，1 公斤以上 2 刀，0.3 公斤以上 1 刀；切出來的石塊也會用掉刀數。'],
 ['收刀','決定不再切。收刀後看得到整塊的色、裂、棉與估價，也才能拋光、雕刻和出售。'],
 ['分色取料','色越集中的石塊越值錢，裂和棉集中到邊料，好的那塊就乾淨。平均對半切不會變貴，還會損失鋸路。'],
 ['霧色','霧分白/黃/紅/黑：白霧多見種老、黑霧最易騙光（經驗法則，無科學保證）。擦窗先露霧再露肉。'],
 ['砂感','摸皮殼的砂粒感：粗砂種多嫩、細砂緊實種較老、脫沙處皮薄露霧或玉肉，是看石的重要線索。'],
 ['綹裂','裂分大裂/小綹/內綹/夾皮綹：不怕大裂怕小綹——大裂好避，小綹密布毀取料；內綹皮上不顯，切開才知道。皮上看得到的裂痕就是裂的走向，轉動玉石讓切線避開它。'],
 ['打燈三法','壓燈貼面看透射深度與裂影；遠射光暈大但霧層騙光、色顯豔；側光看砂感翻沙與綹裂起伏。三法對照才準。'],
 ['種水色工','種=晶體細膩（豆→糯→冰→玻璃）、水=透明度（分水）、色看正濃陽勻、工看取料與雕刻拋光。四者分開評。'],
 ['正濃陽勻','色正（色相純）、濃（飽和深）、陽（明亮鮮活）、勻（分布均勻），四者俱佳的色最值錢。'],
 ['分水','水頭以分水計：一分水邊緣透、二分水半透、三分水通透。'],
];
export function levelFromRep(rep){return Math.floor(Math.sqrt(rep/10))+1}


// ---- v3: observation, prediction judging, clue review, collection ----
export function observationNotes(stone){
  ensureInterior(stone);const h=stone.hints,notes=[];
  notes.push(h.skinTight>0.66?'皮殼砂粒細而緊，翻沙均勻':h.skinTight>0.4?'皮殼砂感中等，局部翻沙':'皮殼粗鬆，砂粒粗大');
  notes.push(h.songHua>0.66?'松花濃密成片，邊界較清':h.songHua>0.4?'松花點狀分布，濃淡不一':'松花稀疏，幾乎不見綠痕');
  notes.push(h.mangDai>0.66?'蟒帶隆起緊實，走向明確':h.mangDai>0.4?'蟒帶隱約，隆起不明顯':'未見明顯蟒帶');
  notes.push(h.xian>0.66?'癬斑明顯，邊界不整':h.xian>0.4?'有零星癬點':'皮面乾淨，少癬');
  const fog=stone.interior.fog,t=stone.traits;
  const fogType=FOG_TYPES.find(f=>f.name===t.fogColor);
  notes.push(`${t.fogColor.replace(/霧$/,'')}霧層${fog>0.66?'偏厚，打燈易騙光（燈下不觀色）':fog>0.4?'中等':'薄，透光較實'}——${fogType?fogType.note:''}`);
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
  stone=wholeStone(stone);                           // 預判猜的是整顆原石
  const speciesIdx=SPECIES.findIndex(x=>x.name===stone.species);
  const predIdx=SPECIES.findIndex(x=>x.name===p.species);
  const speciesScore=predIdx<0?0:Math.max(0,50-Math.abs(speciesIdx-predIdx)*18);
  const colorScore=p.color===stone.color?50:
    (COLORS.find(c=>c.name===p.color)&&COLORS.find(c=>c.name===stone.color)&&
     Math.abs(COLORS.find(c=>c.name===p.color).hue-stone.hue)<45?22:0);
  // 有猜裂與品質時：種色占一半，裂、品質各占四分之一
  const full=Number.isFinite(p.cracks)&&Number.isFinite(p.quality),quality=score100(stone).total;
  const crackScore=full?Math.max(0,25-Math.abs(p.cracks-stone.cracks)*9):0;
  const qualityScore=full?Math.round(Math.max(0,25-Math.abs(p.quality-quality)/4)):0;
  return {speciesScore,colorScore,full,crackScore,qualityScore,
    predCracks:p.cracks,predQuality:p.quality,actualCracks:stone.cracks,actualQuality:quality,
    total:full?Math.round((speciesScore+colorScore)/2)+crackScore+qualityScore:speciesScore+colorScore,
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
  const own=contents(stone);
  if(h.xian>0.6&&own.blackSpots>=2)out.push('癬斑應驗：黑點入肉，癬吃色');
  if(h.xian>0.6&&stone.colorMult>=4)out.push('有癬也有綠——黑癬帶綠，行話不假');
  if(own.cracks>=3)out.push('裂多傷料：敲聲與表面髮絲裂早有暗示');
  const ct=own.crackTypes;
  if(ct.includes('內綹'))out.push('有內綹：皮上不顯、切開才現形——寧賭色不賭綹');
  if(ct.includes('夾皮綹')&&own.cracks<=2)out.push('夾皮綹多在表層，取料避開皮層即可，傷害有限');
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

  else if(key==='price')arr.sort((a,b)=>(b.price||0)-(a.price||0));
  return arr;
}
export const LEVEL_TITLES=['初入玉門','看皮學徒','打燈行家','擦窗能手','下刀老手',
  '玉石商人','場口通','鑑玉師','翡翠大亨','玉石傳奇'];
export function levelTitle(rep){return LEVEL_TITLES[Math.min(LEVEL_TITLES.length-1,levelFromRep(rep)-1)];}

// ---- 工作臺：器材升級、加工紀錄、鑑定書 ----
export const EQUIPMENT=[
 {id:'bench',name:'固定夾具',desc:'固定更穩，每級減少切到裂的損失 30%',baseCost:5000},
 {id:'observe',name:'觀察設備',desc:'自己的石頭打燈時多出讀數：Lv.1 透射深度、Lv.2 裂影、Lv.3 色濃度',baseCost:12000},
 {id:'cutter',name:'切割設備',desc:'每級切割費降低 20%，鋸路損耗減少 0.5%',baseCost:12000},
 {id:'polisher',name:'拋光設備',desc:'拋光光澤上限提升、費用降低（不改變種水）',baseCost:15000},
 {id:'appraiser',name:'鑑定設備',desc:'每級買家出價約 +2%（有沒有領鑑定書都一樣）',baseCost:18000},
];
export const EQUIP_MAX=3;
export function freshWorkshop(){return {equipment:{bench:0,observe:0,cutter:0,polisher:0,appraiser:0}};}
export function ensureWorkshopState(state){
  if(!state.workshop)state.workshop=freshWorkshop();
  const w=state.workshop,f=freshWorkshop();
  if(!w.equipment)w.equipment=f.equipment;
  for(const k of Object.keys(f.equipment))if(w.equipment[k]===undefined)w.equipment[k]=0;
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

  const cost=upgradeCost(equipId,level);
  if(cost===null)return {ok:false,reason:'已達最高等級'};
  if(state.money<cost)return {ok:false,reason:'現金不足',cost};
  state.money-=cost;w.equipment[equipId]=level+1;
  return {ok:true,cost,level:level+1};
}
export function ensureWorkshopStone(stone){
  ensureInterior(stone);
  if(!stone.workshop)stone.workshop={stage:isRaw(stone)?'prepare':'cut-done',
    cutLine:stone.cutLine||null,cutRecord:null,polish:{done:false,gloss:0}};
  const w=stone.workshop;
  if(!w.polish)w.polish={done:false,gloss:0};
  if(stone.polishMult===undefined)stone.polishMult=1;
  // 階段必須與石頭實際狀態一致（舊存檔可能不同步）。
  if(isRaw(stone))w.stage='prepare';
  else if(!['cut-done','polished','appraised'].includes(w.stage))w.stage='cut-done';
  // V19：舊存檔切面報告補 distribution（依原切線重算，同一顆石身份連續）。
  if(w.cutRecord&&w.cutRecord.face&&!w.cutRecord.face.distribution)
    w.cutRecord.face.distribution=cutFaceDistribution(stone,w.cutRecord.line);
  return w;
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
// ---- 狀態與交易：所有會動到金錢、庫存、收藏的規則集中在這裡 ----
export function freshState(){return {money:100000,rep:0,day:1,marketMult:1,event:'市場平穩',
  realStartDate:null,lastSettledDate:null,dayBase:1,marketBatch:{total:9},fixedMarketV31:true,
  market:[],inventory:[],collection:[],doneQuests:[],seenTutorial:false,
  stats:{opened:0,bigWin:0,bigLoss:0,bestProfit:0,carved:0,totalProfit:0,
    openedToday:0,dailyClaimed:false,judgeTotal:0,judgeScore:0,
    trades:0,sold:0,appraised:0},
  records:[],discovered:{species:[],colors:[]},workshop:freshWorkshop(),log:[],haggleSaid:{},
  bank:freshBank(),underground:freshUnderground()};}
function fillDefaults(target,defaults){
  for(const k of Object.keys(defaults)){const v=target[k],d=defaults[k];
    if(v===undefined||v===null||(d!==null&&(typeof v!==typeof d||Array.isArray(v)!==Array.isArray(d))))target[k]=d;}
  return target;
}
// 補齊舊存檔欄位，並修復舊版錯誤留下的資料。
export function normalizeState(raw){
  const f=freshState();
  // V27 前的舊存檔沒有 stats.trades：先記下，補欄位後以 opened 估算，避免老玩家被暗金會解鎖鎖死。
  const hadFixedMarket=!!(raw&&typeof raw==='object'&&raw.fixedMarketV31===true);
  const hadTrades=!!(raw&&typeof raw==='object'&&raw.stats&&typeof raw.stats==='object'
    &&!Array.isArray(raw.stats)&&'trades' in raw.stats);
  const s=fillDefaults(raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},f);
  fillDefaults(s.stats,f.stats);fillDefaults(s.discovered,f.discovered);
  fillDefaults(s.workshop,f.workshop);
  fillDefaults(s.workshop.equipment,f.workshop.equipment);

  // 數值全面 clamp：竄改/舊版異常值不得刷錢或崩潰。
  s.money=num(s.money,100000,0,1e12);const legacyDebt=num(s.debt,0,0,1e12);s.rep=num(s.rep,0,0,1e6);
  s.day=Math.floor(num(s.day,1,1,100000));s.marketMult=num(s.marketMult,1,0.5,2);
  if(typeof s.event!=='string')s.event=f.event;
  for(const k of Object.keys(f.workshop.equipment))
    s.workshop.equipment[k]=Math.floor(num(s.workshop.equipment[k],0,0,EQUIP_MAX));
  s.workshop={equipment:s.workshop.equipment};    // 舊解石工坊的場景與設備狀態已不使用
  for(const k of Object.keys(f.stats))
    s.stats[k]=typeof f.stats[k]==='boolean'?!!s.stats[k]:num(s.stats[k],f.stats[k],0,1e12);
  s.doneQuests=Array.isArray(s.doneQuests)?s.doneQuests.filter(x=>typeof x==='string'):[];
  s.records=Array.isArray(s.records)?s.records.filter(x=>typeof x==='string').slice(0,40):[];
  s.log=Array.isArray(s.log)?s.log.filter(x=>typeof x==='string').slice(0,100):[];
  for(const k of ['species','colors'])
    s.discovered[k]=Array.isArray(s.discovered[k])?s.discovered[k].filter(x=>typeof x==='string'):[];
  for(const [k,v] of Object.entries(s.haggleSaid))
    if(!Array.isArray(v)||v.length>60||!v.every(Number.isInteger))delete s.haggleSaid[k];
  normalizeBank(s);migrateLegacyDebt(s,legacyDebt);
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
    st.weightKg=num(st.weightKg,1,0.001,60);
    st.price=num(st.price,1000,100,1e12);st.askPrice=num(st.askPrice,st.price,100,1e12);
    if(st.boughtFor!==undefined)st.boughtFor=num(st.boughtFor,st.price,0,1e12);
    st.scaleMult=num(st.scaleMult,1,0.001,1e7);
    delete st.priceBand;   // V31 取消依資產分層徽章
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
    delete st.repSold;      // 舊版的聲望件數上限，已取消
    if(st.polishMult!==undefined)st.polishMult=num(st.polishMult,1,0.8,1.3);
    if(st.carveMult!==undefined)st.carveMult=num(st.carveMult,1,0.1,3);
    if(!st.hints||typeof st.hints!=='object')st.hints={songHua:0.3,mangDai:0.3,xian:0.3,skinTight:0.3};
    for(const k of ['songHua','mangDai','xian','skinTight'])st.hints[k]=num(st.hints[k],0.3,0,1);
    for(const k of ['origin','skin','species','color','risk','lotType','priceTier','originFeature'])
      if(typeof st[k]!=='string')st[k]='';
    if(st.state==='cut')st.state='revealed';      // 舊版的已切開狀態，要在過濾未知狀態之前轉換
    if(!['rough','part','revealed','carved'].includes(st.state))st.state='rough';
    if(st.carved!==undefined){const c=st.carved;
      if(st.state!=='carved'||!c||!carveStyle(c.style))delete st.carved;
      else st.carved={style:c.style,size:Math.floor(num(c.size,0,0,2)),net:num(c.net,0,0,1e12),base:num(c.base,0,0,1e12),
        rep:Math.floor(num(c.rep,0,0,40)),quote:1,tint:Array.from({length:25},(_,i)=>num(Array.isArray(c.tint)?c.tint[i]:30,30,0,99)),root:String(c.root||st.id).slice(0,80),...carvedOrigin(c)};}
    ensureInterior(st);
    if(st.piece!==undefined){st.piece=checkPiece(st.piece,st);if(!st.piece)delete st.piece;}
    if(st.state==='part'&&!st.piece)st.state='rough';
    if(st.piece&&isRaw(st))st.state=st.piece.left>0?'part':'revealed';
    st.revealed=isRaw(st)?0:1;st.treated=!!st.treated;st.divine=!!st.divine;if(st.divine&&st.divineKind!=='rainbow')st.divineKind='tri';
    if(st.workshop&&st.workshop.stage==='cutting'&&st.state==='rough')
      s.money+=Math.round(3000*(1-s.workshop.equipment.cutter*0.15));  // 舊版切到一半中斷：照當時的費用退
    ensureInterior(st);
    const old=ensureWorkshopStone(st),guess=old.prediction;
    if(guess&&st.prediction&&st.prediction.cracks===undefined)   // 舊工坊的預判併入同一份
      Object.assign(st.prediction,{cracks:guess.cracks,quality:guess.quality});
    delete old.prediction;delete old.report;delete old.light;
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
  if(!hadTrades)s.stats.trades=s.stats.opened;   // 舊存檔交易次數估算（見上）
  // V30 真實時間欄位：格式不對就清掉，syncRealTime 會以今天重新錨定（不丟進度）。
  for(const k of ['realStartDate','lastSettledDate'])
    if(!isDateStr(s[k]))s[k]=null;
  s.dayBase=Math.floor(num(s.dayBase,s.day,1,100000));
  s.marketBatch={total:9};   // V31 不再記錄資產基準
  if(!hadFixedMarket)s.fixedMarketV31=false;  // V30 舊存檔首次開遊戲換固定價位帶一批
  syncCarveQuotes(s);
  normalizeUnderground(s);
  reconcilePledged(s);
  return s;
}
// ---- 市場固定價位帶（V31 取消依資產定價，回到 V29 以前邏輯）----
// 一批 9 顆，售價由石頭本身（重量/皮殼訊號/窗口/場口/行情）決定，
// 與玩家資產無關；天數 tier 只讓後期大料略多（原邏輯）。
export const RESTOCK_AT=2;   // 一批買到剩 2 顆（含）就換新一批
export function refreshMarket(state,rng,first=false){
  if(!first){const ev=MARKET_EVENTS[Math.floor(rng()*MARKET_EVENTS.length)];
    state.event=ev.text;state.marketMult=ev.mult;}
  const tier=1+Math.min(state.day,60)*0.03;
  state.market=Array.from({length:9},()=>
    generateStone(rng,{tier,marketMult:state.marketMult}));
  state.marketBatch={total:9};
}
// 買完一批（剩 RESTOCK_AT 顆以下）換新一批（固定價位帶）。
// 同一天內換貨不重抽市場事件，避免靠買石刷行情。
export function maybeRestockMarket(state,rng){
  if(state.market.length>RESTOCK_AT)return false;
  refreshMarket(state,rng||mulberry32(hashSeed('restock'+Date.now())),true);
  return true;
}
// ---- V30 真實時間制：天數跟現實日期走（Asia/Taipei）----
// state.day 仍是遊戲天數計數（貸款到期、定存、買家刷新都掛它），只是推進
// 改由現實日期驅動：開啟遊戲時算跨了幾個現實日，逐日補跑每日結算。
export const REAL_DAY_CAP=30;   // 一次最多補 30 天，超過不追（防爆、防逾期雪崩）
const isDateStr=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)
  &&!Number.isNaN(Date.parse(v+'T00:00:00Z'));
export function taipeiToday(now=new Date()){
  // en-CA 輸出 YYYY-MM-DD；timeZone 固定台北，人在國外也以台灣日期結算。
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',
    year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function dateDiffDays(from,to){
  if(!isDateStr(from)||!isDateStr(to))return 0;
  return Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000);
}
// 首次啟用 V30（或新存檔）：以今天為錨點，當前 day 保留（dayBase），
// 之後每跨一個現實日 day+1。舊存檔資產/聲望/貸款進度全部保留。
export function ensureRealTime(state,today=taipeiToday()){
  if(isDateStr(state.realStartDate)&&isDateStr(state.lastSettledDate))return false;
  state.realStartDate=isDateStr(state.realStartDate)?state.realStartDate:today;
  state.lastSettledDate=today;
  state.dayBase=state.day;   // 錨定當下的天數，之後 day=dayBase+跨過的現實日
  return true;
}
export function syncRealTime(state,rng,now=new Date()){
  const today=taipeiToday(now);
  if(!state.fixedMarketV31){state.fixedMarketV31=true;
    refreshMarket(state,rng,true);}   // V31：舊的依資產定價市場換成固定價位帶一批
  if(ensureRealTime(state,today)){
    refreshMarket(state,rng,true);   // 換制當天直接換一批新貨
    return {migrated:true,advanced:0,skipped:0,cost:0,events:[],today};
  }
  const elapsed=dateDiffDays(state.lastSettledDate,today);
  if(elapsed<=0)return {migrated:false,advanced:0,skipped:0,cost:0,events:[],today};
  const advanced=Math.min(elapsed,REAL_DAY_CAP);
  const cost=advanceDays(state,advanced,rng);   // 逐日結算銀行/暗金會＋換新一批市場
  state.lastSettledDate=today;
  return {migrated:false,advanced,skipped:elapsed-advanced,cost,
    events:state.bankEvents||[],today};
}
export const DAY_COST_BASE=400; // 攤位/倉儲：過天不再免費
export function dayCost(state,days=1){
  const held=new Set([...state.inventory,...state.collection].map(x=>x.carved?'c'+rootId(x):x.id)).size;   // 同一塊玉雕出的成品只占一格
  return Math.round((DAY_COST_BASE+held*120)*days);
}
export function advanceDays(state,days,rng){
  const cost=dayCost(state,days);
  state.money=Math.max(0,state.money-cost);
  const events=[],ugEvents=[];
  for(let i=0;i<days;i++){state.day++;
    events.push(...settleBankDay(state,rng));
    const ug=settleUndergroundDay(state,rng);ugEvents.push(...ug);events.push(...ug);}
  state.bankEvents=events;state.ugEvents=ugEvents;
  state.stats.openedToday=0;state.stats.dailyClaimed=false;
  syncCarveQuotes(state);
  refreshMarket(state,rng);
  return cost;
}
const without=(list,stone)=>{const i=list.indexOf(stone);
  return i>=0?list.filter((_,j)=>j!==i):list.filter(x=>x.id!==stone.id);};
export const inCollection=(state,stone)=>state.collection.some(x=>x.id===stone.id);
export const ownsStone=(state,stone)=>inCollection(state,stone)||state.inventory.some(x=>x.id===stone.id);
export function buyStone(state,stone,rng){
  if(!Number.isFinite(stone.price)||stone.price<=0)return {ok:false,reason:'價格異常，無法購買'};
  if(!state.market.some(x=>x.id===stone.id))return {ok:false,reason:'這塊原石已不在市場上'};
  if(state.money<stone.price)return {ok:false,reason:'現金不足！可到銀行申請信用貸款或抵押融資'};
  state.money-=stone.price;stone.boughtFor=stone.price;stone.buyWindowMult=stone.windowMult||1;
  stone.buyWindowPremium=stone.windowPremium||1;
  state.market=without(state.market,stone);state.inventory.push(stone);
  ensureStats(state).trades++;
  const restocked=maybeRestockMarket(state,rng);   // 買到剩少數→換新一批
  return {ok:true,restocked};
}
export function sellStone(state,stone,amount){
  if(stone.pledged)return false; // 抵押中鎖定
  if(stone.divine)return false; // 無價之寶不可出售
  if(!Number.isFinite(amount)||amount<0)return false;
  if(!ownsStone(state,stone))return false;
  state.inventory=without(state.inventory,stone);
  state.collection=without(state.collection,stone);
  state.money+=amount;
  const stats=ensureStats(state);stats.trades++;stats.sold++;
  return true;
}
export function collectStone(state,stone){
  if(stone.pledged)return false;
  if(inCollection(state,stone)||!ownsStone(state,stone))return false;
  state.inventory=without(state.inventory,stone);

  state.collection.push(stone);return true;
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
  // 暗金會「討債上門」事件期間買家出價 -10%；事件進 key，事件起訖當天出價即時反映。
  const ev=ugActiveEvent(state),collector=ev&&ev.type==='collector';
  const key=[state.day,total,level,collector?`collector:${ev.untilDay}`:''].join('|');
  if(!stone.offers||stone.offers.key!==key){
    const old=stone.offers&&String(stone.offers.key).split('|')[0]===String(state.day)?stone.offers.list:[];
    const gone=new Set(old.filter(o=>o.left).map(o=>o.buyer));
    stone.offers={key,list:buyerOffers(stone,total,rng,levelFromRep(state.rep),level)};
    if(collector)for(const o of stone.offers.list)
      o.offer=Math.max(100,Math.round(o.offer*0.9/100)*100);
    const said=state.haggleSaid||(state.haggleSaid={});
    for(const o of stone.offers.list){if(gone.has(o.buyer))o.left=true;
      o.line=fillLine(pickLine(said,o.buyer+'greet',BUYER_LINES[o.buyer].greet,lineTags(o,stone,state.marketMult),rng),stone);}
  }
  return stone.offers.list;
}
// 自己切的每刀費用：看這塊石頭的重量，越切越小就越便宜
export const cutFee=(stone,cutterLevel=0)=>Math.round((800+stone.weightKg*200)*(1-clamp(cutterLevel,0,3)*0.2)/50)*50;
// 回傳不能切的原因；可以切則回傳 null。
export function cutBlocked(state,stone,fee=cutFee(stone,ensureWorkshopState(state).equipment.cutter)){
  if(stone.pledged)return '抵押中，銀行保管鎖定，還清貸款後才能切割';
  if(stone.divine)return '神石無價，不可切割';
  if(!ownsStone(state,stone))return '這塊原石不在庫存';
  if(!cutsLeft(stone))return stone.piece?'這塊已經收刀，不能再切':'這塊已經切開，不能重切';
  if(state.money<fee)return '現金不足支付切割費';
  return null;
}
// ---- 工作臺：逐刀切。每一刀只露出切面，裡面要收刀才看得清楚 ----
export function sliceBlocked(state,stone,line){
  const reason=cutBlocked(state,stone);if(reason)return reason;
  const thin=Math.min(sliceShare(stone,line),1-sliceShare(stone,line));
  if(thin<THIN_SLICE||stone.weightKg*thin<0.05)return '切得太薄，留不住料，往中間移一點';
  return null;
}
const kg2=v=>Math.round(v*100)/100;
// 大塊留在原來的石頭上，小塊變成新的石頭放進庫存。刀數用完的石塊自動收刀。
export function applySlice(state,stone,line){
  const reason=sliceBlocked(state,stone,line);if(reason)return {ok:false,reason};
  const eq=ensureWorkshopState(state).equipment,fee=cutFee(stone,eq.cutter),{face,ratio,pieces}=splitPiece(stone,line);
  const bigSide=ratio>=0.5?0:1,k=1-Math.max(ratio,1-ratio),paid=stone.boughtFor||0,price=stone.price;
  const loss=1-SLICE_LOSS+clamp(eq.cutter,0,3)*0.005-face.crackTypes.length*CRACK_LOSS*(1-clamp(eq.bench,0,3)*0.3);
  state.money-=fee;delete stone.offers;delete stone.resaleFactor;
  stone.cutMult=Math.round((stone.cutMult||1)*Math.max(0.3,loss)*1000)/1000;stone.cutNotes=[...face.notes];stone.cutLine=null;
  delete stone.workshop;
  const small=JSON.parse(JSON.stringify(stone));
  small.id=stone.id+'-'+pieces[0].cuts.length;
  small.weightKg=kg2(stone.weightKg*k);stone.weightKg=kg2(stone.weightKg-small.weightKg);
  small.boughtFor=Math.round(paid*k);stone.boughtFor=paid-small.boughtFor;
  small.price=Math.round(price*k);stone.price=price-small.price;
  stone.piece=pieces[bigSide];small.piece=pieces[1-bigSide];
  const settled=[];
  for(const st of [stone,small]){
    st.piece.left=Math.min(st.piece.left,cutsByWeight(st.weightKg));
    st.state='part';st.revealed=0;ensureWorkshopStone(st);
    if(!st.piece.left){settle(st);settled.push(st);}
  }
  state.inventory.push(small);
  return {ok:true,fee,face,big:stone,small,settled};
}
function settle(stone){stone.state='revealed';stone.revealed=1;ensureWorkshopStone(stone).stage='cut-done';}
// 收刀：不再切了，看清楚整塊的內容
export function applySettle(state,stone){
  if(!ownsStone(state,stone)||stone.state!=='part')return false;
  settle(stone);return true;
}
// 同一顆原石是否還有沒收刀的石塊
export const rootOpen=(state,stone)=>state.inventory.some(x=>x.state==='part'&&rootId(x)===rootId(stone));
// ---- 解石檔口：師傅代切。用師傅自己的器材，不受玩家的器材等級影響 ----
export const MASTER_BENCH=2;
export const masterFee=stone=>Math.round((1500+stone.weightKg*300)/100)*100;
export const masterBlocked=(state,stone)=>stone.piece?'師傅只收完整的原石':cutBlocked(state,stone,masterFee(stone));
// 師傅比較幾個下刀位置：先避裂，再挑中上的一刀，不追求最好的色。同一顆石頭每次都選同一刀。
export function masterCutLine(stone){
  const rng=mulberry32(hashSeed('master'+stone.shapeSeed)),lines=[];
  for(let i=0;i<14;i++){
    const z=rng()*2-1,a=rng()*Math.PI*2,h=Math.sqrt(1-z*z),d=r3((rng()*2-1)*0.4);
    const line={angle:Math.PI/2,offset:d,pos:d,plane:{n:[r3(h*Math.cos(a)),r3(h*Math.sin(a)),r3(z)],d}};
    const {mult,crackHits}=scoreCutLine(stone,line,MASTER_BENCH);lines.push({line,mult,crackHits});
  }
  const least=Math.min(...lines.map(l=>l.crackHits));
  const safe=lines.filter(l=>l.crackHits===least).sort((a,b)=>b.mult-a.mult);
  return safe[Math.floor(safe.length*0.3)].line;
}
export function applyMasterCut(state,stone){
  const reason=masterBlocked(state,stone);if(reason)return {ok:false,reason};
  const w=ensureWorkshopStone(stone),line=masterCutLine(stone),fee=masterFee(stone);
  state.money-=fee;                               // 扣款與揭露一次完成，中途關閉網頁不會只扣錢
  const face=cutFaceProfile(stone,line,MASTER_BENCH);
  stone.cutMult=face.mult;stone.cutNotes=face.notes;stone.cutLine={...line};
  stone.state='revealed';stone.revealed=1;
  w.cutRecord={line:{...line},face,day:state.day,by:'master'};w.stage='cut-done';
  return {ok:true,face,fee};
}
export function polishBlocked(state,stone){
  if(stone.pledged)return '抵押中，銀行保管鎖定，還清貸款後才能拋光';
  const w=ensureWorkshopStone(stone);
  if(!ownsStone(state,stone))return '這塊原石不在庫存';
  if(stone.carved)return '成品已經拋光過了';
  if(isRaw(stone))return stone.piece?'先收刀才能拋光':'須先解石才能拋光';
  if(w.polish.done)return '已經拋光過了';
  if(state.money<polishOutcome(stone,ensureWorkshopState(state).equipment.polisher).fee)return '現金不足支付拋光費';
  return null;
}
export function applyPolish(state,stone){
  const reason=polishBlocked(state,stone);if(reason)return {ok:false,reason};
  const w=ensureWorkshopStone(stone);
  const out=polishOutcome(stone,ensureWorkshopState(state).equipment.polisher);
  state.money-=out.fee;w.polish={done:true,gloss:out.gloss};stone.polishMult=out.mult;
  if(w.stage==='cut-done')w.stage='polished';
  return {ok:true,...out};
}
export function carveBlocked(state,stone){
  if(stone.pledged)return '抵押中，銀行保管鎖定，還清貸款後才能雕刻';
  if(stone.divine)return '神石無價，不可雕刻';
  if(!ownsStone(state,stone))return '這塊玉料不在庫存';
  if(stone.state==='carved')return '已雕刻過，不能重複雕刻';
  if(stone.state!=='revealed')return stone.piece?'先收刀才能雕刻':'須先解石才能雕刻';
  return null;
}
// 工費按款式、大小逐件算，雕好馬上交件
export const carveCost=items=>({total:items.reduce((s,x)=>s+carveStyle(x.style).fees[x.size],0)});
export function carvePlanBlocked(stone,faces,items){
  if(!items.length)return '至少排一件';
  if(stone.piece&&new Set(items.map(x=>x.face)).size>1)return '切塊只能選一個切面';
  for(const [i,x] of items.entries()){
    const f=faces.find(f=>f.key===x.face),others=items.filter((y,j)=>j!==i&&y.face===x.face);
    if(!f||!carveStyle(x.style)||!(x.size in CARVE_SIZES))return '圖案資料不正確';
    if(others.length>=CARVE_PER_FACE)return `每一面最多 ${CARVE_PER_FACE} 件`;
    const why=carveClash(f,x,others);if(why)return `${x.style}${why}`;}
  return null;
}
// 雕刻：玉石換成一件件成品放進庫存；崩口的和沒用到的都當邊料，系統直接兌現
export function applyCarve(state,stone,{faces,items},rng){
  const reason=carveBlocked(state,stone)||carvePlanBlocked(stone,faces,items);if(reason)return {ok:false,reason};
  const cost=carveCost(items);
  if(state.money<cost.total)return {ok:false,reason:'現金不足支付雕刻工費'};
  const whole=appraise(stone,1).total,read=carveReadings(stone,faces,items),reported=hasReport(state,stone);
  const {base,bonus}=saleRepParts(state,stone,true);
  const results=items.map((item,i)=>{const r=read[i];
    return {item,...r,broke:rng()<carveRisk(item.style,r.crack),...carveWorth(whole,r,item),fame:(base+bonus)*r.share/CARVE_FAME*r.loc*r.fit};});
  // 聲望取整數後總和不變：先取整數部分，剩下的給小數最大的；雕壞的那份不轉給別件
  const rest=Math.round(results.reduce((s,r)=>s+r.fame,0))-results.reduce((s,r)=>s+Math.floor(r.fame),0);
  results.forEach(r=>{r.rep=Math.floor(r.fame);});
  [...results].sort((a,b)=>b.fame%1-a.fame%1).slice(0,rest).forEach(r=>{r.rep++;});
  const good=results.filter(r=>!r.broke),used=good.reduce((s,r)=>s+r.used,0);   // 邊料照實際重量：整塊扣掉做成成品的坯料
  const scrap=Math.round(appraise(stone,state.marketMult).total*Math.max(0,1-used)*scrapRate(read));
  const spent=Math.max(0,(stone.boughtFor||0)+cost.total-scrap),worth=good.reduce((s,r)=>s+r.worth,0)||1;
  const keep=JSON.parse(JSON.stringify(stone));
  for(const k of ['piece','workshop','offers','resaleFactor','prediction','cutLine','cutNotes','carveMult'])delete keep[k];
  const made=good.map((r,i)=>({...JSON.parse(JSON.stringify(keep)),id:`${stone.id}-c${i+1}`,state:'carved',revealed:1,reported,
    weightKg:Math.max(0.001,Math.round(r.net*1e4)/1e4),boughtFor:Math.round(spent*r.worth/worth),
    windowStrokes:[],windowArea:0,cracks:r.hits,carvedAs:r.item.style,
    carved:{style:r.item.style,size:r.item.size,net:Math.round(r.plain),base:Math.round(r.worth),rep:r.rep,quote:1,tint:r.tint,root:rootId(stone),
      size3:r.size3,block:Math.round(r.block*1e4)/1e4,own:r.own,from:r.from}}));
  state.money+=scrap-cost.total;
  state.inventory=without(state.inventory,stone).concat(made);state.collection=without(state.collection,stone);
  if(made.length)ensureStats(state).carved++;            // 一塊玉石算一次，不看雕了幾件
  syncCarveQuotes(state);
  let k=0;
  return {ok:true,...cost,scrap,scrapKg:stone.weightKg*Math.max(0,1-used),made,results:results.map(r=>({style:r.item.style,size:r.item.size,broke:r.broke,crack:r.crack>0.05,stone:r.broke?null:made[k++]}))};
}

// 鑑定書：一顆原石一份，不影響估價與買家出價，但之後每件賣出的聲望加倍。
// 切出來的石塊要全部收刀、而且一塊都沒賣掉才能申請；切成越多塊，鑑定費越高
export const REPORT_FEE=5000,REPORT_FEE_EXTRA=2000;
export const reportFee=(state,stone)=>REPORT_FEE+REPORT_FEE_EXTRA*Math.max(0,familyOf(state,stone).length-1);
export const wholeStone=stone=>stone.piece?{...stone,piece:null,weightKg:stone.piece.rootKg}:stone;

const familyOf=(state,stone)=>[...state.inventory,...state.collection].filter(x=>rootId(x)===rootId(stone));
export const hasReport=(state,stone)=>
  [stone,...familyOf(state,stone)].some(x=>x.reported||(x.workshop&&x.workshop.stage==='appraised'));
// 賣給買家的聲望＝基本聲望＋品相獎勵，鑑定過加倍；每件都算，沒有件數上限。
// 雕刻成品的聲望在雕好時就定了：整塊的聲望依用料、位置的色、款式適配分到每件，雕得好總和會超過整塊。
// 沒切開的整顆（檔口代切）看總體評分；工作臺切出的石塊看個別評分：基本聲望只看玉質、
// 按占原石的比例分攤（切得碎不會變多），大小只影響品相獎勵
const repBonus=(score,good,best)=>score>=best?2:score>=good?1:0;
export function saleRepParts(state,stone,exact=false){
  if(stone.carved){const doubled=hasReport(state,stone),{rep}=stone.carved;return {base:rep,bonus:0,doubled,rep:rep*(doubled?2:1)};}
  let base,bonus;
  if(stone.piece){
    const p=pieceScore(stone);
    base=p.quality/(100-PIECE_SIZE_MAX)*10*p.share;bonus=repBonus(p.total,50,65);
  }else{
    const total=score100(stone).total;base=total/10;bonus=repBonus(total,60,80);
  }
  base=exact?base:Math.max(1,Math.round(base));
  const doubled=hasReport(state,stone);
  return {base,bonus,doubled,rep:(base+bonus)*(doubled?2:1)};
}
export const saleRep=(state,stone)=>saleRepParts(state,stone).rep;
export function sellToBuyer(state,stone,amount){
  const parts=saleRepParts(state,stone),{rep,doubled:reported}=parts;
  if(!sellStone(state,stone,amount))return {ok:false};
  state.rep+=rep;
  if(reported)familyOf(state,stone).forEach(x=>{x.reported=true;});   // 剩下的石塊仍算鑑定過
  return {ok:true,...parts};
}
// 不能申請的原因；錢不夠另外在付款時檢查
export function reportBlocked(state,stone){
  if(stone.pledged)return '抵押中，銀行保管鎖定，還清貸款後才能領鑑定書';
  if(!ownsStone(state,stone))return '這塊玉料不在庫存';
  if(hasReport(state,stone))return '這顆原石已經領過鑑定書了';
  if(stone.carved)return '雕好的成品不能再申請，鑑定書要在雕刻前領';
  const family=familyOf(state,stone),raw=family.filter(isRaw).length;
  if(stone.piece&&sum(family.map(x=>x.piece?x.piece.share:0))<1-1e-6)return '有石塊已經賣掉或雕刻，原石不完整，不能申請鑑定書';
  if(raw)return stone.piece?`同一顆原石還有 ${raw} 塊沒收刀，全部切完才能申請`:'須先解石才能領鑑定書';
  return null;
}
export function applyAppraise(state,stone){
  const reason=reportBlocked(state,stone);if(reason)return {ok:false,reason};
  const fee=reportFee(state,stone);
  if(state.money<fee)return {ok:false,reason:'現金不足支付鑑定書費用'};
  state.money-=fee;
  familyOf(state,stone).forEach(x=>{x.reported=true;ensureWorkshopStone(x).stage='appraised';});
  ensureStats(state).appraised++;
  return {ok:true,fee,score:score100(wholeStone(stone)).total};
}
export function workshopReport(stone,marketMult=1){
  const w=ensureWorkshopStone(stone);
  const ap=appraise(stone,marketMult);
  const processedWeight=Math.round(stone.weightKg*
    (w.cutRecord?0.86:1)*(w.polish.done?0.98:1)*100)/100;
  const sc=score100(stone),own=contents(stone);
  const grade=sc.total>=85?'收藏級':sc.total>=70?'精品':sc.total>=55?'優良':
    sc.total>=40?'普通':'價值偏低';
  return {id:stone.id,origin:stone.origin,skin:stone.skin,
    originalWeight:stone.weightKg,processedWeight,
    species:stone.species,transparency:Math.round(stone.water*100),
    quality:qualityProfile(stone),
    color:stone.color,
    colorDistribution:stone.piece?colorFocus(stone):w.cutRecord?w.cutRecord.face.faceNote:'尚未切割',
    cracks:own.cracks,cotton:Math.round(own.cotton*100),
    impurities:own.blackSpots,treated:!!stone.treated,
    completeness:Math.round(clamp(stone.carvePotential*(w.polish.done?1.05:0.92),0,1)*100),
    score:sc.total,grade,value:ap.total,
    prediction:judgePrediction(stone),
    polishGloss:w.polish.gloss||0};
}
// 觀察設備等級越高，打燈時看得到越多讀數
export function lampDetail(reading,level=0){
  const pct=v=>Math.round(clamp(v,0,1)*100)+'%';
  return [`透射深度 ${pct(reading.depth)}`,`裂影 ${pct(reading.crackShadow)}`,
    `色濃度 ${pct(reading.sat/100)}`].slice(0,level);
}
// ---- V25 銀行系統第一版：活期/定存/信用貸款/原石抵押（腳本 BANK_SYSTEM_SCRIPT.md）----
// 防套利核心：存款日利率上限 0.040% < 貸款日利率下限 0.065%，借錢存錢必虧。
export const SAVINGS_RATE=0.00015;                 // 活期日利率 0.015%
export const SAVINGS_MIN=1000,SAVINGS_MAX=50000000;
export const FIXED_PLANS=[{days:7,rate:0.00020},{days:15,rate:0.00025},
  {days:30,rate:0.00030},{days:60,rate:0.00035},{days:90,rate:0.00040}];
export const FIXED_MIN=10000,FIXED_MAX=20000000;
export const LOAN_TERMS=[7,15,30,60,90];
export const CREDIT_MIN=300,CREDIT_MAX=1000,CREDIT_START=650;
export const MIN_CREDIT_LINE=10000;  // 破產保護：無流動資產/可售玉石時的最低信用額度
export function freshBank(){return {savings:0,savingsBase:0,creditScore:CREDIT_START,
  fixed:[],loans:[],transactions:[],lastSettleDay:1,seq:0,
  history:{onTime:0,late:0,defaults:0,totalBorrowed:0,totalRepaid:0}};}
export function ensureBank(state){
  if(!state.bank||typeof state.bank!=='object'||Array.isArray(state.bank))state.bank=freshBank();
  const b=state.bank,f=freshBank();
  for(const k of Object.keys(f))if(b[k]===undefined)b[k]=f[k];
  if(!b.history||typeof b.history!=='object')b.history=f.history;
  for(const k of Object.keys(f.history))if(b.history[k]===undefined)b.history[k]=0;
  return b;
}
// V26：救援貸款已刪除。舊存檔未清 debt 轉成同金額銀行信用貸款，30 日到期，
// 利率依目前信用評分；債務不消失，也可在銀行「我的貸款」正常還款。
function migrateLegacyDebt(state,legacyDebt){
  delete state.debt;
  if(!(legacyDebt>0))return;
  const b=ensureBank(state);
  if(b.loans.some(l=>l.id==='legacy-rescue-debt'))return; // 已遷移過，避免重複入帳
  const amount=Math.round(legacyDebt),rate=loanRate(b.creditScore);
  b.loans.push({id:'legacy-rescue-debt',kind:'credit',principal:amount,remaining:amount,
    interestDue:0,lateFees:0,rate,startDay:state.day,dueDay:state.day+30,overdueDays:0,
    collateralId:null,collateralName:'舊救援貸款轉入',valuation:0,floor:false});
  bankTx(state,'舊債務轉入',amount,`救援貸款債務轉為銀行信用貸款，30 日到期，日利率 ${(rate*100).toFixed(3)}%`);
}
function normalizeBank(s){
  const b=ensureBank(s);
  b.savings=num(b.savings,0,0,SAVINGS_MAX);
  b.savingsBase=num(b.savingsBase,0,0,b.savings);
  b.creditScore=Math.floor(num(b.creditScore,CREDIT_START,CREDIT_MIN,CREDIT_MAX));
  b.lastSettleDay=Math.floor(num(b.lastSettleDay,s.day,0,100000));
  b.seq=Math.floor(num(b.seq,0,0,1e9));
  for(const k of Object.keys(b.history))b.history[k]=num(b.history[k],0,0,1e12);
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  b.fixed=(Array.isArray(b.fixed)?b.fixed:[]).filter(obj).slice(0,50).map(d=>({
    id:String(d.id||'fd'+(++b.seq)),principal:num(d.principal,0,0,FIXED_MAX),
    rate:num(d.rate,0.0002,0,0.001),days:Math.floor(num(d.days,7,1,365)),
    startDay:Math.floor(num(d.startDay,s.day,0,100000)),
    maturityDay:Math.floor(num(d.maturityDay,s.day+7,0,100000)),
    accrued:num(d.accrued,0,0,1e12)})).filter(d=>d.principal>0);
  b.loans=(Array.isArray(b.loans)?b.loans:[]).filter(obj).slice(0,50).map(l=>({
    id:String(l.id||'ln'+(++b.seq)),kind:l.kind==='collateral'?'collateral':'credit',
    principal:num(l.principal,0,0,1e12),remaining:num(l.remaining,0,0,1e12),
    interestDue:num(l.interestDue,0,0,1e12),lateFees:num(l.lateFees,0,0,1e12),
    rate:num(l.rate,0.001,0,0.01),startDay:Math.floor(num(l.startDay,s.day,0,100000)),
    dueDay:Math.floor(num(l.dueDay,s.day+30,0,100000)),
    overdueDays:Math.floor(num(l.overdueDays,0,0,100000)),
    collateralId:typeof l.collateralId==='string'?l.collateralId:null,
    collateralName:typeof l.collateralName==='string'?l.collateralName.slice(0,60):'',
    valuation:num(l.valuation,0,0,1e12),floor:!!l.floor}))
    .filter(l=>l.remaining>0||l.interestDue>0||l.lateFees>0);
  b.transactions=(Array.isArray(b.transactions)?b.transactions:[]).filter(obj).slice(0,50)
    .map(t=>({day:Math.floor(num(t.day,s.day,0,100000)),
      type:String(t.type||'').slice(0,20),amount:num(t.amount,0,-1e12,1e12),
      note:String(t.note||'').slice(0,80)}));
  return b;
}
function reconcilePledged(s){
  const b=ensureBank(s),u=ensureUnderground(s);
  // 銀行抵押 pledged=貸款 id；暗金會抵押 pledged='ug:'+貸款 id，兩邊同時認列、互不清掉。
  const active=new Map(b.loans.filter(l=>l.kind==='collateral'&&l.collateralId)
    .map(l=>[l.collateralId,l.id]));
  for(const l of u.loans)if(l.kind==='collateral'&&l.collateralId&&!active.has(l.collateralId))
    active.set(l.collateralId,'ug:'+l.id);
  const pending=new Set(u.pendingRelease||[]);
  for(const st of [...s.inventory,...s.collection]){
    if(active.has(st.id))st.pledged=active.get(st.id);
    else if(pending.has(st.id))   // 跑路/查封期間還清、抵押品延遲返還：維持暗金會保管鎖定
      st.pledged=typeof st.pledged==='string'&&st.pledged.startsWith('ug:')?st.pledged:'ug:pending-release';
    else if(st.pledged)delete st.pledged;
  }
  for(const l of b.loans)if(l.kind==='collateral'&&l.collateralId&&
    ![...s.inventory,...s.collection].some(st=>st.id===l.collateralId)){
    l.kind='credit';l.collateralId=null;   // 抵押品已不存在，轉無擔保債務，不憑空消失
  }
}
const bankTx=(state,type,amount,note)=>{const b=ensureBank(state);
  b.transactions.unshift({day:state.day,type,amount:Math.round(amount),note});
  b.transactions=b.transactions.slice(0,50);};
const bankId=(state,prefix)=>prefix+(++ensureBank(state).seq).toString(36)+'-'+state.day;
const amtOk=(v,min)=>Number.isFinite(v)&&v>=min;
// ---- 活期 ----
export function bankDeposit(state,amount){
  const b=ensureBank(state);amount=Math.floor(amount);
  if(!amtOk(amount,SAVINGS_MIN))return {ok:false,reason:`最低存款 ${fmt$(SAVINGS_MIN)}`};
  if(amount>state.money)return {ok:false,reason:'現金不足'};
  if(b.savings+amount>SAVINGS_MAX)return {ok:false,reason:'超過活期存款上限'};
  state.money-=amount;b.savings+=amount;   // 當日存入不進計息基礎，隔日結算後才計息
  bankTx(state,'活期存入',amount,'活期存款');
  return {ok:true,savings:b.savings};
}
export function bankWithdraw(state,amount){
  const b=ensureBank(state);amount=Math.floor(amount);
  if(!amtOk(amount,1))return {ok:false,reason:'金額不正確'};
  if(amount>b.savings)return {ok:false,reason:'活期餘額不足'};
  b.savings-=amount;b.savingsBase=Math.min(b.savingsBase,b.savings);
  state.money+=amount;bankTx(state,'活期提款',-amount,'活期提款');
  return {ok:true,savings:b.savings};
}
// ---- 定存 ----
export function bankFixedOpen(state,amount,days){
  const b=ensureBank(state);amount=Math.floor(amount);
  const plan=FIXED_PLANS.find(p=>p.days===days);
  if(!plan)return {ok:false,reason:'沒有這個定存期限'};
  if(!amtOk(amount,FIXED_MIN))return {ok:false,reason:`定存最低 ${fmt$(FIXED_MIN)}`};
  if(amount>FIXED_MAX)return {ok:false,reason:'超過單筆定存上限'};
  if(amount>state.money)return {ok:false,reason:'現金不足（定存從現金扣款）'};
  state.money-=amount;
  const d={id:bankId(state,'fd'),principal:amount,rate:plan.rate,days,
    startDay:state.day,maturityDay:state.day+days,accrued:0};
  b.fixed.push(d);bankTx(state,'定存存入',amount,`${days} 日定存`);
  return {ok:true,deposit:d};
}
export const fixedEarlyFraction=(d,day)=>{const p=(day-d.startDay)/d.days;
  return p>=0.75?0.5:p>=0.5?0.3:p>=0.25?0.1:0;};
export function bankFixedClose(state,id){
  const b=ensureBank(state),i=b.fixed.findIndex(d=>d.id===id);
  if(i<0)return {ok:false,reason:'找不到這筆定存'};
  const d=b.fixed[i],frac=fixedEarlyFraction(d,state.day);
  const interest=Math.round(d.accrued*frac),total=d.principal+interest;
  b.fixed.splice(i,1);state.money+=total;
  bankTx(state,'定存解約',-total,`提前解約，利息 ${fmt$(interest)}（${Math.round(frac*100)}%）`);
  return {ok:true,principal:d.principal,interest,total,frac};
}
// ---- 信用評分 / 額度 ----
export function creditCoeff(score){return score>=900?1:score>=800?0.85:score>=700?0.7:
  score>=600?0.5:score>=500?0.35:score>=400?0.2:0.1;}
export function loanRate(score){return score>=900?0.00065:score>=800?0.00075:
  score>=700?0.00085:score>=600?0.00095:score>=500?0.00110:score>=400?0.00130:0.00150;}
export function repCoeff(rep){const lv=levelFromRep(rep);
  return lv>=9?1.5:lv>=8?1.2:lv>=6?1:lv>=4?0.9:lv>=2?0.7:0.5;}
export function bankValuation(state,stone){
  if(stone.divine)return 0;                       // 神石無價，不可抵押
  const ap=appraise(stone,state.marketMult).total;
  if(!Number.isFinite(ap))return 0;
  // 銀行獨立估值：未切開只認購入價與估值的保守者，避免買入立即高價抵押套利
  const base=isRaw(stone)?Math.min(stone.boughtFor||stone.price||ap,ap):ap;
  return Math.round(base*0.9);
}
export function collateralRatio(state,stone){
  if(stone.divine)return 0;
  if(inCollection(state,stone))return 0.70;
  if(stone.state==='carved')return score100(stone).total>=70?0.65:0.50;
  if(stone.state==='revealed'||stone.state==='part')return 0.55;
  return stone.windowArea>0.008?0.45:0.35;
}
export const bankDebtTotal=state=>ensureBank(state).loans
  .reduce((s,l)=>s+l.remaining+l.interestDue+l.lateFees,0);
export function bankAssets(state){
  const b=ensureBank(state);
  const stones=[...state.inventory,...state.collection]
    .filter(st=>!st.divine&&!st.pledged)
    .reduce((s,st)=>s+bankValuation(state,st),0);
  const fixed=b.fixed.reduce((s,d)=>s+d.principal,0);
  const bankDebt=bankDebtTotal(state),ugDebt=ugDebtTotal(state);
  const debt=bankDebt+ugDebt;   // 淨資產同時扣銀行與暗金會債務
  return {cash:state.money,savings:b.savings,fixed,stones,debt,bankDebt,ugDebt,
    net:Math.max(0,state.money+b.savings+fixed+stones-debt)};
}
export function creditLimit(state){
  const b=ensureBank(state),a=bankAssets(state);
  const gross=a.net*creditCoeff(b.creditScore)*repCoeff(state.rep);
  const used=b.loans.filter(l=>l.kind==='credit')
    .reduce((s,l)=>s+l.remaining+l.interestDue+l.lateFees,0);
  // 暗金會逾期 4–7 日：銀行新貸款額度 -20%（破產保護最低額度不受影響，見下）。
  const ugFactor=ensureUnderground(state).loans
    .some(l=>{const od=ugOverdueDays(state,l);return od>=4&&od<=7;})?0.8:1;
  const normalLimit=Math.floor(Math.max(0,Math.floor(gross-used))*ugFactor);
  // 破產保護：現金/存款/定存與未抵押玉石估值都近乎歸零時，給一筆有上限的最低額度；
  // 該筆未還清前不可重複申請，避免無限刷錢，也避免玩家完全卡死。
  const distressed=a.cash+a.savings+a.fixed<1000&&a.stones<1000;
  const floorActive=b.loans.some(l=>l.floor&&l.remaining+l.interestDue+l.lateFees>0);
  const floorLimit=distressed&&!floorActive?MIN_CREDIT_LINE:0;
  return {limit:Math.max(normalLimit,floorLimit),normalLimit,floorLimit,distressed,ugFactor,
    gross:Math.floor(gross),used:Math.round(used),
    assets:a,rate:loanRate(b.creditScore),
    coeff:creditCoeff(b.creditScore),repCoeff:repCoeff(state.rep)};
}
export const bankLoanBlocked=state=>{
  const b=ensureBank(state),u=ensureUnderground(state);
  if(b.loans.some(l=>l.overdueDays>=5))return '有貸款逾期 5 日以上，銀行暫停新貸款申請';
  if(u.defaultCount>=1&&u.loans.some(l=>ugOverdueDays(state,l)>=8&&ugOwed(l)>0))
    return '暗金會嚴重違約未清，銀行暫停新貸款申請';
  if(b.creditScore<350)return '信用評分過低，銀行拒絕受理';
  return null;};
// ---- 貸款 ----
function newLoan(state,{kind,amount,days,rate,collateralId=null,collateralName='',valuation=0,floor=false}){
  const b=ensureBank(state);
  const loan={id:bankId(state,'ln'),kind,principal:amount,remaining:amount,
    interestDue:0,lateFees:0,rate,startDay:state.day,dueDay:state.day+days,
    overdueDays:0,collateralId,collateralName,valuation,floor:!!floor};
  b.loans.push(loan);state.money+=amount;b.history.totalBorrowed+=amount;
  bankTx(state,kind==='collateral'?'抵押貸款':'信用貸款',amount,
    `${days} 日，日利率 ${(rate*100).toFixed(3)}%${collateralName?'，抵押 '+collateralName:''}`);
  return loan;
}
export function bankCreditLoan(state,amount,days){
  amount=Math.floor(amount);
  if(!LOAN_TERMS.includes(days))return {ok:false,reason:'沒有這個貸款期限'};
  if(!amtOk(amount,1000))return {ok:false,reason:'貸款最低 NT$1,000'};
  const cl=creditLimit(state);
  const blocked=bankLoanBlocked(state);
  // 破產保護最低額度不受逾期停貸/信用過低阻擋，但僅限該額度內且未還清不可重複。
  if(blocked&&amount>cl.floorLimit)return {ok:false,reason:blocked};
  if(amount>cl.limit)return {ok:false,reason:`超過可貸額度 ${fmt$(cl.limit)}（資產×信用係數×聲望係數）`,limit:cl.limit};
  const loan=newLoan(state,{kind:'credit',amount,days,rate:cl.rate,
    floor:cl.floorLimit>0&&amount<=cl.floorLimit});
  return {ok:true,loan};
}
export function bankCollateralLoan(state,stone,amount,days){
  const b=ensureBank(state);amount=Math.floor(amount);
  if(!LOAN_TERMS.includes(days))return {ok:false,reason:'沒有這個貸款期限'};
  const blocked=bankLoanBlocked(state);if(blocked)return {ok:false,reason:blocked};
  if(stone.divine)return {ok:false,reason:'神石無價，不可抵押'};
  if(!ownsStone(state,stone))return {ok:false,reason:'這件物品不在你的庫存/收藏'};
  if(stone.pledged)return {ok:false,reason:'已抵押，不能重複抵押'};
  const valuation=bankValuation(state,stone),ratio=collateralRatio(state,stone);
  const max=Math.floor(valuation*ratio);
  if(max<1000)return {ok:false,reason:'銀行估值太低，不受理抵押'};
  if(!amtOk(amount,1000))return {ok:false,reason:'貸款最低 NT$1,000'};
  if(amount>max)return {ok:false,reason:`超過抵押可貸上限 ${fmt$(max)}（估值 ${fmt$(valuation)} × ${Math.round(ratio*100)}%）`,max,valuation,ratio};
  const name=`${stone.origin}・${stone.skin}${stone.carvedAs?'・'+stone.carvedAs:''}`;
  const loan=newLoan(state,{kind:'collateral',amount,days,rate:loanRate(b.creditScore),
    collateralId:stone.id,collateralName:name,valuation});
  stone.pledged=loan.id;
  return {ok:true,loan,valuation,ratio,max};
}
export const loanOwed=loan=>Math.round(loan.remaining+loan.interestDue+loan.lateFees);
export function bankRepayLoan(state,id,amount){
  const b=ensureBank(state),i=b.loans.findIndex(l=>l.id===id);
  if(i<0)return {ok:false,reason:'找不到這筆貸款'};
  const loan=b.loans[i],owed=loanOwed(loan);
  amount=amount===undefined?owed:Math.floor(amount);
  if(!amtOk(amount,1))return {ok:false,reason:'還款金額不正確'};
  amount=Math.min(amount,owed);
  if(amount>state.money)return {ok:false,reason:'現金不足，無法還款'};
  state.money-=amount;b.history.totalRepaid+=amount;
  let left=amount;
  const payFee=Math.min(left,loan.lateFees);loan.lateFees-=payFee;left-=payFee;
  const payInt=Math.min(left,loan.interestDue);loan.interestDue-=payInt;left-=payInt;
  loan.remaining-=left;
  bankTx(state,'貸款還款',-amount,loan.kind==='collateral'?'抵押貸款還款':'信用貸款還款');
  let released=null,creditDelta=0;
  if(loanOwed(loan)<=0){
    b.loans.splice(i,1);
    if(loan.collateralId){
      const st=[...state.inventory,...state.collection].find(x=>x.id===loan.collateralId);
      if(st){delete st.pledged;released=st;}
    }
    creditDelta=loan.overdueDays>0?2:8;      // 按時還清加分，逾期還清小加
    b.creditScore=clamp(b.creditScore+creditDelta,CREDIT_MIN,CREDIT_MAX);
    if(loan.overdueDays>0)b.history.late++;else b.history.onTime++;
  }
  return {ok:true,paid:amount,remaining:loanOwed(loan),released,creditDelta};
}
// ---- 每日結算（掛進 advanceDays，順序依腳本）----
export function settleBankDay(state,rng){
  const b=ensureBank(state),events=[];
  if(state.day<=b.lastSettleDay)return events;   // 結算 ID 防重複領息
  b.lastSettleDay=state.day;
  // 1. 活期利息（只算昨日以前的計息基礎）
  const sInt=Math.round(b.savingsBase*SAVINGS_RATE);
  if(sInt>0){b.savings+=sInt;bankTx(state,'活期利息',sInt,'每日結算');
    events.push(`銀行活期利息 ${fmt$(sInt)} 入帳`);}
  // 2. 定存計息與到期
  for(const d of [...b.fixed]){
    d.accrued+=(d.principal+d.accrued)*d.rate;
    if(state.day>=d.maturityDay){
      const interest=Math.round(d.accrued),total=d.principal+interest;
      b.fixed=b.fixed.filter(x=>x!==d);b.savings+=total;
      bankTx(state,'定存到期',total,`本金 ${fmt$(d.principal)}＋利息 ${fmt$(interest)} 入活期`);
      events.push(`定存到期，本息 ${fmt$(total)} 入活期`);
    }
  }
  b.savingsBase=b.savings;   // 今日起的計息基礎（今日存入者明日才進基礎）
  // 3. 貸款利息、逾期、催收、抵押拍賣
  for(const loan of [...b.loans]){
    if(loan.remaining>0)loan.interestDue+=loan.remaining*loan.rate;
    loan.overdueDays=Math.max(0,state.day-loan.dueDay);
    if(loan.overdueDays>0&&loanOwed(loan)>0){
      const fee=Math.min(Math.round(loan.remaining*0.002),5000);
      if(loan.overdueDays>=3&&fee>0){loan.lateFees+=fee;
        bankTx(state,'逾期費用',fee,`逾期第 ${loan.overdueDays} 日`);}
      if(loan.overdueDays===2){b.creditScore=clamp(b.creditScore-10,CREDIT_MIN,CREDIT_MAX);
        events.push('貸款逾期 2 日，信用評分 -10');}
      else if(loan.overdueDays>2)b.creditScore=clamp(b.creditScore-3,CREDIT_MIN,CREDIT_MAX);
      if(loan.overdueDays===1)events.push('銀行提醒：有貸款已到期，請儘速還款');
      if(loan.overdueDays===5)events.push('銀行催收：逾期 5 日，暫停新貸款申請');
      if(loan.overdueDays===7)events.push(loan.kind==='collateral'
        ?'抵押貸款違約：7 日補救期開始，期滿將拍賣抵押品':'銀行催收升級：請提出還款計畫');
    }
    if(loan.kind==='collateral'&&loan.overdueDays>7&&loanOwed(loan)>0){
      const st=[...state.inventory,...state.collection].find(x=>x.id===loan.collateralId);
      const valuation=loan.valuation||(st?bankValuation(state,st):0);
      const price=Math.round(valuation*(0.7+(rng?rng():0.5)*0.3));
      const owed=loanOwed(loan),fee=Math.round(price*0.03);
      if(st){state.inventory=without(state.inventory,st);
        state.collection=without(state.collection,st);delete st.pledged;}
      b.history.defaults++;b.creditScore=clamp(b.creditScore-30,CREDIT_MIN,CREDIT_MAX);
      const net=price-fee;
      if(net>=owed){state.money+=net-owed;b.loans=b.loans.filter(x=>x!==loan);
        bankTx(state,'抵押拍賣',net-owed,`拍賣 ${fmt$(price)}，償債後退還餘額`);
        events.push(`抵押品拍賣 ${fmt$(price)}，償清貸款後退還 ${fmt$(net-owed)}`);}
      else{loan.remaining=owed-net;loan.interestDue=0;loan.lateFees=0;
        loan.kind='credit';loan.collateralId=null;loan.dueDay=state.day+14;loan.overdueDays=0;
        bankTx(state,'抵押拍賣',-net,`拍賣 ${fmt$(price)} 不足償債，尚欠 ${fmt$(loan.remaining)}`);
        events.push(`抵押品拍賣 ${fmt$(price)} 不足償債，尚欠 ${fmt$(loan.remaining)}（轉信用債務）`);}
    }
  }
  return events;
}

// ---- V27 地下錢莊「暗金會」邏輯層（腳本 UNDERGROUND_BANK_SCRIPT.md）----
// 來錢快、風險高：日息是銀行的數倍，抵押折扣更狠，逾期催收/拍賣/聲望重創。
// 防必死：債務上限資產 150%、逾期費上限本金 15%、只拍賣抵押品、還款保留基本現金
// NT$5,000（全額還清除外）、30 日一次債務協商。事件 untilDay 含當日（UI 顯示「至第 X 天」）。
export const UG_PLANS=[
 {id:'small',name:'小額週轉',min:5000,max:50000,days:3,rate:0.0035},
 {id:'short',name:'短期急借',min:20000,max:200000,days:5,rate:0.005},
 {id:'merchant',name:'商人周轉',min:50000,max:500000,days:7,rate:0.0065},
 {id:'large',name:'大額融資',min:100000,max:2000000,days:14,rate:0.008},
 {id:'special',name:'特殊融資',min:500000,max:5000000,days:21,rate:0.01},
];
export const UG_MISSIONS=[
 {id:'appraise',name:'跑腿鑑定',desc:'鑑定 1 件玉石',need:1,stat:'appraised',reward:2000},
 {id:'sell',name:'替會裡出貨',desc:'賣出 1 件玉石',need:1,stat:'sold',reward:5000},
 {id:'open',name:'開石驗貨',desc:'開石 1 塊',need:1,stat:'opened',reward:3000},
 {id:'carve',name:'雕刻交差',desc:'雕刻 1 塊玉石',need:1,stat:'carved',reward:5000},
 {id:'trade',name:'市場跑動',desc:'完成交易 2 次',need:2,stat:'trades',reward:3000},
];
export const UG_EVENTS={
 tight:{name:'資金緊縮',days:2,note:'暗金會資金緊縮，暫停新借款'},
 runaway:{name:'跑路風波',days:4,note:'暗金會暫停新借款，抵押品延遲返還（資產不清空）'},
 sealed:{name:'查封風波',days:3,note:'後巷被查封，暫停新借款，抵押品延遲返還'},
 crash:{name:'市場崩跌',days:3,note:'市場崩跌，抵押與抵債估值降低 20%'},
 collector:{name:'討債上門',days:2,note:'討債的人在市場盯著，買家出價降低 10%'},
};
const UG_STOP_EVENTS=['tight','runaway','sealed'];       // 停新借
const UG_DELAY_EVENTS=['runaway','sealed'];              // 抵押品延遲返還
export const UG_CASH_RESERVE=5000;                       // 防必死基本現金保留
export function freshUnderground(){
  const tx=[];
  return {unlocked:false,loans:[],transactions:tx,history:tx,event:null,
    defaultCount:0,lastSettleDay:1,lastRestructureDay:null,seq:0,
    pendingRelease:[],totalBorrowed:0,totalRepaid:0};
}
function ensureStats(state){
  if(!state.stats||typeof state.stats!=='object'||Array.isArray(state.stats))state.stats={};
  const s=state.stats;
  for(const k of ['opened','carved','sold','appraised'])
    if(!Number.isFinite(s[k]))s[k]=0;
  if(!Number.isFinite(s.trades))s.trades=s.opened;   // 舊存檔以 opened 估算（同 normalizeState）
  return s;
}
function ugMissing(state){
  const stats=ensureStats(state),missing=[];
  if(!(state.day>=5))missing.push(`需第 5 日（目前第 ${state.day||1} 日）`);
  if(!(state.rep>=80))missing.push(`需聲望 80（目前 ${Math.floor(state.rep||0)}）`);
  if(!(stats.trades>=3))missing.push(`需完成交易 3 次（目前 ${Math.floor(stats.trades)} 次）`);
  return missing;
}
// V28 解鎖永久化：條件只檢查第一次。曾解鎖、或已有借款/還款/交易紀錄的舊存檔，
// 一律視為已解鎖，聲望掉下去也不再鎖回（alex 已借過錢卻被要求重新解鎖的 bug）。
function ugHasHistory(u){
  return (Array.isArray(u.loans)&&u.loans.length>0)
    ||(Array.isArray(u.transactions)&&u.transactions.length>0)
    ||(Array.isArray(u.history)&&u.history.length>0)
    ||(Array.isArray(u.pendingRelease)&&u.pendingRelease.length>0)
    ||Number(u.totalBorrowed)>0||Number(u.totalRepaid)>0
    ||Number(u.defaultCount)>0||Number(u.seq)>0
    ||(u.lastRestructureDay!==null&&u.lastRestructureDay!==undefined);
}
function ugRefreshUnlock(state,u){
  if(u.unlocked===true||ugHasHistory(u)||ugMissing(state).length===0)u.unlocked=true;
  else u.unlocked=false;
  return u.unlocked;
}
export function ensureUnderground(state){
  if(!state.underground||typeof state.underground!=='object'||Array.isArray(state.underground)){
    state.underground=freshUnderground();
    state.underground.lastSettleDay=state.day||1;   // 舊存檔中途建立：不追溯結算
  }
  const u=state.underground,f=freshUnderground();
  if(u.transactions===undefined&&Array.isArray(u.history))u.transactions=u.history;
  for(const k of Object.keys(f))if(u[k]===undefined)u[k]=f[k];
  if(!Array.isArray(u.loans))u.loans=[];
  if(!Array.isArray(u.transactions))u.transactions=Array.isArray(u.history)?u.history:[];
  u.history=u.transactions;                          // history 與 transactions 同一份紀錄
  if(!Array.isArray(u.pendingRelease))u.pendingRelease=[];
  if(u.event!==null&&(typeof u.event!=='object'||Array.isArray(u.event)))u.event=null;
  ugRefreshUnlock(state,u);
  return u;
}
export function undergroundUnlocked(state){
  const u=ensureUnderground(state);
  if(u.unlocked)return {unlocked:true,missing:[]};   // 已解鎖永久有效，不再重算條件
  return {unlocked:false,missing:ugMissing(state)};
}
export function ugUnsecuredLimit(state){
  const lv=levelFromRep(state.rep||0);
  return lv>=10?500000:lv>=8?300000:lv>=6?100000:lv>=4?50000:lv>=2?20000:5000;
}
// 抵押/抵債分類：收藏 > 精品雕刻(score>=70) > 普通雕刻 > 已切(part/revealed) > 開窗 > 未開窗。
function ugStoneClass(state,stone){
  if(!stone||stone.divine)return null;
  if(inCollection(state,stone))return 'collection';
  if(stone.state==='carved')return score100(stone).total>=70?'premium':'carved';
  if(stone.state==='revealed'||stone.state==='part')return 'cut';
  return stone.windowArea>0.008?'window':'rough';
}
const UG_COLLATERAL_RATIO={rough:0.20,window:0.28,cut:0.35,carved:0.30,premium:0.40,collection:0.45};
const UG_OFFSET_RATIO={rough:0.50,window:0.60,cut:0.65,carved:0.60,premium:0.75,collection:0.80};
export function ugCollateralRatio(state,stone){
  const c=ugStoneClass(state,stone);return c?UG_COLLATERAL_RATIO[c]:0;
}
export function ugOffsetRatio(state,stone){
  const c=ugStoneClass(state,stone);return c?UG_OFFSET_RATIO[c]:0;
}
export const ugOwed=loan=>Math.round(loan.remaining+loan.interestDue+loan.lateFees);
export const ugDebtTotal=state=>ensureUnderground(state).loans
  .reduce((s,l)=>s+l.remaining+l.interestDue+l.lateFees,0);
export const ugOverdueDays=(state,loan)=>Math.max(0,(state.day||1)-loan.dueDay);
export function ugActiveEvent(state){
  const ev=ensureUnderground(state).event;
  return ev&&UG_EVENTS[ev.type]&&state.day>=ev.startDay&&state.day<=ev.untilDay?ev:null;
}
const ugTx=(state,type,amount,note)=>{const u=ensureUnderground(state);
  u.transactions.unshift({day:state.day,type,amount:Math.round(amount),note});
  u.transactions=u.transactions.slice(0,50);u.history=u.transactions;};
const ugStoneName=stone=>`${stone.origin}・${stone.skin}${stone.carvedAs?'・'+stone.carvedAs:''}`;
const ugFindStone=(state,id)=>[...state.inventory,...state.collection].find(x=>x.id===id);
// 可認列資產：現金+活期+定存+全部玉石估值（含抵押中）-銀行債務-暗金會債務。
// 借入現金與債務同額抵銷、抵押不重複扣，借款本身不會墊高債務上限（防刷）。
function ugRecognizableAssets(state){
  const b=ensureBank(state);
  const stones=[...state.inventory,...state.collection]
    .filter(st=>!st.divine).reduce((s,st)=>s+bankValuation(state,st),0);
  const fixed=b.fixed.reduce((s,d)=>s+d.principal,0);
  return Math.max(0,state.money+b.savings+fixed+stones-bankDebtTotal(state)-ugDebtTotal(state));
}
export const ugDebtCap=state=>Math.max(50000,Math.floor(ugRecognizableAssets(state)*1.5));
// 還清後釋放抵押品；跑路/查封期間延遲返還（pendingRelease，事件結束由結算釋放）。
function ugReleaseCollateral(state,loan){
  if(!loan.collateralId)return null;
  const st=ugFindStone(state,loan.collateralId);
  if(!st)return null;
  const ev=ugActiveEvent(state);
  if(ev&&UG_DELAY_EVENTS.includes(ev.type)){
    const u=ensureUnderground(state);
    if(!u.pendingRelease.includes(st.id))u.pendingRelease.push(st.id);
    return null;
  }
  delete st.pledged;
  return st;
}
function ugReleasePending(state){
  const u=ensureUnderground(state),released=[];
  for(const id of u.pendingRelease){
    const st=ugFindStone(state,id);
    if(st&&typeof st.pledged==='string'&&st.pledged.startsWith('ug:')){
      delete st.pledged;released.push(st);}
  }
  u.pendingRelease=[];
  return released;
}
// 依序沖銷逾期費→利息→本金；amount 已取整且不超過 ugOwed 時，尾差一併歸零。
function ugApplyPayment(loan,amount){
  let left=amount;
  const payFee=Math.min(left,loan.lateFees);loan.lateFees-=payFee;left-=payFee;
  const payInt=Math.min(left,loan.interestDue);loan.interestDue-=payInt;left-=payInt;
  loan.remaining=Math.max(0,loan.remaining-left);
  if(ugOwed(loan)<=0){loan.remaining=0;loan.interestDue=0;loan.lateFees=0;}
}
function ugCloseLoan(state,loan){
  const u=ensureUnderground(state);
  u.loans=u.loans.filter(x=>x!==loan);
  const released=ugReleaseCollateral(state,loan);
  const overdue=ugOverdueDays(state,loan)>0;
  let creditDelta=0;
  if(!overdue){   // 正常還清銀行信用 +2；逾期扣分在每日結算階段處理，不重複扣
    const b=ensureBank(state);
    creditDelta=2;b.creditScore=clamp(b.creditScore+2,CREDIT_MIN,CREDIT_MAX);
  }
  return {released,creditDelta,
    pendingRelease:!!loan.collateralId&&!released&&!!ugFindStone(state,loan.collateralId)};
}
export function ugBorrow(state,planId,amount,stone=null){
  const u=ensureUnderground(state);
  const plan=UG_PLANS.find(p=>p.id===planId);
  if(!plan)return {ok:false,reason:'沒有這個借款方案'};
  amount=Math.floor(amount);
  if(!Number.isFinite(amount)||amount<plan.min)
    return {ok:false,reason:`「${plan.name}」最低借款 ${fmt$(plan.min)}`};
  if(amount>plan.max)
    return {ok:false,reason:`「${plan.name}」最高借款 ${fmt$(plan.max)}`};
  const unlock=undergroundUnlocked(state);
  if(!unlock.unlocked)return {ok:false,reason:'暗金會尚未解鎖：'+unlock.missing.join('、')};
  const ev=ugActiveEvent(state);
  if(ev&&UG_STOP_EVENTS.includes(ev.type))
    return {ok:false,reason:`${ev.name}期間暗金會暫停新借款（至第 ${ev.untilDay} 天）`};
  if(u.defaultCount>=2)return {ok:false,reason:'已嚴重違約 2 次，暗金會停借'};
  if(u.loans.some(l=>ugOverdueDays(state,l)>=2&&ugOwed(l)>0))
    return {ok:false,reason:'有借款逾期 2 日以上未清，暗金會暫停新借款'};
  const kind=stone?'collateral':'unsecured';
  const sameKind=u.loans.filter(l=>l.kind===kind).length;
  if(kind==='unsecured'&&sameKind>=2)return {ok:false,reason:'同時最多 2 筆無抵押借款'};
  if(kind==='collateral'&&sameKind>=3)return {ok:false,reason:'同時最多 3 筆抵押借款'};
  let valuation=0,ratio=0,max;
  if(kind==='unsecured'){
    const limit=ugUnsecuredLimit(state);
    max=Math.min(plan.max,limit);
    if(limit<plan.min)
      return {ok:false,reason:`聲望無抵押額度 ${fmt$(limit)} 低於「${plan.name}」最低 ${fmt$(plan.min)}，先提升聲望或改用抵押借款`,max,limit};
    if(amount>max)
      return {ok:false,reason:`超過無抵押額度 ${fmt$(max)}（聲望額度 ${fmt$(limit)}）`,max,limit};
  }else{
    if(stone.divine)return {ok:false,reason:'神石無價，暗金會也不收抵押'};
    if(!ownsStone(state,stone))return {ok:false,reason:'這件物品不在你的庫存/收藏'};
    if(stone.pledged)return {ok:false,reason:'已抵押，不能重複抵押'};
    valuation=bankValuation(state,stone);
    if(ev&&ev.type==='crash')valuation=Math.floor(valuation*0.8);   // 市場崩跌估值 -20%
    ratio=ugCollateralRatio(state,stone);
    max=Math.floor(valuation*ratio);
    if(max<plan.min)
      return {ok:false,reason:`抵押可貸上限 ${fmt$(max)}（估值 ${fmt$(valuation)} × ${Math.round(ratio*100)}%）低於「${plan.name}」最低 ${fmt$(plan.min)}`,max,valuation,ratio};
    if(amount>max)
      return {ok:false,reason:`超過抵押可貸上限 ${fmt$(max)}（估值 ${fmt$(valuation)} × ${Math.round(ratio*100)}%）`,max,valuation,ratio};
  }
  const cap=ugDebtCap(state);
  if(ugDebtTotal(state)+amount>cap)
    return {ok:false,reason:`超過債務上限 ${fmt$(cap)}（可認列資產 150%，最低 ${fmt$(50000)}）`,cap,max,valuation,ratio};
  const stats=ensureStats(state);
  const loan={id:'ug'+(++u.seq).toString(36)+'-'+state.day,kind,
    planId:plan.id,planName:plan.name,principal:amount,remaining:amount,
    interestDue:0,lateFees:0,rate:plan.rate,days:plan.days,
    startDay:state.day,dueDay:state.day+plan.days,overdueDays:0,
    collateralId:stone?stone.id:null,collateralName:stone?ugStoneName(stone):'',
    valuation,missionsDone:[],
    missionBase:{appraised:stats.appraised,sold:stats.sold,opened:stats.opened,
      carved:stats.carved,trades:stats.trades},
    interestCredit:0,interestReduced:0,stage:0,restructured:false,
    lateFeeAccrued:0,defaultCounted:false,auctioned:false};
  u.loans.push(loan);state.money+=amount;u.totalBorrowed+=amount;
  if(stone)stone.pledged='ug:'+loan.id;
  ugTx(state,kind==='collateral'?'抵押借款':'無抵押借款',amount,
    `${plan.name}，${plan.days} 日，日利率 ${(plan.rate*100).toFixed(2)}%${stone?'，抵押 '+loan.collateralName:''}`);
  return {ok:true,loan,valuation,ratio,max};
}
export function ugRepay(state,id,amount){
  const u=ensureUnderground(state);
  const loan=u.loans.find(l=>l.id===id);
  if(!loan)return {ok:false,reason:'找不到這筆暗金會借款'};
  const owed=ugOwed(loan);
  amount=amount===undefined?owed:Math.floor(amount);
  if(!Number.isFinite(amount)||amount<1)return {ok:false,reason:'還款金額不正確'};
  // 基本現金保留 NT$5,000；但全額還清且現金足夠時允許還到歸零。
  const maxPay=owed<=state.money?owed:Math.max(0,state.money-UG_CASH_RESERVE);
  const paid=Math.min(amount,owed,maxPay);
  if(paid<1)return {ok:false,reason:`須保留基本現金 ${fmt$(UG_CASH_RESERVE)}，目前現金 ${fmt$(state.money)} 不足以還款（全額還清除外）`};
  state.money-=paid;u.totalRepaid+=paid;
  ugApplyPayment(loan,paid);
  ugTx(state,'還款',-paid,`${loan.planName}還款`);
  let released=null,creditDelta=0,pendingRelease=false;
  if(ugOwed(loan)<=0)({released,creditDelta,pendingRelease}=ugCloseLoan(state,loan));
  return {ok:true,paid,remaining:ugOwed(loan),released,creditDelta,pendingRelease};
}
export function ugOffsetStone(state,loanId,stone){
  const u=ensureUnderground(state);
  const loan=u.loans.find(l=>l.id===loanId);
  if(!loan)return {ok:false,reason:'找不到這筆暗金會借款'};
  if(!stone||stone.divine)return {ok:false,reason:'神石無價，不能以石抵債'};
  if(!ownsStone(state,stone))return {ok:false,reason:'這件物品不在你的庫存/收藏'};
  if(stone.pledged&&stone.pledged!=='ug:'+loan.id)
    return {ok:false,reason:'已抵押給其他借款，不能拿來抵這筆債'};
  const ev=ugActiveEvent(state);
  const valuation=bankValuation(state,stone),ratio=ugOffsetRatio(state,stone);
  const credited=Math.floor(valuation*ratio*(ev&&ev.type==='crash'?0.8:1));
  if(credited<1)return {ok:false,reason:'暗金會估值太低，不認列抵債'};
  const wasCollateral=loan.collateralId===stone.id;
  state.inventory=without(state.inventory,stone);
  state.collection=without(state.collection,stone);
  delete stone.pledged;
  const owed=ugOwed(loan),applied=Math.min(credited,owed),refund=credited-applied;
  state.money+=refund;u.totalRepaid+=applied;
  ugApplyPayment(loan,applied);
  ugTx(state,'以石抵債',-applied,
    `${ugStoneName(stone)}認列 ${fmt$(credited)}${refund>0?'，退還差額 '+fmt$(refund):''}`);
  let released=null,creditDelta=0,pendingRelease=false;
  if(ugOwed(loan)<=0){
    if(wasCollateral)loan.collateralId=null;   // 抵押品本身已抵債收走，無可歸還
    ({released,creditDelta,pendingRelease}=ugCloseLoan(state,loan));
  }else if(wasCollateral){
    // 抵押品被收走但債未清：剩餘債務轉無抵押。
    loan.kind='unsecured';loan.collateralId=null;loan.collateralName='';loan.valuation=0;
  }
  return {ok:true,credited,refund,remaining:ugOwed(loan),released,creditDelta,pendingRelease};
}
const ugMissionCap=loan=>Math.floor(loan.principal*loan.rate*loan.days*0.4);
export function ugMissionProgress(state,loan){
  const u=ensureUnderground(state);
  const l=typeof loan==='string'?u.loans.find(x=>x.id===loan):loan;
  if(!l)return [];
  const stats=ensureStats(state),base=l.missionBase||{};
  return UG_MISSIONS.map(m=>{
    const progress=clamp(Math.floor((stats[m.stat]||0)-(base[m.stat]||0)),0,m.need);
    const done=(l.missionsDone||[]).includes(m.id);
    const claimable=!done&&progress>=m.need&&(l.missionsDone||[]).length<2
      &&ugMissionCap(l)-(l.interestReduced||0)>0;
    return {...m,progress,done,claimable};
  });
}
export function ugClaimMission(state,loanId,missionId){
  const u=ensureUnderground(state);
  const loan=u.loans.find(l=>l.id===loanId);
  if(!loan)return {ok:false,reason:'找不到這筆暗金會借款'};
  const mission=UG_MISSIONS.find(m=>m.id===missionId);
  if(!mission)return {ok:false,reason:'沒有這個委託'};
  if(loan.missionsDone.includes(missionId))return {ok:false,reason:'這個委託已領取過'};
  if(loan.missionsDone.length>=2)return {ok:false,reason:'每筆借款最多領 2 個委託減息'};
  const prog=ugMissionProgress(state,loan).find(m=>m.id===missionId);
  if(prog.progress<mission.need)
    return {ok:false,reason:`委託未完成：${mission.desc}（進度 ${prog.progress}/${mission.need}）`};
  const capLeft=ugMissionCap(loan)-loan.interestReduced;
  if(capLeft<1)return {ok:false,reason:'已達減息上限（原始利息 40%）'};
  const reduced=Math.min(mission.reward,capLeft);
  const cut=Math.min(reduced,loan.interestDue);   // 先扣已產生的利息，溢出存利息抵扣額
  loan.interestDue-=cut;loan.interestCredit+=reduced-cut;
  loan.interestReduced+=reduced;loan.missionsDone.push(missionId);
  ugTx(state,'委託減息',-reduced,`${mission.name}：減息 ${fmt$(reduced)}（不免本金）`);
  return {ok:true,reduced,remaining:ugOwed(loan),interestCredit:loan.interestCredit};
}
export function ugRestructure(state,loanId){
  const u=ensureUnderground(state);
  const loan=u.loans.find(l=>l.id===loanId);
  if(!loan)return {ok:false,reason:'找不到這筆暗金會借款'};
  if(u.lastRestructureDay!==null&&state.day-u.lastRestructureDay<30)
    return {ok:false,reason:`債務協商 30 日一次，還需 ${30-(state.day-u.lastRestructureDay)} 日`};
  loan.dueDay=Math.max(loan.dueDay+14,state.day+14);   // 延期 14 日且逾期歸零
  loan.overdueDays=0;loan.stage=0;loan.restructured=true;
  u.lastRestructureDay=state.day;
  state.rep=Math.max(0,state.rep-30);
  const b=ensureBank(state);
  b.creditScore=clamp(b.creditScore-20,CREDIT_MIN,CREDIT_MAX);
  ugTx(state,'債務協商',0,`${loan.planName}延期 14 日至第 ${loan.dueDay} 天，聲望 -30、銀行信用 -20`);
  return {ok:true,loan,dueDay:loan.dueDay,rep:state.rep,creditScore:b.creditScore};
}
export function ugTriggerEvent(state,type,days){
  const u=ensureUnderground(state),def=UG_EVENTS[type];
  if(!def)return null;
  const span=clamp(Math.floor(days===undefined?def.days:days)||def.days,1,30);
  u.event={type,name:def.name,note:def.note,startDay:state.day,untilDay:state.day+span-1};
  if(!UG_DELAY_EVENTS.includes(type))ugReleasePending(state);
  return u.event;
}
export function settleUndergroundDay(state,rng){
  const u=ensureUnderground(state),events=[];
  if(state.day<=u.lastSettleDay)return events;   // 結算日防重複計息
  u.lastSettleDay=state.day;
  // 事件過期：清除並釋放延遲返還的抵押品。
  if(u.event&&state.day>u.event.untilDay){
    events.push(`暗金會事件結束：${u.event.name}`);
    u.event=null;
    const released=ugReleasePending(state);
    if(released.length)events.push(`暗金會歸還延遲保管的抵押品 ${released.length} 件`);
  }
  const ev=ugActiveEvent(state),b=ensureBank(state);
  for(const loan of [...u.loans]){
    if(loan.remaining>0){
      const interest=loan.remaining*loan.rate;
      const creditUse=Math.min(loan.interestCredit||0,interest);
      loan.interestCredit-=creditUse;
      loan.interestDue+=interest-creditUse;
    }
    loan.overdueDays=ugOverdueDays(state,loan);
    const od=loan.overdueDays;
    if(od<1||ugOwed(loan)<=0)continue;
    // 逾期費總額 min(1000+本金×0.3%×逾期日, 本金 15%)；以 lateFeeAccrued 記已累計總額，
    // 還款/拍賣沖掉的部分不重複出現，協商後公式未追上累計額前也不再新增（暫停逾期費）。
    const target=Math.min(1000+loan.principal*0.003*od,loan.principal*0.15);
    const delta=Math.max(0,target-(loan.lateFeeAccrued||0));
    loan.lateFees+=delta;loan.lateFeeAccrued=Math.max(loan.lateFeeAccrued||0,target);
    if(loan.stage<1){loan.stage=1;
      events.push(`暗金會提醒：「${loan.planName}」已逾期，請儘速還款`);}
    if(od>=2&&loan.stage<2){loan.stage=2;
      b.creditScore=clamp(b.creditScore-10,CREDIT_MIN,CREDIT_MAX);
      events.push('暗金會借款逾期 2 日，銀行信用 -10，暫停新借款');}
    if(od>=4&&loan.stage<4){loan.stage=4;
      events.push('暗金會資產限制：逾期 4 日，銀行新貸款額度 -20%');}
    // 逾期 6 日起抵押品強制拍賣（正常逐日結算在 6–7 日觸發；跳日結算也補拍）。
    if(loan.kind==='collateral'&&od>=6&&!loan.auctioned&&ugOwed(loan)>0){
      loan.auctioned=true;loan.stage=Math.max(loan.stage,6);
      const st=loan.collateralId?ugFindStone(state,loan.collateralId):null;
      let valuation=loan.valuation||(st?bankValuation(state,st):0);
      if(ev&&ev.type==='crash')valuation=Math.floor(valuation*0.8);
      const price=Math.round(valuation*(0.7+(rng?rng():0.5)*0.3));
      const fee=Math.round(price*0.03),net=Math.max(0,price-fee),owed=ugOwed(loan);
      if(st){state.inventory=without(state.inventory,st);
        state.collection=without(state.collection,st);delete st.pledged;}
      b.creditScore=clamp(b.creditScore-50,CREDIT_MIN,CREDIT_MAX);
      if(!loan.defaultCounted){loan.defaultCounted=true;u.defaultCount++;}
      if(net>=owed){
        state.money+=net-owed;u.loans=u.loans.filter(x=>x!==loan);
        ugTx(state,'強制拍賣',net-owed,`拍賣 ${fmt$(price)}（費用 ${fmt$(fee)}），償債後退還餘額，銀行信用 -50`);
        events.push(`暗金會強制拍賣抵押品 ${fmt$(price)}，償清借款後退還 ${fmt$(net-owed)}，銀行信用 -50`);
        continue;
      }
      ugApplyPayment(loan,net);   // 不足部分轉無抵押債務，逾期階段繼續往 8 日走
      loan.kind='unsecured';loan.collateralId=null;loan.collateralName='';loan.valuation=0;
      ugTx(state,'強制拍賣',-net,`拍賣 ${fmt$(price)}（費用 ${fmt$(fee)}）不足償債，尚欠 ${fmt$(ugOwed(loan))}，銀行信用 -50`);
      events.push(`暗金會強制拍賣抵押品 ${fmt$(price)} 不足償債，尚欠 ${fmt$(ugOwed(loan))}（轉無抵押債務），銀行信用 -50`);
    }
    if(od>=8&&loan.stage<8&&ugOwed(loan)>0){loan.stage=8;
      state.rep=Math.max(0,state.rep-100);
      b.creditScore=clamp(b.creditScore-80,CREDIT_MIN,CREDIT_MAX);
      if(!loan.defaultCounted){loan.defaultCounted=true;u.defaultCount++;}
      ugTx(state,'嚴重違約',0,`「${loan.planName}」逾期 8 日以上，聲望 -100、銀行信用 -80、停借`);
      events.push('暗金會嚴重違約：逾期 8 日以上，聲望 -100、銀行信用 -80、停借');
    }
  }
  // 每日 3% 風險事件（已有事件進行中不疊加）。
  if(!ugActiveEvent(state)&&rng&&rng()<0.03){
    const types=Object.keys(UG_EVENTS);
    const ev2=ugTriggerEvent(state,types[Math.min(types.length-1,Math.floor(rng()*types.length))]);
    if(ev2)events.push(`暗金會情報：${ev2.name}——${ev2.note}（至第 ${ev2.untilDay} 天）`);
  }
  ugRefreshUnlock(state,u);
  return events;
}
export function normalizeUnderground(s){
  const u=ensureUnderground(s);
  u.seq=Math.floor(num(u.seq,0,0,1e9));
  u.defaultCount=Math.floor(num(u.defaultCount,0,0,1000));
  u.lastSettleDay=Math.floor(num(u.lastSettleDay,s.day,0,100000));
  u.lastRestructureDay=u.lastRestructureDay===null||u.lastRestructureDay===undefined
    ?null:Math.floor(num(u.lastRestructureDay,0,0,100000));
  u.totalBorrowed=num(u.totalBorrowed,0,0,1e12);
  u.totalRepaid=num(u.totalRepaid,0,0,1e12);
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const bankCollateral=new Set(ensureBank(s).loans
    .filter(l=>l.kind==='collateral'&&l.collateralId).map(l=>l.collateralId));
  const seenIds=new Set(),seenCollateral=new Set();
  u.loans=(Array.isArray(u.loans)?u.loans:[]).filter(obj).slice(0,50).map(l=>{
    let id=typeof l.id==='string'&&l.id?l.id:'ug'+(++u.seq).toString(36)+'-fix';
    if(seenIds.has(id))id='ug'+(++u.seq).toString(36)+'-fix';
    seenIds.add(id);
    const plan=UG_PLANS.find(p=>p.id===l.planId);
    const principal=num(l.principal,0,0,1e12),rate=num(l.rate,plan?plan.rate:0.005,0,0.02);
    const days=Math.floor(num(l.days,plan?plan.days:7,1,365));
    const base=obj(l.missionBase)?l.missionBase:{};
    const loan={id,kind:l.kind==='collateral'?'collateral':'unsecured',
      planId:plan?plan.id:(typeof l.planId==='string'?l.planId:'small'),
      planName:typeof l.planName==='string'&&l.planName?l.planName.slice(0,40):(plan?plan.name:'借款'),
      principal,remaining:num(l.remaining,0,0,1e12),
      interestDue:num(l.interestDue,0,0,1e12),lateFees:num(l.lateFees,0,0,principal*0.15),
      rate,days,startDay:Math.floor(num(l.startDay,s.day,0,100000)),
      dueDay:Math.floor(num(l.dueDay,s.day+days,0,100000)),overdueDays:0,
      collateralId:typeof l.collateralId==='string'?l.collateralId:null,
      collateralName:typeof l.collateralName==='string'?l.collateralName.slice(0,60):'',
      valuation:num(l.valuation,0,0,1e12),
      missionsDone:[...new Set((Array.isArray(l.missionsDone)?l.missionsDone:[])
        .filter(x=>UG_MISSIONS.some(m=>m.id===x)))].slice(0,2),
      missionBase:{appraised:num(base.appraised,0,0,1e12),sold:num(base.sold,0,0,1e12),
        opened:num(base.opened,0,0,1e12),carved:num(base.carved,0,0,1e12),
        trades:num(base.trades,0,0,1e12)},
      interestCredit:num(l.interestCredit,0,0,1e12),
      interestReduced:num(l.interestReduced,0,0,principal*rate*days*0.4),
      stage:Math.floor(num(l.stage,0,0,8)),restructured:!!l.restructured,
      lateFeeAccrued:num(l.lateFeeAccrued,0,0,principal*0.15),
      defaultCounted:!!l.defaultCounted,auctioned:!!l.auctioned};
    loan.overdueDays=ugOverdueDays(s,loan);
    // 抵押不一致修復：抵押品消失/與銀行或另一筆暗金會借款重複抵押 → 轉無抵押債務。
    if(loan.kind==='collateral'&&(!loan.collateralId||!ugFindStone(s,loan.collateralId)
      ||bankCollateral.has(loan.collateralId)||seenCollateral.has(loan.collateralId))){
      loan.kind='unsecured';loan.collateralId=null;loan.collateralName='';loan.valuation=0;
    }
    if(loan.kind==='collateral')seenCollateral.add(loan.collateralId);
    return loan;
  }).filter(l=>l.remaining>0||l.interestDue>0||l.lateFees>0);
  if(u.event&&UG_EVENTS[u.event.type]){
    const def=UG_EVENTS[u.event.type];
    u.event={type:u.event.type,name:def.name,note:def.note,
      startDay:Math.floor(num(u.event.startDay,s.day,0,100000)),
      untilDay:Math.floor(num(u.event.untilDay,s.day,0,100000))};
    if(s.day>u.event.untilDay)u.event=null;   // 已過期事件清除
  }else u.event=null;
  const activeCollateral=new Set(u.loans.filter(l=>l.kind==='collateral').map(l=>l.collateralId));
  u.pendingRelease=[...new Set((Array.isArray(u.pendingRelease)?u.pendingRelease:[])
    .filter(x=>typeof x==='string'&&ugFindStone(s,x)&&!activeCollateral.has(x)
      &&!bankCollateral.has(x)))];
  if(!u.event||!UG_DELAY_EVENTS.includes(u.event.type))u.pendingRelease=[];
  u.transactions=(Array.isArray(u.transactions)?u.transactions:[]).filter(obj).slice(0,50)
    .map(t=>({day:Math.floor(num(t.day,s.day,0,100000)),
      type:String(t.type||'').slice(0,20),amount:num(t.amount,0,-1e12,1e12),
      note:String(t.note||'').slice(0,80)}));
  u.history=u.transactions;
  ugRefreshUnlock(s,u);
  return u;
}

// ============ V29 聯機（Phase 1 申報制排行榜 + Phase 2 玩家市場）============
// 淨資產沿用銀行認列口徑：現金+活期+定存+翡翠銀行估值-全部債務。
export function netWorthOf(state){return bankAssets(state).net;}
export const MARKET_FEE_RATE=0.03;
export function listingDesc(item){
  if(!item)return '';
  const parts=[`${item.weightKg} kg`];
  if(item.lotType)parts.push(item.lotType);
  if(item.carvedAs)parts.push(item.carvedAs);
  else if(item.state==='part')parts.push('已開石');
  else if(item.windowArea>0.005)parts.push(`已擦窗 ${(item.windowArea*100).toFixed(1)}%`);
  else parts.push('蒙頭料');
  if(item.risk)parts.push(item.risk);
  return parts.join('｜');
}
// V36 上架看圖選石：分類（原石/成品）、狀態標籤、不可上架原因、估價參考。
export function listingCategory(item){
  if(!item)return 'raw';
  return item.carved||item.piece||(item.state&&item.state!=='rough'&&item.state!=='part')
    ?'finished':'raw';
}
export function listingStatus(item){
  if(!item)return '';
  if(item.divine)return '神石';
  if(item.carved)return '雕刻成品';
  if(item.piece)return '切開料';
  if(item.state==='part')return '切到一半';
  if(item.state==='rough')return item.windowArea>0.005?'已開窗':'未切';
  return '玉料';
}
// listedIds：自己已上架中的物品 id（陣列或 Set）。回傳 '' 表示可上架，否則為原因。
export function listingBlockReason(item,listedIds){
  if(!item)return '找不到物品';
  if(item.divine)return '神石無價，不可上架';
  if(item.pledged)return '抵押中，不可上架';
  const listed=listedIds instanceof Set?listedIds:new Set(listedIds||[]);
  if(listed.has(item.id))return '已上架';
  return '';
}
// 估價參考：未切看買入價、切到一半看切面推估中值、成品/玉料看鑑定估價；神石無價回 null。
export function listingEstimate(item,marketMult=1){
  if(!item||item.divine)return null;
  try{
    if(item.state==='rough')return Math.round(item.boughtFor||item.price||0)||null;
    if(item.state==='part'&&item.piece){
      const g=guessPiece(item,marketMult);return Math.round((g.low+g.high)/2)||null;}
    const total=appraise(item,marketMult).total;
    return Number.isFinite(total)&&total>0?Math.round(total):null;
  }catch(e){return Math.round(item.boughtFor||item.price||0)||null;}
}
// 我的庫存（庫存＋收藏櫃）上架清單：每件附分類/狀態/不可上架原因/估價，介面直接畫格子。
export function sellableInventory(state,listedIds,marketMult=1){
  const listed=listedIds instanceof Set?listedIds:new Set(listedIds||[]);
  const entries=[];
  for(const [source,pool] of [['inventory',state?.inventory],['collection',state?.collection]])
    for(const item of pool||[])entries.push({item,source,
      category:listingCategory(item),status:listingStatus(item),
      blockReason:listingBlockReason(item,listed),
      estimate:listingEstimate(item,marketMult)});
  return entries;
}
// 組裝上架資料：深拷貝物品、移除本機抵押標記，神石/抵押中/已上架不可上架。
export function buildListing(state,itemId,price,sellerName,listedIds){
  const pool=[...(state.inventory||[]),...(state.collection||[])];
  const item=pool.find(st=>st.id===itemId);
  if(!item)return {ok:false,error:'找不到物品'};
  const blocked=listingBlockReason(item,listedIds);
  if(blocked)return {ok:false,error:blocked};
  const p=Math.floor(Number(price));
  if(!Number.isFinite(p)||p<=0)return {ok:false,error:'價格必須大於 0'};
  const copy=JSON.parse(JSON.stringify(item));
  delete copy.pledged;delete copy.pledgeKind;
  return {ok:true,itemId,listing:{
    seller_name:String(sellerName||'玉石商人').slice(0,40),
    item_name:`${item.origin||''}・${item.skin||''}${item.carvedAs?'・'+item.carvedAs:''}`,
    item_desc:listingDesc(item),
    price:p,item_json:copy,status:'active'}};
}
// 購買成功後把物品入庫：換新 id 防碰撞、清除賣家狀態標記。
export function receiveMarketItem(state,itemJson,newId){
  if(!itemJson||typeof itemJson!=='object')return {ok:false,error:'物品資料損壞'};
  const item=JSON.parse(JSON.stringify(itemJson));
  item.id=newId||('mkt-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8));
  delete item.pledged;delete item.pledgeKind;
  if(item.carved)item.carved.root=item.id;
  state.inventory.push(item);syncCarveQuotes(state);
  return {ok:true,item};
}
