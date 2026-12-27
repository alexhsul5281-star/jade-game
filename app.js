// 開玉石 Jade Rough — pure game logic (exported for Node tests) + browser UI.
// 娛樂遊戲，非真實賭石投資建議。

export function hashSeed(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
export function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const fmt$=n=>'NT$'+Math.round(n).toLocaleString('zh-TW');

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
 {name:'緬甸木那',mult:1.25,skin:['黃白皮','白鹽沙皮','黃梨皮']},
 {name:'緬甸莫灣基',mult:1.1,skin:['黑烏沙皮','蠟皮']},
 {name:'雲南',mult:0.9,skin:['紅沙皮','水翻沙皮']},
 {name:'緬甸帕敢',mult:1.15,skin:['白鹽沙皮','黃沙皮']},
];
function pickWeighted(rng,items){const total=items.reduce((s,i)=>s+i.weight,0);let r=rng()*total;for(const i of items){r-=i.weight;if(r<=0)return i}return items[items.length-1]}

// Hidden quality drives hints with noise: hints correlate, never guarantee.
export function generateStone(rng,{tier=1,marketMult=1}={}){
  const species=pickWeighted(rng,SPECIES);
  const color=pickWeighted(rng,COLORS);
  const origin=ORIGINS[Math.floor(rng()*ORIGINS.length)];
  const weightKg=Math.round((0.4+rng()*rng()*14*tier)*10)/10;
  const water=clamp(species.translucency+(rng()-0.5)*0.25,0.05,1); // 水頭 0..1
  const cracks=Math.floor(Math.pow(rng(),1.6)*5);        // 0..4 裂
  const cotton=clamp(rng()*rng()*1.4-(species.mult>6?0.25:0),0,1); // 棉
  const blackSpots=Math.floor(Math.pow(rng(),2)*4);
  const carvePotential=clamp(0.35+rng()*0.65-cracks*0.09,0.05,1);
  const stone={
    id:'s'+Math.floor(rng()*1e9).toString(36),
    origin:origin.name,originMult:origin.mult,
    skin:origin.skin[Math.floor(rng()*origin.skin.length)],
    weightKg,species:species.name,speciesMult:species.mult,
    color:color.name,colorMult:color.mult,hue:color.hue,sat:color.sat,
    water:Math.round(water*100)/100,cracks,cotton:Math.round(cotton*100)/100,
    blackSpots,carvePotential:Math.round(carvePotential*100)/100,
    shapeSeed:Math.floor(rng()*1e9),state:'rough',revealed:0,windowInfo:null,cutInfo:null,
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
  stone.risk=stone.hints.mangDai>0.65?'高風險高報酬':stone.hints.mangDai>0.4?'中風險':'低價練手';
  // Seller price from hint-implied value only (seller can't see inside);
  // skilled inspection finds underpriced stones. Blind EV slightly negative.
  const implied=2600*Math.pow(weightKg,0.82)
    *(0.6+Math.pow(stone.hints.skinTight,2)*5)
    *(0.7+Math.pow(stone.hints.songHua,2)*2.2)
    *(0.85+stone.hints.mangDai*0.3)*(1.15-stone.hints.xian*0.45)*origin.mult;
  stone.price=Math.max(800,Math.round(implied*7.3*(0.72+rng()*0.62)/100)*100);
  stone.askPrice=stone.price;
  return stone;
}

export function appraise(stone,marketMult=1){
  const basePerKg=2600;
  const sizeMult=Math.pow(stone.weightKg,0.82);
  const speciesVal=basePerKg*sizeMult*stone.speciesMult;
  const colorVal=speciesVal*(stone.colorMult-1)*0.55;
  const waterVal=speciesVal*stone.water*0.9;
  const flawPenalty=speciesVal*(stone.cracks*0.13+stone.cotton*0.22+stone.blackSpots*0.05);
  const carveVal=speciesVal*stone.carvePotential*0.35;
  const subtotal=Math.max(150,(speciesVal+colorVal+waterVal+carveVal-flawPenalty)*stone.originMult);
  const total=Math.round(subtotal*marketMult);
  return {total,breakdown:[
    {label:`種水（${stone.species}）`,value:Math.round(speciesVal+waterVal)},
    {label:`顏色（${stone.color}）`,value:Math.round(colorVal)},
    {label:`大小（${stone.weightKg} kg）`,value:Math.round(basePerKg*sizeMult)},
    {label:'雕刻潛力',value:Math.round(carveVal)},
    {label:'瑕疵扣減（棉/裂/黑點）',value:-Math.round(flawPenalty)},
    {label:'市場行情',value:Math.round(total-subtotal)},
  ]};
}

// Inspection signals: noisy readings of hidden traits.
export function flashlightReading(stone,rng){
  const spots=[];const n=3+Math.floor(rng()*4);
  for(let i=0;i<n;i++)spots.push({x:0.15+rng()*0.7,y:0.2+rng()*0.6,
    glow:clamp(stone.water+(rng()-0.5)*0.45,0,1),hue:stone.hue+(rng()-0.5)*30});
  return {spots,avgGlow:spots.reduce((s,p)=>s+p.glow,0)/spots.length};
}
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

// Cut strategies. Window/one-cut reveal partial info; full reveal = true value.
export function cutStone(stone,strategy,rng,{position=0.5,marketMult=1}={}){
  const trueValue=appraise(stone,marketMult).total;
  if(strategy==='window'){
    const seen=clamp(0.35+rng()*0.4,0,1); // how representative the window is
    const estimate=Math.round(trueValue*(0.45+seen*0.75)*(0.8+rng()*0.4));
    return {strategy,revealed:0.15,estimate,
      note:seen>0.6?'窗口見色，水頭不錯':'窗口表現一般，仍有賭性',
      seenSpecies:seen>0.55?stone.species:'未能確定',seenColor:seen>0.45?stone.color:'未能確定'};
  }
  if(strategy==='onecut'){
    const centerBonus=1-Math.abs(position-0.5)*0.5; // cutting near center shows more
    const estimate=Math.round(trueValue*(0.7+centerBonus*0.35)*(0.85+rng()*0.3));
    return {strategy,revealed:0.6,estimate,position,
      note:'切面已見玉肉，裂棉狀況大致明朗',
      seenSpecies:stone.species,seenColor:stone.color};
  }
  return {strategy:'full',revealed:1,estimate:trueValue,note:'全切解石，真相大白',
    seenSpecies:stone.species,seenColor:stone.color};
}

export const BUYERS=[
 {name:'老周（玉商）',style:'出價穩健，看種水',bias:0.92,negotiate:0.5,line:'種水到了，價錢好談。'},
 {name:'林小姐（設計師）',style:'愛鮮豔色與春帶彩',bias:0.98,negotiate:0.4,line:'這顏色做成吊墜一定亮眼。'},
 {name:'陳先生（收藏家）',style:'只收冰種以上精品',bias:1.0,negotiate:0.25,line:'精品難求，我願意多出一些。'},
 {name:'吳師傅（雕刻師）',style:'看重取料與雕刻潛力',bias:0.88,negotiate:0.65,line:'這料子能取貨，裂避得開。'},
 {name:'阿凱（轉售商）',style:'出價快但壓價狠',bias:0.8,negotiate:0.55,line:'現金馬上給，別家不會更高了。'},
];
export function buyerOffers(stone,value,rng,reputation=0){
  return BUYERS.map(b=>{
    let bias=b.bias+(rng()-0.5)*0.16+reputation*0.002;
    if(b.name.includes('林小姐')&&stone.colorMult>=2.8)bias+=0.14;
    if(b.name.includes('吳師傅'))bias+=stone.carvePotential*0.2;
    if(b.name.includes('陳先生')&&stone.speciesMult>=6)bias+=0.16;
    if(b.name.includes('陳先生')&&stone.speciesMult<2.6)bias-=0.25;
    if(b.name.includes('老周')&&stone.speciesMult>=6)bias+=0.08;
    return {buyer:b.name,style:b.style,line:b.line,offer:Math.max(100,Math.round(value*bias/100)*100),negotiateChance:b.negotiate};
  }).sort((a,b)=>b.offer-a.offer);
}
export function negotiate(offer,rng){
  const success=rng()<offer.negotiateChance;
  const raised=success?Math.round(offer.offer*(1.05+rng()*0.1)/100)*100:offer.offer;
  return {success,offer:raised,note:success?'對方加價了！':'對方搖頭，維持原價'};
}

export const CARVE_PRODUCTS=[
 {name:'平安扣',days:2,mult:1.7,risk:0.1,needKg:0.15},
 {name:'吊墜',days:2,mult:1.9,risk:0.18,needKg:0.1},
 {name:'玉牌',days:3,mult:2.2,risk:0.22,needKg:0.3},
 {name:'貔貅',days:4,mult:2.7,risk:0.3,needKg:0.6},
 {name:'觀音牌',days:4,mult:2.9,risk:0.32,needKg:0.4},
 {name:'手鐲',days:3,mult:2.6,risk:0.3,needKg:0.5},
 {name:'擺件',days:5,mult:3.2,risk:0.38,needKg:1.5},
];
export function carveOutcome(stone,product,value,rng){
  const crackRisk=product.risk+stone.cracks*0.07-stone.carvePotential*0.12;
  const broke=rng()<clamp(crackRisk,0.03,0.85);
  if(broke)return {broke:true,value:Math.round(value*0.25),note:'雕刻中沿裂崩口，只能改做小件'};
  const craft=0.8+rng()*0.7+stone.carvePotential*0.3;
  return {broke:false,value:Math.round(value*product.mult*craft),
    note:craft>1.25?'師傅手藝精湛，成品驚艷':'成品完成，品相不錯'};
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
    {label:'可用料',max:10,value:Math.round(stone.carvePotential*10)},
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
];
export function levelFromRep(rep){return Math.floor(Math.sqrt(rep/40))+1}

// ---------------- Browser UI ----------------
if(typeof document!=='undefined'){
const $=s=>document.querySelector(s);
const SAVE_KEY='jade-game-v1';
let rng=mulberry32(hashSeed('jade'+Date.now()));
let audioCtx=null,muted=false;
function beep(freq,dur=0.15,type='sine',gain=0.12,when=0){
  if(muted)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
  const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime+when;
  o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(gain,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g).connect(audioCtx.destination);
  o.start(t);o.stop(t+dur);}catch(e){}
}
const sfx={
  tap:p=>beep(p,0.35,'triangle',0.18),
  cut:()=>{beep(140,0.4,'sawtooth',0.08);beep(90,0.5,'square',0.05,0.1)},
  sparkle:()=>{[1320,1760,2217,2637].forEach((f,i)=>beep(f,0.25,'sine',0.1,i*0.09))},
  coin:()=>{beep(988,0.12,'square',0.08);beep(1319,0.3,'square',0.08,0.1)},
  bad:()=>beep(196,0.5,'sawtooth',0.07),
};

function freshState(){return {money:100000,rep:0,day:1,marketMult:1,event:'市場平穩',
  market:[],inventory:[],collection:[],doneQuests:[],seenTutorial:false,
  stats:{opened:0,bigWin:0,bigLoss:0,bestProfit:0,carved:0,totalProfit:0},log:[]};}
let S;
try{S=JSON.parse(localStorage.getItem(SAVE_KEY))||freshState()}catch(e){S=freshState()}
if(!S.market||!S.market.length)refreshMarket(true);
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(S))}catch(e){}}
function log(msg){S.log.unshift(`第${S.day}天：${msg}`);S.log=S.log.slice(0,30)}
function refreshMarket(first=false){
  if(!first){const ev=MARKET_EVENTS[Math.floor(rng()*MARKET_EVENTS.length)];
    S.event=ev.text;S.marketMult=ev.mult;}
  S.market=Array.from({length:6},()=>generateStone(rng,{tier:1+S.day*0.03,marketMult:S.marketMult}));
}

