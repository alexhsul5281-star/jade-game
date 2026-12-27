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
 {name:'緬甸木那',mult:1.25,skin:['黃白皮','白鹽沙皮','黃梨皮'],feature:'白鹽沙細膩，常見絮狀飄花，皮薄界線清'},
 {name:'緬甸莫灣基',mult:1.1,skin:['黑烏沙皮','蠟皮'],feature:'黑烏沙皮薄，賭性大，常出高色也常切垮'},
 {name:'雲南',mult:0.9,skin:['紅沙皮','水翻沙皮'],feature:'紅沙皮翻沙明顯，價格相對親民'},
 {name:'緬甸帕敢',mult:1.15,skin:['白鹽沙皮','黃沙皮'],feature:'老場口，皮殼多變，種水色分布廣'},
 {name:'緬甸會卡',mult:1.05,skin:['灰綠皮','黃沙皮'],feature:'灰綠皮、霧層較厚，打燈易騙光'},
 {name:'緬甸後江',mult:1.2,skin:['蠟皮','黃白皮'],feature:'小料居多，色濃，水頭變化大'},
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
    interior:makeInterior(rng,{cracks,colorMult:color.mult,water}),
    windowStrokes:[],windowArea:0,windowMult:1,cutMult:1,cutNotes:[],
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
  stone.price=Math.max(800,Math.round(implied*7.3*(0.72+rng()*0.62)/100)*100);
  // 明料/半明料: seller already opened a window — less gamble, premium price.
  if(stone.lotType!=='蒙頭料'){
    const band=stone.interior.band;
    const nStrokes=stone.lotType==='明料'?26:12;
    for(let i=0;i<nStrokes;i++){
      const a=rng()*Math.PI*2,rr=rng()*(stone.lotType==='明料'?0.3:0.2);
      stone.windowStrokes.push({x:Math.round((band.cx+Math.cos(a)*rr)*1000)/1000,
        y:Math.round((band.cy+Math.sin(a)*rr*0.8)*1000)/1000,r:0.055});}
    stone.windowArea=stone.lotType==='明料'?0.11:0.05;
    stone.windowMult=windowEffect(stone).mult;
    stone.price=Math.round(stone.price*(stone.lotType==='明料'?1.55:1.25)/100)*100;
  }
  stone.askPrice=stone.price;
  stone.priceTier=stone.price<15000?'入門':stone.price<60000?'進階':stone.price<180000?'高級':'傳奇';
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
  return {band,crackLines,fog:Math.round(rng()*100)/100,
    cottonSeed:Math.floor(rng()*1e9)};
}
export function ensureInterior(stone){
  if(!stone.interior){
    stone.interior=makeInterior(mulberry32((stone.shapeSeed||1)^0x9e3779b9),
      {cracks:stone.cracks||0,colorMult:stone.colorMult||1,water:stone.water||0.5});
  }
  if(!Array.isArray(stone.windowStrokes))stone.windowStrokes=[];
  if(stone.windowArea==null)stone.windowArea=0;
  if(stone.windowMult==null)stone.windowMult=1;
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
  const intensity=clamp((stone.water*0.5+bandFactor*band.strength*0.72)*edge,0,1);
  return {intensity:Math.round(intensity*1000)/1000,bandFactor:Math.round(bandFactor*1000)/1000,
    hue:stone.hue,sat:Math.round(clamp(stone.sat*(0.25+bandFactor*0.95),4,92))};
}
export const WINDOW_AREA_CAP=0.18;
export function windowFee(areaRatio,weightKg=1){
  const area=clamp(areaRatio,0,WINDOW_AREA_CAP);
  if(area<=0)return 0;
  return Math.ceil(area*30000*(0.8+Math.min(weightKg,10)*0.04)/50)*50;
}
// Window reveals real local quality: good window = 明料 bonus, ugly = discount.
export function windowEffect(stone){
  ensureInterior(stone);
  const strokes=stone.windowStrokes||[];
  const area=clamp(stone.windowArea||0,0,WINDOW_AREA_CAP);
  if(!strokes.length||area<0.008)return {mult:1,seen:0,area};
  let sum=0;for(const p of strokes)sum+=translucencyAt(stone,p.x,p.y).intensity;
  const seen=sum/strokes.length;
  const confidence=clamp(area/0.07,0,1);
  const mult=Math.round(clamp(1+(seen-0.46)*0.55*confidence,0.82,1.24)*1000)/1000;
  return {mult,seen:Math.round(seen*1000)/1000,area};
}
export function splitRatio(offset){
  const o=clamp(offset,-1,1);
  if(o<=-1)return 0;if(o>=1)return 1;
  // area fraction of unit circle on the side n·p <= offset
  return clamp(0.5+(o*Math.sqrt(Math.max(0,1-o*o))+Math.asin(o))/Math.PI,0,1);
}
// Score a player-chosen cut line {angle(rad, direction), offset(normal dist)}.
export function scoreCutLine(stone,line){
  const {band,crackLines}=ensureInterior(stone);
  const angle=line.angle||0,offset=clamp(line.offset||0,-0.95,0.95);
  const nx=-Math.sin(angle),ny=Math.cos(angle);
  const bandDist=Math.abs(band.cx*nx+band.cy*ny-offset);
  const alignment=Math.abs(Math.cos(angle-band.angle));
  const bandScore=Math.exp(-(bandDist*bandDist)/(2*Math.pow(band.width+0.1,2)))
    *(0.45+0.55*alignment);
  let crackHits=0;
  for(const c of crackLines){
    const d1=c.x1*nx+c.y1*ny-offset,d2=c.x2*nx+c.y2*ny-offset;
    if(d1===0||d2===0||(d1<0)!==(d2<0))crackHits++;
  }
  const ratio=splitRatio(offset);
  const balance=1-Math.abs(ratio-0.5)*2; // 1 = even split
  const edgePenalty=Math.abs(offset)>0.72?(Math.abs(offset)-0.72)*0.55:0;
  const mult=Math.round(clamp(0.8+bandScore*0.3+balance*0.1-crackHits*0.12-edgePenalty,0.55,1.22)*1000)/1000;
  const notes=[];
  if(bandScore>0.62)notes.push('切面正中色帶，色根完整展現，取料價值提升');
  else if(bandScore<0.25)notes.push('切線偏離色帶，切面顏色平淡，色根藏在料內未展現');
  if(crackHits>0)notes.push(`切線穿過 ${crackHits} 條裂紋，玉肉沿裂受損，可用料減少`);
  else if(crackLines.length)notes.push('下刀避開了裂紋，玉肉完整');
  if(Math.abs(offset)>0.72)notes.push('切得太偏，一側料太薄難以取貨');
  if(balance>0.8)notes.push('兩半比例均衡，後續取料彈性大');
  return {mult,bandScore:Math.round(bandScore*1000)/1000,crackHits,ratio:Math.round(ratio*1000)/1000,notes};
}

