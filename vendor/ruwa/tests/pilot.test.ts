import test from 'node:test'
import assert from 'node:assert/strict'
import { attackBox, hurtBox, BODY_WIDTH, createPilot, MOVES, NO_INPUT, stepPilot, type PilotInput, type PilotState, type AttackButton } from '../src/pilot/sim'

const input = (changes: Partial<PilotInput> = {}): PilotInput => ({ ...NO_INPUT, ...changes })
const tick = (s: PilotState, a: Partial<PilotInput> = {}, b: Partial<PilotInput> = {}) => stepPilot(s, input(a), input(b))
function advance(s: PilotState, frames: number, a: Partial<PilotInput> = {}, b: Partial<PilotInput> = {}) {
  for (let i = 0; i < frames; i++) tick(s, a, b)
}
function until(s: PilotState, condition: () => boolean, a: Partial<PilotInput> = {}, b: Partial<PilotInput> = {}, max = 180) {
  for (let n = 0; n < max && !condition(); n++) tick(s, a, b)
  assert.ok(condition(), `Expected transition by frame ${s.frame}; ${JSON.stringify(s.fighters.map(f => ({ x:f.x,y:f.y, attack:f.attack, stun:f.stun, combo:f.combo })))}`)
}
function closeArena(direction: 1 | -1 = 1) {
  const s = createPilot()
  s.fighters[0].x = direction === 1 ? 400 : 460
  s.fighters[1].x = direction === 1 ? 460 : 400
  tick(s)
  return s
}
const hits = (s: PilotState) => s.events.filter(e => e.kind === 'hit' && e.actor === 0)

test('four normals have distinct timing, range and damage; active intervals contact only once', () => {
  assert.equal(new Set(['lp','hp','lk','hk'].map(id => JSON.stringify(MOVES[id as AttackButton]))).size, 4)
  for (const button of ['lp', 'hp', 'lk', 'hk'] as const) {
    const s = closeArena()
    tick(s, { [button]: true })
    assert.equal(attackBox(s.fighters[0]), null)
    advance(s, 70, { [button]: true })
    assert.equal(hits(s).length, 1, button)
    assert.equal(s.fighters[1].hp, 100 - MOVES[button].damage)
    assert.equal(s.events.filter(e => e.kind === 'action' && e.actor === 0).length, 1, 'held buttons do not repeat')
  }
})

test('directional guard uses the actual source side in both orientations', () => {
  for (const direction of [1, -1] as const) {
    const guarded = closeArena(direction)
    tick(guarded, { lp: true }, { x: direction })
    until(guarded, () => guarded.events.some(e => e.kind === 'block'), {}, { x: direction })
    assert.equal(guarded.fighters[1].hp, 100)
    const wrong = closeArena(direction)
    tick(wrong, { lp: true }, { x: -direction })
    until(wrong, () => hits(wrong).length === 1, {}, { x: -direction })
    assert.equal(wrong.fighters[1].hp, 94)
  }
})

test('crouching LK beats standing guard but crouching away blocks lows', () => {
  for (const down of [false, true]) {
    const s = closeArena()
    tick(s, { down: true, lk: true }, { down, x: 1 })
    until(s, () => s.events.some(e => e.kind === 'hit' || e.kind === 'block'), { down: true }, { down, x: 1 })
    assert.equal(s.fighters[1].hp, down ? 100 : 93)
    assert.equal(s.fighters[0].attack?.move, 'low-lk')
  }
})

test('attacking and recovering cannot cancel directly into directional guard', () => {
  const s = closeArena()
  tick(s, { lp: true }, { hp: true, x: 1 })
  until(s, () => hits(s).length === 1, {}, { x: 1 })
  assert.equal(s.fighters[1].hp, 94)
  assert.equal(s.fighters[1].attack, null, 'fast jab interrupts rising cross startup')
  const recovery = closeArena()
  recovery.fighters[0].x = 260
  tick(recovery, {}, { hp: true })
  until(recovery, () => recovery.fighters[1].attack!.frame >= MOVES.hp.startup + MOVES.hp.active)
  recovery.fighters[0].x = 400
  tick(recovery, { lp: true }, { x: 1 })
  until(recovery, () => hits(recovery).length === 1, {}, { x: 1 })
  assert.equal(recovery.fighters[1].hp, 94)
})

test('a committed standing attack retains its standing hurtbox even while down is held', () => {
  const s = createPilot()
  tick(s, { hp: true })
  advance(s, 20, { down: true })
  assert.equal(s.fighters[0].attack?.move, 'hp')
  assert.equal(s.fighters[0].crouching, false)
  assert.equal(hurtBox(s.fighters[0]).height, 100)
  until(s, () => s.fighters[0].attack === null, { down: true })
  assert.equal(s.fighters[0].crouching, true)
})

