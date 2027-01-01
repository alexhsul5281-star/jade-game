// 在背景算雕刻模型，畫面不會卡住
import {carveKit} from './carve-model.js?v=44';
onmessage=({data:{id,style,cells}})=>{const kit=carveKit(style,cells);
  postMessage({id,kit},[...kit.sides.flatMap(s=>[s.pos.buffer,s.uv.buffer,s.norm.buffer]),...kit.normals.map(n=>n.buffer),kit.groove.buffer,kit.light.buffer,kit.shine.buffer,kit.alpha.buffer]);};
