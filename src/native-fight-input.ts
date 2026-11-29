import {DuelInput} from './duel-input'

/** Cursor lock describes mouse aim, not permission to use the keyboard in our
 * fixed-camera fight. Clear stale edges on cursor changes without disabling 1P. */
export class NativeFightInput extends DuelInput {
 start(){this.setFocus(true);this.reset()}
 stop(){this.setFocus(false)}
 cursorChanged(){this.reset()}
 countdownSample(){this.reset();this.observe({})}
}
