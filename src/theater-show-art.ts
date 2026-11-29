import {galleries} from './theater'
import {DEFAULT_BLOCKOUT,type Point} from './blockout'
export const SHOW_ATLAS='art/theater-show-v1/arcade.png'
export const SHOW_TILES=['TAKE THE THRONE','LIVE CHALLENGER','UP NEXT','CHAMPION','6 HIT COMBO','12 HIT COMBO','COUNTER!','K.O.!','01 · CROWN BOX','02 · RUBY BOX','03 · SKY GALLERY','04 · ORCHESTRA','05 · THE WINGS','06 · RINGSIDE','07 · LANTERN LOFT','08 · GRAND FOYER'] as const
export const SHOW_BUDGET={surfaces:16,triangles:480,decodedBytes:4*1024*1024}
export function showUv(tile:number){const x=tile%2/2,y=Math.floor(tile/2)/8;return [x,1-y-1/8,x+.5,1-y]}
export const SHOW_BOARDS=[{p:[146,163,289] as Point,w:30,h:38},{p:[366,163,289] as Point,w:30,h:38}]
export const SHOW_AREAS=galleries(DEFAULT_BLOCKOUT).map((g,i)=>({id:g.id,tile:8+i,name:SHOW_TILES[8+i].slice(5),p:[g.floor[0],g.floor[1]+3,g.floor[2]+3] as Point}))
