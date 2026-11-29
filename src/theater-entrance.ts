import type {Point} from './blockout'

/** All displays sit behind the promenade rail; the centre remains a six-metre route. */
export const FIGHTER_GALLERY=[
 {id:'tendai',name:'TENDAI',signature:'FLAME / PHOENIX RISE',x:280,surface:'gallery-portraits',u0:0,u1:.5,label:0},
 {id:'ember-dwarf',name:'EMBER DWARF',signature:'SMOKE / POCKET FURNACE',x:268,surface:'gallery-portraits',u0:.5,u1:1,label:1},
 {id:'ontherise',name:'ONTHERISE + GANANA',signature:'PARTNERS / TWIN TEMPEST',x:244,surface:'gallery-rise',u0:0,u1:.5,label:2},
 {id:'chrono-t',name:'CHRONO T',signature:'TIME & SPACE / CHRONO CASCADE',x:232,surface:'gallery-chrono',u0:0,u1:1,label:3},
 {id:'empress-trash',name:'EMPRESS TRASH',signature:'CROWN STAYS ON / RACCOON ROYALTY',x:220,surface:'gallery-rise',u0:.5,u1:1,label:4}
] as const
export const ENTRANCE_VIEWS={
 entrance:{position:[256,99,80] as Point,target:[256,102.3,91] as Point},
 fighters:{position:[256,105,110] as Point,target:[256,99.5,76.3] as Point}
}
export const ENTRANCE_LANDINGS={entrance:[256,96.15,80] as Point,fighters:[256,96.15,98.5] as Point}
export const ENTRANCE_LETTERING='entrance-lettering.png'