// Procedural stone rendering
function drawStone(cv,stone,{revealed=0,flash=null,split=0}={}){
  const ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
  ctx.clearRect(0,0,W,H);
  const r=mulberry32(stone.shapeSeed);
  const cx=W/2,cy=H/2,rad=Math.min(W,H)*0.36;
  const pts=[];for(let i=0;i<14;i++){const a=i/14*Math.PI*2,d=rad*(0.78+r()*0.35);
    pts.push([cx+Math.cos(a)*d*1.25,cy+Math.sin(a)*d*0.85]);}
  const path=(dx=0,clipSide=0)=>{ctx.beginPath();
    pts.forEach((p,i)=>{let x=p[0]+dx;if(clipSide&&((clipSide<0&&x>cx)||(clipSide>0&&x<cx)))x=cx+dx;
      i?ctx.lineTo(x,p[1]):ctx.moveTo(x,p[1]);});ctx.closePath();};
  // shadow
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.ellipse(cx,cy+rad*0.95,rad*1.25,rad*0.28,0,0,7);ctx.fill();
  const skinHue=stone.skin.includes('黑')?40:stone.skin.includes('紅')?18:stone.skin.includes('黃')?42:60;
  const drawHalf=(dx,clipSide)=>{
    path(dx,clipSide);
    if(revealed>0){
      const g=ctx.createRadialGradient(cx+dx,cy,10,cx+dx,cy,rad*1.4);
      const L=18+stone.water*38;
      g.addColorStop(0,`hsl(${stone.hue},${stone.sat}%,${L+22}%)`);
      g.addColorStop(0.6,`hsl(${stone.hue},${stone.sat}%,${L}%)`);
      g.addColorStop(1,`hsl(${stone.hue},${Math.max(5,stone.sat-25)}%,${Math.max(8,L-16)}%)`);
      ctx.fillStyle=g;ctx.fill();
      ctx.save();path(dx,clipSide);ctx.clip();
      // veins / cotton / black spots / cracks
      for(let i=0;i<26;i++){ctx.strokeStyle=`hsla(${stone.hue},${stone.sat}%,${L+30}%,.35)`;
        ctx.lineWidth=1+r()*3;ctx.beginPath();let x=cx-rad*1.2+r()*rad*2.4+dx,y=cy-rad+r()*rad*2;
        ctx.moveTo(x,y);ctx.bezierCurveTo(x+30-r()*60,y+20,x-30+r()*60,y+50,x+20-r()*40,y+80);ctx.stroke();}
      for(let i=0;i<stone.cotton*22;i++){ctx.fillStyle='rgba(255,255,255,.28)';
        ctx.beginPath();ctx.arc(cx-rad+r()*rad*2+dx,cy-rad*0.7+r()*rad*1.4,3+r()*9,0,7);ctx.fill();}
      for(let i=0;i<stone.blackSpots*7;i++){ctx.fillStyle='rgba(10,10,10,.8)';
        ctx.beginPath();ctx.arc(cx-rad+r()*rad*2+dx,cy-rad*0.7+r()*rad*1.4,1.5+r()*3.5,0,7);ctx.fill();}
      ctx.strokeStyle='rgba(20,20,20,.75)';ctx.lineWidth=1.6;
      for(let i=0;i<stone.cracks;i++){ctx.beginPath();let x=cx-rad+r()*rad*2+dx,y=cy-rad*0.8;
        ctx.moveTo(x,y);for(let k=0;k<5;k++){x+=(r()-0.5)*36;y+=rad*0.35;ctx.lineTo(x,y);}ctx.stroke();}
      ctx.restore();
    }else{
      const g=ctx.createRadialGradient(cx-rad*0.4+dx,cy-rad*0.5,10,cx+dx,cy,rad*1.5);
      g.addColorStop(0,`hsl(${skinHue},32%,52%)`);g.addColorStop(1,`hsl(${skinHue},30%,24%)`);
      ctx.fillStyle=g;ctx.fill();
      ctx.save();path(dx,clipSide);ctx.clip();
      for(let i=0;i<900;i++){ctx.fillStyle=`hsla(${skinHue+r()*30-15},30%,${20+r()*45}%,.5)`;
        ctx.fillRect(cx-rad*1.3+r()*rad*2.6+dx,cy-rad+r()*rad*2,2.2,2.2);}
      // 松花 green patches / 蟒帶 band / 癬 dark spots scaled by hints
      for(let i=0;i<stone.hints.songHua*14;i++){ctx.fillStyle=`hsla(140,70%,32%,.55)`;
        ctx.beginPath();ctx.arc(cx-rad+r()*rad*2+dx,cy-rad*0.7+r()*rad*1.4,4+r()*12,0,7);ctx.fill();}
      if(stone.hints.mangDai>0.3){ctx.strokeStyle=`hsla(${skinHue},45%,68%,${stone.hints.mangDai})`;
        ctx.lineWidth=5+stone.hints.mangDai*8;ctx.beginPath();
        ctx.ellipse(cx+dx,cy,rad*1.05,rad*0.62,0.4,0.3,2.6);ctx.stroke();}
      for(let i=0;i<stone.hints.xian*10;i++){ctx.fillStyle='rgba(25,20,15,.75)';
        ctx.beginPath();ctx.arc(cx-rad+r()*rad*2+dx,cy-rad*0.7+r()*rad*1.4,3+r()*8,0,7);ctx.fill();}
      ctx.restore();
    }
    path(dx,clipSide);ctx.strokeStyle='rgba(0,0,0,.5)';ctx.lineWidth=2;ctx.stroke();
  };
  if(split>0){drawHalf(-split*rad*0.55,-1);drawHalf(split*rad*0.55,1);}
  else drawHalf(0,0);
  if(flash){flash.spots.forEach(p=>{const x=p.x*W,y=p.y*H;
    const g=ctx.createRadialGradient(x,y,2,x,y,34+p.glow*40);
    g.addColorStop(0,`hsla(${p.hue},90%,${55+p.glow*30}%,${0.25+p.glow*0.65})`);
    g.addColorStop(1,'transparent');ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(x,y,34+p.glow*40,0,7);ctx.fill();});}
}
const hintBar=(label,v)=>`<div class="hint"><span>${label}</span><div class="bar"><i style="width:${Math.round(v*100)}%"></i></div><b>${v>0.66?'強':v>0.4?'中':'弱'}</b></div>`;

