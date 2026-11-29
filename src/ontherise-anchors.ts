import curtain from './art/marionette-sprites.json'
import counter from './art/counterweight-fight.json'
import boss from './art/marionette-fight.json'
import type {CastSpriteFrame} from './cast-sprites'
// Measured mask-eye landmarks in the unchanged 192px receiving drawings.
// Ganana's side-perch feet reach 25px forward and10px below her eye anchor.
const sets=[
 {frames:curtain.characters['curtain-rigger'].animations.Hit_Body.frames,eyes:[[123,99],[119,94],[120,83],[118,76],[116,71],[112,70]]},
 {frames:counter.animations.Hit_Body.frames,eyes:[[96,77],[111,78],[98,68],[104,67],[105,66]]},
 {frames:boss.animations.Hit_Body.frames,eyes:[[118,73],[114,65],[106,54],[111,54],[97,55]]}
]
export function perchAnchor(frame:Pick<CastSpriteFrame,'sheet'|'x'|'y'>,x:number,y:number,dir:1|-1){
 for(const set of sets){const i=set.frames.findIndex(f=>f.sheet===frame.sheet&&f.x===frame.x&&f.y===frame.y);if(i>=0){const eye=set.eyes[i];return {x:x+dir*(eye[0]-96)-dir*25,y:y+168-eye[1]+10}}}
 return {x:x+dir*15,y:y+134}
}
