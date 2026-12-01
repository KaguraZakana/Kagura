'use strict';

const { randomUUID } = require('node:crypto');

const ROLES = [
  { id: 'ron', name: '罗恩', title: '机械工人', skill: '每轮第 1 次工作额外 +1 金币', image: '/assets/role-ron.webp' },
  { id: 'villa', name: '维拉', title: '黑市商人', skill: '每轮合法参与并完成 1 笔交易，立即获得 1 金币', image: '/assets/role-villa.webp' },
  { id: 'edmund', name: '埃德蒙', title: '银行家', skill: '每轮第 1 次成功委托的实际入场费 -1，最低 0', image: '/assets/role-edmund.webp' },
  { id: 'erin', name: '艾琳', title: '地下信使', skill: '每轮第 1 次成功完成委托，额外 +1 金币', image: '/assets/role-erin.webp' },
  { id: 'noah', name: '诺亚', title: '情报贩子', skill: '调查基础收入由 2 金币变为 3 金币', image: '/assets/role-noah.webp' },
  { id: 'margaret', name: '玛格丽特', title: '工厂主管', skill: '真实完成 2 次行动时，连续行动奖励额外 +1 金币', image: '/assets/role-margaret.webp' },
];

const EVENTS = [
  { id: 'E01', name: '产业复苏', effect: '本轮所有工作行动收入 +1 金币。', image: '/assets/event-e01.webp' },
  { id: 'E02', name: '物流畅通', effect: '本轮所有委托报酬 +1 金币。', image: '/assets/event-e02.webp' },
  { id: 'E03', name: '双班补贴', effect: '本轮连续行动基础奖励 +1 金币（由 2 变为 3）。', image: '/assets/event-e03.webp' },
  { id: 'E04', name: '紧急征税', effect: '揭示时每名玩家向银行交 1 金币；不足则交出全部现有金币，不负债。', image: '/assets/event-e04.webp' },
  { id: 'E05', name: '设备维修', effect: '本轮所有委托入场费 +1 金币。', image: '/assets/event-e05.webp' },
  { id: 'E06', name: '工作限薪', effect: '本轮所有工作行动收入 -1 金币（基础 3 变 2）。', image: '/assets/event-e06.webp' },
  { id: 'E07', name: '最低保障', effect: '揭示时金币 ≤5 的玩家立即从银行获得 2 金币。', image: '/assets/event-e07.webp' },
  { id: 'E08', name: '封闭仓库', effect: '本轮公开 2 张委托，但仅第 1 张可以完成；第 2 张公开后弃置。', image: '/assets/event-e08.webp' },
];

const COMMISSIONS = [
  { id: 'C01', name: '维修供电系统', cost: 0, reward: 4, image: '/assets/commission-c01.webp' },
  { id: 'C02', name: '护送地下货物', cost: 1, reward: 6, image: '/assets/commission-c02.webp' },
  { id: 'C03', name: '整理废弃档案', cost: 0, reward: 4, image: '/assets/commission-c03.webp' },
  { id: 'C04', name: '回收机械零件', cost: 2, reward: 7, image: '/assets/commission-c04.webp' },
  { id: 'C05', name: '紧急医疗配送', cost: 3, reward: 8, image: '/assets/commission-c05.webp' },
  { id: 'C06', name: '地下管道维修', cost: 1, reward: 5, image: '/assets/commission-c06.webp' },
  { id: 'C07', name: '搜集稀缺能源', cost: 2, reward: 6, image: '/assets/commission-c07.webp' },
  { id: 'C08', name: '抢修中央时钟', cost: 3, reward: 8, image: '/assets/commission-c08.webp' },
];

const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));
const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
const COMMISSION_BY_ID = Object.fromEntries(COMMISSIONS.map((c) => [c.id, c]));

