import type {DuelKey} from './duel-input'

export type TouchFightKey=Exclude<DuelKey,'retry'>
export type TouchButton={id:string;label:string;keys:TouchFightKey[];x:number;y:number;w:number;h:number}
export type ScreenInsets={left?:number;right?:number;top?:number;bottom?:number}
/** Widen only the vertical FOV needed to keep both arena edges in portrait.
 * Camera stays on the throne, so widening never moves through theater walls. */
export function mobileFightFov(width:number,height:number,distance:number,stageWidth:number,insets:ScreenInsets={}){
 const available=Math.max(1,width-(insets.left??0)-(insets.right??0)-16)
 const aspect=available/Math.max(1,height)
 return Math.max(60,Math.min(120,2*Math.atan((stageWidth+24)/(2*Math.max(1,distance)*aspect))*180/Math.PI))
}
export function mobileLayout(width:number,height:number,insets:ScreenInsets={}){
 const edge=8,left=Math.max(0,insets.left??0)+edge,top=Math.max(0,insets.top??0)+edge
 const right=Math.max(0,insets.right??0)+edge,bottom=Math.max(0,insets.bottom??0)+edge
 const w=Math.max(0,width-left-right),h=Math.max(0,height-top-bottom),landscape=w>h
 const gap=5,cell=Math.floor(Math.max(44,Math.min(60,(w-32)/6-4,h*.15)))
 const pad=cell*3+gap*2,cols=landscape?4:3,attackWidth=cols*cell+(cols-1)*gap
 const buttons:TouchButton[]=[]
 const add=(id:string,label:string,keys:TouchFightKey[],x:number,y:number)=>buttons.push({id,label,keys,x,y,w:cell,h:cell})
 const baseY=height-bottom-pad
 for(const [id,label,keys,col,row] of [
  ['up-left','↖',['jump','left'],0,0],['up','JUMP',['jump'],1,0],['up-right','↗',['jump','right'],2,0],
  ['left','←',['left'],0,1],['right','→',['right'],2,1],
  ['down-left','↙',['down','left'],0,2],['down','DUCK',['down'],1,2],['down-right','↘',['down','right'],2,2],
 ] as [string,string,TouchFightKey[],number,number][])add(id,label,keys,left+col*(cell+gap),baseY+row*(cell+gap))
 const attacks: [TouchFightKey,string][] = landscape
  ? [['lp','JAB'],['hp','CROSS'],['lk','KICK'],['hk','HEAVY'],['fireball','S1'],['palm','S2'],['grab','GRAB'],['uppercut','SPECIAL']]
  : [['lp','JAB'],['hp','CROSS'],['uppercut','SPECIAL'],['lk','KICK'],['hk','HEAVY'],['grab','GRAB'],['fireball','S1'],['palm','S2']]
 const attackY=height-bottom-(Math.ceil(attacks.length/cols)*(cell+gap)-gap)
 attacks.forEach(([key,label],i)=>add(key,label,[key],width-right-attackWidth+i%cols*(cell+gap),attackY+Math.floor(i/cols)*(cell+gap)))
 return {left,top,right,bottom,w,h,landscape,cell,pad,buttons,controlsTop:baseY,
  playable:w>=pad+attackWidth+16&&h>=pad+120}
}
/** Labels on the phone describe the buttons the player can actually touch. */
export function touchCopy(text:string){
 return text.replace(/SPACE \/ Q/gi,'SPECIAL').replace(/\bSpace\b/gi,'SPECIAL').replace(/\bShift\b/gi,'GRAB')
  .replace(/\bA\s*\/\s*D\b/g,'←/→').replace(/\bW\/Up\b/g,'JUMP').replace(/\bS\/Down\b/g,'DUCK')
  .replace(/\bS\b/g,'DUCK').replace(/\bW\b/g,'JUMP').replace(/\bE\b/g,'KICK').replace(/\bF\b/g,'HEAVY')
  .replace(/\b1(?=\s*[:+/,]|\s+(?:jab|light punch)|\s*,?\s*then)/gi,'JAB')
  .replace(/\b2(?=\s*[:+/,]|\s+heavy punch)/gi,'CROSS')
  .replace(/\b3(?=\s*[:+]|\s+(?:Fireball|Molotov|Meteor))/gi,'S1')
  .replace(/\b4(?=\s*[:+]|\s+(?:Burning|palm|Wonder))/gi,'S2')
}
/** Only for a key legend, never for damage/hit-count prose. */
export function touchKey(text:string){return touchCopy(text).replace(/\bA\b/g,'←').replace(/\bD\b/g,'→').replace(/\b1\b/g,'JAB').replace(/\b2\b/g,'CROSS').replace(/\b3\b/g,'S1').replace(/\b4\b/g,'S2')}
