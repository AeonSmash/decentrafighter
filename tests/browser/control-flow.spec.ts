import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('browser keyboard and pointer re-presses survive tick boundaries without held repeats or alias presses',async({page})=>{
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 const result=await page.evaluate(async()=>{
  const modulePath='/vendor/ruwa/src/pilot/input.ts', {PilotControls}=await import(modulePath)
  const target=document.createElement('div');target.tabIndex=0;document.body.append(target);target.focus()
  const c=new PilotControls(target,()=>{},()=>{}),key=(type:string,code:string,repeat=false)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,repeat}))
  key('keydown','KeyJ');const first=c.read();key('keyup','KeyJ');key('keydown','KeyJ');const again=c.read();const held=c.read()
  key('keydown','KeyJ',true);const repeated=c.read();key('keyup','KeyJ');c.read()
  c.setAction('uppercut',true);c.read();c.setAction('uppercut',false);c.setAction('uppercut',true);const pointer=c.read();const pointerHeld=c.read()
  c.clear();key('keydown','KeyW');c.read();key('keydown','ArrowUp');const alias=c.read();c.clear();const cleared=c.read()
  c.destroy();target.remove();return {first,again,held,repeated,pointer,pointerHeld,alias,cleared}
 })
 expect(result.first.lp).toBe(true);expect(result.again.presses).toEqual(['lp']);expect(result.held.presses).toBeUndefined();expect(result.repeated.presses).toBeUndefined()
 expect(result.pointer.presses).toEqual(['uppercut']);expect(result.pointerHeld.presses).toBeUndefined();expect(result.alias.presses).toBeUndefined();expect(result.cleared.jump).toBe(false)
 const dir='review/tendai-control-flow-v1';mkdirSync(dir,{recursive:true});writeFileSync(dir+'/browser-input.json',JSON.stringify(result,null,2)+'\n')
})
