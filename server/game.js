'use strict';

const { randomUUID } = require('node:crypto');

const MAX_ROUNDS = 12;
const investigationLimit = player => player.roleId === 'noah' ? 4 : 2;
const ROLES = [
  { id: 'ron', name: '罗恩', title: '机械工人', skill: '每轮第 1 次工作额外 +1 金币', image: '/assets/role-ron.webp' },
  { id: 'villa', name: '维拉', title: '黑市商人', skill: '每轮合法完成 1 笔行动权交易，立即获得 1 金币', image: '/assets/role-villa.webp' },
  { id: 'edmund', name: '埃德蒙', title: '银行家', skill: '每轮第 1 次成功完成公共或私人委托，实际支付费用 -1，最低 0', image: '/assets/role-edmund.webp' },
  { id: 'erin', name: '艾琳', title: '地下信使', skill: '每轮第 1 次成功完成委托，额外 +1 金币', image: '/assets/role-erin.webp' },
  { id: 'noah', name: '诺亚', title: '情报贩子', skill: '整局最多调查 4 次；每次调查额外获得 1 金币，并获得随机情报卡', image: '/assets/role-noah.webp' },
  { id: 'margaret', name: '玛格丽特', title: '工厂主管', skill: '每轮真实完成 2 次行动时，连续行动奖励额外 +1 金币', image: '/assets/role-margaret.webp' },
];

const EVENTS = [
  { id: 'E01', name: '产业复苏', effect: '本轮所有工作行动收入 +1 金币。', image: '/assets/event-e01.webp' },
  { id: 'E02', name: '物流畅通', effect: '本轮所有公共与私人委托报酬 +1 金币。', image: '/assets/event-e02.webp' },
  { id: 'E03', name: '双班补贴', effect: '本轮连续行动基础奖励 +1 金币（由 2 变为 3）。', image: '/assets/event-e03.webp' },
  { id: 'E04', name: '紧急征税', effect: '揭示时每名玩家向银行交 1 金币；不足则交出全部现有金币，不负债。', image: '/assets/event-e04.webp' },
  { id: 'E05', name: '设备维修', effect: '本轮所有公共与私人委托费用 +1 金币。', image: '/assets/event-e05.webp' },
  { id: 'E06', name: '工作限薪', effect: '本轮所有工作行动的随机基础收入 -1 金币，最低 1。', image: '/assets/event-e06.webp' },
  { id: 'E07', name: '最低保障', effect: '揭示时金币 ≤5 的玩家立即从银行获得 2 金币；资格按发钱前余额判定。', image: '/assets/event-e07.webp' },
  { id: 'E08', name: '封闭仓库', effect: '本轮公开 2 张委托，但第 2 张不可竞拍，公开后弃置。', image: '/assets/event-e08.webp' },
  { id: 'E09', name: '能源配给', effect: '本轮工作收入 -1 金币（最低 1）；所有公共与私人委托报酬 +1 金币。', image: '/assets/event-e09.webp' },
  { id: 'E10', name: '黑市热潮', effect: '本轮公共委托报酬额外 +1 金币。', image: '/assets/event-e10.webp' },
  { id: 'E11', name: '地下广播', effect: '本轮每笔成功的行动权交易，买卖双方各从银行获得 1 金币。', image: '/assets/event-e11.webp' },
  { id: 'E12', name: '中央清算', effect: '本轮行动权市场关闭时，金币 ≥15 的玩家向银行缴纳 2 金币；不足则交出全部现有金币。', image: '/assets/event-e12.webp' },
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
  { id: 'C09', name: '拆解巡逻无人机', cost: 1, reward: 6, image: '/assets/commission-c09.webp' },
  { id: 'C10', name: '运送净水滤芯', cost: 2, reward: 7, image: '/assets/commission-c10.webp' },
  { id: 'C11', name: '回收旧电池组', cost: 0, reward: 4, image: '/assets/commission-c11.webp' },
  { id: 'C12', name: '修复通风系统', cost: 3, reward: 8, image: '/assets/commission-c12.webp' },
];

const INTEL_EVENTS = [
  { id: 'I07', type: 'event', name: '空头消息', effect: '线索落空，本次事件没有金币变化。', delta: 0, image: '/assets/card-back-blue.webp' },
  { id: 'I01', type: 'event', name: '废料红包', effect: '从废弃售货机里找到零钱，立即获得 2 金币。', delta: 2, image: '/assets/event-e01.webp' },
  { id: 'I02', type: 'event', name: '临时补贴', effect: '黑市中介发来补贴，立即获得 1 金币。', delta: 1, image: '/assets/event-e02.webp' },
  { id: 'I03', type: 'event', name: '意外货款', effect: '一笔被遗忘的货款到账，立即获得 3 金币。', delta: 3, image: '/assets/event-e07.webp' },
  { id: 'I04', type: 'event', name: '巡逻罚单', effect: '巡逻队开出罚单，立即失去 1 金币；金币不足则降至 0。', delta: -1, image: '/assets/event-e04.webp' },
  { id: 'I05', type: 'event', name: '设备损耗', effect: '随身设备损坏，立即失去 2 金币；金币不足则降至 0。', delta: -2, image: '/assets/event-e05.webp' },
  { id: 'I06', type: 'event', name: '黑市诈骗', effect: '遭遇假中介，立即失去 3 金币；金币不足则降至 0。', delta: -3, image: '/assets/event-e06.webp' },
];