function shuffle(items, rng = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function makeId(prefix = '') {
  return `${prefix}${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
}

function makeRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

function createPlayer(name, isHost = false) {
  return {
    id: makeId('P'),
    name: String(name || '幸存者').trim().slice(0, 12) || '幸存者',
    isHost,
    roleId: null,
    coins: 5,
    commissionCount: 0,
    soldCount: 0,
    actionTokens: [],
    completedActions: 0,
    workCountThisRound: 0,
    commissionCountThisRound: 0,
    investigatedThisRound: false,
    chainRewardClaimed: false,
    firstCircleStatus: 'pending',
    secondCircleStatus: 'pending',
    tradedThisRound: false,
    tradeTurnDone: false,
    peekedEventId: null,
  };
}

function createRoom({ hostName, maxPlayers = 6 } = {}) {
  if (!Number.isInteger(maxPlayers) || maxPlayers < 3 || maxPlayers > 6) {
    throw new Error('房间人数必须为 3—6 人');
  }
  const host = createPlayer(hostName || '房主', true);
  const room = {
    code: makeRoomCode(),
    hostId: host.id,
    maxPlayers,
    status: 'lobby',
    players: [host],
    round: 0,
    startPlayerIndex: 0,
    roundSixStartPlayerIndex: null,
    phase: 'lobby',
    circle: 1,
    turnIndex: 0,
    currentEvent: null,
    eventDeck: [],
    commissionDeck: [],
    commissionDiscard: [],
    market: [],
    contracts: [],
    pendingTrade: null,
    tradeCursor: 0,
    negotiationDeadlineAt: null,
    winnerId: null,
    logs: [{ id: makeId('L'), text: '第零贸易城连接成功。等待其他幸存者加入。', time: Date.now() }],
    createdAt: Date.now(),
  };
  return { room, playerId: host.id };
}

function joinRoom(room, name) {
  if (!room || room.status !== 'lobby') throw new Error('该房间已开始或不存在');
  if (room.players.length >= room.maxPlayers) throw new Error('房间已满');
  const player = createPlayer(name, false);
  room.players.push(player);
  addLog(room, `${player.name} 加入了房间。`);
  return player.id;
}

function addLog(room, text) {
  room.logs.push({ id: makeId('L'), text, time: Date.now() });
  if (room.logs.length > 80) room.logs = room.logs.slice(-80);
}

function playerById(room, playerId) {
  return room.players.find((p) => p.id === playerId);
}

function playerAt(room, offset) {
  const index = (room.startPlayerIndex + offset) % room.players.length;
  return room.players[index];
}

function availableTokens(player) {
  return player.actionTokens.filter((token) => token.status === 'available');
}

function consumeToken(player, finalStatus) {
  const token = availableTokens(player)[0];
  if (!token) throw new Error('没有可用行动权');
  token.status = finalStatus;
  return token;
}

function startGame(room, playerId, rng = Math.random, forcedRoleIds = null) {
  if (room.status !== 'lobby') throw new Error('游戏已经开始');
  if (playerId !== room.hostId) throw new Error('只有房主可以开始游戏');
  if (room.players.length < 3) throw new Error('至少需要 3 名玩家才能开始');
  const roleIds = forcedRoleIds || shuffle(ROLES.map((r) => r.id), rng).slice(0, room.players.length);
  if (new Set(roleIds).size !== room.players.length || roleIds.some((id) => !ROLE_BY_ID[id])) {
    throw new Error('角色分配无效');
  }
  room.players.forEach((p, index) => { p.roleId = roleIds[index]; });
  room.eventDeck = shuffle(EVENTS.map((e) => e.id), rng);
  room.commissionDeck = shuffle(COMMISSIONS.map((c) => c.id), rng);
  room.commissionDiscard = [];
  room.contracts = [];
  room.round = 1;
  room.startPlayerIndex = 0;
  room.status = 'playing';
  addLog(room, '六轮交易周期启动。每位玩家获得 5 金币与一张公开角色卡。');
  startRound(room, 1, rng);
}

function startRound(room, round, rng = Math.random) {
  room.round = round;
  room.phase = 'distribution';
  room.circle = 1;
  room.turnIndex = 0;
  room.currentEvent = null;
  room.market = [];
  room.pendingTrade = null;
  room.tradeCursor = 0;
  room.negotiationDeadlineAt = null;
  if (round === 6) room.roundSixStartPlayerIndex = room.startPlayerIndex;

  for (const player of room.players) {
    player.actionTokens = [{ id: makeId('A'), source: 'base', ownerId: player.id, status: 'available' }];
    player.completedActions = 0;
    player.workCountThisRound = 0;
    player.commissionCountThisRound = 0;
    player.investigatedThisRound = false;
    player.chainRewardClaimed = false;
    player.firstCircleStatus = 'pending';
    player.secondCircleStatus = 'pending';
    player.tradedThisRound = false;
    player.tradeTurnDone = false;
    player.peekedEventId = null;
  }

  for (const contract of room.contracts) {
    if (contract.status !== 'pending' || contract.executeRound !== round) continue;
    const seller = playerById(room, contract.sellerId);
    const buyer = playerById(room, contract.buyerId);
    const baseIndex = seller?.actionTokens.findIndex((token) => token.source === 'base' && token.status === 'available') ?? -1;
    if (!seller || !buyer || baseIndex < 0) throw new Error('契约履约失败：找不到卖方基础行动权');
    const [baseToken] = seller.actionTokens.splice(baseIndex, 1);
    buyer.actionTokens.push({
      id: makeId('A'), source: 'purchased', ownerId: buyer.id,
      originalOwnerId: seller.id, contractId: contract.id, status: 'available',
    });
    contract.status = 'fulfilled';
    addLog(room, `第 ${round} 轮契约履行：${seller.name} 的基础行动权移交给 ${buyer.name}。`);
  }
  const distributedActionCount = room.players.reduce((sum, player) => sum + availableTokens(player).length, 0);
  if (distributedActionCount !== room.players.length || room.players.some((player) => availableTokens(player).length > 2)) {
    throw new Error('行动权守恒校验失败');
  }

  room.phase = 'event';
  const eventId = room.eventDeck.shift();
  room.currentEvent = EVENT_BY_ID[eventId] || null;
  if (!room.currentEvent) throw new Error('事件牌堆已空');
  addLog(room, `第 ${round} 轮事件揭示：${room.currentEvent.name}。`);
  if (eventId === 'E04') {
    for (const p of room.players) {
      const tax = Math.min(1, p.coins);
      p.coins -= tax;
      addLog(room, `${p.name} 缴纳紧急税 ${tax} 金币。`);
    }
  }
  if (eventId === 'E07') {
    for (const p of room.players) {
      if (p.coins <= 5) {
        p.coins += 2;
        addLog(room, `${p.name} 获得最低保障 +2 金币。`);
      }
    }
  }

  room.phase = 'commissions';
  if (room.commissionDeck.length < 2 && room.commissionDiscard.length > 0) {
    room.commissionDeck = shuffle([...room.commissionDeck, ...room.commissionDiscard], rng);
    room.commissionDiscard = [];
  }
  for (let i = 0; i < 2; i += 1) {
    if (room.commissionDeck.length === 0) {
      room.commissionDeck = shuffle(room.commissionDiscard, rng);
      room.commissionDiscard = [];
    }
    const commissionId = room.commissionDeck.shift();
    const commission = COMMISSION_BY_ID[commissionId];
    if (!commission) throw new Error('委托牌堆已空');
    room.market.push({ ...commission, status: 'available', enabled: eventId !== 'E08' || i === 0, completedBy: null });
  }
  if (eventId === 'E08') addLog(room, '封闭仓库生效：第 2 张公开委托不可完成。');

  room.phase = 'actions';
  room.circle = 1;
  room.turnIndex = 0;
  normalizeActionTurn(room);
}

function finishActionPhase(room) {
  for (const player of room.players) {
    for (const token of player.actionTokens) {
      if (token.status === 'available') token.status = 'expired';
    }
  }
  if (room.round === 6) {
    room.status = 'finished';
    room.phase = 'finished';
    room.winnerId = determineWinner(room).id;
    const winner = playerById(room, room.winnerId);
    addLog(room, `六轮结束。${winner.name} 获得地表通行许可证，成为最终赢家。`);
  } else {
    room.phase = 'negotiation';
    room.tradeCursor = 0;
    room.pendingTrade = null;
    room.negotiationDeadlineAt = Date.now() + 180000;
    addLog(room, `第 ${room.round} 轮行动结束，进入最多 3 分钟自由谈判。`);
  }
}

function startTradeConfirmation(room) {
  if (room.phase !== 'negotiation') throw new Error('当前不是自由谈判阶段');
  room.phase = 'trade';
  room.negotiationDeadlineAt = null;
  room.tradeCursor = 0;
  room.pendingTrade = null;
  normalizeTradeCursor(room);
  addLog(room, `自由谈判结束，进入正式签约确认；按本轮起始玩家顺时针依次确认。`);
}

function normalizeActionTurn(room) {
  while (room.phase === 'actions') {
    if (room.turnIndex >= room.players.length) {
      if (room.circle === 1) {
        room.circle = 2;
        room.turnIndex = 0;
        continue;
      }
      finishActionPhase(room);
      return;
    }
    const player = playerAt(room, room.turnIndex);
    const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
    if (player[key] !== 'pending') {
      room.turnIndex += 1;
      continue;
    }
    if (availableTokens(player).length === 0) {
      player[key] = 'no-token';
      room.turnIndex += 1;
      continue;
    }
    return;
  }
}

function advanceActionTurn(room) {
  room.turnIndex += 1;
  normalizeActionTurn(room);
}

function assertActionTurn(room, playerId) {
  if (room.status !== 'playing' || room.phase !== 'actions') throw new Error('当前不是行动阶段');
  const active = playerAt(room, room.turnIndex);
  if (!active || active.id !== playerId) throw new Error('还没有轮到你行动');
  const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
  if (active[key] !== 'pending') throw new Error('本圈已经处理过');
  if (availableTokens(active).length === 0) throw new Error('没有可用行动权');
  return active;
}

function completeAction(room, player, actionName) {
  player.completedActions += 1;
  if (player.completedActions === 2 && !player.chainRewardClaimed) {
    const base = room.currentEvent?.id === 'E03' ? 3 : 2;
    const roleBonus = player.roleId === 'margaret' ? 1 : 0;
    const bonus = base + roleBonus;
    player.coins += bonus;
    player.chainRewardClaimed = true;
    addLog(room, `${player.name} 完成第 2 次真实行动，获得连续行动奖励 +${bonus} 金币。`);
  }
  const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
  player[key] = 'acted';
  addLog(room, `${player.name} 完成行动：${actionName}。`);
}

function executeAction(room, player, action) {
  const eventId = room.currentEvent?.id;
  if (action.type === 'WORK') {
    consumeToken(player, 'consumed');
    let income = 3;
    if (eventId === 'E01') income += 1;
    if (eventId === 'E06') income -= 1;
    income = Math.max(1, income);
    if (player.roleId === 'ron' && player.workCountThisRound === 0) income += 1;
    player.workCountThisRound += 1;
    player.coins += income;
    completeAction(room, player, `工作（+${income} 金币）`);
    return;
  }

  if (action.type === 'COMMISSION') {
    if (player.commissionCountThisRound >= 1) throw new Error('每位玩家每轮最多完成 1 张委托');
    const card = room.market.find((item) => item.id === action.commissionId && item.status === 'available');
    if (!card) throw new Error('这张委托已被完成或不存在');
    if (!card.enabled) throw new Error('封闭仓库中的第 2 张委托不可完成');
    let fee = card.cost + (eventId === 'E05' ? 1 : 0);
    if (player.roleId === 'edmund' && player.commissionCountThisRound === 0) fee = Math.max(0, fee - 1);
    if (player.coins < fee) throw new Error(`金币不足：需要 ${fee} 金币`);
    consumeToken(player, 'consumed');
    player.coins -= fee;
    let reward = card.reward + (eventId === 'E02' ? 1 : 0);
    player.coins += reward;
    if (player.roleId === 'erin' && player.commissionCountThisRound === 0) {
      player.coins += 1;
      reward += 1;
    }
    player.commissionCountThisRound += 1;
    player.commissionCount += 1;
    card.status = 'completed';
    card.completedBy = player.id;
    completeAction(room, player, `委托「${card.name}」（支付 ${fee}，获得 ${reward}）`);
    return;
  }

  if (action.type === 'INVESTIGATE') {
    if (room.round >= 6) throw new Error('第 6 轮不能调查');
    if (player.investigatedThisRound) throw new Error('每位玩家每轮最多调查 1 次');
    consumeToken(player, 'consumed');
    const income = player.roleId === 'noah' ? 3 : 2;
    player.coins += income;
    player.investigatedThisRound = true;
    player.peekedEventId = room.eventDeck[0] || null;
    completeAction(room, player, `调查（+${income} 金币）`);
    addLog(room, `${player.name} 调查了下一轮事件。`);
    return;
  }
  throw new Error('未知行动类型');
}

function normalizeTradeCursor(room) {
  while (room.phase === 'trade' && room.tradeCursor < room.players.length) {
    const player = playerAt(room, room.tradeCursor);
    if (player.tradeTurnDone || player.tradedThisRound) {
      player.tradeTurnDone = true;
      room.tradeCursor += 1;
      continue;
    }
    return;
  }
  if (room.phase === 'trade' && room.tradeCursor >= room.players.length) {
    room.phase = 'round_end';
    room.pendingTrade = null;
    addLog(room, `第 ${room.round} 轮交易确认结束。`);
  }
}

function tradeEligibleTargets(room, initiator) {
  const currentOffset = room.tradeCursor;
  return room.players.filter((p) => {
    const offset = (room.players.indexOf(p) - room.startPlayerIndex + room.players.length) % room.players.length;
    return p.id !== initiator.id && !p.tradedThisRound && !p.tradeTurnDone && offset > currentOffset;
  });
}

function applyTradeCommand(room, playerId, command) {
  if (room.phase !== 'trade' || room.status !== 'playing') throw new Error('当前不是交易阶段');
  const initiator = playerAt(room, room.tradeCursor);
  if (!initiator) throw new Error('交易阶段已结束');

  if (command.type === 'TRADE_SKIP') {
    if (playerId !== initiator.id) throw new Error('只有当前顺位玩家可以跳过');
    initiator.tradeTurnDone = true;
    addLog(room, `${initiator.name} 跳过本轮签约。`);
    room.tradeCursor += 1;
    normalizeTradeCursor(room);
    return;
  }

  if (command.type === 'TRADE_PROPOSE') {
    if (playerId !== initiator.id) throw new Error('只有当前顺位玩家可以发起交易');
    if (room.pendingTrade) throw new Error('当前已有待确认交易');
    const target = playerById(room, command.targetId);
    if (!target || !tradeEligibleTargets(room, initiator).some((p) => p.id === target.id)) {
      throw new Error('对方已失去签约资格或顺位已过');
    }
    const price = Number(command.price);
    if (!Number.isInteger(price) || price < 1 || price > 8) throw new Error('成交价格必须为 1—8 金币整数');
    const buyerId = command.direction === 'buy' ? initiator.id : target.id;
    const sellerId = command.direction === 'buy' ? target.id : initiator.id;
    const buyer = playerById(room, buyerId);
    if (!buyer || buyer.coins < price) throw new Error('买方金币不足，不能签约');
    room.pendingTrade = { initiatorId: initiator.id, targetId: target.id, buyerId, sellerId, price };
    addLog(room, `${initiator.name} 向 ${target.name} 提出下一轮行动权交易：${price} 金币，等待确认。`);
    return;
  }

  if (command.type === 'TRADE_WITHDRAW') {
    const pending = room.pendingTrade;
    if (!pending || playerId !== pending.initiatorId) throw new Error('只有交易发起者可以撤回提议');
    const proposer = playerById(room, pending.initiatorId);
    proposer.tradeTurnDone = true;
    room.pendingTrade = null;
    addLog(room, `${proposer.name} 撤回交易提议并跳过本轮签约。`);
    room.tradeCursor += 1;
    normalizeTradeCursor(room);
    return;
  }

  if (command.type === 'TRADE_ACCEPT' || command.type === 'TRADE_DECLINE') {
    const pending = room.pendingTrade;
    if (!pending || playerId !== pending.targetId) throw new Error('你不是这笔交易的确认方');
    const proposer = playerById(room, pending.initiatorId);
    const target = playerById(room, pending.targetId);
    if (command.type === 'TRADE_DECLINE') {
      proposer.tradeTurnDone = true;
      room.pendingTrade = null;
      addLog(room, `${target.name} 拒绝交易；${proposer.name} 本轮签约顺位结束。`);
      room.tradeCursor += 1;
      normalizeTradeCursor(room);
      return;
    }
    const buyer = playerById(room, pending.buyerId);
    const seller = playerById(room, pending.sellerId);
    if (!buyer || !seller || buyer.coins < pending.price) throw new Error('买方余额变化，无法完成交易');
    buyer.coins -= pending.price;
    seller.coins += pending.price;
    buyer.tradedThisRound = true;
    seller.tradedThisRound = true;
    buyer.tradeTurnDone = true;
    seller.tradeTurnDone = true;
    seller.soldCount += 1;
    const contract = {
      id: makeId('T'), signRound: room.round, executeRound: room.round + 1,
      buyerId: buyer.id, sellerId: seller.id, price: pending.price, status: 'pending',
    };
    room.contracts.push(contract);
    for (const p of [buyer, seller]) {
      if (p.roleId === 'villa') {
        p.coins += 1;
        addLog(room, `${p.name} 触发维拉技能：合法完成交易 +1 金币。`);
      }
    }
    room.pendingTrade = null;
    addLog(room, `交易成交：${seller.name} 以 ${pending.price} 金币出售第 ${room.round + 1} 轮基础行动权给 ${buyer.name}。`);
    room.tradeCursor += 1;
    normalizeTradeCursor(room);
    return;
  }
  throw new Error('未知交易指令');
}

function determineWinner(room) {
  const start = room.roundSixStartPlayerIndex ?? room.startPlayerIndex;
  const order = room.players.map((player, index) => ({
    ...player,
    tieOffset: (index - start + room.players.length) % room.players.length,
  }));
  order.sort((a, b) =>
    b.coins - a.coins ||
    b.commissionCount - a.commissionCount ||
    b.soldCount - a.soldCount ||
    a.tieOffset - b.tieOffset
  );
  return order[0];
}

function applyCommand(room, playerId, command, rng = Math.random) {
  if (!playerById(room, playerId)) throw new Error('玩家身份无效');
  if (!command || typeof command.type !== 'string') throw new Error('指令无效');

  if (command.type === 'START_GAME') {
    startGame(room, playerId, rng);
    return;
  }

  if (room.phase === 'actions') {
    const player = assertActionTurn(room, playerId);
    const circleKey = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
    if (command.type === 'DEFER') {
      if (room.circle !== 1) throw new Error('只有第一圈允许暂缓行动');
      player.firstCircleStatus = 'deferred';
      addLog(room, `${player.name} 暂缓第一圈行动权，保留至第二圈；未扣除行动权。`);
      advanceActionTurn(room);
      return;
    }
    if (command.type === 'ABANDON') {
      consumeToken(player, 'forfeited');
      player[circleKey] = 'forfeited';
      addLog(room, `${player.name} 明确放弃 1 枚行动权。`);
      advanceActionTurn(room);
      return;
    }
    if (command.type === 'END_ACTION') {
      if (room.circle !== 2) throw new Error('第一圈必须选择行动、暂缓或明确放弃');
      player.secondCircleStatus = 'ended';
      addLog(room, `${player.name} 结束本轮行动；未使用的行动权将在轮末自然到期。`);
      advanceActionTurn(room);
      return;
    }
    if (command.type === 'ACT') {
      executeAction(room, player, command.action || {});
      advanceActionTurn(room);
      return;
    }
    throw new Error('行动阶段不支持该指令');
  }

  if (room.phase === 'negotiation') {
    if (command.type !== 'START_TRADE_CONFIRMATION') throw new Error('自由谈判阶段只能由房主开始正式签约');
    if (playerId !== room.hostId) throw new Error('只有房主可以提前结束谈判');
    startTradeConfirmation(room);
    return;
  }

  if (room.phase === 'trade') {
    applyTradeCommand(room, playerId, command);
    return;
  }

  if (command.type === 'ADVANCE_ROUND') {
    if (playerId !== room.hostId) throw new Error('只有房主可以推进轮次');
    if (room.phase !== 'round_end') throw new Error('当前轮次尚未完成');
    room.commissionDiscard.push(...room.market.map((card) => card.id));
    room.market = [];
    room.startPlayerIndex = (room.startPlayerIndex + 1) % room.players.length;
    addLog(room, `起始玩家标记顺时针移交。准备进入第 ${room.round + 1} 轮。`);
    startRound(room, room.round + 1, rng);
    return;
  }

  throw new Error('当前阶段不支持该指令');
}

function makeView(room, playerId) {
  const me = playerById(room, playerId);
  if (!me) throw new Error('玩家身份无效');
  const activeActionPlayer = room.phase === 'actions' ? playerAt(room, room.turnIndex) : null;
  const activeTradePlayer = room.phase === 'trade' ? playerAt(room, room.tradeCursor) : null;
  const role = me.roleId ? ROLE_BY_ID[me.roleId] : null;
  const privateEvent = me.peekedEventId ? EVENT_BY_ID[me.peekedEventId] : null;
  const contracts = room.contracts.map((contract) => ({
    ...contract,
    buyerName: playerById(room, contract.buyerId)?.name || '未知玩家',
    sellerName: playerById(room, contract.sellerId)?.name || '未知玩家',
  }));
  return {
    code: room.code,
    status: room.status,
    maxPlayers: room.maxPlayers,
    hostId: room.hostId,
    round: room.round,
    phase: room.phase,
    circle: room.circle,
    startPlayerId: room.players[room.startPlayerIndex]?.id || null,
    turnPlayerId: activeActionPlayer?.id || null,
    tradeTurnPlayerId: activeTradePlayer?.id || null,
    negotiationDeadlineAt: room.negotiationDeadlineAt,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, isHost: p.isHost, role: p.roleId ? ROLE_BY_ID[p.roleId] : null,
      coins: p.coins, commissionCount: p.commissionCount, soldCount: p.soldCount,
      availableActions: availableTokens(p).length, completedActions: p.completedActions,
      firstCircleStatus: p.firstCircleStatus, secondCircleStatus: p.secondCircleStatus,
      tradedThisRound: p.tradedThisRound,
    })),
    currentEvent: room.currentEvent,
    market: room.market,
    pendingTrade: room.pendingTrade ? {
      ...room.pendingTrade,
      initiatorName: playerById(room, room.pendingTrade.initiatorId)?.name,
      targetName: playerById(room, room.pendingTrade.targetId)?.name,
      buyerName: playerById(room, room.pendingTrade.buyerId)?.name,
      sellerName: playerById(room, room.pendingTrade.sellerId)?.name,
    } : null,
    tradeEligibleTargets: activeTradePlayer?.id === playerId ? tradeEligibleTargets(room, activeTradePlayer).map((p) => ({ id: p.id, name: p.name })) : [],
    contracts,
    my: {
      id: me.id, name: me.name, isHost: me.isHost, role,
      coins: me.coins, availableActions: availableTokens(me).length,
      completedActions: me.completedActions,
      commissionCountThisRound: me.commissionCountThisRound,
      investigatedThisRound: me.investigatedThisRound,
      firstCircleStatus: me.firstCircleStatus,
      secondCircleStatus: me.secondCircleStatus,
      canAct: activeActionPlayer?.id === me.id,
      canTrade: activeTradePlayer?.id === me.id,
      isTradeRecipient: room.pendingTrade?.targetId === me.id,
      privateEvent,
    },
    winner: room.status === 'finished' ? (() => {
      const w = determineWinner(room);
      return { id: w.id, name: w.name, coins: w.coins, commissionCount: w.commissionCount, soldCount: w.soldCount };
    })() : null,
    logs: room.logs.slice(-35),
  };
}

module.exports = {
  ROLES, EVENTS, COMMISSIONS, createRoom, joinRoom, startGame,
  applyCommand, makeView, determineWinner, availableTokens, startTradeConfirmation,
};
