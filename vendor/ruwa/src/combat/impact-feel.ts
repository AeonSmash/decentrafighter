/** Fighter presentation contract. Ticks are 60 Hz; no damage or action budgets here. */
export function contactFeel(move:string,strike?:number,strikes?:number){
 if(move==='rainbow-riot'||move==='glitch-queen')return {pause:move==='glitch-queen'?14:12,blockPause:6,heavy:true,volume:.94,radius:10,width:12}
 const strong=/(^|-)h[pk]$/.test(move)
 let pause=strong?9:6,heavy=strong,volume=strong?.88:.7
 if(move.startsWith('fireball-')){pause=strong?10:8;heavy=true;volume=strong?.9:.8}
 if(move.startsWith('palm-')){pause=strong?12:10;heavy=true;volume=strong?.96:.86}
 if(move==='dwarf-call'){pause=9;heavy=true;volume=.85}
 if(move==='chrono-warp'){pause=12;heavy=true;volume=.94}
 if(move==='chrono-meteor'){pause=14;heavy=true;volume=.98}
 if(move==='chrono-swarm'){pause=strike===3?12:8;heavy=strike===3;volume=strike===3?.9:.72}
 if(move==='raccoon-royalty'){pause=[9,11,14][(strike??1)-1]??9;heavy=true;volume=strike===3?.94:.78}
 if(move==='prism-rush'){pause=strike===2?15:10;heavy=true;volume=strike===2?.96:.82}
 if(move==='double-trouble'){pause=[10,12,10,14][(strike??1)-1]??10;heavy=true;volume=strike===4?.94:strike===2?.88:.78}
 if(move==='dwarf-launch'){pause=12;heavy=true;volume=.96}
 if(move==='dwarf-aerial'){pause=strike===3?16:strike===6?14:strike&&strike<=2?9:11;heavy=true;volume=strike===3||strike===6?1:.85}
 if(move==='dwarf-ram'){pause=13;heavy=true;volume=.96}
 if(move==='dwarf-breath'){pause=11;heavy=true;volume=.9}
 if(move==='dwarf-molotov'){pause=12;heavy=true;volume=.9}
 // Preserve the owner's accepted two-/three-beat uppercut exactly.
 if(move.startsWith('uppercut-')&&strike&&strikes){
  pause=(strikes===4?[8,9,10,13]:strikes===3?[8,10,12]:[7,10])[strike-1]??pause
  heavy=strike===strikes;volume=strike===1?.68:strike===2?.8:.9
 }
 return {pause,blockPause:strong?5:4,heavy,volume,radius:heavy?10:6,width:heavy?12:8}
}