const PRIVATE_COMMISSIONS = [
  { id: 'P07', type: 'privateCommission', name: '整理旧零件', cost: 0, reward: 3, effect: '整理废弃零件并交给回收站。', image: '/assets/card-back-ochre.webp' },
  { id: 'P01', type: 'privateCommission', name: '回收废线缆', cost: 0, reward: 3, effect: '把废线缆送到回收站。', image: '/assets/commission-c01.webp' },
  { id: 'P02', type: 'privateCommission', name: '送达净水滤芯', cost: 1, reward: 4, effect: '将净水滤芯送到居民区。', image: '/assets/commission-c02.webp' },
  { id: 'P03', type: 'privateCommission', name: '搜集废弃芯片', cost: 1, reward: 5, effect: '从旧终端中拆出可用芯片。', image: '/assets/commission-c03.webp' },
  { id: 'P04', type: 'privateCommission', name: '维修照明灯组', cost: 2, reward: 5, effect: '恢复一段地下通道的照明。', image: '/assets/commission-c04.webp' },
  { id: 'P05', type: 'privateCommission', name: '清理通风口', cost: 2, reward: 6, effect: '清除通风口的堵塞物。', image: '/assets/commission-c06.webp' },
  { id: 'P06', type: 'privateCommission', name: '传递密封药剂', cost: 3, reward: 6, effect: '把药剂安全送到指定诊所。', image: '/assets/commission-c05.webp' },
];

const INTEL_DECK_CARDS = [...INTEL_EVENTS.map((c) => c.id), ...PRIVATE_COMMISSIONS.map((c) => c.id)];
const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));
const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
const COMMISSION_BY_ID = Object.fromEntries(COMMISSIONS.map((c) => [c.id, c]));
const INTEL_BY_ID = Object.fromEntries([...INTEL_EVENTS, ...PRIVATE_COMMISSIONS].map((c) => [c.id, c]));

function shuffle(items, rng = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function makeId(prefix = '') { return `${prefix}${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`; }
function makeRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}
function createPlayer(name, isHost = false) {
  return {
    id: makeId('P'), name: String(name || '幸存者').trim().slice(0, 12) || '幸存者', isHost,
    roleId: null, coins: 5, commissionCount: 0, soldCount: 0, actionTokens: [],
    completedActions: 0, workCountThisRound: 0, commissionCountThisRound: 0,
    investigationCount: 0, investigatedThisRound: false, privateCommissions: [], lastIntel: null,
    chainRewardClaimed: false, firstCircleStatus: 'pending', secondCircleStatus: 'pending', tradedThisRound: false,
  };
}
function createRoom({ hostName, maxPlayers = 6 } = {}) {
  if (!Number.isInteger(maxPlayers) || maxPlayers < 3 || maxPlayers > 6) throw new Error('房间人数必须为 3—6 人');
  const host = createPlayer(hostName || '房主', true);
  const room = {
    code: makeRoomCode(), hostId: host.id, maxPlayers, status: 'lobby', players: [host], round: 0,
    startPlayerIndex: 0, roundTwelveStartPlayerIndex: null, phase: 'lobby', circle: 1, turnIndex: 0,
    currentEvent: null, eventDeck: [], commissionDeck: [], commissionDiscard: [], intelDeck: [],
    market: [], auctionSubmissions: {}, auctionDeadlineAt: null, auctionResults: [],
    contracts: [], tradeMarket: { deadlineAt: null, listings: [] }, winnerId: null,
    logs: [{ id: makeId('L'), text: '第零贸易城连接成功。等待其他幸存者加入。', time: Date.now() }],
    chatMessages: [], createdAt: Date.now(), revision: 0, gameEpoch: 0,
  };
  return { room, playerId: host.id };
}
function joinRoom(room, name) {
  if (!room || room.status !== 'lobby') throw new Error('该房间已开始或不存在');
  if (room.players.length >= room.maxPlayers) throw new Error('房间已满');
  const player = createPlayer(name, false); room.players.push(player); addLog(room, `${player.name} 加入了房间。`); return player.id;
}
function addLog(room, text) {
  room.logs.push({ id: makeId('L'), text, time: Date.now() });
  if (room.logs.length > 100) room.logs = room.logs.slice(-100);
}
function playerById(room, playerId) { return room.players.find((p) => p.id === playerId); }
function playerAt(room, offset) { return room.players[(room.startPlayerIndex + offset) % room.players.length]; }
function availableTokens(player) { return player.actionTokens.filter((token) => token.status === 'available'); }
function consumeToken(player, finalStatus = 'consumed') {
  const token = availableTokens(player)[0];
  if (!token) throw new Error('没有可用行动权');
  token.status = finalStatus; return token;
}
function tieOffset(room, player) { return (room.players.indexOf(player) - room.startPlayerIndex + room.players.length) % room.players.length; }
function effectiveCommissionCost(room, player, card, bid = null) {
  const raw = bid == null ? card.cost : bid;
  const eventAdjusted = bid == null ? raw + (room.currentEvent?.id === 'E05' ? 1 : 0) : raw;
  const discounted = player.roleId === 'edmund' && player.commissionCountThisRound === 0 ? eventAdjusted - 1 : eventAdjusted;
  return Math.max(0, discounted);
}
function commissionReward(room, player, card) {
  let reward = card.reward;
  if (room.currentEvent?.id === 'E02' || room.currentEvent?.id === 'E09' || (room.currentEvent?.id === 'E10' && card.id.startsWith('C'))) reward += 1;
  if (player.roleId === 'erin' && player.commissionCountThisRound === 0) reward += 1;
  return reward;
}
function payAndCompleteCommission(room, player, card, paidAmount, sourceLabel) {
  if (player.commissionCountThisRound >= 1) throw new Error('每位玩家每轮公共与私人委托合计最多完成 1 张');
  if (player.coins < paidAmount) throw new Error(`金币不足：需要 ${paidAmount} 金币`);
  consumeToken(player, 'consumed');
  player.coins -= paidAmount;
  const reward = commissionReward(room, player, card);
  player.coins += reward;
  player.commissionCountThisRound += 1;
  player.commissionCount += 1;
  player.completedActions += 1;
  addLog(room, `${player.name} 完成${sourceLabel}「${card.name}」（支付 ${paidAmount}，获得 ${reward}）。`);
  awardChainIfReady(room, player);
}
function awardChainIfReady(room, player) {
  if (player.completedActions === 2 && !player.chainRewardClaimed) {
    const base = room.currentEvent?.id === 'E03' ? 3 : 2;
    const bonus = base + (player.roleId === 'margaret' ? 1 : 0);
    player.coins += bonus; player.chainRewardClaimed = true;
    addLog(room, `${player.name} 完成第 2 次真实行动，获得连续行动奖励 +${bonus} 金币。`);
  }
}
function completeNormalAction(room, player, actionName) {
  player.completedActions += 1;
  awardChainIfReady(room, player);
  const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
  player[key] = 'acted';
  addLog(room, `${player.name} 完成行动：${actionName}。`);
}

