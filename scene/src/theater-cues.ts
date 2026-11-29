import {engine,Transform,AudioSource} from '@dcl/sdk/ecs'
import {THEATER_CUE_FILE,THEATER_CUES,type TheaterCue} from '../../src/theater-cues'
export function theaterNativeCues(enabled:()=>boolean){
 const entity=engine.addEntity();Transform.create(entity)
 return {play(kind:TheaterCue){if(!enabled())return;AudioSource.createOrReplace(entity,{audioClipUrl:'assets/'+THEATER_CUE_FILE,playing:true,loop:false,global:true,...THEATER_CUES[kind]})},update(){if(!enabled()&&AudioSource.getOrNull(entity)?.playing)AudioSource.stopSound(entity,true)}}
}