test('simultaneously active attacks trade without fighter-ID or side priority', () => {
  for (const direction of [1, -1] as const) {
    const s = closeArena(direction)
    // Both hold away too: neither can acquire guard midway through resolving
    // the trade after the other contact cancels their attack.
    tick(s, { lp: true, x: -direction }, { lp: true, x: direction })
    until(s, () => s.events.some(e => e.kind === 'hit'), { x: -direction }, { x: direction })
    assert.deepEqual(s.fighters.map(f => f.hp), [94, 94])
    assert.deepEqual(s.fighters.map(f => f.attack), [null, null])
    assert.ok(s.fighters.every(f => f.stun === MOVES.lp.hitstun))
    assert.equal(s.events.filter(e => e.kind === 'hit').length, 2)
    assert.equal(s.events.filter(e => e.kind === 'block').length, 0)
    assert.equal(new Set(s.events.filter(e => e.kind === 'hit').map(e => e.frame)).size, 1)
  }
})

test('an earlier active jab still interrupts either fighter before a heavy startup finishes', () => {
  for (const direction of [1, -1] as const) {
    for (const fastFighter of [0, 1] as const) {
      const s = closeArena(direction)
      tick(s, fastFighter === 0 ? { lp: true } : { hp: true }, fastFighter === 1 ? { lp: true } : { hp: true })
      until(s, () => s.events.some(e => e.kind === 'hit'))
      assert.equal(s.fighters[fastFighter].hp, 100)
      assert.equal(s.fighters[1 - fastFighter].hp, 94)
      assert.equal(s.fighters[1 - fastFighter].attack, null)
      advance(s, 45)
      assert.equal(s.events.filter(e => e.kind === 'hit').length, 1)
    }
  }
})

test('holding away in the air cannot block a strike that overlaps the jumper', () => {
  const s = closeArena()
  tick(s, {}, { jump: true })
  tick(s, { lp: true }, { x: 1 })
  until(s, () => hits(s).length === 1, {}, { x: 1 })
  assert.ok(s.fighters[1].y > 0)
  assert.equal(s.fighters[1].hp, 94)
})

test('hit-confirmed LP → LP → HP consumes individual presses buffered through hit-stop', () => {
  for (const direction of [1, -1] as const) {
    const s = closeArena(direction)
    tick(s, { lp: true })
    until(s, () => hits(s).length === 1)
    assert.ok(s.hitStop > 0)
    tick(s, { lp: true })
    until(s, () => hits(s).length === 2)
    tick(s, { hp: true })
    until(s, () => hits(s).length === 3)
    assert.deepEqual(hits(s).map(e => e.move), ['lp', 'lp', 'hp'])
    assert.deepEqual(hits(s).map(e => e.combo), [1,2,3])
    assert.ok(s.fighters[1].knockdown > 0)
    assert.ok(s.fighters[1].invulnerable > s.fighters[1].knockdown)
    advance(s, 24, { lp: true })
    assert.equal(hits(s).length, 3)
  }
})

test('whiffs and blocks do not unlock hit-confirm cancels; missed heavy attack retains recovery', () => {
  const s = createPilot()
  tick(s, { hp: true })
  until(s, () => s.fighters[0].attack!.frame === 14)
  tick(s, { lp: true })
  advance(s, 12)
  assert.equal(s.fighters[0].attack?.move, 'hp')
  assert.equal(s.fighters[0].combo, 0)
  assert.equal(s.events.filter(e => e.kind === 'miss').length, 1)
  assert.equal(s.events.filter(e => e.kind === 'action' && e.actor === 0).length, 1)
  const block = closeArena()
  tick(block, { lp: true }, { x: 1 })
  until(block, () => block.events.some(e => e.kind === 'block'), {}, { x: 1 })
  tick(block, { hp: true }, { x: 1 })
  advance(block, 10, {}, { x: 1 })
  assert.equal(block.fighters[0].attack?.move, 'lp')
  assert.equal(block.fighters[0].combo, 0)
})