function startGame(room, playerId, rng = Math.random, forcedRoleIds = null) {
  if (room.status !== 'lobby') throw new Error('游戏已经开始');
  if (playerId !== room.hostId) throw new Error('只有房主可以开始游戏');
  if (room.players.length < 3) throw new Error('至少需要 3 名玩家才能开始');
  const roleIds = forcedRoleIds || shuffle(ROLES.map((r) => r.id), rng).slice(0, room.players.length);
  if (new Set(roleIds).size !== room.players.length || roleIds.some((id) => !ROLE_BY_ID[id])) throw new Error('角色分配无效');
  room.players.forEach((p, index) => { p.roleId = roleIds[index]; });
  room.eventDeck = shuffle(EVENTS.map((e) => e.id), rng);
  room.commissionDeck = shuffle(COMMISSIONS.map((c) => c.id), rng);
  room.commissionDiscard = [];
  room.intelDeck = shuffle(INTEL_DECK_CARDS, rng);
  room.contracts = []; room.round = 1; room.startPlayerIndex = 0; room.status = 'playing';
  addLog(room, '十二轮交易周期启动。每位玩家获得 5 金币与一张公开角色卡。');
  startRound(room, 1, rng);
}

function startRound(room, round, rng = Math.random) {
  if (round > MAX_ROUNDS) throw new Error('已达到最终轮次');
  room.round = round; room.phase = 'distribution'; room.circle = 1; room.turnIndex = 0;
  room.currentEvent = null; room.market = []; room.auctionSubmissions = {}; room.auctionResults = [];
  room.auctionDeadlineAt = null; room.tradeMarket = { deadlineAt: null, listings: [] };
  if (round === MAX_ROUNDS) room.roundTwelveStartPlayerIndex = room.startPlayerIndex;
  for (const player of room.players) {
    player.actionTokens = [{ id: makeId('A'), source: 'base', ownerId: player.id, status: 'available' }];
    player.completedActions = 0; player.workCountThisRound = 0; player.commissionCountThisRound = 0;
    player.investigatedThisRound = false; player.chainRewardClaimed = false;
    player.firstCircleStatus = 'pending'; player.secondCircleStatus = 'pending'; player.tradedThisRound = false;
    player.privateCommissions = player.privateCommissions.filter((card) => card.expiresRound >= round);
  }
  for (const contract of room.contracts) {
    if (contract.status !== 'pending' || contract.executeRound !== round) continue;
    const seller = playerById(room, contract.sellerId); const buyer = playerById(room, contract.buyerId);
    const baseIndex = seller?.actionTokens.findIndex((token) => token.source === 'base' && token.status === 'available') ?? -1;
    if (!seller || !buyer || baseIndex < 0) throw new Error('契约履约失败：找不到卖方基础行动权');
    seller.actionTokens.splice(baseIndex, 1);
    buyer.actionTokens.push({ id: makeId('A'), source: 'purchased', ownerId: buyer.id, originalOwnerId: seller.id, contractId: contract.id, status: 'available' });
    contract.status = 'fulfilled';
    addLog(room, `第 ${round} 轮契约履行：${seller.name} 的基础行动权移交给 ${buyer.name}。`);
  }
  const distributed = room.players.reduce((sum, p) => sum + availableTokens(p).length, 0);
  if (distributed !== room.players.length || room.players.some((p) => availableTokens(p).length > 2)) throw new Error('行动权守恒校验失败');

  const eventId = room.eventDeck.shift();
  room.currentEvent = EVENT_BY_ID[eventId] || null;
  if (!room.currentEvent) throw new Error('事件牌堆已空');
  addLog(room, `第 ${round} 轮事件揭示：${room.currentEvent.name}。`);
  if (eventId === 'E04') {
    for (const p of room.players) { const tax = Math.min(1, p.coins); p.coins -= tax; addLog(room, `${p.name} 缴纳紧急税 ${tax} 金币。`); }
  }
  if (eventId === 'E07') {
    for (const p of room.players) if (p.coins <= 5) { p.coins += 2; addLog(room, `${p.name} 获得最低保障 +2 金币。`); }
  }
  if (room.commissionDeck.length < 2 && room.commissionDiscard.length) {
    room.commissionDeck = shuffle([...room.commissionDeck, ...room.commissionDiscard], rng); room.commissionDiscard = [];
  }
  for (let i = 0; i < 2; i += 1) {
    if (!room.commissionDeck.length) { room.commissionDeck = shuffle(room.commissionDiscard, rng); room.commissionDiscard = []; }
    const commissionId = room.commissionDeck.shift(); const commission = COMMISSION_BY_ID[commissionId];
    if (!commission) throw new Error('委托牌堆已空');
    const startPrice = Math.max(1, commission.cost + (eventId === 'E05' ? 1 : 0));
    room.market.push({ ...commission, status: 'available', enabled: eventId !== 'E08' || i === 0, completedBy: null, auctionPrice: null, startPrice });
  }
  if (eventId === 'E08') addLog(room, '封闭仓库生效：第 2 张公开委托不可竞拍。');
  room.phase = 'auction'; room.auctionDeadlineAt = Date.now() + 45000;
  addLog(room, `第 ${round} 轮密封竞拍开始：每位玩家可对一张委托提交一次报价，45 秒后统一揭晓。`);
}

