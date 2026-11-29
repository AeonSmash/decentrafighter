import {test,expect,type Page} from '@playwright/test'
import {writeFileSync} from 'node:fs'
const out='review/empress-movement-v1'
const state=(page:Page)=>page.evaluate(()=>(window as any).empressReview())
async function open(page:Page){await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)}
async function capture(page:Page,name:string,alreadyPaused=false){if(!alreadyPaused)await page.evaluate(()=>document.getElementById('pause')!.click());await page.locator('#stage').screenshot({path:`${out}/${name}.png`});await page.locator('#pause').click()}

test('movement, real airborne contacts and landing at normal speed in both directions',async({page})=>{
 const errors:string[]=[],records:any[]=[];page.on('pageerror',e=>errors.push(e.message));await open(page)
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  const forward=dir==='right'?'d':'a',back=dir==='right'?'a':'d'
  await page.locator('#stage').focus();const start=(await state(page)).hero.x
  await page.keyboard.down(back);await page.waitForFunction(()=> (window as any).empressReview().movementPose?.clip==='walk');await capture(page,`retreat-${dir}`);await page.keyboard.up(back)
  const retreat=(await state(page)).hero.x;expect((retreat-start)*(dir==='right'?1:-1)).toBeLessThan(0)
  await page.locator('#stage').focus();await page.keyboard.down(forward);await page.waitForFunction(()=> (window as any).empressReview().movementPose?.clip==='walk');await page.keyboard.up(forward)
  await page.waitForTimeout(80);const stopped=(await state(page)).hero.x;await page.waitForTimeout(100);expect((await state(page)).hero.x).toBe(stopped)
  for(const [move,key,vy] of [['air-lp','1',-180],['air-hp','2',-60],['air-lk','e',1000],['air-hk','f',1000]] as const){
   await page.locator('#reset').click();await page.keyboard.press('w')
   await page.waitForFunction(v=>{const r=(window as any).empressReview();return r.hero.y>0&&r.hero.vy<v},vy,{polling:'raf'})
   await page.keyboard.press(key)
   await page.waitForFunction(m=>{const r=(window as any).empressReview();return r.hitStop>0&&r.events.some((e:any)=>e.kind==='hit'&&e.actor===0&&e.move===m)},move,{polling:'raf',timeout:4000})
   const hit=await state(page);expect(hit.movementPose.pose).toBe(4);expect(hit.enemyPose.clip).toMatch(/^Hit_/);expect(hit.enemy.impact.age).toBe(0)
   await capture(page,`contact-${move}-${dir}`)
   await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.hero.y===0&&r.hero.landing>0},undefined,{polling:'raf'})
   await capture(page,`landing-${move}-${dir}`)
   await page.waitForFunction(()=>{const r=(window as any).empressReview();return !r.hero.attack&&!r.hero.landing})
   const end=await state(page);expect(end.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)).toHaveLength(1);expect(end.audio.error).toBe('');records.push({dir,move,hit,landed:end.hero})
  }
 }
 expect(errors).toEqual([]);writeFileSync(`${out}/browser-movement.json`,JSON.stringify({errors,records},null,2))
})

test('high and low guard, hurt, knockdown and get-up use real opponent attacks',async({page})=>{
 const records:any[]=[];await open(page);await page.locator('#practice').selectOption('defense')
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  const back=dir==='right'?'a':'d'
  for(const [id,low,block] of [['incomingHigh',false,true],['incomingLow',true,true],['incomingBody',false,false],['incomingLow',false,false]] as const){
   await page.locator('#reset').click();if(block)await page.keyboard.down(back);if(low)await page.keyboard.down('s')
   const contact=page.waitForFunction(()=>{const r=(window as any).empressReview();if(r.hitStop>0&&r.events.some((e:any)=>(e.kind==='hit'||e.kind==='block')&&e.actor===r.enemy.id)){const snapshot=JSON.stringify(r);document.getElementById('pause')!.click();return snapshot}return false},undefined,{polling:'raf',timeout:4000})
   await page.locator('#'+id).click()
   const hit=JSON.parse(await (await contact).jsonValue() as string);expect(hit.events.find((e:any)=>e.kind==='hit'||e.kind==='block').kind).toBe(block?'block':'hit')
   expect(hit.movementPose.clip).toBe(block?(low?'crouch-guard':'guard'):id==='incomingLow'?'knockdown':'hurt-body')
   expect(hit.enemyPose.clip).toBe(id==='incomingHigh'?'Jab':id==='incomingBody'?'Lunge':'Sweep')
   await capture(page,`${id}-${block?'block':'hit'}-${dir}`,true);await page.keyboard.up(back);await page.keyboard.up('s')
   if(id==='incomingLow'&&!block){
    await page.waitForFunction(()=> (window as any).empressReview().movementPose?.clip==='getup',undefined,{polling:'raf'})
    await capture(page,`getup-${dir}`)
   }
   await page.waitForFunction(()=>{const r=(window as any).empressReview();return !r.hero.reaction&&!r.hero.blockStun&&!r.enemy.attack})
   records.push({dir,id,hit,end:await state(page)})
  }
 }
 await page.locator('#reset').click();await page.keyboard.down('w');await page.waitForTimeout(1300);await page.keyboard.up('w')
 expect((await state(page)).events.filter((e:any)=>e.kind==='jump'&&e.actor===0)).toHaveLength(1)
 await page.keyboard.down('d');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));const before=await state(page);await page.waitForTimeout(150);expect((await state(page)).hero.x).toBe(before.hero.x);expect((await state(page)).paused).toBe(true)
 await page.keyboard.up('d');await page.locator('#pause').click();await page.waitForTimeout(100);expect((await state(page)).hero.vx).toBe(0)
 writeFileSync(`${out}/browser-defense.json`,JSON.stringify(records,null,2))
})