test('ground bodies prevent walk-through and a committed jump permits a side switch', () => {
  const s = closeArena()
  advance(s, 70, { x: 1 }, { x: -1 })
  assert.ok(s.fighters[0].x < s.fighters[1].x)
  assert.ok(s.fighters[1].x - s.fighters[0].x >= BODY_WIDTH - 0.001)
  const j = createPilot()
  tick(j, { jump: true, x: 1 })
  const initialFacing = j.fighters[0].facing
  until(j, () => j.fighters[0].x > j.fighters[1].x, { x: 1 })
  assert.equal(j.fighters[0].facing, initialFacing, 'facing remains locked while airborne')
  assert.ok(j.fighters[0].y >= 100)
  tick(j, { x: -1 })
  assert.ok(j.fighters[0].vx > 0, 'air steering cannot immediately reverse the jump')
  until(j, () => j.fighters[0].y === 0)
  assert.equal(j.fighters[0].facing, -1, 'landing turns toward the same opponent')
})

function crossingKick(direction: 1 | -1, defend?: 'original' | 'switched' | 'low') {
  const s = createPilot()
  if (direction === -1) {
    s.fighters[0].x = 610; s.fighters[1].x = 490
    tick(s)
  }
  tick(s, { x: direction, jump: true })
  until(s, () => s.fighters[0].vy < 0 && s.fighters[0].y < 96, { x: direction })
  tick(s, { x: direction, hk: true })
  const defense = defend ? { x: defend === 'original' ? direction : -direction, down: defend === 'low' } : {}
  until(s, () => s.events.some(e => e.kind === 'hit' || e.kind === 'block'), { x: direction }, defense)
  return s
}

test('late descending cross-up kick → land → LP → HP is playable in both directions', () => {
  for (const direction of [1, -1] as const) {
    const s = crossingKick(direction)
    assert.equal(hits(s)[0].move, 'air-hk')
    assert.equal(hits(s)[0].crossUp, true)
    assert.ok(s.fighters[0].y > 0 && s.fighters[0].vy < 0)
    tick(s, { lp: true })
    until(s, () => hits(s).length >= 2)
    assert.equal(s.fighters[0].facing, -direction)
    tick(s, { hp: true })
    until(s, () => hits(s).length >= 3)
    assert.deepEqual(hits(s).map(e => e.move), ['air-hk', 'lp', 'hp'])
    assert.deepEqual(hits(s).map(e => e.combo), [1,2,3])
    assert.ok(s.fighters[1].knockdown > 0)
  }
})

test('crossing behind requires changing away direction; crouching guard loses to the overhead', () => {
  for (const direction of [1, -1] as const) {
    assert.equal(crossingKick(direction, 'original').fighters[1].hp, 88)
    assert.equal(crossingKick(direction, 'switched').fighters[1].hp, 100)
    assert.equal(crossingKick(direction, 'low').fighters[1].hp, 88)
  }
})

test('an early air attack expires, cannot repeat in flight, and produces no long-lived kick box', () => {
  const s = createPilot()
  s.fighters[1].x = 580
  tick(s, { x: 1, jump: true, hk: true })
  until(s, () => s.fighters[0].attack === null, { x: 1 })
  assert.ok(s.fighters[0].y > 0)
  tick(s, { hk: true, x: 1 })
  advance(s, 3, { x: 1 })
  assert.equal(s.events.filter(e => e.kind === 'action').length, 1)
  assert.equal(attackBox(s.fighters[0]), null)
  assert.equal(hits(s).length, 0)
})

test('rising HP intercepts an actual jump, while a low attack cannot hit above its box', () => {
  const s = closeArena()
  tick(s, { jump: true }, { hp: true })
  until(s, () => s.events.some(e => e.kind === 'hit' && e.actor === 1))
  assert.ok(s.fighters[0].y > 0)
  assert.ok(s.fighters[0].knockdown > 0)
  const low = closeArena()
  tick(low, { jump: true })
  advance(low, 8)
  tick(low, {}, { down: true, lk: true })
  advance(low, 15)
  assert.equal(low.fighters[0].hp, 100)
})

test('defeated fighters cannot act and simulation/event history stays deterministic and bounded', () => {
  const a = closeArena(), b = closeArena()
  for (let frame = 0; frame < 2400; frame++) {
    const controls = input({ x: frame % 120 < 60 ? 1 : -1, lp: frame % 19 === 0, hk: frame % 53 === 0, jump: frame % 79 === 0 })
    stepPilot(a, controls); stepPilot(b, controls)
  }
  assert.deepEqual(a, b)
  assert.ok(a.events.length <= 96)
  a.fighters[0].hp = 0
  a.fighters[0].attack = null
  until(a, () => a.fighters[0].y === 0)
  tick(a)
  tick(a, { hp: true, jump: true })
  assert.equal(a.fighters[0].attack, null)
  assert.equal(a.fighters[0].y, 0)
})
