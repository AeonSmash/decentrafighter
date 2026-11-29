import { NO_INPUT, type PilotInput } from './sim'

export type PilotAction = 'left' | 'right' | 'down' | 'jump' | 'lp' | 'hp' | 'lk' | 'hk' | 'uppercut' | 'fireball' | 'palm' | 'grab'
type Actions = Record<Exclude<PilotAction,'uppercut'|'fireball'|'palm'|'grab'>, boolean> & Partial<Record<'uppercut'|'fireball'|'palm'|'grab',boolean>>
export interface PilotMenuControls {
  active(): boolean
  navigate(direction: 'up' | 'down' | 'left' | 'right'): void
  confirm(): void
  back(): void
}
export type PilotPadSample = Actions & { pause: boolean; reset: boolean }

const EMPTY_ACTIONS: Actions = {
  left: false, right: false, down: false, jump: false,
  lp: false, hp: false, lk: false, hk: false,
}
const KEYS: Readonly<Record<string, PilotAction>> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'down', KeyS: 'down', KeyW: 'jump', ArrowUp: 'jump',
  KeyJ: 'lp', KeyK: 'hp', KeyU: 'lk', KeyI: 'hk',
  ShiftLeft:'grab', ShiftRight:'grab', KeyO:'grab', KeyQ: 'uppercut', KeyE: 'fireball', KeyL: 'palm',
}
const ACTIONS = [...Object.keys(EMPTY_ACTIONS),'uppercut','fireball','palm','grab'] as PilotAction[]
const STICK_DEADZONE = 0.25

/** Only the browser's standard mapping gives these button indices meaning. */
export function sampleStandardGamepad(pad: Pick<Gamepad, 'connected' | 'mapping' | 'axes' | 'buttons'> | null | undefined): PilotPadSample {
  const empty = { ...EMPTY_ACTIONS, pause: false, reset: false }
  if (!pad?.connected || pad.mapping !== 'standard') return empty
  const button = (index: number) => Boolean(pad.buttons[index]?.pressed)
  const axisX = pad.axes[0] ?? 0
  const axisY = pad.axes[1] ?? 0
  const down = button(13) || axisY > STICK_DEADZONE
  const up = button(12) || axisY < -STICK_DEADZONE
  return {
    left: button(14) || axisX < -STICK_DEADZONE,
    right: button(15) || axisX > STICK_DEADZONE,
    down: down && !up,
    // Xbox standard indices: A=0, B=1, X=2, Y=3.
    lp: button(3), hp: button(2), lk: button(1), hk: button(0),
    jump: button(4) || (up && !down), pause: button(9), reset: button(8),
    ...(button(10)?{grab:true}:{}), ...(button(5)?{uppercut:true}:{}), ...(button(7)?{fireball:true}:{}), ...(button(6)?{palm:true}:{}),
  }
}

export class PilotControls {
  private readonly doc: Document
  private readonly win: Window
  private readonly heldKeys = new Set<string>()
  private readonly pointerHeld = new Set<PilotAction>()
  private readonly pressed = new Set<PilotAction>()
  private previousInput:PilotInput={...NO_INPUT}
  private intents:NonNullable<PilotInput['intents']>={}
  private readonly padBlocked = new Set<PilotAction>()
  private padIdentity: string | null = null
  private padPauseHeld = false
  private padResetHeld = false
  private menuHeld = new Set<string>()

  constructor(
    private readonly target: HTMLElement,
    private readonly onPause: () => void,
    private readonly onReset: () => void,
    private readonly menu?: PilotMenuControls,
    private readonly keyBindings: Readonly<Record<string,PilotAction>> = KEYS,
  ) {
    this.doc = target.ownerDocument
    this.win = this.doc.defaultView ?? window
    this.win.addEventListener('keydown', this.keydown)
    this.win.addEventListener('keyup', this.keyup)
    this.win.addEventListener('blur', this.clear)
    this.doc.addEventListener('visibilitychange', this.visibilitychange)
    target.addEventListener('focusin', this.clear)
    target.addEventListener('focusout', this.clear)
    this.clear()
  }

  private focused() {
    return this.doc.visibilityState !== 'hidden' && this.doc.hasFocus()
      && this.target.contains(this.doc.activeElement)
  }

  private gamepad() {
    return Array.from(this.win.navigator.getGamepads?.() ?? [])
      .find(pad => pad?.connected && pad.mapping === 'standard') ?? null
  }

  private menuButtons(pad: Gamepad | null): Set<string> {
    if (!pad) return new Set()
    const b = (n: number) => !!pad.buttons[n]?.pressed
    const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0
    const up = b(12) || y < -STICK_DEADZONE, down = b(13) || y > STICK_DEADZONE
    const left = b(14) || x < -STICK_DEADZONE, right = b(15) || x > STICK_DEADZONE
    return new Set(Object.entries({ up: up && !down, down: down && !up, left: left && !right, right: right && !left, confirm: b(0), back: b(1) }).filter(([,held]) => held).map(([key]) => key))
  }

  private keydown = (event: KeyboardEvent) => {
    if (!this.focused() || event.ctrlKey || event.metaKey || event.altKey) return
    const action = this.keyBindings[event.code]
    const pause = event.code === 'Enter' || event.code === 'Escape'
    const reset = event.code === 'KeyR'
    const reservedClimb = event.code === 'Space' && !action
    if (!action && !pause && !reset && !reservedClimb) return
    event.preventDefault()
    // Reserve Space for ladder entry; avoid scrolling the page while in the arena.
    if (reservedClimb) return
    // A key held outside the pilot must be released before it can act inside it.
    if (event.repeat) return
    if (pause || reset) {
      this.clear()
      if (pause) this.onPause()
      else this.onReset()
      return
    }
    const fresh=!this.pointerHeld.has(action)&&![...this.heldKeys].some(code=>this.keyBindings[code]===action)
    if(fresh)this.pressed.add(action)
    this.heldKeys.add(event.code)
    if(fresh)this.captureIntent(action)
  }