export function appraise(stone,marketMult=1){
  const basePerKg=2600;
  const sizeMult=Math.pow(stone.weightKg,0.82);
  const speciesVal=basePerKg*sizeMult*stone.speciesMult;
  const colorVal=speciesVal*(stone.colorMult-1)*0.55;
  const waterVal=speciesVal*stone.water*0.9;
  const flawPenalty=speciesVal*(stone.cracks*0.13+stone.cotton*0.22+stone.blackSpots*0.05);
  const carveVal=speciesVal*stone.carvePotential*0.35;
  const subtotal=Math.max(150,(speciesVal+colorVal+waterVal+carveVal-flawPenalty)*stone.originMult*(stone.windowMult||1)*(stone.cutMult||1)*(stone.polishMult||1));
  const total=Math.round(subtotal*marketMult*(stone.treated?0.3:1));
  return {total,breakdown:[
    {label:`種水（${stone.species}）`,value:Math.round(speciesVal+waterVal)},
    {label:`顏色（${stone.color}）`,value:Math.round(colorVal)},
    {label:`大小（${stone.weightKg} kg）`,value:Math.round(basePerKg*sizeMult)},
    {label:'雕刻潛力',value:Math.round(carveVal)},
    {label:'瑕疵扣減（棉/裂/黑點）',value:-Math.round(flawPenalty)},
    {label:'市場行情',value:Math.round(total-subtotal)},
    ...((stone.windowMult&&stone.windowMult!==1)?[{label:'擦窗明料效應',value:Math.round(subtotal*(1-1/stone.windowMult))}]:[]),
    ...((stone.cutMult&&stone.cutMult!==1)?[{label:'下刀位置效應',value:Math.round(subtotal*(1-1/stone.cutMult))}]:[]),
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
 ['打燈判斷','手電貼皮照：透綠多半近色帶，透光強水頭好；霧厚會騙光，要多照幾個位置自己比。'],
 ['擦窗判斷','自己磨一小口看玉肉：窗口只代表局部，擦得越大越明料、費用越高，露醜也會被買家扣價。'],
 ['B貨／C貨','B貨酸洗漂白注膠、C貨染色，皆為處理翡翠，價值遠低於天然A貨。'],
 ['神仙難斷寸玉','皮殼表現只是線索，沒有任何外觀能保證內部品質。'],
 ['燈下不觀色','強光下綠色顯得更大更豔，看色先在自然光下判斷。'],
 ['蒙頭料／半明料','蒙頭料未開窗賭性最大；半明料已擦口；明料已切開，賭性低價高。'],
 ['下刀判斷','切線穿過色帶能展現色根，穿過裂紋會傷料；太偏一側太薄難取貨。先打燈找色、敲聲避裂，再畫線。'],
];
export function levelFromRep(rep){return Math.floor(Math.sqrt(rep/40))+1}


// ---- v3: observation, prediction judging, clue review, collection ----
export function observationNotes(stone){
  ensureInterior(stone);const h=stone.hints,notes=[];
  notes.push(h.skinTight>0.66?'皮殼砂粒細而緊，翻沙均勻':h.skinTight>0.4?'皮殼砂感中等，局部翻沙':'皮殼粗鬆，砂粒粗大');
  notes.push(h.songHua>0.66?'松花濃密成片，邊界較清':h.songHua>0.4?'松花點狀分布，濃淡不一':'松花稀疏，幾乎不見綠痕');
  notes.push(h.mangDai>0.66?'蟒帶隆起緊實，走向明確':h.mangDai>0.4?'蟒帶隱約，隆起不明顯':'未見明顯蟒帶');
  notes.push(h.xian>0.66?'癬斑明顯，邊界不整':h.xian>0.4?'有零星癬點':'皮面乾淨，少癬');
  const fog=stone.interior.fog;
  notes.push(fog>0.66?'霧層偏厚，打燈易騙光（燈下不觀色）':fog>0.4?'霧層中等':'霧層薄，透光較實');
  if(stone.treated)notes.push('皮面光澤略不自然，窗口顏色浮於表面——留意處理痕跡');
  return notes;
}
export function expectedFromHints(stone){
  // Seller-side Bayesian-ish expectation from visible clues only.
  const h=stone.hints;
  const speciesE=0.4+Math.pow(h.skinTight,2)*7;
  const colorE=0.55+Math.pow(h.songHua,2)*3.4;
  const mang=0.8+h.mangDai*0.55, xian=1.12-h.xian*0.4;
  return Math.round(2600*Math.pow(stone.weightKg,0.82)*speciesE*colorE*mang*xian*(stone.originMult||1));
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
  if(h.songHua>0.6&&stone.colorMult<2)out.push('松花濃卻色不入肉——綠只在表面，松花騙了你');
  if(h.songHua<0.35&&stone.colorMult>=4)out.push('松花不明顯卻藏高色——色根深藏，皮上不顯');
  if(h.mangDai>0.65&&stone.speciesMult<2.6)out.push('蟒帶強但種嫩——蟒下未必有種');
  if(h.mangDai<0.35&&stone.speciesMult>=6)out.push('無蟒帶卻出冰種以上——神仙難斷寸玉');
  if(h.skinTight>0.65&&stone.speciesMult<2.6)out.push('皮緊卻種粗——皮殼表現與內部不一致');
  if(h.xian>0.6&&stone.blackSpots>=2)out.push('癬斑應驗：黑點入肉，癬吃色');
  if(h.xian>0.6&&stone.colorMult>=4)out.push('有癬也有綠——黑癬帶綠，行話不假');
  if(stone.cracks>=3)out.push('裂多傷料：敲聲與表面髮絲裂早有暗示');
  if(stone.treated)out.push('此料經酸洗注膠（B貨）：光澤浮、色浮於表面，價值大打折扣');
  if(!out.length)out.push('表現與內部大致相符，這次線索沒騙人');
  return out;
}
export function collectionSummary(collection,marketMult=1){
  const values=collection.map(st=>appraise(st,marketMult).total);
  const total=values.reduce((a,b)=>a+b,0);
  let best=null,bestVal=0;
  collection.forEach((st,i)=>{if(values[i]>bestVal){bestVal=values[i];best=st;}});
  return {count:collection.length,total,best,bestVal,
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
 {id:'bench',name:'工作台',desc:'展示與旋轉更穩，觀察資訊更完整',baseCost:8000},
 {id:'observe',name:'觀察設備',desc:'燈光與放大效果提升，線索判讀更細',baseCost:12000},
 {id:'cutter',name:'切割設備',desc:'切割費降低、切割更平穩',baseCost:20000},
 {id:'polisher',name:'拋光設備',desc:'拋光光澤上限提升（不改變種水）',baseCost:15000},
 {id:'appraiser',name:'鑑定設備',desc:'報告更詳細，收藏價值評估更準',baseCost:18000},
];
export const EQUIP_MAX=3;
export function freshWorkshop(){return {zone:'prepare',selectedId:null,view:'全景',
  camera:{yaw:0,zoom:1,panX:0,panY:0},
  equipment:{bench:0,observe:0,cutter:0,polisher:0,appraiser:0}};}
export function ensureWorkshopState(state){
  if(!state.workshop)state.workshop=freshWorkshop();
  const w=state.workshop,f=freshWorkshop();
  for(const k of Object.keys(f))if(w[k]===undefined)w[k]=f[k];
  for(const k of Object.keys(f.equipment))if(w.equipment[k]===undefined)w.equipment[k]=0;
  for(const k of Object.keys(f.camera))if(w.camera[k]===undefined)w.camera[k]=f.camera[k];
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
  if(!stone.workshop)stone.workshop={stage:stone.state==='rough'?'prepare':'cut-done',
    cutLine:stone.cutLine||null,cutRecord:null,polish:{done:false,gloss:0},
    prediction:null,report:null,light:'自然光'};
  const w=stone.workshop;
  if(!w.polish)w.polish={done:false,gloss:0};
  if(stone.polishMult===undefined)stone.polishMult=1;
  return w;
}
// State machine: prepare -> observe -> fixed -> cutting -> cut-done -> polished -> appraised
export const WORKSHOP_TRANSITIONS={
  'prepare':['observe'],
  'observe':['prepare','fixed'],
  'fixed':['observe','cutting'],
  'cutting':['cut-done'],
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
export function cutFaceProfile(stone,line){
  const sc=scoreCutLine(stone,line||{angle:Math.PI/2,offset:0});
  const colorCoverage=Math.round(clamp(sc.bandScore*stone.interior.band.strength,0,1)*100);
  return {bandScore:sc.bandScore,crackHits:sc.crackHits,ratio:sc.ratio,mult:sc.mult,
    colorCoverage,
    transparency:Math.round(stone.water*100),
    cottonVisible:Math.round(stone.cotton*100),
    impurities:stone.blackSpots,
    species:stone.species,color:stone.color,
    faceNote:colorCoverage>=55?'切面色帶完整，顏色集中展現':
      colorCoverage>=28?'切面見色，色根分布不均':'切面顏色平淡，色根未展現',
    notes:sc.notes};
}
export function polishOutcome(stone,equipLevel=0){
  // Polish improves surface gloss only; species/water/color never change.
  const w=ensureWorkshopStone(stone);
  const glossCap=0.55+equipLevel*0.13;               // better machine, higher cap
  const gloss=Math.round(clamp(0.25+stone.water*0.55,0,glossCap)*100)/100;
  const mult=Math.round((1+gloss*0.14)*1000)/1000;  // max ~+13% value
  return {gloss,mult,fee:Math.round((1200+stone.weightKg*350)*(1-equipLevel*0.12)/50)*50,
    speciesAfter:stone.species,waterAfter:stone.water};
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
  const notes=observationNotes(stone),h=stone.hints;
  const extra={
    '自然光':'自然光下看色最實，燈下不觀色',
    '白光':h.songHua>0.5?'白光下松花綠意較明顯，仍須多角度確認':'白光下皮面綠痕不明顯',
    '側光':h.mangDai>0.5?'側光下蟒帶隆起陰影清楚，走向可追':'側光下皮面起伏平緩，蟒帶不顯',
    '放大':magnifierReading(stone,()=>0.5).grain,
    '紋理':h.skinTight>0.6?'紋理細密緊湊，翻沙均勻':'紋理較粗，顆粒感明顯',
  };
  const shown=equipLevel>=2?notes:notes.slice(0,3+equipLevel);
  return {light,notes:[...shown,extra[light]||extra['自然光']]};
}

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
  stats:{opened:0,bigWin:0,bigLoss:0,bestProfit:0,carved:0,totalProfit:0,openedToday:0,dailyClaimed:false},log:[]};}
let S;
try{S=JSON.parse(localStorage.getItem(SAVE_KEY))||freshState()}catch(e){S=freshState()}
{const f=freshState();
 for(const k of Object.keys(f))if(S[k]===undefined)S[k]=f[k];
 for(const k of Object.keys(f.stats))if(S.stats[k]===undefined)S.stats[k]=f.stats[k];
 if(!Array.isArray(S.records))S.records=[];
 if(!S.discovered)S.discovered={species:[],colors:[]};
 if(S.stats.judgeTotal===undefined){S.stats.judgeTotal=0;S.stats.judgeScore=0;}}
ensureWorkshopState(S);
if(!S.market||!S.market.length)refreshMarket(true);
[...S.market,...S.inventory,...S.collection].forEach(st=>{ensureInterior(st);ensureWorkshopStone(st);});
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(S))}catch(e){}}
function log(msg){S.log.unshift(`第${S.day}天：${msg}`);S.log=S.log.slice(0,30)}
function refreshMarket(first=false){
  if(!first){const ev=MARKET_EVENTS[Math.floor(rng()*MARKET_EVENTS.length)];
    S.event=ev.text;S.marketMult=ev.mult;}
  S.market=Array.from({length:9},()=>generateStone(rng,{tier:1+S.day*0.03,marketMult:S.marketMult}));
}

// Procedural stone rendering v2: irregular shape, grainy skin, songhua/mangdai/xian,
// jade interior with color band, window mask, flashlight, magnifier, cut split.
const SKIN_PALETTES={
 '黑烏沙皮':[38,26,16],'蠟皮':[45,34,22],'紅沙皮':[16,42,30],'水翻沙皮':[28,36,34],
 '黃白皮':[46,34,48],'白鹽沙皮':[52,22,52],'黃梨皮':[42,48,40],'黃沙皮':[40,44,38],'灰綠皮':[110,18,34]};
