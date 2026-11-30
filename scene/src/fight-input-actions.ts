import {InputAction} from '@dcl/sdk/ecs'
import type {TouchFightKey} from '../../src/mobile-controls'
/** One binding table for physical keys and native UI touch bindings. */
export const nativeFightActions={
 left:InputAction.IA_LEFT,right:InputAction.IA_RIGHT,down:InputAction.IA_BACKWARD,jump:InputAction.IA_FORWARD,
 lp:InputAction.IA_ACTION_3,hp:InputAction.IA_ACTION_4,lk:InputAction.IA_PRIMARY,hk:InputAction.IA_SECONDARY,
 uppercut:InputAction.IA_JUMP,fireball:InputAction.IA_ACTION_5,palm:InputAction.IA_ACTION_6,grab:InputAction.IA_MODIFIER,
} satisfies Record<TouchFightKey,InputAction>