  private keyup = (event: KeyboardEvent) => {
    if (this.keyBindings[event.code] && this.focused()) event.preventDefault()
    this.heldKeys.delete(event.code)
  }

  private visibilitychange = () => {
    if (this.doc.visibilityState === 'hidden') this.clear()
  }

  /** Pointer UI focuses the target before pressing; releases work after blur too. */
  private captureIntent(action:PilotAction){
    if(action==='left'||action==='right'||action==='down')return
    const pad=sampleStandardGamepad(this.gamepad())
    const active=(a:PilotAction)=>this.pointerHeld.has(a)||[...this.heldKeys].some(code=>this.keyBindings[code]===a)||!!pad[a]&&!this.padBlocked.has(a)
    this.intents[action]={x:Number(active('right'))-Number(active('left')),down:active('down')}
  }
  setAction(action: PilotAction, pressed: boolean) {
    if (!pressed) {
      this.pointerHeld.delete(action)
      return
    }
    if (!this.focused()) return
    const fresh=!this.pointerHeld.has(action)&&![...this.heldKeys].some(code=>this.keyBindings[code]===action)
    if(fresh)this.pressed.add(action)
    this.pointerHeld.add(action)
    if(fresh)this.captureIntent(action)
  }

  clear = () => {
    this.previousInput={...NO_INPUT}
    this.intents={}
    this.heldKeys.clear()
    this.pointerHeld.clear()
    this.pressed.clear()
    this.padBlocked.clear()
    const pad = this.gamepad()
    const sample = sampleStandardGamepad(pad)
    this.padIdentity = pad ? `${pad.index}:${pad.id}` : null
    for (const action of ACTIONS) if (sample[action]) this.padBlocked.add(action)
    this.padPauseHeld = sample.pause
    this.padResetHeld = sample.reset
    this.menuHeld = this.menuButtons(pad)
  }

  read(): PilotInput {
    if (this.doc.visibilityState === 'hidden' || !this.doc.hasFocus()) {
      this.clear()
      return { ...NO_INPUT }
    }
    const pad = this.gamepad()
    const sample = sampleStandardGamepad(pad)
    const identity = pad ? `${pad.index}:${pad.id}` : null
    // Connecting or switching a controller while a button is held is not a press.
    if (identity !== this.padIdentity) {
      this.padIdentity = identity
      this.padBlocked.clear()
      for (const action of ACTIONS) if (sample[action]) this.padBlocked.add(action)
      this.padPauseHeld = sample.pause
      this.padResetHeld = sample.reset
      this.menuHeld = this.menuButtons(pad)
    }
    const pause = sample.pause && !this.padPauseHeld
    const reset = sample.reset && !this.padResetHeld
    this.padPauseHeld = sample.pause
    this.padResetHeld = sample.reset
    if (pause || reset) {
      this.clear()
      if (pause) this.onPause()
      else this.onReset()
      return { ...NO_INPUT }
    }
    const menuButtons = this.menuButtons(pad)
    const menuPresses = [...menuButtons].filter(key => !this.menuHeld.has(key))
    this.menuHeld = menuButtons
    if (this.menu && (this.menu.active() || !this.focused())) {
      this.heldKeys.clear(); this.pointerHeld.clear(); this.pressed.clear(); this.intents={}
      if (menuPresses.includes('back')) this.menu.back()
      else if (menuPresses.includes('confirm')) this.menu.confirm()
      else for (const direction of ['up', 'down', 'left', 'right'] as const) {
        if (menuPresses.includes(direction)) { this.menu.navigate(direction); break }
      }
      return { ...NO_INPUT }
    }
    if (!this.focused()) { this.clear(); return { ...NO_INPUT } }
    const actions = { ...EMPTY_ACTIONS }
    for (const key of this.heldKeys) actions[this.keyBindings[key]] = true
    for (const action of this.pointerHeld) actions[action] = true
    for (const action of this.pressed) actions[action] = true
    const buttons=['jump','lp','hp','lk','hk','uppercut','fireball','palm','grab'] as const
    const presses=buttons.filter(key=>this.pressed.has(key)&&this.previousInput[key])
    this.pressed.clear()
    for (const action of ACTIONS) {
      if (!sample[action]) this.padBlocked.delete(action)
      if (sample[action] && !this.padBlocked.has(action)) actions[action] = true
    }
    const result:PilotInput={
      x: Number(actions.right) - Number(actions.left), down: actions.down,
      jump: actions.jump, lp: actions.lp, hp: actions.hp, lk: actions.lk, hk: actions.hk,
      ...(actions.grab?{grab:true}:{}), ...(actions.uppercut?{uppercut:true}:{}), ...(actions.fireball?{fireball:true}:{}), ...(actions.palm?{palm:true}:{}),
      ...(presses.length?{presses}:{}),
    }
    const intents=Object.fromEntries(Object.entries(this.intents).filter(([,v])=>v.x!==result.x||v.down!==result.down))
    if(Object.keys(intents).length)result.intents=intents
    this.intents={}
    this.previousInput=result
    return result
  }

  destroy() {
    this.clear()
    this.win.removeEventListener('keydown', this.keydown)
    this.win.removeEventListener('keyup', this.keyup)
    this.win.removeEventListener('blur', this.clear)
    this.doc.removeEventListener('visibilitychange', this.visibilitychange)
    this.target.removeEventListener('focusin', this.clear)
    this.target.removeEventListener('focusout', this.clear)
  }
}