function resolveAuction(room) {
  if (room.phase !== 'auction') throw new Error('当前不是竞拍阶段');
  for (const player of room.players) if (!room.auctionSubmissions[player.id]) room.auctionSubmissions[player.id] = { playerId: player.id, commissionId: null, bid: 0, passed: true };
  const results = [];
  for (const card of room.market) {
    if (!card.enabled) { card.status = 'discarded'; results.push({ commissionId: card.id, commissionName: card.name, winnerId: null, winnerName: null, bid: null, result: '封闭仓库' }); continue; }
    const bids = Object.values(room.auctionSubmissions).filter((b) => b.commissionId === card.id && !b.passed);
    bids.sort((a, b) => b.bid - a.bid || tieOffset(room, playerById(room, a.playerId)) - tieOffset(room, playerById(room, b.playerId)));
    const winning = bids[0];
    if (!winning) { card.status = 'unsold'; results.push({ commissionId: card.id, commissionName: card.name, winnerId: null, winnerName: null, bid: null, result: '流拍' }); continue; }
    const winner = playerById(room, winning.playerId);
    const fee = effectiveCommissionCost(room, winner, card, winning.bid);
    if (!winner || availableTokens(winner).length < 1 || winner.commissionCountThisRound >= 1 || winner.coins < fee) {
      card.status = 'unsold'; results.push({ commissionId: card.id, commissionName: card.name, winnerId: null, winnerName: null, bid: null, result: '报价失效' }); continue;
    }
    card.status = 'completed'; card.completedBy = winner.id; card.auctionPrice = winning.bid;
    payAndCompleteCommission(room, winner, card, fee, '公共委托');
    results.push({ commissionId: card.id, commissionName: card.name, winnerId: winner.id, winnerName: winner.name, bid: winning.bid, paid: fee, result: '成交' });
  }
  room.auctionResults = results; room.auctionDeadlineAt = null; room.phase = 'actions'; room.circle = 1; room.turnIndex = 0;
  addLog(room, '密封竞拍揭晓，公共委托成交结果已公开。');
  normalizeActionTurn(room);
}

