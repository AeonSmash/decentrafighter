import test from 'node:test'
import assert from 'node:assert/strict'
import { createCombat, createPilot, stepCombat, stepPilot, combatActor, comboFocus, MOVES, NO_INPUT, STEP, type PilotInput, type CombatState } from '../src/combat/runtime.ts'

const input = (changes: Partial<PilotInput> = {}): PilotInput => ({ ...NO_INPUT, ...changes })
const actor = (s: CombatState, id: number) => combatActor(s, id)!
const strike = (s: CombatState, id: number, move: 'lp' | 'hp' | 'hk' = 'hk', facing: 1 | -1 = 1) => {
  const f = actor(s, id)
  f.facing = facing
  f.attack = { move, frame: MOVES[move].startup - 1, connected: false, confirmed: false, facing, missed: false, hitTargets: [] }
}

test('combat actors use independent IDs, stable same-plane enemy focus and configured bounds', () => {
  const s = createCombat([
    { id: 42, character: 'blessing', team: 1, plane: 'street', x: 300 },
    { id: 8, character: 'rie', team: 2, plane: 'street', x: 400 },
    { id: 91, character: 'elias', team: 2, plane: 'street', x: 650 },
    { id: 12, character: 'tendai', team: 2, plane: 'garden', x: 301 },
  ], { width: 1700 })
  assert.equal(actor(s, 42).focusId, 8)
  actor(s, 91).x = 350
  stepCombat(s, {})
  assert.equal(actor(s, 42).focusId, 8, 'a closer entrant cannot repeatedly flip engagement')
  actor(s, 8).inactive = true
  stepCombat(s, {})
  assert.equal(actor(s, 42).focusId, 91)
  actor(s, 91).plane = 'garden'
  stepCombat(s, {})
  assert.equal(actor(s, 42).focusId, null, 'background enemies cannot control street facing')
  actor(s, 42).x = 1679
  stepCombat(s, { 42: input({ x: 1 }) })
  assert.equal(actor(s, 42).x, 1680)
  assert.throws(() => createCombat([{ id: 5, character: 'rie', x: 50 }, { id: 5, character: 'rie', x: 80 }]), /unique/)
  assert.throws(() => createCombat([], { width: NaN }), /width/)
})

test('one encounter tick advances each actor, projectile and world clock only once', () => {
  const s = createCombat([
    { id: 42, character: 'blessing', x: 300 }, { id: 8, character: 'rie', x: 800 }, { id: 91, character: 'elias', x: 1300 },
  ], { width: 1700 })
  actor(s, 42).attack = { move: 'hp', frame: 0, connected: false, confirmed: false, facing: 1, missed: false }
  actor(s, 8).stun = 15
  s.projectiles.push({ id: 1, owner: 42, move: 'fireball-lp', x: 100, y: 200, vx: 60, width: 30, height: 24, life: 50, plane: 'street', team: 42 })
  stepCombat(s, { 91: input({ x: 1 }) })
  assert.equal(s.frame, 1)
  assert.equal(actor(s, 42).attack?.frame, 1)
  assert.equal(actor(s, 8).stun, 14)
  assert.ok(Math.abs(actor(s, 91).x - (1300 + 190 * STEP)) < 1e-8)
  assert.equal(s.projectiles[0].x, 101)
  assert.equal(s.projectiles[0].life, 49)
})

test('one melee attack contacts each eligible opponent once, including a later entrant', () => {
  const s = createCombat([
    { id: 42, character: 'rie', team: 1, x: 300 },
    { id: 8, character: 'tendai', team: 2, x: 360 },
    { id: 91, character: 'tendai', team: 2, x: 400 },
    { id: 13, character: 'tendai', team: 2, x: 900 },
  ])
  strike(s, 42)
  stepCombat(s, {})
  assert.deepEqual(s.events.filter(e => e.kind === 'hit').map(e => e.target), [8, 91])
  assert.equal(actor(s, 8).hp, 100 - MOVES.hk.damage)
  assert.equal(actor(s, 91).hp, 100 - MOVES.hk.damage)
  assert.deepEqual(actor(s, 42).attack?.hitTargets, [8, 91])
  actor(s, 8).x = 650; actor(s, 91).x = 750; actor(s, 13).x = 360
  s.hitStop = 0; s.comboActionUnits = 10
  stepCombat(s, {})
  assert.equal(actor(s, 13).hp, 100 - MOVES.hk.damage, 'aggregate connected must not exclude a newly entered target')
  actor(s, 8).x = 360; actor(s, 13).x = 650
  for (let tick = 0; tick < 30; tick++) stepCombat(s, {})
  for (const id of [8, 91, 13]) assert.equal(s.events.filter(e => e.kind === 'hit' && e.target === id).length, 1)
})

