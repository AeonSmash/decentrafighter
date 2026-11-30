import type {PlayableFighter} from './playable-fighter'
export const SELECT_ART='art/fighter-select-v1/'
export const SELECT_FIGHTERS:readonly PlayableFighter[]=['tendai','ember-dwarf','ontherise','chrono-t','empress-trash']
export const FIGHTER_CARDS={
 'empress-trash':{name:'EMPRESS TRASH',origin:'GAME OVER 2026',style:'BLACK HEART / RACCOON COURT',tag:'Crown stays on.',detail:'Rush with Rainbow Riot, dodge and counter with Glitch Queen, or chain twelve Black Heart hits. Raccoons and a dumpster finish her royal court.',moves:(native:boolean)=>['SPACE  Black Heart Breakdown','S + SPACE  Raccoon Royalty','FORWARD / BACK + 3  Riot / Glitch','SHIFT  Royal Disposal']},
 'chrono-t':{name:'CHRONO T',origin:'WONDER WALL',style:'TAEKWONDO / TIME & SPACE',tag:'Your time is up.',detail:'Precision kicks, a rear warp strike, a brief time freeze and a growing meteor. The Wonder Wall crew joins the fight.',moves:(native:boolean)=>['SPACE  Chrono Cascade','DOWN + SPACE  Meteor','FORWARD + 3  Warp','BACK + 3  Time Stop']},
 ontherise:{name:'ONTHERISE',origin:'WITH GANANA · GAME OVER 2026',style:'PARTNER / PRECISION FIGHTER',tag:'Let’s dance. Double trouble.',detail:'Fast punches, snapping kicks and coordinated partner attacks. Ganana assists, then returns back-to-back.',moves:(native:boolean)=>['SPACE  Twin Tempest','S + SPACE  Double Trouble','BACK + 3  Hypnosis','FORWARD + 3  Prism Rush']},
 tendai:{name:'TENDAI',origin:'RUWA',style:'FLAME / MARTIAL ARTS',tag:'Precision. Pressure. Fire.',detail:'Launch with a rising uppercut, chase the airborne cue, then finish with a crushing descent.',moves:(native:boolean)=>['S + SPACE  Uppercut','3  Fireball','4  Burning palm']},
 'ember-dwarf':{name:'EMBER DWARF',origin:'FORTS & FRENEMIES',style:'SMOKE / HEAVY BRAWLER',tag:'Short fuse. Heavy hands.',detail:'Daze at close range, arc a Molotov across the stage, or plant a bottle, jump-kick and flip back to safety.',moves:(native:boolean)=>['SPACE  Chain','Forward + 3  Ram','Back + 3  Fire breath']}
} as const
export type FightMusic='neon-rush'|'rigger-strings'|'off'
export const MUSIC_CHOICES:readonly FightMusic[]=['neon-rush','rigger-strings','off']
/** Presentation-only randomness; never consume the deterministic combat RNG. */
export function randomFightMusic(random:()=>number=Math.random):Exclude<FightMusic,'off'>{
 return random()<.5?'neon-rush':'rigger-strings'
}
export const MUSIC_TRACKS={
 'neon-rush':{name:'NEON QUARTER RUSH',style:'90s arcade · drums / bass / synth',file:'neon-rush.ogg'},
 'rigger-strings':{name:'STRINGS OF THE RIGGER',style:'Theatre duel · strings / breakbeat',file:'rigger-strings.ogg'},
 off:{name:'MUSIC OFF',style:'Keep the impacts and voices',file:''}
} as const
export function musicGain(volume:number,phase:string,muted=false){
 if(muted||phase==='away'||phase==='paused')return 0
 return Math.max(0,Math.min(1,volume))*(phase==='countdown'||phase==='reveal'||phase==='finisher'?.20:phase==='fighting'?.65:phase==='victory'||phase==='defeat'?.45:.8)
}
export function advanceMusicGain(current:number,target:number,dt:number){const blend=Number.isFinite(dt)?Math.max(0,Math.min(1,dt*10)):0;return Math.max(0,Math.min(1,current+(target-current)*blend))}
export function selectTimeLabel(seconds:number){const n=Math.max(0,292-Math.floor(seconds));return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`}
/** Same atlas halves and UI design in browser and SDK. */
export const portraitFile=(fighter:PlayableFighter)=>fighter==='empress-trash'?'empress-trash':fighter==='chrono-t'?'chrono-t':fighter==='ontherise'?'ontherise':'portraits'
export function portraitUvs(fighter:PlayableFighter){const l=fighter!=='ember-dwarf'?0:.5,r=fighter==='empress-trash'||fighter==='ontherise'||fighter==='chrono-t'?1:l+.5;return [l,0,l,1,r,1,r,0]}
/** Gold -> bloom green in 200 ms, then back in 200 ms. */
export function selectionPulse(ms:number){return (1-Math.cos(ms*Math.PI/200))/2}
export type SelectionDirection='left'|'right'|'up'|'down'
export const SELECT_COLUMNS=5
/** Only playable cards enter navigation. A single row also supports W/S;
 * additional rows move vertically in the same column, including a short row. */
export function nextRosterItem<T>(current:T,direction:SelectionDirection,items:readonly T[],columns=SELECT_COLUMNS):T{
 if(items.length<2)return current
 const i=Math.max(0,items.indexOf(current)),cols=Math.max(1,columns),rows=Math.ceil(items.length/cols)
 const step=direction==='left'||direction==='up'?-1:1
 if(direction==='left'||direction==='right'||rows===1)return items[(i+step+items.length)%items.length]
 const row=(Math.floor(i/cols)+step+rows)%rows,col=i%cols
 return items[Math.min(row*cols+col,items.length-1)]
}