function applyEndRoundEvent(room) {
  if (room.currentEvent?.id === 'E12') {
    for (const p of room.players) if (p.coins >= 15) {
      const tax = Math.min(2, p.coins); p.coins -= tax; addLog(room, `${p.name} 缴纳中央清算税 ${tax} 金币。`);
    }
  }
}
function finishActionPhase(room) {
  for (const player of room.players) for (const token of player.actionTokens) if (token.status === 'available') token.status = 'expired';
  if (room.round === MAX_ROUNDS) {
    applyEndRoundEvent(room);
    room.status = 'finished'; room.phase = 'finished'; room.winnerId = determineWinner(room).id;
    const winner = playerById(room, room.winnerId); addLog(room, `十二轮结束。${winner.name} 获得地表通行许可证，成为最终赢家。`);
  } else {
    room.phase = 'trade'; room.tradeMarket = { deadlineAt: Date.now() + 60000, listings: [] };
    addLog(room, `第 ${room.round} 轮行动结束，公开行动权市场开放 60 秒。`);
  }
}
function closeTradeMarket(room) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  for (const listing of room.tradeMarket.listings) if (listing.status === 'open') listing.status = 'expired';
  room.tradeMarket.deadlineAt = null;
  applyEndRoundEvent(room);
  room.phase = 'round_end'; addLog(room, `第 ${room.round} 轮行动权市场关闭。`);
}

function normalizeActionTurn(room) {
  while (room.phase === 'actions') {
    if (room.turnIndex >= room.players.length) {
      if (room.circle === 1) { room.circle = 2; room.turnIndex = 0; continue; }
      finishActionPhase(room); return;
    }
    const player = playerAt(room, room.turnIndex);
    const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
    if (player[key] !== 'pending') { room.turnIndex += 1; continue; }
    if (!availableTokens(player).length) { player[key] = 'no-token'; room.turnIndex += 1; continue; }
    return;
  }
}
function advanceActionTurn(room) { room.turnIndex += 1; normalizeActionTurn(room); }
function assertActionTurn(room, playerId) {
  if (room.status !== 'playing' || room.phase !== 'actions') throw new Error('当前不是行动阶段');
  const active = playerAt(room, room.turnIndex);
  if (!active || active.id !== playerId) throw new Error('还没有轮到你行动');
  const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
  if (active[key] !== 'pending') throw new Error('本圈已经处理过');
  if (!availableTokens(active).length) throw new Error('没有可用行动权');
  return active;
}
function executeAction(room, player, action, rng = Math.random) {
  const eventId = room.currentEvent?.id;
  if (action.type === 'WORK') {
    consumeToken(player, 'consumed');
    const baseIncome = 1 + Math.floor(rng() * 3);
    let income = baseIncome;
    if (eventId === 'E01') income += 1;
    if (eventId === 'E06' || eventId === 'E09') income -= 1;
    income = Math.max(1, income);
    if (player.roleId === 'ron' && player.workCountThisRound === 0) income += 1;
    player.workCountThisRound += 1; player.coins += income;
    completeNormalAction(room, player, `工作（随机基础 ${baseIncome} 金币，实际 +${income} 金币）`); return;
  }
  if (action.type === 'INVESTIGATE') {
    if (room.round >= MAX_ROUNDS) throw new Error('第 12 轮不能调查');
    if (player.investigationCount >= investigationLimit(player)) throw new Error(`你整局最多调查 ${investigationLimit(player)} 次`);
    if (player.investigatedThisRound) throw new Error('每人每轮最多调查一次');
    if (!room.intelDeck.length) throw new Error('调查情报牌堆已空');
    const intelId = room.intelDeck.shift();
    consumeToken(player, 'consumed'); player.investigationCount += 1; player.investigatedThisRound = true;
    const intel = INTEL_BY_ID[intelId];
    if (intel.type === 'event') {
      const delta = intel.delta;
      const before = player.coins;
      player.coins = Math.max(0, before + delta);
      player.lastIntel = { ...intel, actualDelta: player.coins - before, obtainedRound: room.round, expiresRound: null, resolved: true };
      addLog(room, `${player.name} 调查获得「${intel.name}」，金币变化 ${player.coins - before >= 0 ? '+' : ''}${player.coins - before}。`);
    } else {
      const privateCard = { ...intel, expiresRound: Math.min(MAX_ROUNDS, room.round + 1) };
      player.privateCommissions.push(privateCard);
      player.lastIntel = { ...privateCard, obtainedRound: room.round, resolved: false };
      addLog(room, `${player.name} 调查获得一张私人委托「${intel.name}」，有效至第 ${privateCard.expiresRound} 轮结束。`);
    }
    if (player.roleId === 'noah') { player.coins += 1; addLog(room, `${player.name} 触发诺亚技能：调查额外 +1 金币。`); }
    completeNormalAction(room, player, `调查（${intel.name}）`); return;
  }
  if (action.type === 'PRIVATE_COMMISSION') {
    const card = player.privateCommissions.find((c) => c.id === action.commissionId);
    if (!card) throw new Error('没有这张私人委托');
    if (card.expiresRound < room.round) throw new Error('私人委托已过期');
    if (player.commissionCountThisRound >= 1) throw new Error('每位玩家每轮公共与私人委托合计最多完成 1 张');
    const fee = effectiveCommissionCost(room, player, card);
    if (player.coins < fee) throw new Error(`金币不足：需要 ${fee} 金币`);
    payAndCompleteCommission(room, player, card, fee, '私人委托');
    player.privateCommissions = player.privateCommissions.filter((c) => c.id !== card.id);
    completeNormalActionAfterCommission(room, player, `私人委托「${card.name}」`); return;
  }
  throw new Error('未知行动类型');
}
function completeNormalActionAfterCommission(room, player, actionName) {
  // payAndCompleteCommission already counted the action and chain reward; only mark the action circle.
  const key = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
  player[key] = 'acted'; addLog(room, `${player.name} 完成行动：${actionName}。`);
}

