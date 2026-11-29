import ReactEcs,{UiEntity,Label} from '@dcl/sdk/react-ecs'
import {Color4} from '@dcl/sdk/math'
import {FIGHTER_CARDS,SELECT_FIGHTERS,MUSIC_CHOICES,MUSIC_TRACKS,portraitUvs,portraitFile,selectTimeLabel,selectionPulse,type FightMusic} from '../../src/fighter-select'
import type {PlayableFighter} from '../../src/playable-fighter'
import {starterLesson} from '../../src/player-onboarding'
type Props={keyboard:()=>void;left:number;top:number;width:number;height:number;fighter:PlayableFighter;music:FightMusic;volume:number;playing:boolean;seconds:number;select:(f:PlayableFighter)=>void;selectMusic:(m:FightMusic)=>void;preview:()=>void;changeVolume:(n:number)=>void;start:()=>void;leave:()=>void}
const gold=Color4.fromHexString('#ffe18b'),white=Color4.fromHexString('#f8eddf'),dim=Color4.fromHexString('#b1a1bb')
export function FighterSelectHud(p:Props){
 const s=Math.min(p.width/1064,p.height/794),n=(x:number)=>x*s,card=FIGHTER_CARDS[p.fighter]
 const pulse=selectionPulse(Date.now()),selectedColor=Color4.create(1-.51*pulse,.89+.11*pulse,.54-.24*pulse,1)
 const box=(x:number,y:number,w:number,h:number)=>({positionType:'absolute' as const,position:{left:n(x),top:n(y)},width:n(w),height:n(h)})
 const texture=(name:string)=>({textureMode:'stretch' as const,texture:{src:'assets/art/fighter-select-v1/'+name+'.png',filterMode:'bi-linear' as const}})
 const text=(value:string,x:number,y:number,w:number,h:number,size=18,color=white,align:'middle-left'|'middle-center'='middle-left')=><Label value={value} fontSize={n(size)} color={color} textAlign={align} uiTransform={{...box(x,y,w,h),pointerFilter:'none'}}/>
 const button=(value:string,x:number,y:number,w:number,h:number,fn:()=>void,active=false,size=18)=><UiEntity uiTransform={{...box(x,y,w,h),pointerFilter:'block'}} uiBackground={texture(active?'button-active':'button')} onMouseDown={fn}><Label value={value} fontSize={n(size)} color={active?Color4.fromHexString('#201429'):white} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
 return <UiEntity uiTransform={{positionType:'absolute',position:{left:p.left+(p.width-n(1064))/2,top:p.top+(p.height-n(794))/2},width:n(1064),height:n(794),pointerFilter:'none'}}>
 <UiEntity uiTransform={{...box(32,32,1000,730),pointerFilter:'block'}} uiBackground={texture('theatre')}>
  {text('DECENTRA FIGHTER / THE LAST STAND',28,14,670,28,15,gold)}
  {button('LEAVE THRONE',790,15,180,34,p.leave,false,14)}
  <UiEntity uiTransform={{...box(125,52,750,94),pointerFilter:'none'}} uiBackground={texture('title')}/>
  {text('1P / THRONE CONTROL / 5 MIN TOTAL',32,142,400,25,14,gold)}
  {text('RUN '+selectTimeLabel(p.seconds)+' + 8s ENDING',680,142,290,25,14,gold)}
  {text(card.origin,32,171,350,20,13,gold)}
  <UiEntity uiTransform={{...box(55,196,300,300),pointerFilter:'none'}} uiBackground={{...texture(portraitFile(p.fighter)),uvs:portraitUvs(p.fighter)}}/>
  <UiEntity uiTransform={{...box(51,192,308,308),pointerFilter:'none'}} uiBackground={texture('frame-active')}/>
  {text(card.name,32,508,350,42,32,white)}
  {text('IN THE FIGHT',32,553,350,21,13,gold)}
  {text('A/D: move · W: jump · S: crouch · Away: guard',32,577,350,24,13,white)}
  {text('1/2: punches · E/F: kicks · Shift: grab / escape',32,601,350,24,13,white)}
  {text(starterLesson(p.fighter,true)[2],32,627,350,32,12,gold)}
  {text('01 / SELECT FIGHTER',420,182,340,28,16,gold)}
  {button('KEYBOARD',790,182,180,28,p.keyboard,false,13)}
  {SELECT_FIGHTERS.map((f,i)=><UiEntity uiTransform={{...box(420+i*110,220,102,158),pointerFilter:'block'}} onMouseDown={()=>p.select(f)}>
   <UiEntity uiTransform={{positionType:'absolute',position:{top:n(4),left:n(4)},width:n(94),height:n(94),pointerFilter:'none'}} uiBackground={{...texture(portraitFile(f)),uvs:portraitUvs(f)}}/>
   <UiEntity uiTransform={{positionType:'absolute',position:{top:0,left:0},width:n(102),height:n(102),pointerFilter:'none'}} uiBackground={p.fighter===f?{...texture('frame-white'),color:selectedColor}:texture('frame')}/>
   {p.fighter===f?<UiEntity uiTransform={{positionType:'absolute',position:{top:0,left:0},width:n(102),height:n(102),pointerFilter:'none'}} uiBackground={{...texture('frame-glow'),color:Color4.create(.49,1,.3,pulse*.7)}}/>:null}
   <Label value={FIGHTER_CARDS[f].name} fontSize={n(11)} color={p.fighter===f?gold:white} uiTransform={{positionType:'absolute',position:{top:n(138)},height:n(22),width:'100%',pointerFilter:'none'}}/>
   {p.fighter===f?<Label value='1P' fontSize={n(15)} color={gold} uiTransform={{positionType:'absolute',position:{top:n(6),left:n(6)},width:n(35),height:n(25),pointerFilter:'none'}}/>:null}
  </UiEntity>)}
  {text(card.style,420,391,540,28,16,gold)}
  {text((p.fighter==='empress-trash'||p.fighter==='ontherise'||p.fighter==='chrono-t')?card.moves(true).slice(0,2).join(' / ')+'\n'+card.moves(true).slice(2).join(' / '):card.moves(true).join('   /   '),420,421,540,44,16,white)}
  <UiEntity uiTransform={{...box(408,477,562,175),pointerFilter:'none'}} uiBackground={texture('panel')}/>
  {text('02 / SELECT MUSIC',425,488,250,28,16,gold)}
  {MUSIC_CHOICES.map((m,i)=>button(m==='off'?'OFF':m==='neon-rush'?'ARCADE':'RIGGER',425+i*125,521,115,32,()=>p.selectMusic(m),p.music===m,14))}
  {text(MUSIC_TRACKS[p.music].name,425,559,355,26,17,white)}
  {button(p.playing?'STOP':'PREVIEW',825,559,120,30,p.preview,false,14)}
  {text('MUSIC LEVEL '+Math.round(p.volume*100)+'%',425,605,300,24,14,dim)}
  {button('−',784,601,48,30,()=>p.changeVolume(-.1),false,19)}{button('+',841,601,48,30,()=>p.changeVolume(.1),false,19)}
  {text('W A S D / ARROWS  ·  CHOOSE FIGHTER',32,662,620,27,18,gold)}
  {text('SPACE  ·  CONFIRM & FIGHT',32,689,620,23,16,white)}
  {text('ESC: mouse / music    ·    Click KEYBOARD to use keys again',32,711,620,17,12,dim)}
  {button('READY / FIGHT!',675,666,295,48,p.start,true,25)}
 </UiEntity>
 <UiEntity uiTransform={{...box(0,0,1064,794),pointerFilter:'none'}} uiBackground={texture('ornate-border')}/>
 </UiEntity>
}
