import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/theater-show-v1'
test('two visitors share one fighter, queue, cheers, late-join state and departure recovery',async({context,page})=>{
 test.setTimeout(100000);mkdirSync(dir,{recursive:true});const errors:string[]=[]
 const watch=(p:typeof page)=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})};watch(page)
 const snapshot=(p=page)=>p.evaluate(()=>(window as any).blockoutSnapshot())
 await page.goto('/blockout.html?room=show-test&visitor=Alpha');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.ready&&(window as any).blockoutSnapshot?.().theaterReady)
 await page.locator('.menu-exit').click();await page.waitForTimeout(1500)
 const attract=await snapshot();expect(attract.show.owner).toBe('');expect(attract.show.spriteCount).toBeGreaterThan(0)
 await page.locator('#viewport').screenshot({path:dir+'/attract.png'})
 await page.locator('#show-join').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.mine)
 await page.locator('.menu-exit').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.owner==='');expect((await snapshot()).duel).toBeNull()
 await page.locator('#open-fighter-select').click();await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().duel?.phase==='fighting')
 const spectator=await context.newPage();watch(spectator);await spectator.goto('/blockout.html?room=show-test&visitor=Beta')
 await spectator.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.frame?.phase==='fighting',null,{timeout:15000})
 // The first network frame can arrive before both atlases finish decoding.
 // Unready sprites intentionally stay hidden; require both to appear within
 // the load budget rather than treating receipt as render readiness.
 await spectator.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.spriteCount>=2,null,{timeout:15000})
 const live=await snapshot(spectator),host=await snapshot();expect(live.duel).toBeNull();expect(live.show.name).toBe('Alpha');expect(live.show.frame.fighter).toBe(host.duel.fighter);expect(live.show.spriteCount).toBeGreaterThanOrEqual(2)
 expect(live.show.frame.sprites.every((s:any)=>s.path===''||s.path.startsWith('art/'))).toBe(true);expect(live.show.bytes).toBeLessThan(24000)
 await spectator.locator('[data-view="west"]').click();await spectator.locator('#show-join').click()
 await spectator.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.queued===1)
 await spectator.locator('#show-cheer').click();await expect(spectator.locator('#show-cheer')).toBeDisabled();await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.cheers===20)
 await spectator.locator('#viewport').screenshot({path:dir+'/spectator.png'})
 const queued=await snapshot(spectator)
 await page.close();await spectator.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.mine,null,{timeout:20000})
 const promoted=await snapshot(spectator);expect(promoted.duel).toBeNull();expect(promoted.view).toBe('west')
 await spectator.locator('#show-join').click();await expect(spectator.locator('.menu-exit')).toBeVisible();await spectator.locator('#start-throne-fight').click();await spectator.waitForFunction(()=>(window as any).blockoutSnapshot?.().duel?.phase==='countdown')
 expect((await snapshot(spectator)).duel.onboardingSeconds).toBeLessThan(3);expect(errors).toEqual([]);writeFileSync(dir+'/browser.json',JSON.stringify({attract,host,live,queued,promoted,errors},null,2))
})
test('all five current fighter banks transmit valid poses without fallback artwork',async({page,context})=>{
 test.setTimeout(180000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 const observer=await context.newPage();observer.on('pageerror',e=>errors.push(e.message));observer.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t','empress-trash']){
  // Separate rooms test each art bank without inheriting the previous lease's
  // ownership/departure handshake. Queue transitions have their own test above.
  const room='roster-'+fighter
  await page.goto(`/blockout.html?fighter=${fighter}&room=${room}&visitor=Performer`);await expect(page.locator('#start-throne-fight')).toBeEnabled();await page.locator('#start-throne-fight').click()
  await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().duel?.phase==='fighting')
  await observer.goto(`/blockout.html?room=${room}&visitor=Observer`);await observer.waitForFunction(f=>(window as any).blockoutSnapshot?.().show?.frame?.fighter===f,fighter)
  await page.bringToFront()
  const state=await page.evaluate(()=>(window as any).blockoutSnapshot());writeFileSync(`review/empress-chain-v1/spectator-${fighter}.json`,JSON.stringify(state.show,null,2));expect(state.show.wireValid).toBe(true)
  await page.keyboard.press('Digit2');await page.waitForTimeout(200)
  const received=await observer.evaluate(()=>(window as any).blockoutSnapshot().show);expect(received.frame.sprites.length).toBeGreaterThanOrEqual(fighter==='ontherise'?3:2)
  if(fighter==='empress-trash')expect(received.frame.sprites.some((s:any)=>s.path.startsWith('art/roster-detail-v1/empress-'))).toBe(true)
  await page.locator('#leave-throne-fight').click();await observer.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.owner==='')
 }
 expect(errors).toEqual([])
})