function openListing(room, player, price) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  if (room.round >= MAX_ROUNDS) throw new Error('最终轮不能出售下一轮行动权');
  if (player.tradedThisRound) throw new Error('你本轮已经完成一笔交易');
  if (!Number.isInteger(price) || price < 1 || price > 8) throw new Error('挂牌价格必须为 1—8 金币');
  if (room.contracts.some((c) => c.status === 'pending' && c.executeRound === room.round + 1 && c.sellerId === player.id)) throw new Error('你已经出售了下一轮基础行动权');
  if (room.tradeMarket.listings.some((l) => l.sellerId === player.id && l.status === 'open')) throw new Error('你已经有一张待成交挂牌');
  const listing = { id: makeId('M'), sellerId: player.id, sellerName: player.name, askPrice: price, status: 'open', offers: [] };
  room.tradeMarket.listings.push(listing); addLog(room, `${player.name} 挂牌出售第 ${room.round + 1} 轮基础行动权，底价 ${price} 金币。`);
}
function placeOffer(room, buyer, listingId, price) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  if (buyer.tradedThisRound) throw new Error('你本轮已经完成一笔交易');
  const listing = room.tradeMarket.listings.find((l) => l.id === listingId && l.status === 'open');
  if (!listing) throw new Error('挂牌不存在或已关闭');
  if (listing.sellerId === buyer.id) throw new Error('不能购买自己的行动权');
  if (!Number.isInteger(price) || price < 1 || price > 8) throw new Error('报价必须为 1—8 金币');
  if (price < listing.askPrice) throw new Error('报价不能低于卖方底价');
  if (buyer.coins < price) throw new Error('金币不足，无法提交该报价');
  for (const l of room.tradeMarket.listings) l.offers = l.offers.filter((o) => o.buyerId !== buyer.id);
  listing.offers.push({ id: makeId('O'), buyerId: buyer.id, buyerName: buyer.name, price, time: Date.now() });
  addLog(room, `${buyer.name} 对 ${listing.sellerName} 的行动权挂牌报价 ${price} 金币。`);
}
function acceptOffer(room, seller, listingId, offerId) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  const listing = room.tradeMarket.listings.find((l) => l.id === listingId && l.status === 'open');
  if (!listing || listing.sellerId !== seller.id) throw new Error('只有挂牌卖方可以接受报价');
  if (seller.tradedThisRound) throw new Error('你本轮已经完成一笔交易');
  const offer = listing.offers.find((o) => o.id === offerId);
  if (!offer) throw new Error('报价不存在或已撤回');
  const buyer = playerById(room, offer.buyerId);
  if (!buyer || buyer.tradedThisRound || buyer.coins < offer.price) throw new Error('买方已失去交易资格或余额不足');
  if (room.contracts.some((c) => c.status === 'pending' && c.executeRound === room.round + 1 && c.sellerId === seller.id)) throw new Error('卖方已出售下一轮基础行动权');
  buyer.coins -= offer.price; seller.coins += offer.price;
  buyer.tradedThisRound = true; seller.tradedThisRound = true; seller.soldCount += 1;
  const contract = { id: makeId('T'), signRound: room.round, executeRound: room.round + 1, buyerId: buyer.id, sellerId: seller.id, price: offer.price, status: 'pending' };
  room.contracts.push(contract); listing.status = 'accepted';
  if (buyer.roleId === 'villa' || seller.roleId === 'villa') {
    const villa = buyer.roleId === 'villa' ? buyer : seller; villa.coins += 1; addLog(room, `${villa.name} 触发维拉技能：合法完成交易 +1 金币。`);
  }
  if (room.currentEvent?.id === 'E11') { buyer.coins += 1; seller.coins += 1; addLog(room, '地下广播生效：本笔交易双方各获得 +1 金币。'); }
  for (const l of room.tradeMarket.listings) {
    if (l.sellerId === buyer.id && l.status === 'open') l.status = 'cancelled';
    l.offers = l.offers.filter((o) => o.buyerId !== seller.id && o.buyerId !== buyer.id);
  }
  addLog(room, `交易成交：${seller.name} 以 ${offer.price} 金币出售第 ${room.round + 1} 轮基础行动权给 ${buyer.name}。`);
}

