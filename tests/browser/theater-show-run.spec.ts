import {test,expect} from '@playwright/test'
import {buildSync} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/theater-show-v1'
const pilot=buildSync({entryPoints:['tools/player-journey-policy.ts'],bundle:true,write:false,format:'iife',globalName:'JourneyPolicy'}).outputFiles[0].text
test('live partner run broadcasts both underlings, concealed reveal, counter calls and victory',async({page,context})=>{
 test.setTimeout(340000);mkdirSync(dir,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ontherise&room=show-run&visitor=Performer');await expect(page.locator('#start-throne-fight')).toBeEnabled({timeout:60000});await page.locator('#start-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().duel?.phase==='fighting')
 const audience=await context.newPage();audience.on('pageerror',e=>errors.push(e.message));await audience.goto('/blockout.html?room=show-run&visitor=Audience');await audience.waitForFunction(()=>(window as any).blockoutSnapshot?.().show?.frame)
 await audience.locator('[data-view="spectator"]').click();await page.bringToFront();await page.locator('#viewport').focus();await page.addScriptTag({content:pilot})
 await audience.evaluate(()=>{const w=window as any;w.showTrace=[];let last='';const watch=()=>{const s=w.blockoutSnapshot().show,f=s.frame;if(f){const key=f.encounter+':'+f.phase+':'+f.moment;if(key!==last){w.showTrace.push({key,elapsed:f.elapsed,reveal:f.reveal,serial:f.serial,combo:f.combo,sprites:f.sprites.length});last=key}}requestAnimationFrame(watch)};watch()})
 await page.evaluate(()=>{const w=window as any,held=new Set<string>();const loop=()=>{const d=w.blockoutSnapshot().duel;if(!d)return;const keys=w.JourneyPolicy.journeyKeys(d,held) as Set<string>;for(const key of held)if(!keys.has(key)){window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));held.delete(key)}for(const key of keys)if(!held.has(key)){window.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));held.add(key)}if(!['victory','defeat'].includes(d.phase))requestAnimationFrame(loop);else for(const key of held)window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}))};loop()})
 await audience.waitForFunction(()=>['victory','defeat'].includes((window as any).blockoutSnapshot().show.frame?.phase),undefined,{timeout:300000})
 const result=await audience.evaluate(()=>({snapshot:(window as any).blockoutSnapshot(),trace:(window as any).showTrace})),host=await page.evaluate(()=>(window as any).blockoutSnapshot())
 writeFileSync(dir+'/full-run.json',JSON.stringify({result,host,errors,note:'Normal-speed existing keyboard pilot, real combat receipts; not a crowd or novice test.'},null,2));await audience.locator('#viewport').screenshot({path:dir+'/victory.png'})
 expect(host.duel.phase).toBe('victory');expect(result.snapshot.show.frame.phase).toBe('victory');expect(result.snapshot.duel).toBeNull();expect(result.snapshot.show.frame.elapsed).toBeLessThan(300);expect(result.trace.some((x:any)=>x.key.startsWith('2:fighting'))).toBe(true);expect(result.trace.some((x:any)=>x.key.startsWith('3:reveal'))).toBe(true);expect(result.trace.some((x:any)=>x.key.includes(':counter'))).toBe(true);expect(errors).toEqual([])
})