test('reacquiring after a knockout uses the surviving victim combo count for a buffered continuation', () => {
  for (const hitsTaken of [1, 2]) {
    const s = createCombat([
      { id: 0, character: 'tendai', team: 0, x: 300 },
      { id: 1, character: 'tendai', team: 1, x: 350 },
      { id: 2, character: 'tendai', team: 1, x: 360 },
    ])
    const hero = actor(s, 0), oldTarget = actor(s, 1), target = actor(s, 2)
    oldTarget.hp = 0; hero.focusId = oldTarget.id; hero.combo = hitsTaken === 1 ? 2 : 1
    target.stun = 24; target.hitsTaken = hitsTaken; target.lastAttacker = hero.id
    hero.attack = { move: 'lp', frame: MOVES.lp.startup + MOVES.lp.active, connected: true, confirmed: true, facing: 1, missed: false, hitTargets: [1, 2] }
    const previous = hero.attack, button = hitsTaken === 1 ? 'lp' : 'hp'
    stepCombat(s, { 0: input({ [button]: true }) })
    assert.equal(hero.focusId, target.id)
    assert.equal(hero.combo, hitsTaken, 'a new focus adopts only its own live same-attacker chain')
    stepCombat(s, {})
    assert.notEqual(hero.attack, previous)
    assert.equal(hero.attack?.move, button, 'the valid buffered continuation survives target reacquisition')
    for (let tick = 0; tick < 30 && !s.events.some(e => e.kind === 'hit'); tick++) stepCombat(s, {})
    assert.equal(target.hitsTaken, hitsTaken + 1)
    assert.equal(target.knockdown > 0, hitsTaken === 2, 'the finisher cap remains local to the surviving victim')
  }
})

test('teams, planes and inactive actors cannot supply attacks, targets or pushboxes', () => {
  const s = createCombat([
    { id: 42, character: 'rie', team: 1, x: 300 },
    { id: 8, character: 'tendai', team: 1, x: 365 },
    { id: 91, character: 'tendai', team: 2, plane: 'garden', x: 365 },
    { id: 13, character: 'tendai', team: 2, x: 300 },
  ])
  const transit = actor(s, 13)
  transit.inactive = true; transit.y = 72; transit.stun = 7
  const before = structuredClone(transit)
  strike(s, 42)
  stepCombat(s, { 13: input({ x: 1, hp: true, jump: true }) })
  assert.deepEqual(transit, before, 'world-owned transit coordinates and combat state must remain untouched')
  assert.equal(s.events.some(e => e.kind === 'hit' || e.kind === 'block'), false)
  assert.equal(actor(s, 42).x, 300, 'a transitioning overlapping body cannot push the player')
  for (const id of [8, 91, 13]) assert.equal(actor(s, id).hp, 100)
})

test('projectiles retain their release plane and hit one nearest eligible target with deterministic ties', () => {
  const s = createCombat([
    { id: 42, character: 'tendai', team: 1, plane: 'garden', x: 250 },
    { id: 91, character: 'rie', team: 2, x: 510 },
    { id: 8, character: 'rie', team: 2, x: 490 },
    { id: 13, character: 'rie', team: 2, plane: 'garden', x: 500 },
  ])
  // High contacts keep grounded pushboxes from disturbing the controlled tie.
  actor(s, 8).y = 65; actor(s, 91).y = 65; actor(s, 13).y = 65
  actor(s, 42).inactive = true
  s.projectiles.push({ id: 1, owner: 42, move: 'fireball-lp', x: 500, y: 115, vx: 0, width: 80, height: 24, life: 50, plane: 'street', team: 1, hitTargets: [] })
  stepCombat(s, {})
  const hits = s.events.filter(e => e.kind === 'hit')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].target, 8)
  assert.equal(hits[0].plane, 'street', 'a caster hop cannot move the projectile or its effect to another plane')
  assert.equal(actor(s, 91).hp, 100)
  assert.equal(actor(s, 13).hp, 100)
  assert.equal(s.projectiles.length, 0)
})

