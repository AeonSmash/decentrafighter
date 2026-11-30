import measured from './art/tendai-transition-anchors.json'

/** The raw idle sheet shifts sideways within each row. Use the same measured
 * rear-foot rest origin as the live transition selector for arrival previews.
 * Translate the complete pose only; source pixels, scale and timing stay intact. */
export function tendaiIdleOffset(frame:number){
 const rest=measured.feet.guard[4].rear!,sole=measured.feet.idle[frame].rear!
 return {x:rest.x-sole.x,y:sole.y}
}
