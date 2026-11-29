import ReactEcs,{UiEntity,Label} from '@dcl/sdk/react-ecs'
import {Color4} from '@dcl/sdk/math'
import {showCaption,type ShowStatus} from '../../src/theater-show'
import {SHOW_ATLAS,showUv} from '../../src/theater-show-art'
import {hudTexture} from './arcade-hud'

export function TheaterShowHud(p:{status?:ShowStatus;cooldown:number;join:()=>void;cancel:()=>void;cheer:()=>void}){
 const s=p.status;if(!s)return <UiEntity/>
 const [l,b,r,t]=showUv(s.frame?.phase==='victory'?3:s.owner?1:0)
 const button=(text:string,fn:()=>void)=><UiEntity uiTransform={{width:'32%',height:36,pointerFilter:'block'}} uiBackground={hudTexture('button')} onMouseDown={fn}><Label value={text} fontSize={15} uiTransform={{width:'100%',height:'100%',pointerFilter:'none'}}/></UiEntity>
 return <UiEntity uiTransform={{positionType:'absolute',position:{right:20,bottom:24},width:350,padding:10,flexDirection:'column'}} uiBackground={hudTexture('panel')}>
  <UiEntity uiTransform={{width:330,height:82,pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:'assets/'+SHOW_ATLAS,filterMode:'bi-linear'},uvs:[l,b,l,t,r,t,r,b]}}/>
  <Label value={showCaption(s)} fontSize={17} uiTransform={{height:84,width:'100%'}}/>
  <Label value={(s.queued?`YOUR PLACE: ${s.queued}\n`:'')+`UP NEXT: ${s.queue.slice(0,2).join(' → ')||'Queue open'}`} fontSize={15} uiTransform={{height:50,width:'100%'}}/>
  <UiEntity uiTransform={{width:'100%',height:8}} uiBackground={{color:Color4.fromHexString('#4b3452')}}><UiEntity uiTransform={{width:`${s.cheers}%`,height:8}} uiBackground={{color:Color4.fromHexString('#f4ca68')}}/></UiEntity>
  <Label value={s.cheers>=100?"THE HOUSE IS ROARING!":`AUDIENCE ENERGY · ${s.audience} here · cosmetic only`} fontSize={13} uiTransform={{height:25,width:'100%'}}/>
  <UiEntity uiTransform={{width:'100%',flexDirection:'row',justifyContent:'space-between'}}>{button(s.mine?'TAKE SEAT':'JOIN QUEUE',p.join)}{button('CANCEL',p.cancel)}{button(p.cooldown?`CHEER ${p.cooldown}s`:'CHEER!',p.cheer)}</UiEntity>
 </UiEntity>
}