function stoneGeometry(cv,stone,angle=0){
  const W=cv.width,H=cv.height,cx=W/2,cy=H/2,rad=Math.min(W,H)*0.37;
  const squash=1-Math.abs(Math.sin(angle))*0.16;
  const asp=stone.aspect||1.05;return {W,H,cx,cy,rad,rx:rad*1.18*asp*squash,ry:rad*0.92/Math.sqrt(asp),angle,
    texOff:Math.sin(angle)*0.22};
}
function shapePoints(stone,geo){
  const r=mulberry32(stone.shapeSeed),pts=[];
  const bumps=Array.from({length:18},()=>0.8+r()*0.34);
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2;
    // smooth-ish irregularity: blend neighbor bumps
    const d=(bumps[i]*2+bumps[(i+1)%18]+bumps[(i+17)%18])/4;
    pts.push([geo.cx+Math.cos(a)*geo.rx*d,geo.cy+Math.sin(a)*geo.ry*d]);}
  return pts;
}
function traceShape(ctx,pts){
  ctx.beginPath();
  const n=pts.length;
  let mx=(pts[0][0]+pts[n-1][0])/2,my=(pts[0][1]+pts[n-1][1])/2;
  ctx.moveTo(mx,my);
  for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];
    ctx.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);}
  ctx.closePath();
}
function toPx(geo,x,y){return [geo.cx+x*geo.rx,geo.cy+y*geo.ry];}
function drawInterior(ctx,stone,geo){
  ensureInterior(stone);
  const {band,crackLines}=stone.interior;
  const r=mulberry32(stone.shapeSeed^0x51ab);
  const L=16+stone.water*36;
  const g=ctx.createRadialGradient(geo.cx-geo.rx*0.3,geo.cy-geo.ry*0.4,8,geo.cx,geo.cy,geo.rx*1.35);
  g.addColorStop(0,`hsl(${stone.hue},${Math.max(6,stone.sat*0.55)}%,${L+26}%)`);
  g.addColorStop(0.55,`hsl(${stone.hue},${Math.max(5,stone.sat*0.7)}%,${L+8}%)`);
  g.addColorStop(1,`hsl(${stone.hue},${Math.max(4,stone.sat*0.45)}%,${Math.max(7,L-12)}%)`);
  ctx.fillStyle=g;ctx.fillRect(0,0,geo.W,geo.H);
  // color band: layered soft strokes along band direction
  const [bx,by]=toPx(geo,band.cx,band.cy);
  const dirx=Math.cos(band.angle),diry=Math.sin(band.angle);
  ctx.save();ctx.lineCap='round';
  for(let layer=5;layer>=1;layer--){
    ctx.strokeStyle=`hsla(${stone.hue},${stone.sat}%,${L+18-layer*2}%,${0.1+band.strength*0.13})`;
    ctx.lineWidth=band.width*geo.ry*2*(layer/3.2);
    ctx.beginPath();
    ctx.moveTo(bx-dirx*geo.rx*1.15,by-diry*geo.ry*1.15);
    ctx.quadraticCurveTo(bx+ (r()-0.5)*30,by+(r()-0.5)*24,bx+dirx*geo.rx*1.15,by+diry*geo.ry*1.15);
    ctx.stroke();
  }
  // color root: densest core
  const core=ctx.createRadialGradient(bx,by,2,bx,by,band.width*geo.rx*1.5);
  core.addColorStop(0,`hsla(${stone.hue},${Math.min(95,stone.sat+15)}%,${L+24}%,${0.5*band.strength})`);
  core.addColorStop(1,'transparent');ctx.fillStyle=core;
  ctx.beginPath();ctx.arc(bx,by,band.width*geo.rx*1.5,0,7);ctx.fill();
  ctx.restore();
  // jade veins
  for(let i=0;i<34;i++){ctx.strokeStyle=`hsla(${stone.hue},${stone.sat}%,${L+34}%,.28)`;
    ctx.lineWidth=0.7+r()*2.4;ctx.beginPath();
    let x=geo.cx-geo.rx+r()*geo.rx*2,y=geo.cy-geo.ry+r()*geo.ry*2;
    ctx.moveTo(x,y);ctx.bezierCurveTo(x+34-r()*68,y+18,x-34+r()*68,y+46,x+22-r()*44,y+76);ctx.stroke();}
  // cotton flocs
  const cr=mulberry32(stone.interior.cottonSeed);
  for(let i=0;i<stone.cotton*30;i++){
    const x=geo.cx-geo.rx*0.9+cr()*geo.rx*1.8,y=geo.cy-geo.ry*0.8+cr()*geo.ry*1.6;
    const fg=ctx.createRadialGradient(x,y,1,x,y,5+cr()*13);
    fg.addColorStop(0,'rgba(255,255,255,.4)');fg.addColorStop(1,'transparent');
    ctx.fillStyle=fg;ctx.beginPath();ctx.arc(x,y,5+cr()*13,0,7);ctx.fill();}
  for(let i=0;i<stone.blackSpots*9;i++){ctx.fillStyle='rgba(12,12,12,.85)';
    ctx.beginPath();ctx.arc(geo.cx-geo.rx*0.85+r()*geo.rx*1.7,geo.cy-geo.ry*0.75+r()*geo.ry*1.5,1.4+r()*3.4,0,7);ctx.fill();}
  // cracks from interior layout
  ctx.strokeStyle='rgba(18,22,20,.8)';ctx.lineWidth=1.7;ctx.lineCap='round';
  for(const c of crackLines){const [x1,y1]=toPx(geo,c.x1,c.y1),[x2,y2]=toPx(geo,c.x2,c.y2);
    ctx.beginPath();ctx.moveTo(x1,y1);
    const seg=5;for(let k=1;k<seg;k++){const t=k/seg;
      ctx.lineTo(x1+(x2-x1)*t+(r()-0.5)*12,y1+(y2-y1)*t+(r()-0.5)*12);}
    ctx.lineTo(x2,y2);ctx.stroke();}
  // translucency sheen
  const sheen=ctx.createRadialGradient(geo.cx-geo.rx*0.45,geo.cy-geo.ry*0.55,4,geo.cx,geo.cy,geo.rx*1.3);
  sheen.addColorStop(0,`rgba(255,255,255,${0.1+stone.water*0.3})`);
  sheen.addColorStop(0.45,'rgba(255,255,255,0)');
  ctx.fillStyle=sheen;ctx.fillRect(0,0,geo.W,geo.H);
}
function drawSkin(ctx,stone,geo){
  ensureInterior(stone);
  const [h,sat,li]=SKIN_PALETTES[stone.skin]||[42,32,36];
  const r=mulberry32(stone.shapeSeed^0x77cd);
  const g=ctx.createRadialGradient(geo.cx-geo.rx*0.42,geo.cy-geo.ry*0.55,10,geo.cx,geo.cy,geo.rx*1.45);
  g.addColorStop(0,`hsl(${h},${sat}%,${li+20}%)`);
  g.addColorStop(0.55,`hsl(${h},${sat}%,${li}%)`);
  g.addColorStop(1,`hsl(${h},${Math.max(8,sat-8)}%,${Math.max(9,li-17)}%)`);
  ctx.fillStyle=g;ctx.fillRect(0,0,geo.W,geo.H);
  const off=geo.texOff;
  // sand grain: thousands of speckles + bumps (翻沙)
  for(let i=0;i<2600;i++){
    const x=geo.cx-geo.rx*1.15+((r()*2.3+off)%2.3)*geo.rx;
    const y=geo.cy-geo.ry*1.1+r()*geo.ry*2.2;
    ctx.fillStyle=`hsla(${h+r()*26-13},${sat}%,${li-16+r()*46}%,${0.35+r()*0.4})`;
    ctx.fillRect(x,y,1.6+r()*1.8,1.6+r()*1.8);}
  for(let i=0;i<130;i++){
    const x=geo.cx-geo.rx*1.1+((r()*2.2+off)%2.2)*geo.rx,y=geo.cy-geo.ry+r()*geo.ry*2;
    const bg=ctx.createRadialGradient(x-1,y-1,0.5,x,y,3+r()*5);
    bg.addColorStop(0,`hsla(${h},${sat}%,${li+26}%,.8)`);
    bg.addColorStop(1,`hsla(${h},${sat}%,${li-14}%,0)`);
    ctx.fillStyle=bg;ctx.beginPath();ctx.arc(x,y,3+r()*5,0,7);ctx.fill();}
  const {band}=stone.interior;
  // 松花: green flecks clustered near band surface projection
  const nSong=Math.round(stone.hints.songHua*46);
  for(let i=0;i<nSong;i++){
    const t=(r()-0.5)*1.7;
    const px=band.cx+Math.cos(band.angle)*t+(r()-0.5)*band.width*2.4+off*0.5;
    const py=band.cy+Math.sin(band.angle)*t*0.8+(r()-0.5)*band.width*2;
    const [x,y]=toPx(geo,clamp(px,-1,1),clamp(py,-0.85,0.85));
    ctx.fillStyle=`hsla(142,72%,${26+r()*16}%,${0.35+r()*0.45})`;
    ctx.beginPath();ctx.ellipse(x,y,2.5+r()*7,2+r()*5,r()*3,0,7);ctx.fill();}
  // 蟒帶: raised rope-like band following color band
  if(stone.hints.mangDai>0.22){
    const [bx,by]=toPx(geo,band.cx+off*0.4,band.cy);
    ctx.save();ctx.lineCap='round';
    for(let layer=3;layer>=1;layer--){
      ctx.strokeStyle=`hsla(${h+8},${sat+14}%,${li+16-layer*5}%,${stone.hints.mangDai*(0.32+layer*0.16)})`;
      ctx.lineWidth=(4+stone.hints.mangDai*9)*layer/2.2;
      ctx.beginPath();
      ctx.moveTo(bx-Math.cos(band.angle)*geo.rx*1.05,by-Math.sin(band.angle)*geo.ry*1.05);
      ctx.quadraticCurveTo(bx+(r()-0.5)*36,by+(r()-0.5)*28,
        bx+Math.cos(band.angle)*geo.rx*1.05,by+Math.sin(band.angle)*geo.ry*1.05);
      ctx.stroke();}
    ctx.restore();}
  // 癬: dark blotches
  for(let i=0;i<stone.hints.xian*20;i++){
    const x=geo.cx-geo.rx*0.95+((r()*1.9+off)%1.9)*geo.rx,y=geo.cy-geo.ry*0.85+r()*geo.ry*1.7;
    const xg=ctx.createRadialGradient(x,y,1,x,y,5+r()*13);
    xg.addColorStop(0,'rgba(22,18,13,.82)');xg.addColorStop(1,'rgba(22,18,13,0)');
    ctx.fillStyle=xg;ctx.beginPath();ctx.arc(x,y,5+r()*13,0,7);ctx.fill();}
  // surface hairline cracks
  ctx.strokeStyle='rgba(30,24,18,.5)';ctx.lineWidth=1;
  for(let i=0;i<2+stone.cracks;i++){ctx.beginPath();
    let x=geo.cx-geo.rx*0.8+r()*geo.rx*1.6,y=geo.cy-geo.ry*0.8;
    ctx.moveTo(x,y);for(let k=0;k<4;k++){x+=(r()-0.5)*42;y+=geo.ry*0.42;ctx.lineTo(x,y);}ctx.stroke();}
  // rim light + specular for 3D feel
  const rim=ctx.createRadialGradient(geo.cx-geo.rx*0.5,geo.cy-geo.ry*0.62,6,geo.cx,geo.cy,geo.rx*1.35);
  rim.addColorStop(0,'rgba(255,255,255,.34)');rim.addColorStop(0.4,'rgba(255,255,255,0)');
  rim.addColorStop(1,'rgba(0,0,0,.42)');
  ctx.fillStyle=rim;ctx.fillRect(0,0,geo.W,geo.H);
}
function drawStone(cv,stone,opts={}){
  const {revealed=0,split=0,angle=0,flash=null,magnifier=null,cutLine=null,saw=null}=opts;
  ensureInterior(stone);
  const ctx=cv.getContext('2d'),geo=stoneGeometry(cv,stone,angle);
  ctx.clearRect(0,0,geo.W,geo.H);
  // ground shadow
  ctx.fillStyle='rgba(0,0,0,.5)';ctx.beginPath();
  ctx.ellipse(geo.cx,geo.cy+geo.ry*1.08,geo.rx*1.02,geo.ry*0.24,0,0,7);ctx.fill();
  const pts=shapePoints(stone,geo);
  const mkLayer=drawFn=>{const c=document.createElement('canvas');
    c.width=geo.W;c.height=geo.H;const x=c.getContext('2d');
    x.save();traceShape(x,pts);x.clip();drawFn(x);x.restore();
    traceShape(x,pts);x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=2;x.stroke();
    return c;};
  const interiorLayer=mkLayer(x=>drawInterior(x,stone,geo));
  let topLayer=null;
  if(revealed<1){
    topLayer=mkLayer(x=>drawSkin(x,stone,geo));
    // erase rubbed window strokes from skin layer
    const strokes=stone.windowStrokes||[];
    if(strokes.length){const x=topLayer.getContext('2d');
      x.save();x.globalCompositeOperation='destination-out';
      for(const p of strokes){const [px,py]=toPx(geo,p.x,p.y);
        const rr=(p.r||0.055)*geo.rx;
        const eg=x.createRadialGradient(px,py,rr*0.35,px,py,rr);
        eg.addColorStop(0,'rgba(0,0,0,1)');eg.addColorStop(0.8,'rgba(0,0,0,.92)');
        eg.addColorStop(1,'rgba(0,0,0,0)');
        x.fillStyle=eg;x.beginPath();x.arc(px,py,rr,0,7);x.fill();}
      x.restore();
      // polished window rim highlight
      x.save();x.globalCompositeOperation='source-atop';
      x.strokeStyle='rgba(255,255,255,.25)';
      for(const p of strokes){const [px,py]=toPx(geo,p.x,p.y);
        x.beginPath();x.arc(px,py,(p.r||0.055)*geo.rx,0,7);x.stroke();}
      x.restore();}
  }
  const drawComposite=(dx,dy,clipFn)=>{
    ctx.save();
    if(clipFn){ctx.beginPath();clipFn();ctx.clip();}
    ctx.translate(dx,dy);
    ctx.drawImage(interiorLayer,0,0);
    if(topLayer&&revealed<1)ctx.drawImage(topLayer,0,0);
    ctx.restore();};
  if(split>0){
    const line=cutLine||{angle:Math.PI/2,offset:0};
    const nx=-Math.sin(line.angle),ny=Math.cos(line.angle);
    const sep=split*geo.rad*0.5;
    const half=(side)=>{
      const [lx,ly]=toPx(geo,nx*line.offset,ny*line.offset);
      const dx=Math.cos(line.angle),dy=Math.sin(line.angle);
      const big=geo.W+geo.H;
      ctx.beginPath();
      ctx.moveTo(lx-dx*big,ly-dy*big);ctx.lineTo(lx+dx*big,ly+dy*big);
      ctx.lineTo(lx+dx*big+nx*big*side,ly+dy*big+ny*big*side);
      ctx.lineTo(lx-dx*big+nx*big*side,ly-dy*big+ny*big*side);
      ctx.closePath();};
    // interior faces shown on split halves
    const savedTop=topLayer;topLayer=null;
    drawComposite(-nx*sep,-ny*sep,()=>half(-1));
    drawComposite(nx*sep,ny*sep,()=>half(1));
    topLayer=savedTop;
  }else drawComposite(0,0,null);
  if(flash){
    const [fx,fy]=toPx(geo,flash.x,flash.y);
    const t=translucencyAt(stone,flash.x,flash.y);
    const R=geo.rad*(0.34+t.intensity*0.3);
    // darken surroundings, glow through stone
    const dark=ctx.createRadialGradient(fx,fy,R*0.25,fx,fy,R*2.5);
    dark.addColorStop(0,'rgba(0,0,0,0)');dark.addColorStop(1,'rgba(0,0,0,.55)');
    ctx.fillStyle=dark;ctx.fillRect(0,0,geo.W,geo.H);
    const glow=ctx.createRadialGradient(fx,fy,2,fx,fy,R);
    glow.addColorStop(0,`hsla(${t.hue},${t.sat}%,${58+t.intensity*30}%,${0.18+t.intensity*0.72})`);
    glow.addColorStop(0.55,`hsla(${t.hue},${t.sat}%,${44+t.intensity*24}%,${t.intensity*0.45})`);
    glow.addColorStop(1,'transparent');
    ctx.save();traceShape(ctx,pts);ctx.clip();
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(fx,fy,R,0,7);ctx.fill();
    // hot core where torch touches
    const core=ctx.createRadialGradient(fx,fy,1,fx,fy,R*0.32);
    core.addColorStop(0,`rgba(255,255,240,${0.35+t.intensity*0.4})`);core.addColorStop(1,'transparent');
    ctx.fillStyle=core;ctx.beginPath();ctx.arc(fx,fy,R*0.32,0,7);ctx.fill();
    ctx.restore();
    ctx.strokeStyle='rgba(255,240,200,.75)';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(fx,fy,R*0.32,0,7);ctx.stroke();
  }
  if(magnifier){
    const [mx,my]=toPx(geo,magnifier.x,magnifier.y),R=geo.rad*0.42;
    ctx.save();ctx.beginPath();ctx.arc(mx,my,R,0,7);ctx.clip();
    ctx.translate(mx,my);ctx.scale(1.9,1.9);ctx.translate(-mx,-my);
    ctx.drawImage(interiorLayer,0,0);
    if(topLayer)ctx.drawImage(topLayer,0,0);
    ctx.restore();
    ctx.strokeStyle='#d8b25c';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(mx,my,R,0,7);ctx.stroke();
    ctx.strokeStyle='#8a6a2a';ctx.lineWidth=9;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(mx+R*0.72,my+R*0.72);ctx.lineTo(mx+R*1.25,my+R*1.25);ctx.stroke();
  }
  if(cutLine&&split===0){
    const nx=-Math.sin(cutLine.angle),ny=Math.cos(cutLine.angle);
    const [lx,ly]=toPx(geo,nx*cutLine.offset,ny*cutLine.offset);
    const dx=Math.cos(cutLine.angle),dy=Math.sin(cutLine.angle);
    ctx.save();ctx.strokeStyle='#ffd166';ctx.lineWidth=3;ctx.setLineDash([9,6]);
    ctx.beginPath();ctx.moveTo(lx-dx*geo.rx*1.3,ly-dy*geo.ry*1.3);
    ctx.lineTo(lx+dx*geo.rx*1.3,ly+dy*geo.ry*1.3);ctx.stroke();
    ctx.setLineDash([]);ctx.fillStyle='#ffd166';
    for(const s of[-1,1]){ctx.beginPath();
      ctx.arc(lx+dx*geo.rx*1.08*s,ly+dy*geo.ry*1.08*s,7,0,7);ctx.fill();}
    ctx.restore();
  }
  if(saw){
    const nx=-Math.sin(saw.angle),ny=Math.cos(saw.angle);
    const [lx,ly]=toPx(geo,nx*saw.offset,ny*saw.offset);
    const dx=Math.cos(saw.angle),dy=Math.sin(saw.angle);
    const t=(saw.t-0.5)*2.1;
    const sx=lx+dx*geo.rx*t,sy=ly+dy*geo.ry*t;
    ctx.save();ctx.translate(sx,sy);ctx.rotate(saw.t*22);
    ctx.fillStyle='#c9d4d8';ctx.strokeStyle='#5b6b70';ctx.lineWidth=2;
    ctx.beginPath();
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2,rr=i%2?geo.rad*0.3:geo.rad*0.36;
      i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#37474c';ctx.beginPath();ctx.arc(0,0,geo.rad*0.09,0,7);ctx.fill();
    ctx.restore();
  }
}
const hintBar=(label,v)=>`<div class="hint"><span>${label}</span><div class="bar"><i style="width:${Math.round(v*100)}%"></i></div><b>${v>0.66?'強':v>0.4?'中':'弱'}</b></div>`;