function determineWinner(room) {
  const start = room.roundTwelveStartPlayerIndex ?? room.startPlayerIndex;
  const order = room.players.map((player, index) => ({ ...player, tieOffset: (index - start + room.players.length) % room.players.length }));
  order.sort((a, b) => b.coins - a.coins || b.commissionCount - a.commissionCount || b.soldCount - a.soldCount || a.tieOffset - b.tieOffset);
  return order[0];
}
function restartRoom(room, playerId) {
  if (playerId !== room.hostId) throw new Error('只有房主可以结束本局并重开');
  if (room.status === 'lobby') throw new Error('已经在等待大厅');
  const fresh = createRoom({ hostName: room.players.find(p => p.id === playerId).name, maxPlayers: room.maxPlayers }).room;
  const players = room.players.map(p => ({ ...createPlayer(p.name, p.id === room.hostId), id: p.id }));
  Object.assign(room, fresh, { code: room.code, hostId: room.hostId, players, createdAt: room.createdAt, revision: room.revision, gameEpoch: (room.gameEpoch ?? 0) + 1 });
  addLog(room, '房主已结束上一局；全员返回等待大厅，可以重新开始。');
}
function applyCommand(room, playerId, command, rng = Math.random) {
  const player = playerById(room, playerId);
  if (!player) throw new Error('玩家身份无效');
  if (!command || typeof command.type !== 'string') throw new Error('指令无效');
  if (command.type === 'RESTART_ROOM') { restartRoom(room, playerId); return; }
  if (command.type === 'START_GAME') { startGame(room, playerId, rng); return; }
  if (command.type === 'CHAT_MESSAGE') {
    if (!['auction', 'actions', 'trade', 'round_end'].includes(room.phase)) throw new Error('当前阶段不能发送消息');
    const message = String(command.message || '').trim().slice(0, 200);
    if (!message) throw new Error('消息不能为空');
    room.chatMessages.push({ id: makeId('C'), playerId, playerName: player.name, message, time: Date.now() });
    if (room.chatMessages.length > 60) room.chatMessages = room.chatMessages.slice(-60);
    return;
  }
  if (room.phase === 'auction') {
    if (command.type === 'AUCTION_SUBMIT') {
      if (room.auctionSubmissions[playerId]) throw new Error('你已经提交过本轮竞拍选择');
      const commissionId = command.commissionId || null;
      if (commissionId) {
        const card = room.market.find((c) => c.id === commissionId && c.enabled && c.status === 'available');
        if (!card) throw new Error('该委托不可竞拍');
        if (!availableTokens(player).length) throw new Error('你没有可用行动权，不能竞拍');
        if (player.commissionCountThisRound >= 1) throw new Error('你本轮已经完成委托');
        const bid = Number(command.bid);
        if (!Number.isSafeInteger(bid) || bid < card.startPrice) throw new Error(`报价必须为不低于 ${card.startPrice} 金币的整数`);
        const fee = effectiveCommissionCost(room, player, card, bid);
        if (player.coins < fee) throw new Error(`金币不足：中标后需要支付 ${fee} 金币`);
        room.auctionSubmissions[playerId] = { playerId, commissionId, bid, passed: false };
      } else room.auctionSubmissions[playerId] = { playerId, commissionId: null, bid: 0, passed: true };
      addLog(room, `${player.name} 已提交密封竞拍选择。`);
      if (Object.keys(room.auctionSubmissions).length >= room.players.length) resolveAuction(room);
      return;
    }
    if (command.type === 'AUCTION_RESOLVE') {
      if (playerId !== room.hostId) throw new Error('只有房主可以提前揭晓竞拍');
      if (Date.now() < room.auctionDeadlineAt && Object.keys(room.auctionSubmissions).length < room.players.length) throw new Error('须等待所有玩家提交或竞拍倒计时结束');
      resolveAuction(room); return;
    }
    throw new Error('竞拍阶段不支持该指令');
  }
  if (room.phase === 'actions') {
    const active = assertActionTurn(room, playerId);
    const circleKey = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
    if (command.type === 'ABANDON') {
      consumeToken(active, 'forfeited'); active[circleKey] = 'forfeited'; addLog(room, `${active.name} 明确放弃 1 枚行动权。`); advanceActionTurn(room); return;
    }
    if (command.type === 'END_ACTION') {
      if (room.circle !== 2) throw new Error('第一圈必须选择行动或明确放弃');
      active.secondCircleStatus = 'ended'; addLog(room, `${active.name} 结束本轮行动；未使用的行动权将在轮末自然到期。`); advanceActionTurn(room); return;
    }
    if (command.type === 'ACT') { executeAction(room, active, command.action || {}, rng); advanceActionTurn(room); return; }
    throw new Error('行动阶段不支持该指令');
  }
  if (room.phase === 'trade') {
    if (command.type === 'TRADE_LIST') { openListing(room, player, Number(command.askPrice)); return; }
    if (command.type === 'TRADE_OFFER') { placeOffer(room, player, command.listingId, Number(command.price)); return; }
    if (command.type === 'TRADE_ACCEPT_OFFER') { acceptOffer(room, player, command.listingId, command.offerId); return; }
    if (command.type === 'TRADE_CANCEL_LISTING') {
      const listing = room.tradeMarket.listings.find((l) => l.id === command.listingId && l.status === 'open' && l.sellerId === player.id);
      if (!listing) throw new Error('找不到你的有效挂牌'); listing.status = 'cancelled'; addLog(room, `${player.name} 撤回了行动权挂牌。`); return;
    }
    if (command.type === 'TRADE_WITHDRAW_OFFER') {
      let removed = false;
      for (const l of room.tradeMarket.listings) { const before = l.offers.length; l.offers = l.offers.filter((o) => !(o.buyerId === player.id && o.id === command.offerId)); if (before !== l.offers.length) removed = true; }
      if (!removed) throw new Error('找不到你的有效报价'); addLog(room, `${player.name} 撤回了行动权报价。`); return;
    }
    if (command.type === 'TRADE_CLOSE') {
      if (playerId !== room.hostId) throw new Error('只有房主可以提前关闭交易市场'); closeTradeMarket(room); return;
    }
    throw new Error('行动权市场不支持该指令');
  }
  if (command.type === 'ADVANCE_ROUND') {
    if (playerId !== room.hostId) throw new Error('只有房主可以推进轮次');
    if (room.phase !== 'round_end') throw new Error('当前轮次尚未完成');
    room.commissionDiscard.push(...room.market.map((card) => card.id)); room.market = [];
    room.startPlayerIndex = (room.startPlayerIndex + 1) % room.players.length;
    addLog(room, `起始玩家标记顺时针移交。准备进入第 ${room.round + 1} 轮。`);
    startRound(room, room.round + 1, rng); return;
  }
  throw new Error('当前阶段不支持该指令');
}