let tab='market',inspecting=null,flashData=null,negotiated={};
function render(){
  $('#money').textContent=fmt$(S.money);
  $('#rep').textContent=`聲望 ${S.rep}｜Lv.${levelFromRep(S.rep)}`;
  $('#day').textContent=`第 ${S.day} 天`;
  $('#event').textContent=`市場：${S.event}（行情 ×${S.marketMult}）`;
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.tab===tab));
  const main=$('#main');main.innerHTML='';
  if(tab==='market')renderMarket(main);
  if(tab==='inventory')renderInventory(main);
  if(tab==='collection')renderCollection(main);
  if(tab==='quests')renderQuests(main);
  if(tab==='glossary')renderGlossary(main);
  if(tab==='stats')renderStats(main);
  save();
}
function stoneCard(stone,actions){
  const el=document.createElement('article');el.className='card';
  el.innerHTML=`<canvas width="300" height="220"></canvas>
    <h3>${stone.origin}・${stone.skin}</h3>
    <p>${stone.weightKg} kg｜${stone.risk}</p>
    ${hintBar('松花',stone.hints.songHua)}${hintBar('蟒帶',stone.hints.mangDai)}
    ${hintBar('癬',stone.hints.xian)}${hintBar('皮殼',stone.hints.skinTight)}
    <p class="price">${stone.state==='rough'?fmt$(stone.price):''}</p><div class="row"></div>`;
  drawStone(el.querySelector('canvas'),stone,{revealed:stone.revealed});
  const row=el.querySelector('.row');
  actions.forEach(([label,fn,cls])=>{const b=document.createElement('button');
    b.textContent=label;if(cls)b.className=cls;b.onclick=fn;row.appendChild(b);});
  return el;
}
function renderMarket(main){
  const head=document.createElement('div');head.className='head';
  head.innerHTML=`<h2>原石市場</h2><button id="nextDay">過一天（刷新市場）</button>`;
  main.appendChild(head);
  head.querySelector('#nextDay').onclick=()=>{S.day++;refreshMarket();log('市場刷新');render();};
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  S.market.forEach(st=>grid.appendChild(stoneCard(st,[
    ['鑑定',()=>openInspect(st)],
    ['買下 '+fmt$(st.price),()=>buy(st),'primary'],
  ])));
}
function buy(st){
  if(S.money<st.price){toast('現金不足！可到統計頁申請救援貸款');sfx.bad();return;}
  S.money-=st.price;st.boughtFor=st.price;S.inventory.push(st);
  S.market=S.market.filter(x=>x!==st);log(`買入 ${st.origin} ${st.weightKg}kg，${fmt$(st.price)}`);
  sfx.coin();toast('已買入，到「我的原石」開石');tab='inventory';render();
}
function renderInventory(main){
  main.innerHTML='<h2>我的原石</h2>';
  if(!S.inventory.length){main.innerHTML+='<p class="empty">還沒有原石，先去市場挑一塊。</p>';return;}
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  S.inventory.forEach(st=>{
    const acts=[['鑑定',()=>openInspect(st,true)]];
    if(st.state==='rough'){
      acts.push(['擦窗 NT$1,500',()=>doCut(st,'window')]);
      acts.push(['切一刀',()=>openCutSlider(st)]);
      acts.push(['全切解石',()=>doCut(st,'full'),'primary']);
      acts.push(['轉賣原石',()=>resell(st)]);
    }else{
      acts.push(['看估價/出售',()=>openReveal(st,false),'primary']);
      acts.push(['收藏',()=>collect(st)]);
      acts.push(['雕刻',()=>openCarve(st)]);
    }
    grid.appendChild(stoneCard(st,acts));
  });
}
function resell(st){
  const offer=Math.round(st.boughtFor*(0.55+rng()*0.5)/100)*100;
  if(confirm(`有買家願以 ${fmt$(offer)} 收購這塊未開原石，賣嗎？`)){
    S.money+=offer;S.stats.totalProfit+=offer-st.boughtFor;
    S.inventory=S.inventory.filter(x=>x!==st);log(`轉賣原石 ${fmt$(offer)}`);sfx.coin();render();}
}
function collect(st){
  S.inventory=S.inventory.filter(x=>x!==st);S.collection.push(st);
  S.rep+=5;log(`收藏 ${st.species}${st.color}`);checkQuests();toast('已放入收藏櫃');render();
}
function renderCollection(main){
  main.innerHTML='<h2>收藏櫃</h2>';
  if(!S.collection.length){main.innerHTML+='<p class="empty">收藏櫃是空的。開出好玉就收藏起來吧。</p>';return;}
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  S.collection.forEach(st=>grid.appendChild(stoneCard(st,[
    ['估價 '+fmt$(appraise(st,S.marketMult).total),()=>openReveal(st,false)],
    ['出售',()=>{S.collection=S.collection.filter(x=>x!==st);S.inventory.push(st);openReveal(st,false);}],
  ])));
}
function renderQuests(main){
  main.innerHTML='<h2>任務與成就</h2>';
  QUESTS.forEach(q=>{const done=S.doneQuests.includes(q.id);
    const el=document.createElement('div');el.className='quest'+(done?' done':'');
    el.innerHTML=`<b>[${q.cat}] ${q.name}</b><span>${q.desc}</span><em>${done?'已完成':'獎勵 '+fmt$(q.reward)}</em>`;
    main.appendChild(el);});
  const d=document.createElement('div');d.className='quest';
  d.innerHTML=`<b>每日挑戰</b><span>今天開石 3 塊（目前 ${Math.min(3,S.stats.opened%4)}/3 進度示意）</span><em>獎勵 NT$3,000</em>`;
  main.appendChild(d);
}
function renderGlossary(main){
  main.innerHTML='<h2>翡翠術語庫</h2><div class="glossary">'+
   GLOSSARY.map(([t,d])=>`<div><b>${t}</b><p>${d}</p></div>`).join('')+'</div>';
}
function renderStats(main){
  const st=S.stats;
  main.innerHTML=`<h2>統計</h2><div class="stats">
   <div>開石數<b>${st.opened}</b></div><div>大漲次數<b>${st.bigWin}</b></div>
   <div>大垮次數<b>${st.bigLoss}</b></div><div>最高單塊獲利<b>${fmt$(st.bestProfit)}</b></div>
   <div>雕刻完成<b>${st.carved}</b></div><div>累計損益<b>${fmt$(st.totalProfit)}</b></div></div>
   <h3>紀錄</h3><ul class="log">${S.log.map(l=>`<li>${l}</li>`).join('')||'<li>尚無紀錄</li>'}</ul>
   <div class="row"><button id="loan">救援貸款 NT$50,000（聲望 -10）</button>
   <button id="reset">重置遊戲</button></div>`;
  main.querySelector('#loan').onclick=()=>{S.money+=50000;S.rep=Math.max(0,S.rep-10);
    log('申請救援貸款');toast('貸款入帳，東山再起！');render();};
  main.querySelector('#reset').onclick=()=>{if(confirm('確定重置所有進度？')){
    S=freshState();refreshMarket(true);render();}};
}
function checkQuests(){
  QUESTS.forEach(q=>{if(!S.doneQuests.includes(q.id)&&q.check(S)){
    S.doneQuests.push(q.id);S.money+=q.reward;S.rep+=10;
    toast(`任務完成：${q.name}，獎勵 ${fmt$(q.reward)}`);sfx.sparkle();}});
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2600);}
function openModal(html){$('#modalBody').innerHTML=html;$('#modal').classList.add('open');}
function closeModal(){$('#modal').classList.remove('open');inspecting=null;flashData=null;}

