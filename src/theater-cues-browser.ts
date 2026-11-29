import {THEATER_CUE_FILE,THEATER_CUES,type TheaterCue} from './theater-cues'
export function theaterBrowserCues(enabled:()=>boolean){
 const audio=new Audio('/'+THEATER_CUE_FILE);audio.preload='auto';const events:TheaterCue[]=[]
 return {events,play(kind:TheaterCue){if(!enabled())return;events.push(kind);if(events.length>20)events.shift();audio.pause();audio.currentTime=0;audio.playbackRate=THEATER_CUES[kind].pitch;audio.volume=THEATER_CUES[kind].volume;void audio.play().catch(()=>{})},update(){if(!enabled())audio.pause()}}
}
