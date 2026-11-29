import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
test('grapple pairs play at normal speed with three contacts and two escape windows',async({page})=>{
 test.setTimeout(180000)
 const dir=process.env.GRAPPLE_REVIEW_DIR||'review/grapple-polish-v2';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/throws.html');await page.selectOption('#mode','grapple')
 await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
 await page.evaluate(()=>{
  const stream=(document.querySelector('canvas') as HTMLCanvasElement).captureStream(60),chunks:Blob[]=[]
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:1800000})
  recorder.ondataavailable=e=>chunks.push(e.data);recorder.start();Object.assign(window,{grappleRecording:{stream,chunks,recorder}})
 })
 const reports=[]
 for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette'])for(const role of ['hero','enemy'])for(const facing of ['1','-1']){
  await page.selectOption('#enemy',enemy);await page.selectOption('#role',role);await page.selectOption('#facing',facing)
  if(await page.getByRole('button',{name:'Play',exact:true}).count())await page.getByRole('button',{name:'Play',exact:true}).click()
  await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=1)
  const snap=await page.evaluate(()=>(window as any).throwSnapshot())
  expect(snap.events.filter((e:any)=>e.kind==='hit')).toHaveLength(3);expect(snap.error).toBe('')
  reports.push({enemy,role,facing,events:snap.events,loops:snap.loops})
  for(const frame of [24,40,76,128]){
   const i=snap.frames.findIndex((f:any)=>f.grab?.frame===frame)
   expect(i).toBeGreaterThan(-1);await page.locator('#scrub').fill(String(i))
   await page.locator('#review-stage').screenshot({path:`${dir}/${enemy}-${role}-${facing}-${frame}.png`})
  }
 }
 await page.selectOption('#scenario','escape-first');await page.getByRole('button',{name:'Play',exact:true}).click()
 await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=1)
 const escaped=await page.evaluate(()=>(window as any).throwSnapshot())
 expect(escaped.events.filter((e:any)=>e.kind==='grapple-break')).toHaveLength(1)
 const recording=await page.evaluate(async()=>{
  const {stream,chunks,recorder}=(window as any).grappleRecording
  await new Promise<void>(resolve=>{recorder.onstop=()=>resolve();recorder.stop()});stream.getTracks().forEach((t:MediaStreamTrack)=>t.stop())
  const bytes=new Uint8Array(await new Blob(chunks,{type:'video/webm'}).arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(text)
 })
 writeFileSync(`${dir}/normal-speed.webm`,Buffer.from(recording,'base64'))
 writeFileSync(`${dir}/browser.json`,JSON.stringify({reports,errors,escape:escaped.events},null,2));expect(errors).toEqual([])
})