function openInspect(st,owned=false){
  inspecting=st;flashData=null;
  openModal(`<h2>鑑定：${st.origin}・${st.skin}</h2>
   <canvas id="inspCv" width="420" height="320"></canvas>
   <p>${st.weightKg} kg｜${st.risk}${owned?'':'｜售價 '+fmt$(st.price)}</p>
   ${hintBar('松花（色）',st.hints.songHua)}${hintBar('蟒帶（整體）',st.hints.mangDai)}
   ${hintBar('癬（警訊）',st.hints.xian)}${hintBar('皮殼緊度（種）',st.hints.skinTight)}
   <div class="row">
     <button id="flashBtn">強光手電</button><button id="magBtn">放大鏡</button>
     <button id="tapBtn">敲擊聽聲</button>
     ${owned?'':'<button id="buyBtn" class="primary">買下</button>'}
     <button id="closeBtn">關閉</button></div>
   <p id="inspNote" class="note">提示只是線索，永遠不是保證。</p>`);
  const cv=$('#inspCv');drawStone(cv,st,{revealed:st.revealed});
  $('#flashBtn').onclick=()=>{flashData=flashlightReading(st,rng);
    drawStone(cv,st,{revealed:st.revealed,flash:flashData});beep(1568,0.1);
    $('#inspNote').textContent=flashData.avgGlow>0.65?'強光下透光佳，水頭可能不錯':
      flashData.avgGlow>0.4?'透光中等，有玉肉感':'透光差，種可能偏乾';};
  $('#magBtn').onclick=()=>{const m=magnifierReading(st,rng);
    $('#inspNote').innerHTML=m.grain+'<br>'+m.lines.join('；');};
  $('#tapBtn').onclick=()=>{const t=tapReading(st,rng);sfx.tap(t.pitch);
    $('#inspNote').textContent=`敲擊聲：${t.label}（約 ${t.pitch} Hz）`;};
  const bb=$('#buyBtn');if(bb)bb.onclick=()=>{closeModal();buy(st);};
  $('#closeBtn').onclick=closeModal;
}
function openCutSlider(st){
  openModal(`<h2>切一刀：選下刀位置</h2><canvas id="cutCv" width="420" height="320"></canvas>
   <label>位置 <input type="range" id="cutPos" min="15" max="85" value="50"> <span id="cutPosV">50%</span></label>
   <p class="note">切中間看得最清楚；偏切保留大料，但資訊較少。費用 NT$3,000。</p>
   <div class="row"><button id="doCut" class="primary">下刀</button><button id="closeBtn">取消</button></div>`);
  drawStone($('#cutCv'),st,{});
  const slider=$('#cutPos');
  const drawLine=()=>{const cv=$('#cutCv');drawStone(cv,st,{});
    const ctx=cv.getContext('2d');ctx.strokeStyle='#ffd166';ctx.lineWidth=3;
    ctx.setLineDash([8,6]);ctx.beginPath();
    ctx.moveTo(cv.width*slider.value/100,20);ctx.lineTo(cv.width*slider.value/100,cv.height-20);
    ctx.stroke();$('#cutPosV').textContent=slider.value+'%';};
  slider.oninput=drawLine;drawLine();
  $('#doCut').onclick=()=>doCut(st,'onecut',slider.value/100);
  $('#closeBtn').onclick=closeModal;
}
function doCut(st,strategy,position=0.5){
  const cost=strategy==='window'?1500:strategy==='onecut'?3000:5000;
  if(S.money<cost){toast('現金不足支付切割費');return;}
  S.money-=cost;sfx.cut();
  const res=cutStone(st,strategy,rng,{position,marketMult:S.marketMult});
  st.revealed=Math.max(st.revealed,res.revealed);
  if(strategy==='window'){st.windowInfo=res;
    openModal(`<h2>擦窗結果</h2><canvas id="rvCv" width="420" height="320"></canvas>
     <p>${res.note}</p><p>窗口見：${res.seenSpecies}・${res.seenColor}</p>
     <p>目前估計價值約 <b>${fmt$(res.estimate)}</b>（買入 ${fmt$(st.boughtFor)}）</p>
     <div class="row"><button id="fullBtn" class="primary">全切解石</button>
     <button id="sellRough">趁窗口轉賣</button><button id="closeBtn">先留著</button></div>`);
    drawStone($('#rvCv'),st,{revealed:0.35});
    $('#fullBtn').onclick=()=>doCut(st,'full');
    $('#sellRough').onclick=()=>{const offer=Math.round(res.estimate*(0.8+rng()*0.3)/100)*100;
      S.money+=offer;S.stats.totalProfit+=offer-st.boughtFor;
      S.inventory=S.inventory.filter(x=>x!==st);log(`擦窗後轉賣 ${fmt$(offer)}`);
      sfx.coin();closeModal();render();};
    $('#closeBtn').onclick=()=>{closeModal();render();};
    save();return;
  }
  if(strategy==='onecut'){st.cutInfo=res;st.state='cut';}
  if(strategy==='full'){st.state='revealed';}
  // split animation then reveal
  openModal(`<h2>解石中…</h2><canvas id="rvCv" width="420" height="320"></canvas>`);
  const cv=$('#rvCv');let t=0;
  const anim=setInterval(()=>{t+=0.08;drawStone(cv,st,{revealed:1,split:Math.min(1,t)});
    if(t>=1){clearInterval(anim);finishReveal(st,res);}},50);
}
function finishReveal(st,res){
  const value=appraise(st,S.marketMult).total;
  const profit=value-st.boughtFor;
  if(!st.counted){st.counted=true;S.stats.opened++;
    S.stats.totalProfit+=profit;
    if(profit>st.boughtFor)S.stats.bigWin++;
    if(profit<-st.boughtFor*0.6)S.stats.bigLoss++;
    S.stats.bestProfit=Math.max(S.stats.bestProfit,profit);
    S.rep+=profit>0?8:2;
    log(`開石 ${st.species}${st.color}，估價 ${fmt$(value)}（${profit>=0?'賺':'賠'} ${fmt$(Math.abs(profit))}）`);
  }
  if(profit>0)sfx.sparkle();else sfx.bad();
  checkQuests();openReveal(st,true);render();
}
function openReveal(st,justOpened){
  const ap=appraise(st,S.marketMult);
  const offers=buyerOffers(st,ap.total,rng,levelFromRep(S.rep));
  negotiated={};
  openModal(`<h2>${st.species}・${st.color}</h2>
   <canvas id="rvCv" width="420" height="320"></canvas>
   <p>水頭 ${(st.water*10).toFixed(1)}/10｜裂 ${st.cracks}｜棉 ${Math.round(st.cotton*100)}%｜黑點 ${st.blackSpots}｜雕刻潛力 ${Math.round(st.carvePotential*100)}%</p>
   <h3>六項評估 ${score100(st).total}/100</h3>
   <p>${score100(st).parts.map(x=>`${x.label} ${x.value}/${x.max}`).join('｜')}</p>
   <h3>估價 ${fmt$(ap.total)}（買入 ${fmt$(st.boughtFor)}）</h3>
   <table class="breakdown">${ap.breakdown.map(b=>`<tr><td>${b.label}</td><td>${b.value>=0?'+':'−'}${fmt$(Math.abs(b.value))}</td></tr>`).join('')}</table>
   <h3>買家出價</h3><div id="offers"></div>
   <div class="row"><button id="collectBtn">收藏</button><button id="carveBtn">送雕刻</button>
   <button id="closeBtn">先留著</button></div>`);
  drawStone($('#rvCv'),st,{revealed:1,split:0.7});
  const box=$('#offers');
  offers.forEach((o,i)=>{
    const row=document.createElement('div');row.className='offer';
    row.innerHTML=`<div><b>${o.buyer}</b><small>${o.style}「${o.line||''}」</small></div>
      <b class="amt">${fmt$(o.offer)}</b>`;
    const neg=document.createElement('button');neg.textContent='議價';
    neg.onclick=()=>{if(negotiated[i]){toast('已議過價了');return;}negotiated[i]=true;
      const r=negotiate(o,rng);o.offer=r.offer;
      row.querySelector('.amt').textContent=fmt$(o.offer);toast(r.note);};
    const sell=document.createElement('button');sell.textContent='賣給他';sell.className='primary';
    sell.onclick=()=>{S.money+=o.offer;S.rep+=3;
      S.inventory=S.inventory.filter(x=>x!==st);
      S.collection=S.collection.filter(x=>x!==st);
      log(`以 ${fmt$(o.offer)} 賣給 ${o.buyer}`);sfx.coin();
      toast('成交！');closeModal();checkQuests();render();};
    row.append(neg,sell);box.appendChild(row);
  });
  $('#collectBtn').onclick=()=>{closeModal();collect(st);};
  $('#carveBtn').onclick=()=>openCarve(st);
  $('#closeBtn').onclick=()=>{closeModal();render();};
}
function openCarve(st){
  const value=appraise(st,S.marketMult).total;
  openModal(`<h2>雕刻工坊</h2><p>玉料估價 ${fmt$(value)}。雕刻需時，成品價值可能翻倍，也可能沿裂崩口。</p>
   <div id="carveList"></div><div class="row"><button id="closeBtn">取消</button></div>`);
  const list=$('#carveList');
  CARVE_PRODUCTS.forEach(p=>{
    const row=document.createElement('div');row.className='offer';
    const ok=st.weightKg>=p.needKg;
    row.innerHTML=`<div><b>${p.name}</b><small>${p.days} 天｜價值倍率約 ×${p.mult}｜風險 ${Math.round(p.risk*100)}%${ok?'':'｜重量不足'}</small></div>`;
    const b=document.createElement('button');b.textContent='雕刻';b.disabled=!ok;b.className='primary';
    b.onclick=()=>{S.day+=p.days;refreshMarket();
      const out=carveOutcome(st,p,value,rng);S.stats.carved++;
      st.carvedAs=p.name;st.carvedValue=out.value;st.state='carved';
      S.rep+=out.broke?1:6;
      log(`雕刻${p.name}：${out.note}，成品估價 ${fmt$(out.value)}`);
      openModal(`<h2>${p.name}完成</h2><canvas id="rvCv" width="420" height="320"></canvas>
       <p>${out.note}</p><p>成品估價 <b>${fmt$(out.value)}</b></p>
       <div class="row"><button id="sellCarved" class="primary">出售成品</button>
       <button id="collectBtn">收藏</button></div>`);
      drawStone($('#rvCv'),st,{revealed:1});
      if(!out.broke)sfx.sparkle();else sfx.bad();
      $('#sellCarved').onclick=()=>{S.money+=out.value;
        S.inventory=S.inventory.filter(x=>x!==st);sfx.coin();closeModal();
        checkQuests();render();};
      $('#collectBtn').onclick=()=>{closeModal();collect(st);};
      checkQuests();save();};
    row.appendChild(b);list.appendChild(row);
  });
  $('#closeBtn').onclick=closeModal;
}

