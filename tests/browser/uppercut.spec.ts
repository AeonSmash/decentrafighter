import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('actual uppercut simulation shows kneel, three impacts, landing, both facings, guard and miss',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot().ready)
 await page.getByRole('button',{name:'Enable sound'}).click()
 await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
 const snapshot=()=>page.evaluate(()=>(window as any).uppercutSnapshot())
 const s=await snapshot();expect(s.error).toBe('');expect(s.events.filter((e:any)=>e.kind==='hit').map((e:any)=>e.strike)).toEqual([1,2,3]);expect(s.audio.ready).toBe(true);expect(s.audio.played).toBeGreaterThan(6)
 const contacts=s.frames.filter((f:any,i:number)=>f.hits>(s.frames[i-1]?.hits??0))
 expect(contacts.map((f:any)=>f.receiver.clip)).toEqual(['Hit_Body','Hit_Head','Hit_Launch'])
 expect(contacts.map((f:any)=>f.hitStop)).toEqual([8,10,12])
 writeFileSync('review/impact-standard-v1/simulation.json',JSON.stringify(s,null,2))
 for(const [name,pose] of [['kneel',4],['body',7],['chin',11],['finish',15]] as const){
  const i=s.frames.findIndex((f:any)=>f.clip==='uppercut-hp'&&f.pose===pose)
  await page.locator('#scrub').fill(String(i));await page.screenshot({path:`review/impact-standard-v1/${name}.png`,fullPage:true})
 }
 await page.selectOption('#facing','-1');expect((await snapshot()).events.filter((e:any)=>e.kind==='hit')).toHaveLength(3)
 await page.locator('#effects').uncheck()
 const mirrored=await snapshot(),head=mirrored.frames.findIndex((f:any)=>f.hits===2)
 await page.locator('#scrub').fill(String(head));await page.screenshot({path:'review/impact-standard-v1/left-head-effects-off.png',fullPage:true})
 await page.selectOption('#scenario','guard');expect((await snapshot()).events.filter((e:any)=>e.kind==='hit')).toHaveLength(0)
 expect((await snapshot()).events.some((e:any)=>e.kind==='block')).toBe(true)
 await page.selectOption('#scenario','whiff');expect((await snapshot()).events.some((e:any)=>e.kind==='miss')).toBe(true)
 await page.selectOption('#scenario','hit');await page.selectOption('#strength','lp');expect((await snapshot()).events.filter((e:any)=>e.kind==='hit')).toHaveLength(2)
 expect(errors).toEqual([])
})

test('new player can perform a three-hit uppercut with a single keyboard press',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Practice',exact:true}).click()
 await page.keyboard.down('d');await page.waitForTimeout(100);await page.keyboard.up('d')
 await page.keyboard.down('q');await page.waitForTimeout(1800);await page.keyboard.up('q')
 const s=await page.evaluate(()=>(window as any).fightSnapshot())
 expect(s.events.filter((e:any)=>e.kind==='hit'&&e.move==='uppercut-hp').map((e:any)=>e.strike)).toEqual([1,2,3])
 expect(s.events.filter((e:any)=>e.kind==='action'&&e.move==='uppercut-hp')).toHaveLength(1)
 await page.keyboard.press('r');await page.keyboard.press('e')
 await page.waitForFunction(()=>(window as any).fightSnapshot().events.some((e:any)=>e.kind==='projectile'&&e.move==='fireball-lp'))
 await page.keyboard.press('r');await page.keyboard.press('l')
 await page.waitForFunction(()=>(window as any).fightSnapshot().events.some((e:any)=>e.kind==='action'&&e.move==='palm-hp'))
})

test('throne exposes one-press specials, with no accidental restart or exit',async({page})=>{
 await page.goto('/blockout.html');await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await expect(page.getByRole('button',{name:'Uppercut · Q',exact:true})).toBeVisible()
 await page.keyboard.press('q')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.move==='uppercut-hp'))
 await page.waitForTimeout(1800)
 await page.getByRole('button',{name:'Fireball · E',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='projectile'&&e.move==='fireball-lp'))
 await page.screenshot({path:'review/impact-standard-v1/throne-controls.png',fullPage:true})
})
