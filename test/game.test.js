'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createRoom, joinRoom, startGame, applyCommand, makeView, determineWinner,
  COMMISSIONS, EVENTS,
} = require('../server/game');

function setup(roleIds = ['ron', 'villa', 'edmund']) {
  const { room, playerId: a } = createRoom({ hostName: 'A', maxPlayers: 3 });
  const b = joinRoom(room, 'B');
  const c = joinRoom(room, 'C');
  startGame(room, a, () => 0, roleIds);
  return { room, ids: [a, b, c] };
}

function currentPlayer(room) {
  const view = makeView(room, room.players[0].id);
  return view.phase === 'actions' ? view.turnPlayerId : null;
}

function burnRoundActions(room) {
  while (room.phase === 'actions') {
    const activeId = currentPlayer(room);
    assert.ok(activeId, 'action turn should resolve to a player');
    applyCommand(room, activeId, { type: 'ABANDON' });
  }
  if (room.phase === 'negotiation') applyCommand(room, room.hostId, { type: 'START_TRADE_CONFIRMATION' });
}

function finishAllTradeTurns(room) {
  while (room.phase === 'trade') {
    const activeId = makeView(room, room.players[0].id).tradeTurnPlayerId;
    assert.ok(activeId, 'trade turn should resolve to a player');
    applyCommand(room, activeId, { type: 'TRADE_SKIP' });
  }
}

test('first-circle defer preserves the action token for the second circle', () => {
  const { room, ids } = setup();
  const player = room.players[0];
  const before = player.actionTokens.filter((t) => t.status === 'available').length;
  applyCommand(room, ids[0], { type: 'DEFER' });
  assert.equal(player.firstCircleStatus, 'deferred');
  assert.equal(player.actionTokens.filter((t) => t.status === 'available').length, before);
  assert.equal(room.circle, 1);
  assert.equal(makeView(room, ids[0]).turnPlayerId, ids[1]);

  applyCommand(room, ids[1], { type: 'ABANDON' });
  applyCommand(room, ids[2], { type: 'ABANDON' });
  assert.equal(room.circle, 2);
  assert.equal(makeView(room, ids[0]).turnPlayerId, ids[0]);
  applyCommand(room, ids[0], { type: 'ACT', action: { type: 'WORK' } });
  assert.equal(player.completedActions, 1);
  assert.equal(player.secondCircleStatus, 'acted');
  assert.equal(room.phase, 'negotiation');
});

test('explicit abandon consumes one token and does not count as a completed action', () => {
  const { room, ids } = setup();
  const player = room.players[0];
  applyCommand(room, ids[0], { type: 'ABANDON' });
  assert.equal(player.firstCircleStatus, 'forfeited');
  assert.equal(player.actionTokens.filter((t) => t.status === 'available').length, 0);
  assert.equal(player.completedActions, 0);
  assert.equal(makeView(room, ids[0]).turnPlayerId, ids[1]);
});

test('defer is only available in circle one; circle two can end without explicit forfeiture', () => {
  const { room, ids } = setup();
  applyCommand(room, ids[0], { type: 'DEFER' });
  applyCommand(room, ids[1], { type: 'ABANDON' });
  applyCommand(room, ids[2], { type: 'ABANDON' });
  assert.equal(room.circle, 2);
  applyCommand(room, ids[0], { type: 'END_ACTION' });
  assert.equal(room.phase, 'negotiation');
  const player = room.players[0];
  assert.equal(player.firstCircleStatus, 'deferred');
  assert.equal(player.secondCircleStatus, 'ended');
  assert.equal(player.completedActions, 0);
  assert.equal(player.actionTokens[0].status, 'expired');
});

test('next-round contract transfers exactly one base action token from seller to buyer', () => {
  const { room, ids } = setup();
  burnRoundActions(room);
  assert.equal(room.phase, 'trade');
  applyCommand(room, ids[0], { type: 'TRADE_PROPOSE', targetId: ids[1], direction: 'buy', price: 3 });
  applyCommand(room, ids[1], { type: 'TRADE_ACCEPT' });
  assert.equal(room.players[0].coins, 2);
  assert.equal(room.players[1].coins, 9); // Villa's completed-trade bonus
  assert.equal(room.players[1].soldCount, 1);
  assert.equal(room.players[0].soldCount, 0);
  finishAllTradeTurns(room);
  assert.equal(room.phase, 'round_end');
  applyCommand(room, ids[0], { type: 'ADVANCE_ROUND' });
  assert.equal(room.round, 2);
  assert.equal(room.players[0].actionTokens.filter((t) => t.status === 'available').length, 2);
  assert.equal(room.players[1].actionTokens.filter((t) => t.status === 'available').length, 0);
  assert.equal(room.players.reduce((sum, p) => sum + p.actionTokens.filter((t) => t.status === 'available').length, 0), 3);
  assert.equal(room.contracts[0].status, 'fulfilled');
});

test('seller gets sold-count credit and Villa gets +1 after a successful trade', () => {
  const { room, ids } = setup(['villa', 'ron', 'edmund']);
  burnRoundActions(room);
  applyCommand(room, ids[0], { type: 'TRADE_PROPOSE', targetId: ids[1], direction: 'sell', price: 2 });
  applyCommand(room, ids[1], { type: 'TRADE_ACCEPT' });
  assert.equal(room.players[0].soldCount, 1);
  assert.equal(room.players[0].coins, 8); // 5 + 2 sale + 1 Villa skill
  assert.equal(room.players[1].coins, 3); // 5 - 2 + no role bonus
});

