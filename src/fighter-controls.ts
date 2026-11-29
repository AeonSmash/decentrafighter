import type {PilotAction} from '../vendor/ruwa/src/pilot/input'

/** Tendai's World controls are the contract for the entire playable roster. */
export const NORMAL_KEYS = {Digit1:'lp',Digit2:'hp',KeyE:'lk',KeyF:'hk'} as const
export const FIGHTER_KEYS:Readonly<Record<string,PilotAction>> = {
 ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
 ArrowDown:'down',KeyS:'down',ArrowUp:'jump',KeyW:'jump',
 ...NORMAL_KEYS,Space:'uppercut',Digit3:'fireball',Digit4:'palm',
 ShiftLeft:'grab',ShiftRight:'grab',
 // Non-conflicting rehearsal aliases; E always means light kick.
 KeyJ:'lp',KeyK:'hp',KeyU:'lk',KeyI:'hk',KeyQ:'uppercut',KeyL:'palm',KeyO:'grab',
}
export const FIGHTER_BASICS='1: light punch · 2: heavy punch · E: light kick · F: heavy kick'
export const FIGHTER_MOVEMENT='A/D: move · W: jump · S: crouch · Hold away: guard · Shift: grab / escape'
