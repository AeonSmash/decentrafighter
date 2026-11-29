import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('Chrono original art, all special inputs, reactions and Space chain play in rehearsal',async({page})=>{
 test.setTimeout(180000);const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/chrono-t.html');await page.waitForFunction(()=>(window as any).chronoReview?.().ready)
 for(const facing of ['right','left']){
  if(facing==='left')await page.getByRole('button',{name:'Face left / right'}).click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy)
   for(const [label,move,expected] of [['Jab','lp',1],['Rear cross','hp',1],['Front kick','lk',1],['Turning kick','hk',1],['Crouch jab','low-lp',1],['Crouch cross','low-hp',1],['Low kick','low-lk',1],['Heel sweep','low-hk',1],['Warp Strike','chrono-warp',1],['Time Stop','chrono-stop',1],['Meteor Bomb','chrono-meteor',1],['Wonder Wall','chrono-swarm',3]] as const){
    await page.getByRole('button',{name:label,exact:true}).click()
    await page.waitForFunction(({move,expected})=>(window as any).chronoReview().events.filter((e:any)=>e.kind==='hit'&&e.move===move).length>=expected,{move,expected},{timeout:5000})
    const r=await page.evaluate(()=>(window as any).chronoReview());records.push({facing,enemy,move,events:r.events,sprite:r.sprite,enemySprite:r.enemySprite})
    expect(r.sprite.hero.path).toContain('chrono-t-v1/');expect(r.enemy.hp).toBeLessThanOrEqual(1000)
    if(enemy==='1'&&facing==='right')await page.screenshot({path:`review/chrono-t-v1/contact-${move}.png`})
   }
  }
 }
 await page.getByRole('button',{name:'Chrono Cascade',exact:true}).click()
 for(let i=0;i<11;i++){
  await page.waitForFunction(()=>{const r=(window as any).chronoReview();return r.cue?.open&&!r.hero.previous.uppercut&&!r.pair?.pending})
  await page.keyboard.press('Space',{delay:20})
 }
 await page.waitForFunction(()=>(window as any).chronoReview().events.some((e:any)=>e.strike===12))
 await page.screenshot({path:'review/chrono-t-v1/chain-12.png'})
 await page.waitForFunction(()=>{const r=(window as any).chronoReview();return !r.pair&&!r.hero.attack&&r.hero.y===0})
 const final=await page.evaluate(()=>(window as any).chronoReview());expect(final.hero.facing).toBe(final.enemy.x>=final.hero.x?1:-1)
 expect(errors).toEqual([]);writeFileSync('review/chrono-t-v1/browser.json',JSON.stringify({errors,records,final},null,2))
})
test('Chrono throne loads fourth portrait and accepts all four Space directions',async({page})=>{
 test.setTimeout(70000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=chrono-t');await expect(page.locator('#start-throne-fight')).toBeEnabled();await expect(page.locator('[data-fighter="chrono-t"]')).toBeVisible()
 await page.screenshot({path:'review/chrono-t-v1/selection.png'})
 for(const [key,move] of [['d','chrono-warp'],['a','chrono-stop'],['s','chrono-meteor'],['','chrono-chain']]){
  await page.locator('#start-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting');await page.waitForTimeout(500)
  if(key)await page.keyboard.down(key);await page.keyboard.press('Space',{delay:50});if(key)await page.keyboard.up(key)
  await page.waitForFunction(move=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.move===move),move)
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot().duel);expect(s.heroSprite.path).toContain('chrono-t-v1/')
  await page.screenshot({path:`review/chrono-t-v1/throne-${move}.png`})
 }
 expect(errors).toEqual([]);await expect(page.locator('#fighter-move-guide')).toContainText('Wonder Wall')
})

test('Chrono clinch strike and shoulder throw stay paired through landing',async({page})=>{
 test.setTimeout(50000);await page.goto('/chrono-t.html');await page.waitForFunction(()=>(window as any).chronoReview?.().ready)
 for(const enemy of ['1','2','3']){
  await page.locator('#enemy').selectOption(enemy);await page.getByRole('button',{name:'Grab',exact:true}).click()
  await page.waitForFunction(()=>(window as any).chronoReview().grab?.interactive?.idle>=14)
  await page.keyboard.press('j');await page.waitForFunction(()=>(window as any).chronoReview().events.some((e:any)=>e.kind==='hit'&&e.clinch))
  await page.screenshot({path:`review/chrono-t-v1/grab-${enemy}.png`})
  await page.waitForFunction(()=>{const r=(window as any).chronoReview();return !r.hitStop&&!r.grab?.interactive?.strike&&r.grab?.interactive?.idle>=14})
  await page.keyboard.press('d',{delay:50});await page.waitForFunction(()=>{const r=(window as any).chronoReview();return r.grab&&!r.grab.clinch&&r.grab.frame>=20})
  await page.screenshot({path:`review/chrono-t-v1/throw-${enemy}.png`})
  await page.waitForFunction(()=>(window as any).chronoReview().events.some((e:any)=>e.kind==='slam'))
  await page.screenshot({path:`review/chrono-t-v1/land-${enemy}.png`})
  const r=await page.evaluate(()=>(window as any).chronoReview());expect(r.enemy.grabbedBy).toBeNull();expect(r.hero.hp).toBe(140)
 }
})
