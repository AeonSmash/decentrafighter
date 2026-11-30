import type {PlayableFighter} from '../../src/playable-fighter'
import {fighterTexturePaths,fightTexturePaths} from '../../src/fight-textures'
import {spriteTextureReady,spriteTextureStatus} from './sprite-textures'
/** Warm only the selected fighter, while the owner is looking at their card. */
export function warmFighterSprites(fighter:PlayableFighter){for(const path of fighterTexturePaths(fighter))spriteTextureReady(path,5)}
export function fightSpriteReadiness(fighter:PlayableFighter){
 const paths=fightTexturePaths(fighter),failed:string[]=[];let ready=0
 for(const path of paths){if(spriteTextureReady(path,10))ready++;if(spriteTextureStatus(path)==='failed')failed.push(path)}
 return {ready,total:paths.length,failed}
}
