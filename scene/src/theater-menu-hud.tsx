import ReactEcs,{UiEntity,Label} from '@dcl/sdk/react-ecs'
import {Color4} from '@dcl/sdk/math'
import {ARRIVAL_STEPS,ARRIVAL_BUDGET} from '../../src/player-onboarding'
import {showCaption} from '../../src/theater-show'
import type {Viewpoint} from '../../src/blockout'
import type {HudState,HudActions} from './blockout-hud'
import {hudTexture} from './arcade-hud'

/** Arrival stays clear of the stage. The bottom dock opens upward on demand. */
export function createTheaterMenuHud(){
 let open=false,page:'main'|'views'|'help'='main'
 const collapse=()=>{open=false;page='main'}
 return (s:HudState,a:HudActions,w:number,h:number,scale:number,bottom:number)=>{
  if(s.seated||s.duel||s.rideBusy){collapse();return null}
  const panelW=Math.min(480*scale,w-32),dockW=Math.min(360*scale,w-32),bh=Math.max(44,44*scale),gap=6*scale
  const left=(w-panelW)/2,dockY=h-bottom-bh,panelH=page==='views'?bh*5+60*scale:page==='help'?bh+190*scale:bh*3+160*scale
  const show=s.show,go=(fn:()=>void)=>()=>{collapse();fn()}
  const text=(value:string,height:number,size=17)=><Label value={value} fontSize={Math.max(14,size*scale)} color={Color4.fromHexString('#fff8e9')} uiTransform={{width:'100%',height,pointerFilter:'none',flexShrink:0}}/>
  const button=(value:string,fn:()=>void,width:number|`${number}%`,active=false)=><UiEntity uiTransform={{width,height:bh,pointerFilter:'block',flexShrink:0}} uiBackground={hudTexture(active?'button-active':'button')} onMouseDown={fn}><Label value={value} fontSize={Math.max(14,17*scale)} color={Color4.fromHexString(active?'#171320':'#fff8e9')} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
  const row=(children:any)=><UiEntity uiTransform={{width:'100%',height:bh+gap,flexDirection:'row',justifyContent:'space-between',pointerFilter:'none'}}>{children}</UiEntity>
  const visit=(label:string,v:Viewpoint)=>button(label,go(()=>a.visit(v)),'32%')
  return <UiEntity uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}>
   <UiEntity uiTransform={{positionType:'absolute',position:{left:(w-dockW)/2,top:dockY},width:dockW,height:bh,flexDirection:'row',justifyContent:'space-between',pointerFilter:'none'}}>
    {button(show?.queued?`CANCEL QUEUE #${show.queued}`:show?.mine?'TAKE SEAT':'PLAY / QUEUE',go(show?.queued?a.cancelShow:show?a.joinShow:a.enter),'57%',true)}
    {button(open?'HIDE ▼':s.travelError||s.theaterLoad?.canRetry?'THEATER ! ▲':'THEATER ▲',()=>{if(open)collapse();else open=true},'41%')}
   </UiEntity>
   {open?<UiEntity uiTransform={{positionType:'absolute',position:{left,top:dockY-gap-panelH},width:panelW,height:panelH,padding:10*scale,flexDirection:'column',pointerFilter:'block'}} uiBackground={hudTexture('panel')}>
    {row([button(page==='views'?'← BACK':'VIEWS',()=>{page=page==='views'?'main':'views'},'32%'),button(page==='help'?'← BACK':'HELP',()=>{page=page==='help'?'main':'help'},'32%'),button(s.cheerCooldown?`CHEER ${s.cheerCooldown}s`:'CHEER!',a.cheerShow,'32%')])}
    {page==='help'?<UiEntity uiTransform={{width:'100%',flexDirection:'column'}}>{text('DECENTRA FIGHTER · THE LAST STAND',30*scale,19)}{text(ARRIVAL_STEPS,54*scale)}{text(ARRIVAL_BUDGET,66*scale,16)}</UiEntity>:page==='views'?<UiEntity uiTransform={{width:'100%',flexDirection:'column'}}>
     {row([visit('THRONE','throne'),visit('STAGE','backstage'),visit('GALLERY','upper')])}
     {row([visit('WEST VIEW','west'),visit('EAST VIEW','east'),visit('FLY GALLERY','loft')])}
     {row([visit('FIGHTERS','fighters'),visit('ENTRANCE','entrance'),visit('GONDOLA','transit')])}
     {row([button('MASKMAKER',go(()=>a.visitDiscovery('masks')),'32%'),button('LITTLE RIGGER',go(()=>a.visitDiscovery('rig')),'32%'),s.rideNearby?button('RIDE',go(a.boardRide),'32%'):button(s.muted?'SOUND OFF':'SOUND ON',a.toggleSound,'32%')])}
    </UiEntity>:<UiEntity uiTransform={{width:'100%',flexDirection:'column'}}>
     {text(show?showCaption(show):'FIVE FIGHTERS · ONE THRONE',52*scale,19)}
     {text(s.travelError||s.discoveryDetail||(show?.queued?`YOUR PLACE: ${show.queued}`:`UP NEXT: ${show?.queue.slice(0,2).join(' → ')||'Queue open'}`),48*scale,16)}
     {row([button(s.muted?'SOUND OFF':'SOUND ON',a.toggleSound,'49%'),button(s.lights?'LIGHTS ON':'LIGHTS OFF',a.toggleLights,'49%')])}
     {s.theaterLoad?.canRetry?button('RETRY THEATER',a.retryTheater,'100%'):s.discoveryAction?button(s.discoveryAction,go(a.inspectDiscovery),'100%'):text(`AUDIENCE ENERGY ${show?.cheers??0}% · ${show?.audience??1} here`,bh,15)}
    </UiEntity>}
   </UiEntity>:null}
  </UiEntity>
 }
}
