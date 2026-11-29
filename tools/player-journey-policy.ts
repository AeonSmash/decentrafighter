/** Test-only pilot. Reads current public telegraphs and sends ordinary keys.
 * It is deliberately not a model of a novice: it reacts without human delay. */
export function journeyKeys(d:any,held:ReadonlySet<string>):Set<string>{
 const keys=new Set<string>(),tap=(key:string)=>{if(!held.has(key))keys.add(key)}
 if(!d||d.paused)return keys
 if(d.phase==='finisher'){if(d.finale?.released)tap('Space');return keys}
 if(d.phase!=='fighting')return keys
 const [h,e]=d.actors,g=d.grab,gap=Math.abs(e.x-h.x),toward=e.x>=h.x?'KeyD':'KeyA',away=e.x>=h.x?'KeyA':'KeyD',ai=d.director
 if(d.twinPair){if(d.twinCue?.open)tap('Space');return keys}
 if(d.blackHeartPair){if(d.blackHeartCue?.open)tap('Space');return keys}
 if(g?.target===0){tap('ShiftLeft');return keys}
 if(g?.attacker===0&&g.interactive){
  if(d.fighter==='ember-dwarf'){if(g.interactive.idle>=26)tap('Space')}
  else if(g.interactive.idle>=13)keys.add(d.fighter==='ontherise'?(g.facing===1?'KeyA':'KeyD'):toward)
  return keys
 }
 if(h.attack||h.stun||h.blockStun||h.knockdown||h.landing||e.hp<=0)return keys
 const projectile=d.projectiles.some((p:any)=>p.owner===e.id),dangerous=e.attack&&!e.recovering
 const low=['sweep','floorbreaker','curtain-scythe'].includes(ai.move)||d.projectiles.some((p:any)=>p.owner===e.id&&p.move.startsWith('fault'))
 const incoming=ai.stage==='tell'||dangerous||projectile
 if(d.encounter===3&&d.slamTarget!==null&&incoming){if(Math.abs(h.x-d.slamTarget)<55)keys.add(h.x<180?'KeyD':'KeyA');return keys}
 if(d.fighter==='tendai'){
  if(projectile){keys.add(away);if(low)keys.add('KeyS')}
  else if(d.encounter===1&&ai.stage==='approach'&&gap>=135&&d.answers.space===0)keys.add('Digit3')
  else if(ai.stage==='approach'&&gap>90)keys.add(toward)
  else if(d.encounter===1&&ai.stage==='guard'&&!e.crouching&&d.answers.low===0){if(gap>62)keys.add(toward);else{keys.add('KeyS');keys.add('KeyE')}}
  else if(d.encounter===1&&ai.stage==='tell'&&ai.move==='jab'&&ai.ticks>=12&&gap<=100){keys.add('KeyS');keys.add('Space')}
  else if(ai.stage==='recover'||e.attack&&e.attack.frame>=19&&ai.move==='lunge')keys.add(gap>(d.encounter===3?90:125)?toward:'Digit4')
  else{if(!(d.encounter===3&&gap>125&&ai.move!=='curtain-scythe'))keys.add(away);if(low||d.encounter===1&&e.crouching)keys.add('KeyS')}
 }else if(d.fighter==='chrono-t'){
  const cd=h.chronoCooldowns??{}
  if(d.enemyThrow?.stage==='tell'&&gap<64)tap('Digit1')
  else if(projectile||dangerous){keys.add(away);if(low)keys.add('KeyS')}
  else if(e.knockdown||e.invulnerable){if(gap>65)keys.add(toward)}
  else if(gap<=68&&!e.guarding&&!cd['chrono-chain'])tap('Space')
  else if(gap>84&&!cd['chrono-warp']){keys.add(toward);tap('Space')}
  else if(gap>110&&ai.stage==='recover'&&!cd['chrono-meteor']){keys.add('KeyS');tap('Space')}
  else if(gap>61)keys.add(toward)
  else if(e.guarding){if(!e.crouching)keys.add('KeyS');tap('KeyE')}
  else if(!cd['chrono-stop']&&ai.stage==='tell'){keys.add(away);tap('Space')}
  else tap('Digit2')
 }else if(d.fighter==='empress-trash'){
  if(d.enemyThrow?.stage==='tell'&&gap<60)tap('Digit1')
  else if(projectile||dangerous){keys.add(away);if(low)keys.add('KeyS')}
  else if(e.knockdown||e.invulnerable){if(gap>60)keys.add(toward)}
  else if(gap<=53&&!e.guarding&&!h.blackHeartCooldown)tap('Space')
  else if(gap>=72&&gap<=125&&!h.royaltyCooldown){keys.add('KeyS');tap('Space')}
  else if(e.guarding&&!e.grappleImmunity){if(gap>46)keys.add(toward);else tap('ShiftLeft')}
  else if(gap>52)keys.add(toward)
  else if(e.guarding){if(!e.crouching)keys.add('KeyS');tap('KeyE')}
  else tap('Digit2')
 }else{
  if(incoming){keys.add(away);if(low)keys.add('KeyS')}
  else if(d.fighter==='ember-dwarf'&&!h.molotovCooldown&&gap>=105&&gap<=210)tap('Digit4')
  else if(d.fighter==='ontherise'&&gap<58&&!h.twinCooldown&&!e.guarding)tap('Space')
  else if(gap<58&&e.guarding&&!e.crouching)tap('KeyE')
  else if(gap<(d.fighter==='ember-dwarf'?55:60)&&!e.knockdown&&!e.grappleImmunity)tap('ShiftLeft')
  else if(gap<=(d.fighter==='ember-dwarf'?100:70)&&(!e.guarding||e.stun||e.knockdown))tap('KeyF')
  else keys.add(toward)
 }
 return keys
}