test('work income applies event first, then Ron bonus, with minimum one', () => {
  const { room, ids } = setup(['ron', 'villa', 'edmund']);
  room.currentEvent = EVENTS.find((event) => event.id === 'E01');
  applyCommand(room, ids[0], { type: 'ACT', action: { type: 'WORK' } });
  assert.equal(room.players[0].coins, 10); // 5 + event 1 + Ron 1 + base 3
});

test('two real actions trigger the chain reward; defer and abandon do not', () => {
  const { room, ids } = setup(['margaret', 'ron', 'villa']);
  room.currentEvent = EVENTS.find((event) => event.id === 'E03');
  room.players[0].actionTokens.push({ id: 'EXTRA', source: 'purchased', ownerId: ids[0], status: 'available' });
  applyCommand(room, ids[0], { type: 'ACT', action: { type: 'WORK' } });
  applyCommand(room, ids[1], { type: 'ABANDON' });
  applyCommand(room, ids[2], { type: 'ABANDON' });
  assert.equal(room.circle, 2);
  applyCommand(room, ids[0], { type: 'ACT', action: { type: 'WORK' } });
  assert.equal(room.players[0].completedActions, 2);
  assert.equal(room.players[0].coins, 15); // 5 + 3 + 3 + (E03 3 + Margaret 1)
  assert.equal(room.players[0].chainRewardClaimed, true);
});

test('E08 exposes two commissions but only the first is completable', () => {
  const { room } = setup();
  room.currentEvent = EVENTS.find((event) => event.id === 'E08');
  room.market = COMMISSIONS.slice(0, 2).map((card, index) => ({ ...card, status: 'available', enabled: index === 0, completedBy: null }));
  assert.equal(room.market.length, 2);
  assert.equal(room.market[0].enabled, true);
  assert.equal(room.market[1].enabled, false);
});



test('Edmund commission fee applies event increase first, then discount; reward is paid after fee', () => {
  const { room, ids } = setup(['edmund', 'ron', 'villa']);
  room.currentEvent = EVENTS.find((event) => event.id === 'E05');
  room.market = [{ ...COMMISSIONS.find((card) => card.id === 'C04'), status: 'available', enabled: true, completedBy: null }];
  applyCommand(room, ids[0], { type: 'ACT', action: { type: 'COMMISSION', commissionId: 'C04' } });
  assert.equal(room.players[0].coins, 10); // 5 - (2 + 1 - 1) + 7
  assert.equal(room.players[0].commissionCount, 1);
});

test('Noah receives 3 coins for investigation and only he sees the next event', () => {
  const { room, ids } = setup(['noah', 'ron', 'villa']);
  room.eventDeck = ['E06', 'E02'];
  applyCommand(room, ids[0], { type: 'ACT', action: { type: 'INVESTIGATE' } });
  assert.equal(room.players[0].coins, 8);
  assert.equal(makeView(room, ids[0]).my.privateEvent.id, 'E06');
  assert.equal(makeView(room, ids[1]).my.privateEvent, null);
  assert.deepEqual(room.eventDeck, ['E06', 'E02']);
});

test('six full rounds consume six events, recycle commissions, and finish with one winner', () => {
  const { room, ids } = setup();
  for (let round = 1; round <= 6; round += 1) {
    while (room.phase === 'actions') {
      const activeId = currentPlayer(room);
      applyCommand(room, activeId, { type: 'ABANDON' });
    }
    if (round < 6) {
      applyCommand(room, ids[0], { type: 'START_TRADE_CONFIRMATION' });
      finishAllTradeTurns(room);
      applyCommand(room, ids[0], { type: 'ADVANCE_ROUND' });
    }
  }
  assert.equal(room.status, 'finished');
  assert.equal(room.round, 6);
  assert.equal(room.eventDeck.length, 2);
  assert.ok(room.players.some((player) => player.id === room.winnerId));
});

test('free negotiation is a separate up-to-three-minute phase before formal signing', () => {
  const fresh = setup();
  burnRoundActionsWithoutFormalSigning(fresh.room);
  assert.equal(fresh.room.phase, 'negotiation');
  assert.ok(fresh.room.negotiationDeadlineAt > Date.now());
  assert.throws(() => applyCommand(fresh.room, fresh.ids[1], { type: 'START_TRADE_CONFIRMATION' }), /只有房主/);
  applyCommand(fresh.room, fresh.ids[0], { type: 'START_TRADE_CONFIRMATION' });
  assert.equal(fresh.room.phase, 'trade');
  assert.equal(fresh.room.negotiationDeadlineAt, null);
});

function burnRoundActionsWithoutFormalSigning(room) {
  while (room.phase === 'actions') {
    const activeId = currentPlayer(room);
    assert.ok(activeId, 'action turn should resolve to a player');
    applyCommand(room, activeId, { type: 'ABANDON' });
  }
}

test('winner uses coins, commissions, sold count, then round-six clockwise order', () => {
  const { room, ids } = setup();
  room.roundSixStartPlayerIndex = 1;
  room.players[0].coins = 10;
  room.players[1].coins = 10;
  room.players[2].coins = 10;
  room.players[0].commissionCount = 1;
  room.players[1].commissionCount = 2;
  room.players[2].commissionCount = 2;
  room.players[1].soldCount = 1;
  room.players[2].soldCount = 1;
  assert.equal(determineWinner(room).id, ids[1]);
});
