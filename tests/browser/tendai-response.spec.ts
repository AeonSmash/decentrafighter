import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/tendai-response-v1/browser'

test('short keyboard and pointer chords preserve press-time stance and reset cleanly',async({page})=>{
 await page.goto('/tendai-flow.html')
 const result=await page.evaluate(async()=>{
  const path='/vendor/ruwa/src/pilot/input.ts',{PilotControls}=await import(path)
  const target=document.createElement('div');target.tabIndex=0;document.body.append(target);target.focus()
  const c=new PilotControls(target,()=>{},()=>{}),key=(type:string,code:string)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}))
  key('keydown','KeyS');c.read();key('keydown','KeyJ');key('keyup','KeyS');key('keyup','KeyJ');const low=c.read(),empty=c.read()
  key('keydown','KeyJ');key('keydown','KeyS');const standing=c.read();c.clear()
  c.setAction('left',true);c.read();c.setAction('uppercut',true);c.setAction('left',false);c.setAction('uppercut',false);const pointer=c.read()
  c.setAction('down',true);c.setAction('lp',true);c.clear();const cleared=c.read();c.destroy();target.remove()
  return {low,empty,standing,pointer,cleared}
 })
 expect(result.low.down).toBe(false);expect(result.low.lp).toBe(true);expect(result.low.intents.lp.down).toBe(true)
 expect(result.empty.lp).toBe(false);expect(result.empty.intents).toBeUndefined()
 expect(result.standing.down).toBe(true);expect(result.standing.intents.lp.down).toBe(false)
 expect(result.pointer.x).toBe(0);expect(result.pointer.intents.uppercut.x).toBe(-1)
 expect(result.cleared.intents).toBeUndefined();expect(result.cleared.lp).toBe(false)
 mkdirSync(dir,{recursive:true});writeFileSync(dir+'/input.json',JSON.stringify(result,null,2)+'\n')
})

test('crouch attacks transition and return in both facings at normal speed',async({page})=>{
 test.setTimeout(120000);mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/tendai-flow.html');await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().ready)
 for(const move of ['low-lp','low-hp','low-lk','low-hk']){
  await page.selectOption('#move',move)
  await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().loops>=2)
  const s=await page.evaluate(()=>(window as any).tendaiFlowSnapshot());expect(s.error).toBe('');expect(s.move).toBe(move)
  for(const [phase,offset] of [['contact',0],['recover',16],['guard',32]] as const){
   await page.locator('#scrub').fill(String(s.contactTick+offset))
   await page.waitForFunction(at=>Math.floor((window as any).tendaiFlowSnapshot().tick)===at,s.contactTick+offset)
   await page.locator('#flow').screenshot({path:`${dir}/${move}-${phase}.png`})
  }
 }
 expect(errors).toEqual([])
})

test('all corrected poses and downed/get-up seam play normally in both facings',async({page})=>{
 test.setTimeout(120000)
 await page.goto('/tendai-unified.html');await page.waitForFunction(()=>(window as any).tendaiUnifiedSnapshot().ready)
 for(const facing of ['1','-1']){
  await page.selectOption('#facing',facing)
  for(const name of ['crouch','low-guard','block-low','downed','floor-impact','getup']){
   await page.selectOption('#clip',name)
   if(await page.getByRole('button',{name:'Play',exact:true}).count())await page.getByRole('button',{name:'Play',exact:true}).click()
   await page.waitForFunction(()=>(window as any).tendaiUnifiedSnapshot().loops>=2)
   const s=await page.evaluate(()=>(window as any).tendaiUnifiedSnapshot());expect(s.error).toBe('')
  }
 }
})

test('actual block, knockdown/get-up and landing playback settle in both facings',async({page})=>{
 test.setTimeout(90000);mkdirSync(dir,{recursive:true})
 await page.goto('/tendai-flow.html');await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().ready)
 for(const move of ['low-block','knockdown-cycle','landing-cycle']){
  await page.selectOption('#move',move);await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().loops>=2)
  const s=await page.evaluate(()=>(window as any).tendaiFlowSnapshot());expect(s.error).toBe('');expect(s.move).toBe(move)
  for(const at of [36,45,54,63,72,90,110]){
   await page.locator('#scrub').fill(String(at));await page.waitForFunction(at=>Math.floor((window as any).tendaiFlowSnapshot().tick)===at,at)
   await page.locator('#flow').screenshot({path:`${dir}/${move}-${at}.png`})
  }
 }
})