let tab='market',inspecting=null,flashData=null,negotiated={};
function render(){
  $('#money').textContent=fmt$(S.money);
  $('#rep').textContent=`${levelTitle(S.rep)}｜聲望 ${S.rep}｜Lv.${levelFromRep(S.rep)}`;
  $('#day').textContent=`第 ${S.day} 天`;
  $('#event').textContent=`市場：${S.event}（行情 ×${S.marketMult}）`;
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.tab===tab));
  const main=$('#main');main.innerHTML='';
  if(tab==='market')renderMarket(main);
  if(tab==='inventory')renderInventory(main);
  if(tab==='workshop')renderWorkshop(main);
  if(tab==='collection')renderCollection(main);
  if(tab==='quests')renderQuests(main);
  if(tab==='glossary')renderGlossary(main);
  if(tab==='stats')renderStats(main);
  save();
}
function stoneCard(stone,actions){
  const el=document.createElement('article');el.className='card';
  el.innerHTML=`<div class="stage"><canvas width="300" height="220"></canvas>
    <span class="lot-badge">${stone.lotType||'蒙頭料'}</span>
    <span class="tier-badge">${stone.priceTier||''}</span></div>
    <h3>${stone.origin}・${stone.skin}</h3>
    <p class="feature">${stone.originFeature||''}</p>
    <p>${stone.weightKg} kg｜${stone.risk}｜約 ${fmt$(Math.round((stone.price||0)/stone.weightKg))}/kg</p>
    <p class="judge">${stone.windowArea>0.008?'已擦窗 '+(stone.windowArea*100).toFixed(1)+'%・窗口見玉':'未開窗・自己看皮判斷'}</p>
    <p class="price">${stone.state==='rough'?fmt$(stone.price):''}</p><div class="row"></div>`;
  drawStone(el.querySelector('canvas'),stone,{revealed:stone.revealed});
  const row=el.querySelector('.row');
  actions.forEach(([label,fn,cls])=>{const b=document.createElement('button');
    b.textContent=label;if(cls)b.className=cls;b.onclick=fn;row.appendChild(b);});
  return el;
}
let marketFilter='全部',marketSort='default';
function renderMarket(main){
  const head=document.createElement('div');head.className='head';
  head.innerHTML=`<h2>原石市場</h2><button id="nextDay">過一天（刷新市場）</button>`;
  main.appendChild(head);
  head.querySelector('#nextDay').onclick=()=>{S.day++;S.stats.openedToday=0;S.stats.dailyClaimed=false;refreshMarket();log('市場刷新');render();};
  const bar=document.createElement('div');bar.className='filterbar';
  const filters=['全部','蒙頭料','半明料','明料','入門','進階','高級','傳奇'];
  bar.innerHTML=filters.map(f=>`<button class="chip${marketFilter===f?' on':''}" data-f="${f}">${f}</button>`).join('')
    +`<select id="mSort" aria-label="排序">
       <option value="default">預設排序</option><option value="priceAsc">價格低→高</option>
       <option value="priceDesc">價格高→低</option><option value="weight">重量大→小</option></select>`;
  main.appendChild(bar);
  bar.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{marketFilter=c.dataset.f;render();});
  const sel=bar.querySelector('#mSort');sel.value=marketSort;
  sel.onchange=()=>{marketSort=sel.value;render();};
  let list=S.market.filter(st=>marketFilter==='全部'||st.lotType===marketFilter||st.priceTier===marketFilter);
  if(marketSort==='priceAsc')list=[...list].sort((a,b)=>a.price-b.price);
  if(marketSort==='priceDesc')list=[...list].sort((a,b)=>b.price-a.price);
  if(marketSort==='weight')list=[...list].sort((a,b)=>b.weightKg-a.weightKg);
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  if(!list.length)grid.innerHTML='<p class="empty">此分類目前無貨，過一天刷新市場。</p>';
  list.forEach(st=>grid.appendChild(stoneCard(st,[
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
    const acts=[['鑑定/操作',()=>openInspect(st,true)],
      ['送解石工坊',()=>{ensureWorkshopState(S).selectedId=st.id;tab='workshop';render();}]];
    if(st.state==='rough'){
      acts.push(['自己擦窗',()=>openWorkbench(st,true,'window')]);
      acts.push(['自己畫切線解石',()=>openCutSlider(st),'primary']);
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
  const offer=Math.round(st.boughtFor*(st.windowMult||1)*(0.55+rng()*0.5)/100)*100;
  if(confirm(`有買家願以 ${fmt$(offer)} 收購這塊未開原石，賣嗎？`)){
    S.money+=offer;S.stats.totalProfit+=offer-st.boughtFor;
    S.inventory=S.inventory.filter(x=>x!==st);log(`轉賣原石 ${fmt$(offer)}`);sfx.coin();render();}
}
function collect(st){
  S.inventory=S.inventory.filter(x=>x!==st);S.collection.push(st);
  S.rep+=5;log(`收藏 ${st.species}${st.color}`);checkQuests();toast('已放入收藏櫃');render();
}
let collSort='value',collFilter='全部';
function renderCollection(main){
  main.innerHTML='<h2>收藏櫃</h2>';
  if(!S.collection.length){main.innerHTML+='<p class="empty">收藏櫃是空的。開出好玉就收藏起來吧。</p>';return;}
  const sum=collectionSummary(S.collection,S.marketMult);
  const info=document.createElement('div');info.className='summary';
  info.innerHTML=`<span>共 <b>${sum.count}</b> 件</span><span>總估值 <b>${fmt$(sum.total)}</b></span>
   <span>平均 <b>${fmt$(sum.avg)}</b></span>
   <span>鎮櫃之寶 <b>${sum.best?sum.best.species+'・'+sum.best.color:''}</b> ${fmt$(sum.bestVal)}</span>`;
  main.appendChild(info);
  const bar=document.createElement('div');bar.className='filterbar';
  const speciesOpts=['全部',...new Set(S.collection.map(x=>x.species))];
  bar.innerHTML=speciesOpts.map(f=>`<button class="chip${collFilter===f?' on':''}" data-f="${f}">${f}</button>`).join('')
    +`<select id="cSort" aria-label="收藏排序"><option value="value">價值高→低</option>
      <option value="score">評分高→低</option><option value="weight">重量大→小</option></select>`;
  main.appendChild(bar);
  bar.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{collFilter=c.dataset.f;render();});
  const sel=bar.querySelector('#cSort');sel.value=collSort;
  sel.onchange=()=>{collSort=sel.value;render();};
  const grid=document.createElement('div');grid.className='grid';main.appendChild(grid);
  sortStones(S.collection.filter(st=>collFilter==='全部'||st.species===collFilter),collSort,S.marketMult)
   .forEach(st=>grid.appendChild(stoneCard(st,[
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
  const d=document.createElement('div');d.className='quest'+(S.stats.dailyClaimed?' done':'');
  const prog=Math.min(3,S.stats.openedToday||0);
  d.innerHTML=`<b>每日挑戰</b><span>今天開石 3 塊（目前 ${prog}/3）</span>
   <em>${S.stats.dailyClaimed?'已領取':'獎勵 NT$3,000'}</em>`;
  if(prog>=3&&!S.stats.dailyClaimed){
    const b=document.createElement('button');b.textContent='領取獎勵';b.className='primary';
    b.onclick=()=>{S.stats.dailyClaimed=true;S.money+=3000;sfx.coin();
      toast('每日挑戰獎勵 NT$3,000 入帳');render();};
    d.appendChild(b);}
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
   <div>雕刻完成<b>${st.carved}</b></div><div>累計損益<b>${fmt$(st.totalProfit)}</b></div>
   <div>判斷準確度<b>${st.judgeTotal?Math.round(st.judgeScore/st.judgeTotal)+'/100（'+st.judgeTotal+' 次預判）':'尚未預判'}</b></div>
   <div>圖鑑收集<b>種 ${S.discovered.species.length}/${SPECIES.length}｜色 ${S.discovered.colors.length}/${COLORS.length}</b></div>
   <div>稱號<b>${levelTitle(S.rep)}</b></div>
   <div>收藏總值<b>${fmt$(collectionSummary(S.collection,S.marketMult).total)}</b></div></div>
   <h3>鑑定紀錄</h3><ul class="log">${S.records.slice(0,12).map(r=>`<li>${r}</li>`).join('')||'<li>解石後在此對照預判與實際</li>'}</ul>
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

// ---- v2 interactive workbench: rotate / flashlight / magnifier / tap / window / cut ----
let noiseNode=null;
function startNoise(kind){
  if(muted||noiseNode)return;
  try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    const len=audioCtx.sampleRate*1.2,buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate);
    const d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*0.6;
    const src=audioCtx.createBufferSource();src.buffer=buf;src.loop=true;
    const f=audioCtx.createBiquadFilter();
    f.type=kind==='saw'?'bandpass':'highpass';f.frequency.value=kind==='saw'?900:2600;
    const g=audioCtx.createGain();g.gain.value=kind==='saw'?0.07:0.035;
    src.connect(f).connect(g).connect(audioCtx.destination);src.start();
    noiseNode={src,g};}catch(e){}
}
function stopNoise(){if(noiseNode){try{noiseNode.src.stop()}catch(e){}noiseNode=null;}}

function openWorkbench(st,owned=false,initialMode='rotate'){
  ensureInterior(st);inspecting=st;
  let mode=initialMode,angle=0,flashPos=null,magPos=null;
  let cutLine={angle:Math.PI/2,offset:0};
  let particles=[],raf=null,dragging=false,lastPt=null,cutAnchor=null,brushR=0.055;
  let areaCells=new Set((st.windowStrokes||[]).map(p=>Math.round(p.x*40)+':'+Math.round(p.y*40)));
  const canOperate=owned&&st.state==='rough';
  openModal(`<h2>${st.origin}・${st.skin} <small>${st.weightKg} kg</small></h2>
   <div class="wb-wrap"><canvas id="wbCv" width="540" height="410"></canvas>
   <canvas id="wbFx" width="540" height="410"></canvas></div>
   <div class="row tools" role="group" aria-label="工具">
     <button data-mode="rotate" class="tool">旋轉看皮</button>
     <button data-mode="flash" class="tool">手電筒自己照</button>
     <button data-mode="mag" class="tool">放大鏡</button>
     <button data-mode="tap" class="tool">敲擊聽聲</button>
     ${canOperate?'<button data-mode="window" class="tool">自己擦窗</button><button data-mode="cut" class="tool">自己畫切線</button>':''}
   </div>
   <div id="wbPanel"></div>
   <p id="wbNote" class="note"></p>
   <div class="row">
     ${owned?'':'<button id="buyBtn" class="primary">買下 '+fmt$(st.price)+'</button>'}
     <button id="closeBtn">關閉</button></div>`);
  const cv=$('#wbCv'),fx=$('#wbFx'),panel=$('#wbPanel'),note=$('#wbNote');
  const notes={
    rotate:'拖曳左右旋轉原石，自己看皮殼、松花、蟒帶、癬。系統不替你下結論。',
    flash:'按住拖曳手電筒貼著石面照：透光的顏色與強弱，自己判斷色與水頭。色帶位置才會透色。',
    mag:'拖曳放大鏡看皮殼顆粒與翻沙：晶體細不細，自己看。',
    tap:'點石頭敲擊：聲音清脆或沉悶，自己聽裂。',
    window:'按住拖曳磨擦石面，自己擦出窗口。擦多少收多少（上限面積 18%），窗口會留在石頭上，買家看得到。',
    cut:'在石頭上拖曳畫切割線，自己決定角度與位置。預覽只給兩半比例，玉質好壞切開才知道。',
  };
  function geo(){return stoneGeometry(cv,st,angle);}
  function redraw(extra={}){
    drawStone(cv,st,{revealed:st.revealed,angle,
      flash:mode==='flash'?flashPos:null,
      magnifier:mode==='mag'?magPos:null,
      cutLine:mode==='cut'?cutLine:null,...extra});
  }
  function drawFx(){
    const x=fx.getContext('2d');x.clearRect(0,0,fx.width,fx.height);
    for(const p of particles){x.fillStyle=`rgba(232,220,190,${p.life})`;
      x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill();}
  }
  function spawnDust(px,py,n=6,spread=2.2){
    for(let i=0;i<n;i++)particles.push({x:px,y:py,
      vx:(Math.random()-0.5)*spread,vy:-Math.random()*1.6-0.3,
      r:1+Math.random()*2.6,life:0.85});
    if(!raf)tickFx();
  }
  function tickFx(){
    raf=requestAnimationFrame(()=>{
      particles=particles.filter(p=>p.life>0.03);
      for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=0.05;p.life*=0.94;}
      drawFx();
      raf=particles.length?requestAnimationFrame(tickFx):null;
      if(raf===null)drawFx();
    });
  }
  function renderPanel(){
    document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));
    note.textContent=notes[mode];
    if(mode==='window'){
      const fee=windowFee(st.windowArea,st.weightKg);
      panel.innerHTML=`<label>磨頭大小 <input type="range" id="brush" min="30" max="90" value="${brushR*1000}"></label>
       <p>已擦面積約 <b>${(st.windowArea*100).toFixed(1)}%</b>｜累計擦窗費 <b>${fmt$(fee)}</b>（上限 18%）</p>`;
      panel.querySelector('#brush').oninput=e=>brushR=e.target.value/1000;
    }else if(mode==='cut'){
      const sc=scoreCutLine(st,cutLine);
      const left=Math.round(sc.ratio*100);
      panel.innerHTML=`<label>角度 <input type="range" id="cutAng" min="0" max="179" value="${Math.round(cutLine.angle*180/Math.PI)}"></label>
       <label>位置 <input type="range" id="cutOff" min="-80" max="80" value="${Math.round(cutLine.offset*100)}"></label>
       <p>兩半比例約 <b>${left}% / ${100-left}%</b>｜較小一側可用料約 ${Math.round(Math.min(sc.ratio,1-sc.ratio)*st.weightKg*10)/10} kg</p>
       <div class="row"><button id="confirmCut" class="primary">沿此線解石（NT$3,000）</button></div>`;
      panel.querySelector('#cutAng').oninput=e=>{cutLine.angle=e.target.value*Math.PI/180;redraw();renderPanelSoft();};
      panel.querySelector('#cutOff').oninput=e=>{cutLine.offset=e.target.value/100;redraw();renderPanelSoft();};
      panel.querySelector('#confirmCut').onclick=confirmCut;
    }else if(mode==='rotate'||mode==='flash'||mode==='mag'){
      const p=st.prediction;
      panel.innerHTML=`<ul class="observe">${observationNotes(st).map(n=>`<li>${n}</li>`).join('')}</ul>
       ${canOperate?`<div class="predict"><span>我的預判：</span>
        <select id="predSpecies" aria-label="預判種">${SPECIES.map(x=>`<option${p&&p.species===x.name?' selected':''}>${x.name}</option>`).join('')}</select>
        <select id="predColor" aria-label="預判色">${COLORS.map(x=>`<option${p&&p.color===x.name?' selected':''}>${x.name}</option>`).join('')}</select>
        <button id="predSave">${p?'更新預判':'記下預判'}</button>
        ${p?'<span class="note">已記：'+p.species+'・'+p.color+'，解石後對照</span>':''}</div>`:''}`;
      const ps=panel.querySelector('#predSave');
      if(ps)ps.onclick=()=>{st.prediction={species:panel.querySelector('#predSpecies').value,
        color:panel.querySelector('#predColor').value};save();toast('預判已記下，解石後對照');renderPanel();};
    }else panel.innerHTML='';
  }
  let panelTimer=null;
  function renderPanelSoft(){clearTimeout(panelTimer);panelTimer=setTimeout(renderPanel,120);}
  function toUnit(e){
    const rect=cv.getBoundingClientRect(),g=geo();
    const px=(e.clientX-rect.left)*cv.width/rect.width;
    const py=(e.clientY-rect.top)*cv.height/rect.height;
    return {px,py,x:(px-g.cx)/g.rx,y:(py-g.cy)/g.ry};
  }
  function rubWindow(pt){
    if(pt.x*pt.x+pt.y*pt.y>1.05)return;
    const key=Math.round(pt.x*40)+':'+Math.round(pt.y*40);
    const isNew=!areaCells.has(key);
    if(isNew){
      if(st.windowArea>=WINDOW_AREA_CAP){note.textContent='擦窗面積已達上限，再擦就成明料了。';stopNoise();return;}
      const newArea=Math.min(WINDOW_AREA_CAP,st.windowArea+0.0016);
      const feeDelta=windowFee(newArea,st.weightKg)-windowFee(st.windowArea,st.weightKg);
      if(S.money<feeDelta){note.textContent='現金不足支付擦窗費。';stopNoise();return;}
      S.money-=feeDelta;st.windowArea=newArea;areaCells.add(key);
      $('#money').textContent=fmt$(S.money);
    }
    const last=st.windowStrokes[st.windowStrokes.length-1];
    if(!last||Math.hypot(pt.x-last.x,pt.y-last.y)>brushR*0.45){
      st.windowStrokes.push({x:Math.round(pt.x*1000)/1000,y:Math.round(pt.y*1000)/1000,r:brushR});
      const eff=windowEffect(st);st.windowMult=eff.mult;
      save();
    }
    spawnDust(pt.px,pt.py,5);
    redraw();renderPanelSoft();
  }
  function confirmCut(){
    if(S.money<3000){toast('現金不足支付切割費');return;}
    S.money-=3000;
    const sc=scoreCutLine(st,cutLine);
    st.cutMult=sc.mult;st.cutNotes=sc.notes;st.cutLine={...cutLine};
    st.state='revealed';st.revealed=1;
    let t=0;startNoise('saw');
    const anim=setInterval(()=>{
      t+=0.045;
      redraw({saw:{...cutLine,t:Math.min(1,t)},cutLine:null});
      const g=geo(),nx=-Math.sin(cutLine.angle),ny=Math.cos(cutLine.angle);
      const [lx,ly]=toPx(g,nx*cutLine.offset,ny*cutLine.offset);
      spawnDust(lx+Math.cos(cutLine.angle)*g.rx*(t-0.5)*2.1,
                ly+Math.sin(cutLine.angle)*g.ry*(t-0.5)*2.1,7,3.4);
      if(t>=1){clearInterval(anim);stopNoise();
        note.textContent='鋸停了……屏息，揭曉切面。';sfx.cut();
        setTimeout(()=>{let s2=0;const anim2=setInterval(()=>{s2+=0.05;
          redraw({split:Math.min(1,s2),cutLine});
          if(s2>=1){clearInterval(anim2);
            finishReveal(st,{strategy:'full',estimate:appraise(st,S.marketMult).total});}},55);},650);}
    },45);
  }
  cv.addEventListener('pointerdown',e=>{
    cv.setPointerCapture(e.pointerId);dragging=true;
    const pt=toUnit(e);lastPt=pt;
    if(mode==='flash'){flashPos={x:pt.x,y:pt.y};redraw();}
    if(mode==='mag'){magPos={x:pt.x,y:pt.y};redraw();}
    if(mode==='tap'){const t=tapReading(st,rng);sfx.tap(t.pitch);
      spawnDust(pt.px,pt.py,3,1.2);}
    if(mode==='window'){startNoise('rub');rubWindow(pt);}
    if(mode==='cut')cutAnchor=pt;
  });
  cv.addEventListener('pointermove',e=>{
    if(!dragging)return;
    const pt=toUnit(e);
    if(mode==='rotate'){angle+=(pt.px-lastPt.px)*0.012;redraw();}
    if(mode==='flash'){flashPos={x:pt.x,y:pt.y};redraw();}
    if(mode==='mag'){magPos={x:pt.x,y:pt.y};redraw();}
    if(mode==='window')rubWindow(pt);
    if(mode==='cut'&&cutAnchor){
      const dx=pt.x-cutAnchor.x,dy=pt.y-cutAnchor.y;
      if(Math.hypot(dx,dy)>0.08){
        cutLine.angle=Math.atan2(dy,dx);
        const nx=-Math.sin(cutLine.angle),ny=Math.cos(cutLine.angle);
        const mx=(pt.x+cutAnchor.x)/2,my=(pt.y+cutAnchor.y)/2;
        cutLine.offset=clamp(mx*nx+my*ny,-0.85,0.85);
        redraw();renderPanelSoft();
      }
    }
    lastPt=pt;
  });
  const endDrag=()=>{dragging=false;cutAnchor=null;stopNoise();
    if(mode==='window'){renderPanel();save();}};
  cv.addEventListener('pointerup',endDrag);
  cv.addEventListener('pointercancel',endDrag);
  document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{
    mode=b.dataset.mode;flashPos=null;magPos=null;renderPanel();redraw();});
  const bb=$('#buyBtn');if(bb)bb.onclick=()=>{closeModal();buy(st);};
  $('#closeBtn').onclick=()=>{stopNoise();closeModal();render();};
  renderPanel();redraw();
}
function openInspect(st,owned=false){openWorkbench(st,owned,'rotate');}
function openCutSlider(st){openWorkbench(st,true,'cut');}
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
function countReveal(st){
  const value=appraise(st,S.marketMult).total;
  const profit=value-st.boughtFor;
  if(!st.counted){st.counted=true;S.stats.opened++;S.stats.openedToday=(S.stats.openedToday||0)+1;
    S.stats.totalProfit+=profit;
    if(profit>st.boughtFor)S.stats.bigWin++;
    if(profit<-st.boughtFor*0.6)S.stats.bigLoss++;
    S.stats.bestProfit=Math.max(S.stats.bestProfit,profit);
    S.rep+=profit>0?8:2;
    log(`開石 ${st.species}${st.color}，估價 ${fmt$(value)}（${profit>=0?'賺':'賠'} ${fmt$(Math.abs(profit))}）`);
    if(!S.discovered.species.includes(st.species))S.discovered.species.push(st.species);
    if(!S.discovered.colors.includes(st.color))S.discovered.colors.push(st.color);
    const jp=judgePrediction(st);
    if(jp){S.stats.judgeTotal++;S.stats.judgeScore+=jp.total;
      S.records.unshift(`第${S.day}天 預判 ${jp.predSpecies}・${jp.predColor} → 實際 ${jp.actualSpecies}・${jp.actualColor}（${jp.total}/100）`);}
    else S.records.unshift(`第${S.day}天 開出 ${st.species}・${st.color}，估價 ${fmt$(value)}`);
    S.records=S.records.slice(0,40);
  }
  if(profit>0)sfx.sparkle();else sfx.bad();
  checkQuests();return value;
}
function finishReveal(st,res){countReveal(st);openReveal(st,true);render();}
function openReveal(st,justOpened){
  const ap=appraise(st,S.marketMult);
  const offers=buyerOffers(st,ap.total,rng,levelFromRep(S.rep));
  negotiated={};
  openModal(`<h2>${st.species}・${st.color}</h2>
   <canvas id="rvCv" width="420" height="320"></canvas>
   ${(st.cutNotes&&st.cutNotes.length)?'<p class="cutnotes">'+st.cutNotes.join('；')+'</p>':''}
   ${st.windowArea>0.008?'<p>擦窗面積 '+(st.windowArea*100).toFixed(1)+'%</p>':''}
   <p>水頭 ${(st.water*10).toFixed(1)}/10｜裂 ${st.cracks}｜棉 ${Math.round(st.cotton*100)}%｜黑點 ${st.blackSpots}｜雕刻潛力 ${Math.round(st.carvePotential*100)}%</p>
   <h3>品質分析 ${score100(st).total}/100</h3>
   ${score100(st).parts.map(x=>`<div class="hint"><span>${x.label}</span><div class="bar"><i style="width:${Math.round(x.value/x.max*100)}%"></i></div><b>${x.value}/${x.max}</b></div>`).join('')}
   ${st.treated?'<p class="warn">鑑定警示：此料經酸洗注膠處理（B貨），非天然A貨，價值已大幅扣減。</p>':''}
   ${(()=>{const jp=judgePrediction(st);return jp?`<h3>預判對照 ${jp.total}/100</h3>
     <p>你預判 ${jp.predSpecies}・${jp.predColor}，實際 ${jp.actualSpecies}・${jp.actualColor}
     （種 ${jp.speciesHit?'命中':'未中'}／色 ${jp.colorHit?'命中':'未中'}）</p>`:'';})()}
   <h3>線索回顧</h3><ul class="observe">${clueReview(st).map(n=>`<li>${n}</li>`).join('')}</ul>
   <h3>估價 ${fmt$(ap.total)}（買入 ${fmt$(st.boughtFor)}）</h3>
   <table class="breakdown">${ap.breakdown.map(b=>`<tr><td>${b.label}</td><td>${b.value>=0?'+':'−'}${fmt$(Math.abs(b.value))}</td></tr>`).join('')}</table>
   <h3>買家出價</h3><div id="offers"></div>
   <div class="row"><button id="collectBtn">收藏</button><button id="carveBtn">送雕刻</button>
   <button id="closeBtn">先留著</button></div>`);
  drawStone($('#rvCv'),st,{revealed:1,split:0.7,cutLine:st.cutLine||null});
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

// ---- v4 Workshop UI: 2.5D scene, five zones, camera, machines ----
let wsAngle=0,wsCutLine={angle:Math.PI/2,offset:0},wsAnim=null,wsHitBoxes=[];
let wsAmbient=null;
function wsStone(){const w=ensureWorkshopState(S);
  return S.inventory.find(s=>s.id===w.selectedId)||null;}
function wsAmbientSound(on){
  if(on&&!muted&&!wsAmbient){try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
    const o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type='sine';o.frequency.value=58;g.gain.value=0.012;
    o.connect(g).connect(audioCtx.destination);o.start();wsAmbient={o,g};}catch(e){}}
  if(!on&&wsAmbient){try{wsAmbient.o.stop()}catch(e){}wsAmbient=null;}
}
function drawWorkshopScene(cv){
  const w=ensureWorkshopState(S),ctx=cv.getContext('2d');
  const W=cv.width,H=cv.height,cam=w.camera;
  ctx.clearRect(0,0,W,H);
  ctx.save();
  ctx.translate(W/2+cam.panX,H/2+cam.panY);ctx.scale(cam.zoom,cam.zoom);ctx.translate(-W/2,-H/2);
  const yaw=cam.yaw;
  // wall + floor (perspective)
  const wall=ctx.createLinearGradient(0,0,0,H*0.62);
  wall.addColorStop(0,'#0d1f18');wall.addColorStop(1,'#16302a');
  ctx.fillStyle=wall;ctx.fillRect(-W,-H,W*3,H*1.62);
  const floor=ctx.createLinearGradient(0,H*0.6,0,H);
  floor.addColorStop(0,'#23282a');floor.addColorStop(1,'#11151a');
  ctx.fillStyle=floor;ctx.beginPath();
  ctx.moveTo(-W,H);ctx.lineTo(W*0.08+yaw*60,H*0.6);ctx.lineTo(W*0.92+yaw*60,H*0.6);ctx.lineTo(W*2,H);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.06)';ctx.lineWidth=1;
  for(let i=0;i<=10;i++){ctx.beginPath();
    ctx.moveTo(W*0.08+yaw*60+i*W*0.084,H*0.6);ctx.lineTo(-W*0.4+i*W*0.24,H);ctx.stroke();}
  for(let i=1;i<5;i++){const y=H*0.6+Math.pow(i/5,1.7)*H*0.4;
    ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  // ceiling lamps + light cones
  for(let i=0;i<3;i++){const lx=W*(0.22+i*0.28)+yaw*30;
    ctx.strokeStyle='#3a4348';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(lx,0);ctx.lineTo(lx,H*0.09);ctx.stroke();
    ctx.fillStyle='#1c2422';ctx.beginPath();
    ctx.moveTo(lx-34,H*0.15);ctx.lineTo(lx+34,H*0.15);ctx.lineTo(lx+16,H*0.09);ctx.lineTo(lx-16,H*0.09);
    ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(201,168,106,.7)';ctx.lineWidth=1.5;ctx.stroke();
    const cone=ctx.createLinearGradient(0,H*0.15,0,H*0.72);
    cone.addColorStop(0,'rgba(255,238,190,.20)');cone.addColorStop(1,'rgba(255,238,190,0)');
    ctx.fillStyle=cone;ctx.beginPath();
    ctx.moveTo(lx-30,H*0.15);ctx.lineTo(lx+30,H*0.15);
    ctx.lineTo(lx+150,H*0.74);ctx.lineTo(lx-150,H*0.74);ctx.closePath();ctx.fill();}
  // back shelf with rough stones
  const shelfX=W*0.04+yaw*18;
  ctx.fillStyle='#1a2226';ctx.fillRect(shelfX,H*0.2,W*0.2,H*0.4);
  ctx.strokeStyle='rgba(201,168,106,.45)';ctx.strokeRect(shelfX,H*0.2,W*0.2,H*0.4);
  for(let rI=0;rI<3;rI++){ctx.fillStyle='#2b3438';
    ctx.fillRect(shelfX+6,H*(0.31+rI*0.12),W*0.2-12,5);
    for(let i=0;i<4;i++){const sx=shelfX+24+i*W*0.045,sy=H*(0.285+rI*0.12);
      ctx.fillStyle=['#4a4238','#3c4a42','#57493a','#333d3a'][(i+rI)%4];
      ctx.beginPath();ctx.ellipse(sx,sy,15,11,(i%3)*0.4,0,7);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.18)';
      ctx.beginPath();ctx.ellipse(sx-5,sy-4,6,3.4,-0.5,0,7);ctx.fill();}}
  ctx.fillStyle='#c9a86a';ctx.font='600 13px serif';ctx.textAlign='center';
  ctx.fillText('原石存放架',shelfX+W*0.1,H*0.185);
  // tool wall
  const toolX=W*0.79+yaw*18;
  ctx.fillStyle='#182126';ctx.fillRect(toolX,H*0.2,W*0.17,H*0.34);
  ctx.strokeStyle='rgba(201,168,106,.4)';ctx.strokeRect(toolX,H*0.2,W*0.17,H*0.34);
  ctx.fillStyle='#c9a86a';ctx.fillText('工具收納區',toolX+W*0.085,H*0.185);
  ctx.strokeStyle='#9fb4ba';ctx.lineWidth=3;ctx.lineCap='round';
  for(let i=0;i<4;i++){const tx=toolX+22+i*W*0.038;
    ctx.beginPath();ctx.moveTo(tx,H*0.25);ctx.lineTo(tx,H*0.4);ctx.stroke();
    ctx.beginPath();ctx.arc(tx,H*0.44,6,0,7);ctx.stroke();}
  // zones: benches + machines
  wsHitBoxes=[];
  const zoneX={prepare:0.16,observe:0.36,cut:0.56,polish:0.74,appraise:0.9};
  const st=wsStone();
  const activeZone=w.zone;
  for(const z of WORKSHOP_ZONES){
    const zx=W*zoneX[z.id]+yaw*(z.id==='cut'?10:26);
    const scale=z.id===activeZone?1.14:0.92;
    const bw=W*0.155*scale,bh=H*0.2*scale,by=H*0.78-bh;
    wsHitBoxes.push({id:z.id,x:zx-bw/2,y:by-H*0.16,w:bw,h:bh+H*0.2});
    // shadow
    ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();
    ctx.ellipse(zx,H*0.8,bw*0.56,H*0.022,0,0,7);ctx.fill();
    // bench body (metal)
    const metal=ctx.createLinearGradient(zx-bw/2,by,zx+bw/2,by);
    metal.addColorStop(0,'#222a2e');metal.addColorStop(0.45,'#3d4a4f');
    metal.addColorStop(0.55,'#57666c');metal.addColorStop(1,'#1d2529');
    ctx.fillStyle=metal;ctx.fillRect(zx-bw/2,by,bw,bh);
    ctx.fillStyle='#151d1a';ctx.fillRect(zx-bw/2-5,by-8,bw+10,10);
    ctx.strokeStyle=z.id===activeZone?'#c9a86a':'rgba(201,168,106,.35)';
    ctx.lineWidth=z.id===activeZone?2.5:1.2;
    ctx.strokeRect(zx-bw/2,by,bw,bh);
    ctx.fillStyle=z.id===activeZone?'#e8d9ae':'#b9c4bd';
    ctx.font=`600 ${Math.round(14*scale)}px serif`;
    ctx.fillText(z.name,zx,by+bh+H*0.045);
    const topY=by-8;
    if(z.id==='cut'){
      // cutter: body, guard, blade, panel, lamp, coolant
      ctx.fillStyle='#2c3a3e';ctx.fillRect(zx-bw*0.34,topY-H*0.17,bw*0.68,H*0.17);
      ctx.strokeStyle='rgba(201,168,106,.6)';ctx.strokeRect(zx-bw*0.34,topY-H*0.17,bw*0.68,H*0.17);
      const bladeR=bw*0.3,bladeY=topY-H*0.1;
      const spinning=wsAnim&&wsAnim.type==='cut';
      ctx.save();ctx.translate(zx,bladeY);ctx.rotate(spinning?wsAnim.progress*40:0.4);
      ctx.fillStyle='#c7d3d8';ctx.strokeStyle='#5b6b70';ctx.lineWidth=2;
      ctx.beginPath();
      for(let i=0;i<28;i++){const a=i/28*Math.PI*2,rr=i%2?bladeR*0.88:bladeR;
        i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}
      ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#37474c';ctx.beginPath();ctx.arc(0,0,bladeR*0.18,0,7);ctx.fill();
      ctx.restore();
      ctx.fillStyle='rgba(120,190,210,.28)';
      ctx.beginPath();ctx.arc(zx,bladeY,bladeR*1.04,Math.PI,0);ctx.fill();
      ctx.strokeStyle='rgba(160,220,235,.65)';ctx.stroke();
      // status lamp + panel
      ctx.fillStyle=spinning?'#57c98f':'#c9a86a';
      ctx.beginPath();ctx.arc(zx+bw*0.26,topY-H*0.145,5,0,7);ctx.fill();
      ctx.fillStyle='#10181a';ctx.fillRect(zx+bw*0.14,topY-H*0.06,bw*0.26,H*0.045);
      ctx.fillStyle='#57c98f';ctx.font='11px monospace';
      ctx.fillText(spinning?Math.round(wsAnim.progress*100)+'%':'READY',zx+bw*0.27,topY-H*0.028);
      if(spinning){ctx.strokeStyle='rgba(150,215,235,.75)';ctx.lineWidth=2;
        for(let i=0;i<7;i++){const cx2=zx+(Math.random()-0.5)*bw*0.4;
          ctx.beginPath();ctx.moveTo(cx2,bladeY-bladeR*0.5);
          ctx.lineTo(cx2+(Math.random()-0.5)*14,topY);ctx.stroke();}}
    }else if(z.id==='polish'){
      const spinning=wsAnim&&wsAnim.type==='polish';
      ctx.fillStyle='#2c3a3e';ctx.fillRect(zx-bw*0.3,topY-H*0.1,bw*0.6,H*0.1);
      ctx.save();ctx.translate(zx,topY-H*0.12);ctx.rotate(spinning?wsAnim.progress*30:0);
      ctx.fillStyle='#8d9aa0';ctx.beginPath();ctx.arc(0,0,bw*0.2,0,7);ctx.fill();
      ctx.strokeStyle='#e8d9ae';ctx.lineWidth=3;
      for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(0,0,bw*(0.07+i*0.04),i,i+3.6);ctx.stroke();}
      ctx.restore();
      ctx.fillStyle=spinning?'#57c98f':'#c9a86a';
      ctx.beginPath();ctx.arc(zx+bw*0.24,topY-H*0.07,5,0,7);ctx.fill();
    }else if(z.id==='observe'){
      // lamp arm + magnifier
      ctx.strokeStyle='#9fb4ba';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(zx-bw*0.3,topY);ctx.lineTo(zx-bw*0.12,topY-H*0.16);
      ctx.lineTo(zx+bw*0.14,topY-H*0.13);ctx.stroke();
      ctx.fillStyle='#ffeec2';ctx.beginPath();ctx.arc(zx+bw*0.18,topY-H*0.12,9,0,7);ctx.fill();
      const lg=ctx.createRadialGradient(zx+bw*0.18,topY-H*0.12,2,zx,topY,bw*0.55);
      lg.addColorStop(0,'rgba(255,238,190,.4)');lg.addColorStop(1,'transparent');
      ctx.fillStyle=lg;ctx.beginPath();ctx.arc(zx,topY-H*0.05,bw*0.55,0,7);ctx.fill();
      ctx.strokeStyle='#d8b25c';ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(zx+bw*0.28,topY-H*0.05,bw*0.13,0,7);ctx.stroke();
    }else if(z.id==='appraise'){
      ctx.fillStyle='#10181a';ctx.fillRect(zx-bw*0.3,topY-H*0.15,bw*0.6,H*0.13);
      ctx.strokeStyle='rgba(87,201,143,.8)';ctx.strokeRect(zx-bw*0.3,topY-H*0.15,bw*0.6,H*0.13);
      ctx.fillStyle='#57c98f';ctx.font='12px monospace';
      ctx.fillText(st&&ensureWorkshopStone(st).stage==='appraised'?'REPORT':'鑑定',zx,topY-H*0.075);
      ctx.fillStyle='#e8d9ae';ctx.fillRect(zx-bw*0.2,topY-H*0.045,bw*0.4,3);
    }else{
      // prepare: scale + tray
      ctx.fillStyle='#10181a';ctx.fillRect(zx-bw*0.28,topY-H*0.035,bw*0.56,H*0.03);
      ctx.fillStyle='#57c98f';ctx.font='12px monospace';
      ctx.fillText(st?st.weightKg+' kg':'秤重',zx,topY-H*0.012);
    }
    // selected stone on active bench
    if(st&&z.id===activeZone){
      const off=document.createElement('canvas');off.width=360;off.height=280;
      const wst=ensureWorkshopStone(st);
      const revealed=st.state==='rough'?st.revealed:1;
      let split=0;
      if(wsAnim&&wsAnim.type==='cut')split=Math.max(0,(wsAnim.progress-0.72)/0.28);
      else if(wst.stage==='cut-done'||wst.stage==='polished'||wst.stage==='appraised')split=0.75;
      drawStone(off,st,{revealed,angle:wsAngle,split,
        cutLine:(z.id==='cut')?wsCutLine:(st.cutLine||null),
        saw:(wsAnim&&wsAnim.type==='cut')?{...wsCutLine,t:wsAnim.progress}:null});
      const sw=bw*1.05*(w.view==='原石特寫'?1.5:1),sh=sw*280/360;
      ctx.drawImage(off,zx-sw/2,topY-sh*0.92,sw,sh);
      if(wst.polish.done||(wsAnim&&wsAnim.type==='polish')){
        const gloss=wst.polish.gloss||0.4;
        const gg=ctx.createRadialGradient(zx-sw*0.18,topY-sh*0.72,4,zx,topY-sh*0.4,sw*0.55);
        gg.addColorStop(0,`rgba(255,255,255,${0.12+gloss*0.4})`);gg.addColorStop(1,'transparent');
        ctx.fillStyle=gg;ctx.beginPath();ctx.ellipse(zx,topY-sh*0.42,sw*0.42,sh*0.36,0,0,7);ctx.fill();}
      ctx.fillStyle='#e8d9ae';ctx.font='600 12px serif';
      ctx.fillText('#'+st.id,zx,topY+16);
    }
  }
  ctx.restore();
  // vignette
  const vg=ctx.createRadialGradient(W/2,H/2,H*0.35,W/2,H/2,W*0.72);
  vg.addColorStop(0,'transparent');vg.addColorStop(1,'rgba(0,0,0,.5)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
}
function renderWorkshop(main){
  const w=ensureWorkshopState(S);
  const st=wsStone();
  if(st)ensureWorkshopStone(st);
  main.innerHTML=`<div class="ws-layout">
   <aside class="ws-left">
     <h2>翡翠解石工坊</h2>
     <div class="ws-zones">${WORKSHOP_ZONES.map(z=>
       `<button class="ws-zone${w.zone===z.id?' on':''}" data-zone="${z.id}">
        <b>${z.name}</b><small>${z.desc}</small></button>`).join('')}</div>
     <h3>原石庫存</h3>
     <div class="ws-inv">${S.inventory.length?S.inventory.map(s=>
       `<button class="ws-stone${st&&st.id===s.id?' on':''}" data-stone="${s.id}">
        #${s.id} ${s.origin} ${s.weightKg}kg<small>${s.state==='rough'?'未解石':'已解石'}｜買入 ${fmt$(s.boughtFor||s.price)}</small></button>`).join('')
       :'<p class="empty">庫存無原石，先去市場買一塊。</p>'}</div>
     <h3>設備升級</h3>
     <div class="ws-equip">${EQUIPMENT.map(e=>{const lv=w.equipment[e.id];
       const cost=upgradeCost(e.id,lv);
       return `<div class="ws-eq"><div><b>${e.name} Lv.${lv}</b><small>${e.desc}</small></div>
        <button data-up="${e.id}" ${cost===null?'disabled':''}>${cost===null?'最高級':'升級 '+fmt$(cost)}</button></div>`;}).join('')}</div>
   </aside>
   <section class="ws-center">
     <div class="ws-views">${CAMERA_VIEWS.map(v=>
       `<button class="chip${w.view===v?' on':''}" data-view="${v}">${v}</button>`).join('')}
       <button class="chip" id="wsResetCam">一鍵回全景</button></div>
     <canvas id="wsCv" width="960" height="540" aria-label="工坊場景，可拖曳旋轉視角、滾輪縮放、點擊設備"></canvas>
     <p class="note">拖曳旋轉視角｜滾輪／雙指縮放｜點擊設備進入區域｜原石特寫時拖曳旋轉原石</p>
     <div class="ws-steps">${['選石','觀察','固定','切割','拋光','鑑定'].map((s,i)=>{
       const stage=st?ensureWorkshopStone(st).stage:'prepare';
       const idx={'prepare':0,'observe':1,'fixed':2,'cutting':3,'cut-done':3,'polished':4,'appraised':5}[stage]??0;
       return `<span class="${i<=idx?'done':''}">${i+1}. ${s}</span>`;}).join('')}</div>
     <div class="row" id="wsActions"></div>
   </section>
   <aside class="ws-right" id="wsPanel"></aside>
  </div>`;
  const cv=main.querySelector('#wsCv');
  const draw=()=>drawWorkshopScene(cv);
  draw();wsAmbientSound(true);
  // camera + zone click + pinch
  const pointers=new Map();let lastDist=0,moved=0;
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;});
  cv.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    const prev=pointers.get(e.pointerId);
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    moved+=Math.abs(dx)+Math.abs(dy);
    if(pointers.size===2){
      const pts=[...pointers.values()];
      const dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      if(lastDist)w.camera.zoom=clamp(w.camera.zoom*dist/lastDist,0.6,2.4);
      lastDist=dist;draw();return;}
    if(w.view==='原石特寫'){wsAngle+=dx*0.014;}
    else{w.camera.yaw=clamp(w.camera.yaw+dx*0.004,-1,1);
      w.camera.panY=clamp(w.camera.panY+dy*0.4,-70,70);}
    draw();});
  const endPointer=e=>{
    const wasClick=moved<7&&pointers.size===1;
    pointers.delete(e.pointerId);lastDist=0;
    if(wasClick){
      const rect=cv.getBoundingClientRect();
      const px=(e.clientX-rect.left)*cv.width/rect.width;
      const py=(e.clientY-rect.top)*cv.height/rect.height;
      const hit=wsHitBoxes.find(b=>px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h);
      if(hit){w.zone=hit.id;save();render();}
    }
    save();};
  cv.addEventListener('pointerup',endPointer);
  cv.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);lastDist=0;});
  cv.addEventListener('wheel',e=>{e.preventDefault();
    w.camera.zoom=clamp(w.camera.zoom*(e.deltaY<0?1.09:0.92),0.6,2.4);draw();save();},
    {passive:false});
  main.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{w.zone=b.dataset.zone;save();render();});
  main.querySelectorAll('[data-stone]').forEach(b=>b.onclick=()=>{
    w.selectedId=b.dataset.stone;wsAngle=0;
    const s=wsStone();if(s&&s.cutLine)wsCutLine={...s.cutLine};
    save();render();});
  main.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    w.view=b.dataset.view;
    const presets={'全景':{yaw:0,zoom:1,panX:0,panY:0},
      '工作台':{yaw:0.25,zoom:1.45,panX:0,panY:26},
      '機具':{yaw:-0.3,zoom:1.7,panX:-90,panY:20},
      '原石特寫':{yaw:0,zoom:1.9,panX:0,panY:36},
      '成品展示':{yaw:0.15,zoom:1.5,panX:70,panY:22}};
    Object.assign(w.camera,presets[w.view]);save();render();});
  main.querySelector('#wsResetCam').onclick=()=>{
    w.view='全景';w.camera={yaw:0,zoom:1,panX:0,panY:0};save();render();};
  main.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{
    const r=applyUpgrade(S,b.dataset.up);
    if(r.ok){sfx.coin();toast(`設備升級至 Lv.${r.level}`);log(`工坊設備升級 ${b.dataset.up} Lv.${r.level}`);}
    else{sfx.bad();toast(r.reason+(r.cost?'（需 '+fmt$(r.cost)+'）':''));}
    save();render();});
  renderWorkshopPanel(main,st,draw);
}
function renderWorkshopPanel(main,st,draw){
  const w=ensureWorkshopState(S),panel=main.querySelector('#wsPanel'),
    actions=main.querySelector('#wsActions');
  if(!st){panel.innerHTML=`<h3>工坊資訊</h3><p class="empty">先從左側庫存選擇一顆原石上工作台。沒有原石就去市場買一塊。</p>
    <p>設備等級：${EQUIPMENT.map(e=>e.name+' Lv.'+w.equipment[e.id]).join('｜')}</p>`;
    actions.innerHTML='<button id="wsGoMarket" class="primary">去原石市場</button>';
    actions.querySelector('#wsGoMarket').onclick=()=>{wsAmbientSound(false);tab='market';render();};
    return;}
  const wst=ensureWorkshopStone(st);
  const stageNames={'prepare':'準備','observe':'觀察中','fixed':'已固定','cutting':'切割中',
    'cut-done':'已解石','polished':'已拋光','appraised':'已鑑定'};
  let html=`<h3>原石 #${st.id}</h3>
   <p>${st.origin}・${st.skin}｜${st.weightKg} kg｜${st.lotType}</p>
   <p>買入 ${fmt$(st.boughtFor||st.price)}｜階段 <b>${stageNames[wst.stage]}</b></p>
   <p class="feature">${st.originFeature||''}</p>
   <p>已知特徵：${observationNotes(st).slice(0,3).join('；')}</p>
   ${st.prediction?`<p>先前鑑定紀錄：預判 ${st.prediction.species}・${st.prediction.color}</p>`:''}
   ${wst.prediction?`<p>工坊預判：${wst.prediction.species}・${wst.prediction.color}・裂 ${wst.prediction.cracks}・品質 ${wst.prediction.quality}</p>`:''}`;
  const btns=[];
  const rerender=()=>{save();render();};
  if(w.zone==='prepare'){
    html+=`<h3>A 原石準備區</h3><p>原石已上工作台，資料與庫存綁定，不會重新生成。</p>`;
    btns.push(['送往觀察鑑定區',()=>{if(wst.stage==='prepare')advanceWorkshop(st,'observe');
      w.zone='observe';rerender();},'primary']);
  }
  if(w.zone==='observe'){
    const lights=['自然光','白光','側光','放大','紋理'];
    html+=`<h3>B 觀察鑑定區</h3>
     <div class="row">${lights.map(l=>`<button class="chip${wst.light===l?' on':''}" data-light="${l}">${l}</button>`).join('')}</div>
     <ul class="observe">${observationByLight(st,wst.light,w.equipment.observe).notes.map(n=>`<li>${n}</li>`).join('')}</ul>
     <label>旋轉原石 <input type="range" id="wsAngle" min="-180" max="180" value="${Math.round(wsAngle*57)}"></label>
     <div class="predict"><span>預判</span>
      <select id="wsPredSpecies">${SPECIES.map(x=>`<option>${x.name}</option>`).join('')}</select>
      <select id="wsPredColor">${COLORS.map(x=>`<option>${x.name}</option>`).join('')}</select>
      <label>裂 <input type="number" id="wsPredCracks" min="0" max="4" value="1"></label>
      <label>品質 <input type="number" id="wsPredQuality" min="0" max="100" value="55"></label>
      <button id="wsPredSave">記錄預判</button></div>
     <p class="note">外觀只是線索，不能保證內部品質。神仙難斷寸玉。</p>`;
    btns.push(['自己打燈/擦窗（工作台）',()=>openWorkbench(st,true,'flash')]);
    btns.push(['送往切割區固定',()=>{if(wst.stage==='prepare')advanceWorkshop(st,'observe');
      if(wst.stage==='observe')advanceWorkshop(st,'fixed');
      w.zone='cut';rerender();},'primary']);
  }
  if(w.zone==='cut'){
    const fee=Math.round(3000*(1-w.equipment.cutter*0.15));
    html+=`<h3>C 切割加工區</h3>
     <p>設備狀態：${wsAnim&&wsAnim.type==='cut'?'運轉中 '+Math.round(wsAnim.progress*100)+'%':
       wst.stage==='fixed'?'原石已固定，待啟動':'待固定原石'}</p>
     <label>切線角度 <input type="range" id="wsCutAng" min="0" max="179" value="${Math.round(wsCutLine.angle*57.3)}"></label>
     <label>切線位置 <input type="range" id="wsCutOff" min="-80" max="80" value="${Math.round(wsCutLine.offset*100)}"></label>
     <p>兩半比例約 ${Math.round(splitRatio(wsCutLine.offset)*100)}% / ${100-Math.round(splitRatio(wsCutLine.offset)*100)}%</p>
     ${wst.cutRecord?`<p>切面：${wst.cutRecord.face.faceNote}｜色覆蓋 ${wst.cutRecord.face.colorCoverage}%｜穿裂 ${wst.cutRecord.face.crackHits}</p>`:''}`;
    if(wst.stage==='prepare'||wst.stage==='observe')
      btns.push(['固定原石',()=>{if(wst.stage==='prepare')advanceWorkshop(st,'observe');
        advanceWorkshop(st,'fixed');rerender();},'primary']);
    if(wst.stage==='fixed')
      btns.push([`啟動切割機（${fmt$(fee)}）`,()=>{
        if(S.money<fee){toast('現金不足支付切割費');return;}
        S.money-=fee;advanceWorkshop(st,'cutting');save();
        wsAnim={type:'cut',progress:0};startNoise('saw');
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timer=setInterval(()=>{
          wsAnim.progress=Math.min(1,wsAnim.progress+(reduced?0.34:0.022));
          draw();
          const status=panel.querySelector('p');
          if(wsAnim.progress>=1){clearInterval(timer);stopNoise();
            const face=cutFaceProfile(st,wsCutLine);
            st.cutMult=face.mult;st.cutNotes=face.notes;st.cutLine={...wsCutLine};
            st.state='revealed';st.revealed=1;
            wst.cutRecord={line:{...wsCutLine},face,day:S.day};
            advanceWorkshop(st,'cut-done');wsAnim=null;
            countReveal(st);sfx.sparkle();
            log(`工坊解石 #${st.id}：${st.species}・${st.color}，${face.faceNote}`);
            w.zone='polish';save();render();}
        },reduced?120:70);
        renderWorkshopPanel(main,st,draw);
      },'primary']);
    if(wst.stage==='cut-done'||wst.stage==='polished'||wst.stage==='appraised')
      btns.push(['送往拋光區',()=>{w.zone='polish';rerender();},'primary']);
  }
  if(w.zone==='polish'){
    const out=polishOutcome(st,w.equipment.polisher);
    html+=`<h3>D 拋光處理區</h3>
     <p>${wst.polish.done?`已拋光，光澤 ${(wst.polish.gloss*100).toFixed(0)}%`:
       st.state==='rough'?'須先解石才能拋光':'待拋光，預估光澤 '+(out.gloss*100).toFixed(0)+'%'}</p>
     <p class="note">拋光只提升表面光澤，不會把低品質材料變成高品質翡翠。</p>`;
    if(st.state!=='rough'&&!wst.polish.done)
      btns.push([`開始拋光（${fmt$(out.fee)}）`,()=>{
        if(S.money<out.fee){toast('現金不足支付拋光費');return;}
        S.money-=out.fee;wsAnim={type:'polish',progress:0};startNoise('rub');save();
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timer=setInterval(()=>{
          wsAnim.progress=Math.min(1,wsAnim.progress+(reduced?0.34:0.03));draw();
          if(wsAnim.progress>=1){clearInterval(timer);stopNoise();wsAnim=null;
            wst.polish={done:true,gloss:out.gloss};st.polishMult=out.mult;
            if(wst.stage==='cut-done')advanceWorkshop(st,'polished');
            sfx.sparkle();log(`工坊拋光 #${st.id}，光澤 ${(out.gloss*100).toFixed(0)}%`);
            w.zone='appraise';save();render();}
        },reduced?120:70);
        renderWorkshopPanel(main,st,draw);
      },'primary']);
    if(wst.polish.done)btns.push(['送往成品鑑定',()=>{w.zone='appraise';rerender();},'primary']);
  }
  if(w.zone==='appraise'){
    if(st.state==='rough'){html+=`<h3>E 成品檢查區</h3><p class="empty">尚未解石，無成品可鑑定。</p>`;}
    else{
      const r=workshopReport(st,S.marketMult);wst.report=r;
      html+=`<h3>E 成品鑑定報告</h3>
       <table class="breakdown">
        <tr><td>原石編號</td><td>#${r.id}</td></tr>
        <tr><td>原始／加工後重量</td><td>${r.originalWeight} / ${r.processedWeight} kg</td></tr>
        <tr><td>種質／透明度</td><td>${r.species}／${r.transparency}%</td></tr>
        <tr><td>顏色／分布</td><td>${r.color}／${r.colorDistribution}</td></tr>
        <tr><td>裂／棉／雜質</td><td>${r.cracks}／${r.cotton}%／${r.impurities}</td></tr>
        <tr><td>加工完整度</td><td>${r.completeness}%</td></tr>
        <tr><td>品質評級</td><td>${r.grade}（${r.score}/100）</td></tr>
        ${r.treated?'<tr><td>警示</td><td>B貨酸洗注膠，非天然A貨</td></tr>':''}
        ${r.prediction?`<tr><td>預測準確率</td><td>${r.prediction.total}/100</td></tr>`:''}
        <tr><td>收藏價值評估</td><td>${fmt$(r.value)}</td></tr></table>`;
      if(wst.stage==='cut-done'||wst.stage==='polished')
        btns.push(['完成鑑定',()=>{advanceWorkshop(st,'appraised');
          S.rep+=3;log(`工坊鑑定 #${st.id}：${r.grade}`);rerender();},'primary']);
      btns.push(['放入收藏櫃',()=>{wsAmbientSound(false);collect(st);}]);
      btns.push(['看買家出價/出售',()=>openReveal(st,false)]);
      btns.push(['送雕刻',()=>openCarve(st)]);
    }
  }
  panel.innerHTML=html;
  actions.innerHTML='';
  btns.forEach(([label,fn,cls])=>{const b=document.createElement('button');
    b.textContent=label;if(cls)b.className=cls;b.onclick=fn;actions.appendChild(b);});
  const back=document.createElement('button');back.textContent='返回市場';
  back.onclick=()=>{wsAmbientSound(false);tab='market';render();};
  actions.appendChild(back);
  panel.querySelectorAll('[data-light]').forEach(b=>b.onclick=()=>{
    wst.light=b.dataset.light;save();render();});
  const ang=panel.querySelector('#wsAngle');
  if(ang)ang.oninput=e=>{wsAngle=e.target.value/57;draw();};
  const ps=panel.querySelector('#wsPredSave');
  if(ps)ps.onclick=()=>{
    wst.prediction={species:panel.querySelector('#wsPredSpecies').value,
      color:panel.querySelector('#wsPredColor').value,
      cracks:clamp(parseInt(panel.querySelector('#wsPredCracks').value)||0,0,4),
      quality:clamp(parseInt(panel.querySelector('#wsPredQuality').value)||0,0,100)};
    st.prediction={species:wst.prediction.species,color:wst.prediction.color};
    save();toast('預判已記錄，解石後對照');render();};
  const ca=panel.querySelector('#wsCutAng'),co=panel.querySelector('#wsCutOff');
  if(ca)ca.oninput=e=>{wsCutLine.angle=e.target.value*Math.PI/180;draw();};
  if(co)co.oninput=e=>{wsCutLine.offset=e.target.value/100;draw();};
  draw();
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
    ['吳師傅（雕刻師）','手電筒要自己拿著照：貼著石面慢慢移，透綠的位置多半近色帶，透光越強水頭越好。系統不給答案，自己判斷。'],
    ['吳師傅','敲擊聽聲：清脆如磬多半完整，沉悶恐有大裂。裂多，取料就難。'],
    ['老周','擦窗要自己磨：擦多少收多少，窗口留著買家看得到。切石自己畫線：切中色帶大漲，切進裂紋傷料。'],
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