test('arena combo slowdown shares one action cadence across all actors and projectiles while sampling inputs', () => {
  const s = createCombat([
    { id: 0, character: 'tendai', team: 1, x: 300 },
    { id: 8, character: 'rie', team: 2, x: 360 },
    { id: 91, character: 'elias', team: 2, x: 800 },
  ], { comboSlowdown: 30 })
  const hero = actor(s, 0), target = actor(s, 8), spare = actor(s, 91)
  hero.combo = 1; target.stun = 40; target.hitsTaken = 1; target.lastAttacker = hero.id
  hero.attack = { move: 'hp', frame: 0, connected: false, confirmed: false, facing: -1, missed: false }
  spare.stun = 30
  s.projectiles.push({ id: 1, owner: 0, move: 'fireball-lp', x: 50, y: 200, vx: 60, width: 30, height: 24, life: 100, plane: 'street', team: 1 })
  assert.equal(comboFocus(s), true)
  for (let tick = 0; tick < 10; tick++) stepCombat(s, { 91: input({ lp: tick === 0 }) })
  assert.equal(s.frame, 10)
  assert.equal(hero.attack?.frame, 7)
  assert.equal(target.stun, 33)
  assert.equal(spare.stun, 23)
  assert.equal(s.projectiles[0].x, 57)
  assert.equal(s.projectiles[0].life, 93)
  assert.equal(spare.buffer?.button, 'lp', 'input on a skipped action tick still enters the buffer')
  const before = structuredClone(s.fighters)
  s.hitStop = 6
  for (let tick = 0; tick < 6; tick++) stepCombat(s, {})
  for (const f of s.fighters) {
    const prior = before.find(other => other.id === f.id)!
    assert.equal(f.x, prior.x); assert.equal(f.stun, prior.stun); assert.equal(f.attack?.frame, prior.attack?.frame)
  }
  assert.equal(s.hitStop, 0)
  assert.equal(s.projectiles[0].x, 57)
})

test('simultaneous arena strikes trade independently of fighter storage order', () => {
  const original = createCombat([{ id: 42, character: 'rie', x: 300 }, { id: 8, character: 'blessing', x: 360 }, { id: 91, character: 'elias', x: 800 }])
  strike(original, 42, 'hp', 1); strike(original, 8, 'hp', -1)
  const reversed = structuredClone(original); reversed.fighters.reverse()
  stepCombat(original, {}); stepCombat(reversed, {})
  assert.equal(actor(original, 42).hp, 100 - MOVES.hp.damage)
  assert.equal(actor(original, 8).hp, 100 - MOVES.hp.damage)
  assert.deepEqual(original.events, reversed.events)
  assert.deepEqual([...original.fighters].sort((a, b) => a.id - b.id), [...reversed.fighters].sort((a, b) => a.id - b.id))
})

test('one reversal cannot silently absorb a second crowd attacker on the same frame', () => {
  // Flank the defender so both measured fists still reach after body separation.
  const s = createCombat([
    { id: 1, character: 'rie', team: 1, x: 410 },
    { id: 2, character: 'rie', team: 1, x: 530 },
    { id: 3, character: 'blessing', team: 2, x: 470 },
  ])
  strike(s, 1, 'hp'); strike(s, 2, 'hp', -1)
  const defender = actor(s, 3)
  defender.attack = { move: 'reversal-lp', frame: MOVES['reversal-lp'].startup, connected: false, confirmed: false, facing: -1, missed: false, hitTargets: [] }
  stepCombat(s, {})
  assert.equal(s.events.filter(e => e.kind === 'counter').length, 1)
  assert.equal(s.events.filter(e => e.kind === 'hit' && e.target === 3).length, 1)
  assert.equal(defender.hp, 100 - MOVES.hp.damage)
  assert.equal(defender.attack, null, 'the uncaught attacker interrupts the committed counter')
})

test('the compatibility pilot and shared arena retain the same isolated move contacts and damage', () => {
  for (const move of ['lp', 'hp', 'lk', 'hk'] as const) for (const facing of [-1, 1] as const) {
    const pilot = createPilot(), shared = createCombat([{ id: 0, character: 'tendai', x: 480 }, { id: 1, character: 'tendai', x: 480 + facing * 60 }])
    for (const state of [pilot, shared]) { state.fighters[0].x = 480; state.fighters[1].x = 480 + facing * 60; state.fighters[0].facing = facing; state.fighters[1].facing = facing === 1 ? -1 : 1 }
    for (let tick = 0; tick < 100; tick++) {
      stepPilot(pilot, input({ [move]: tick === 0 }), input())
      stepCombat(shared, { 0: input({ [move]: tick === 0 }) })
    }
    const contacts = (state: CombatState) => state.events.filter(e => e.kind === 'hit').map(e => ({ actor: e.actor, target: e.target, move: e.move, damage: e.damage, frame: e.frame }))
    assert.deepEqual(contacts(shared), contacts(pilot), `${move}/${facing}: contacts must come from the established pilot rules`)
    assert.deepEqual(shared.fighters.map(f => f.hp), pilot.fighters.map(f => f.hp))
  }
})