function makeView(room, playerId) {
  const me = playerById(room, playerId); if (!me) throw new Error('玩家身份无效');
  const activeActionPlayer = room.phase === 'actions' ? playerAt(room, room.turnIndex) : null;
  const role = me.roleId ? ROLE_BY_ID[me.roleId] : null;
  const publicContracts = room.contracts.map((c) => ({ ...c, buyerName: playerById(room, c.buyerId)?.name || '未知玩家', sellerName: playerById(room, c.sellerId)?.name || '未知玩家' }));
  const listings = room.tradeMarket.listings.map((l) => ({
    ...l, sellerName: playerById(room, l.sellerId)?.name || l.sellerName,
    offers: l.offers.map((o) => ({ ...o, buyerName: playerById(room, o.buyerId)?.name || o.buyerName })),
  }));
  return {
    code: room.code, revision: room.revision, gameEpoch: room.gameEpoch ?? 0, status: room.status, maxPlayers: room.maxPlayers, hostId: room.hostId,
    round: room.round, maxRounds: MAX_ROUNDS, phase: room.phase, circle: room.circle,
    startPlayerId: room.players[room.startPlayerIndex]?.id || null, turnPlayerId: activeActionPlayer?.id || null,
    auctionDeadlineAt: room.auctionDeadlineAt,
    auctionSubmittedCount: Object.keys(room.auctionSubmissions).length,
    auctionSubmitted: Boolean(room.auctionSubmissions[playerId]),
    myAuctionSubmission: room.auctionSubmissions[playerId] ? { ...room.auctionSubmissions[playerId] } : null,
    auctionResults: room.auctionResults,
    tradeMarket: { deadlineAt: room.tradeMarket.deadlineAt, listings },
    players: room.players.map((p) => ({
      id: p.id, name: p.name, isHost: p.isHost, role: p.roleId ? ROLE_BY_ID[p.roleId] : null,
      coins: p.coins, commissionCount: p.commissionCount, soldCount: p.soldCount,
      availableActions: availableTokens(p).length, completedActions: p.completedActions,
      firstCircleStatus: p.firstCircleStatus, secondCircleStatus: p.secondCircleStatus,
      tradedThisRound: p.tradedThisRound, investigationCount: p.investigationCount, investigationLimit: investigationLimit(p),
      privateCommissionCount: p.privateCommissions.length,
    })),
    currentEvent: room.currentEvent, market: room.market,
    contracts: publicContracts,
    my: {
      id: me.id, name: me.name, isHost: me.isHost, role, coins: me.coins,
      availableActions: availableTokens(me).length, completedActions: me.completedActions,
      commissionCountThisRound: me.commissionCountThisRound, investigationCount: me.investigationCount, investigationLimit: investigationLimit(me), investigatedThisRound: me.investigatedThisRound,
      canAct: activeActionPlayer?.id === me.id, lastIntel: me.lastIntel,
      privateCommissions: me.privateCommissions.map((c) => ({ ...c })),
      auctionSubmission: room.auctionSubmissions[playerId] ? { ...room.auctionSubmissions[playerId] } : null,
    },
    winner: room.status === 'finished' ? (() => { const w = determineWinner(room); return { id: w.id, name: w.name, coins: w.coins, commissionCount: w.commissionCount, soldCount: w.soldCount }; })() : null,
    logs: room.logs.slice(-35), chatMessages: room.chatMessages.slice(-30),
  };
}

module.exports = {
  MAX_ROUNDS, ROLES, EVENTS, COMMISSIONS, INTEL_EVENTS, PRIVATE_COMMISSIONS,
  createRoom, joinRoom, startGame, startRound, applyCommand, makeView, determineWinner,
  availableTokens, resolveAuction, closeTradeMarket,
};
