import ReactEcs,{UiEntity,Label} from '@dcl/sdk/react-ecs'
import {Color4} from '@dcl/sdk/math'
import {coachKeyUvs,type FightTip} from '../../src/fight-coach'

export function FightCoachHud({tip,width,tick}:{tip:FightTip;width:number;tick:number}){
 const pulse=(1-Math.cos(tick*Math.PI/30))/2,keySize=Math.min(82,width/(tip.keys.length+1)),scale=width/300
 return <UiEntity uiTransform={{width,flexDirection:'column',alignItems:'center',pointerFilter:'none'}}>
 {tip.count?<UiEntity uiTransform={{width:90*scale,height:90*scale,pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:`assets/art/chain-counter/${Math.min(12,tip.count)}.png`}}}/>:null}
 <UiEntity uiTransform={{width,height:240*scale,padding:16*scale,flexDirection:'column',alignItems:'center',pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:'assets/art/fight-coach-v1/burst.png',filterMode:'bi-linear'}}}>
  <Label value={tip.urgent?'YOUR MOMENT!':'TRY THIS!'} color={Color4.fromHexString('#ffdc72')} fontSize={(23+pulse*3)*scale} uiTransform={{width:'100%',height:32*scale,pointerFilter:'none'}}/>
  <UiEntity uiTransform={{width:'100%',height:86*scale,flexDirection:'row',alignItems:'center',justifyContent:'center',pointerFilter:'none'}}>{tip.keys.map(key=><UiEntity key={key} uiTransform={{width:keySize*(1+pulse*.06),height:keySize*(1+pulse*.06),pointerFilter:'none'}} uiBackground={{textureMode:'stretch',texture:{src:'assets/art/fight-coach-v1/keys.png',filterMode:'bi-linear'},uvs:coachKeyUvs(key)}}/>)}</UiEntity>
  <Label value={tip.title} color={Color4.fromHexString('#fff4c6')} fontSize={20*scale} uiTransform={{width:'100%',height:42*scale,pointerFilter:'none'}}/>
  <Label value={tip.why} fontSize={15*scale} uiTransform={{width:'100%',height:53*scale,pointerFilter:'none'}}/>
 </UiEntity></UiEntity>
}
