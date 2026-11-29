import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
const out='review/tendai-unified-v1/browser';mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1400,height:1050}}),errors=[]
page.on('pageerror',e=>errors.push(e.message));const results=[]
async function snap(name,index){await page.locator('#scrub').fill(String(index));await page.waitForTimeout(60);await page.locator('#review').screenshot({path:`${out}/${name}.png`})}
await page.goto('http://127.0.0.1:8041/throws.html?unified=1');await page.waitForFunction(()=>window.throwSnapshot().ready)
for(const mode of ['throw','grapple'])for(const role of ['hero','enemy'])for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette']){
 await page.selectOption('#mode',mode);await page.selectOption('#role',role);await page.selectOption('#enemy',enemy);await page.waitForFunction(()=>window.throwSnapshot().ready)
 const s=await page.evaluate(()=>window.throwSnapshot());const label=`${mode}-${role}-${enemy}`;results.push({label,error:s.error,events:s.events,frames:s.frames})
 for(const at of mode==='grapple'?[24,76,128]:[18,34,50]){const i=s.frames.findIndex(f=>f.grab?.frame>=at);if(i>=0)await snap(`${label}-${at}`,i)}
 console.log(label,s.events.filter(e=>['hit','slam'].includes(e.kind)).length)
}
await page.goto('http://127.0.0.1:8041/descent.html?unified=1');await page.waitForFunction(()=>window.descentSnapshot().ready)
for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette']){
 await page.selectOption('#enemy',enemy);await page.waitForFunction(()=>window.descentSnapshot().ready)
 const s=await page.evaluate(()=>window.descentSnapshot());results.push({label:`descent-${enemy}`,error:s.error,events:s.events,frames:s.frames})
 for(const at of [12,28,44,68]){const i=s.frames.findIndex(f=>f.pair?.frame>=at);if(i>=0)await snap(`descent-${enemy}-${at}`,i)}
 console.log('descent',enemy,s.events.filter(e=>e.descent&&e.kind==='hit').length)
}
writeFileSync(`${out}/snapshots.json`,JSON.stringify({errors,results},null,2));await browser.close()
if(errors.length)throw Error(errors.join('\n'))
