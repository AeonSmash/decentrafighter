import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
test('headless theater texture and sprite-load matrix records measured limits',async({page})=>{
 test.setTimeout(120000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?stress=1');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 const scenarios=[
  {label:'current-theater',proxies:0,extraAtlases:0,atlasSize:1024,frameRate:12},
  {label:'32-proxy-sprites-12fps',proxies:32,extraAtlases:4,atlasSize:1024,frameRate:12},
  {label:'32-proxy-sprites-24fps',proxies:32,extraAtlases:4,atlasSize:1024,frameRate:24},
  {label:'32-proxies-eight-extra-1024',proxies:32,extraAtlases:8,atlasSize:1024,frameRate:24},
  {label:'32-proxies-eight-extra-2048',proxies:32,extraAtlases:8,atlasSize:2048,frameRate:24},
  {label:'64-proxies-eight-extra-2048',proxies:64,extraAtlases:8,atlasSize:2048,frameRate:24}
 ]
 const results=[]
 for(const scenario of scenarios){
  await page.evaluate(s=>(window as any).blockoutStress.configure(s),scenario)
  await page.waitForFunction(()=>(window as any).blockoutStress.snapshot().samples>=180)
  const result=await page.evaluate(()=>(window as any).blockoutStress.snapshot())
  expect(result.samples).toBeGreaterThanOrEqual(180);expect(result.p95Ms).toBeGreaterThan(0)
  results.push({label:scenario.label,...result})
 }
 await page.evaluate(()=>(window as any).blockoutStress.reset())
 expect(errors).toEqual([])
 mkdirSync('review/graphics-stress-v1',{recursive:true})
 writeFileSync('review/graphics-stress-v1/results.json',JSON.stringify({headless:true,viewport:page.viewportSize(),results,errors,interpretation:'Renderer proxy benchmark only. Not real Decentraland avatars, multiplayer, native client or device certification. Extra synthetic atlases test memory pressure, not improved artwork.'},null,2)+'\n')
})

test('crouching heavy punch plays both directions with hit, guard and miss review',async({page})=>{
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot?.().ready)
 await page.selectOption('#technique','low-hp')
 const records=[];mkdirSync('review/tendai-crouch-punch-v2/browser',{recursive:true})
 for(const facing of ['1','-1'])for(const scenario of ['hit','guard','whiff']){
  await page.selectOption('#facing',facing);await page.selectOption('#scenario',scenario)
  const s=await page.evaluate(()=>(window as any).uppercutSnapshot())
  const hits=s.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)
  if(scenario==='hit')expect(hits).toHaveLength(1)
  if(scenario==='guard'){expect(hits).toHaveLength(0);expect(s.events.some((e:any)=>e.kind==='block')).toBe(true)}
  if(scenario==='whiff')expect(hits).toHaveLength(0)
  const active=s.frames.findIndex((f:any)=>f.clip==='low-hp'&&f.pose===4)
  expect(active).toBeGreaterThan(-1)
  await page.locator('#scrub').fill(String(active))
  await page.screenshot({path:`review/tendai-crouch-punch-v2/browser/${facing}-${scenario}.png`})
  records.push({facing,scenario,events:s.events,activeFrame:active})
 }
 for(const facing of ['1','-1']){
  await page.selectOption('#facing',facing);await page.selectOption('#scenario','hit')
  if(!(await page.evaluate(()=>(window as any).uppercutSnapshot().playing)))await page.locator('#play').click()
  await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
 }
 writeFileSync('review/tendai-crouch-punch-v2/browser/review.json',JSON.stringify(records,null,2)+'\n')
})