// Tutorial + wiring
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{tab=t.dataset.tab;render();});
$('#muteBtn').onclick=()=>{muted=!muted;$('#muteBtn').textContent=muted?'音效：關':'音效：開';};
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
if(!S.seenTutorial){
  const lessons=[
    ['老周（玉商）','歡迎來到翡翠原石市場。你有 NT$100,000 本金，記住：毛料的品質在生成時就定了，開窗、切石只是逐步揭露，不會重隨機。'],
    ['老周','先看皮殼：緊湊翻沙均勻，種通常老；皮鬆粗糙，多半種嫩。'],
    ['老周','松花是皮上的綠斑，暗示有色；蟒帶隆起，下方常有色根；癬是黑斑，要防吃色與黑點。'],
    ['吳師傅（雕刻師）','強光手電看透光：光暈越透，水頭越好。但霧厚時，燈光也會騙人。'],
    ['吳師傅','敲擊聽聲：清脆如磬多半完整，沉悶恐有大裂。裂多，取料就難。'],
    ['老周','開石三招：擦窗探路最便宜，切一刀看切面，全切解石定生死。窗口好看不代表整塊好。'],
    ['吳師傅','開出玉肉後看六項：種、水、色、底、裂、可用料，滿分 100。好料送雕刻，平安扣、手鐲、觀音牌都能翻倍，但有崩口風險。'],
    ['老周','買家各有偏好：我看種水、林小姐愛色、陳先生收精品、吳師傅看取料、阿凱壓價但給現金。議價只有一次機會。祝你大漲！'],
  ];
  let step=0;
  const showLesson=()=>{
    const [who,text]=lessons[step];
    openModal(`<h2>新手教學 ${step+1}/8</h2><p><b>${who}</b></p><p>${text}</p>
     <p class="note">娛樂遊戲，非真實賭石投資建議。真實賭石風險極高，請勿沉迷。</p>
     <div class="row">${step>0?'<button id="prevBtn">上一段</button>':''}
     <button id="nextBtn" class="primary">${step===7?'開始遊戲':'下一段'}</button>
     <button id="skipBtn">跳過教學</button></div>`);
    const prev=$('#prevBtn');if(prev)prev.onclick=()=>{step--;showLesson();};
    $('#nextBtn').onclick=()=>{if(step===7){S.seenTutorial=true;closeModal();render();}
      else{step++;showLesson();}};
    $('#skipBtn').onclick=()=>{S.seenTutorial=true;closeModal();render();};
  };
  showLesson();
}
render();
}
