import {test,expect} from '@playwright/test'

test('punches and kicks remain available after using rehearsal buttons',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/ember-dwarf.html')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot?.().ready)
 for(const [key,clip] of [['1','jab'],['2','hook'],['e','light-kick'],['f','heavy-kick']]){
  await page.getByRole('button',{name:'Idle',exact:true}).click()
  await expect(page.locator('#stage')).toBeFocused()
  await page.keyboard.press(key)
  await page.waitForFunction(expected=>{
   const s=(window as any).dwarfSnapshot();return s.selected===expected&&s.lastEvent?.clip===expected
  },clip)
 }
 // Tab navigation intentionally leaves focus on controls. Letter/number
 // attack keys still work there; Enter/Space retain normal button activation.
 await page.getByRole('button',{name:'Idle',exact:true}).click()
 await page.keyboard.press('Tab')
 await expect(page.getByRole('button',{name:'Idle',exact:true})).toBeFocused()
 await page.keyboard.press('f')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().lastEvent?.clip==='heavy-kick')
 await page.keyboard.press('Enter')
 await expect(page.locator('#status')).toContainText('IDLE')
 expect(errors).toEqual([])
})
