'use strict';

const { randomUUID } = require('node:crypto');

const MAX_ROUNDS = 16;
const TRINKETS = [
  {
    "id": "S01",
    "name": "废品加工机",
    "price": 4,
    "effect": "工作时可支付1金币，使基础收入翻倍，翻倍后最高8金币，再计算事件及角色奖励。每次工作可选择。",
    "tier": "small"
  },
  {
    "id": "S02",
    "name": "地下收音机",
    "price": 1,
    "effect": "竞拍提交前或交易阶段免费查看下一轮公共事件，每轮限1次；第16轮不可用。",
    "tier": "small"
  },
  {
    "id": "S03",
    "name": "黑市会员证",
    "price": 3,
    "effect": "竞拍时可选择使用，若中标实际支付费用减1，最低0。",
    "tier": "small"
  },
  {
    "id": "S04",
    "name": "备用工具箱",
    "price": 2,
    "effect": "工作随机抽取后可免费重抽一次，必须接受新结果；每轮限1次。",
    "tier": "small"
  },
  {
    "id": "S05",
    "name": "旧货储藏柜",
    "price": 2,
    "effect": "竞拍流拍后，在本人行动时或交易阶段支付1金币，独占保留一张流拍委托，下一轮作为私人委托完成，每轮限1次。",
    "tier": "small"
  },
  {
    "id": "S06",
    "name": "契约印章",
    "price": 5,
    "effect": "每轮最多买入一次且卖出一次下一轮基础行动权，允许同时完成两种交易。",
    "tier": "small"
  },
  {
    "id": "S07",
    "name": "固定工资单",
    "price": 0,
    "effect": "工作时可选择固定基础收入2金币，而非随机1—3。",
    "tier": "small"
  },
  {
    "id": "S08",
    "name": "私人委托券",
    "price": 3,
    "effect": "完成私人委托时费用减1，最低0；仍消耗行动权。",
    "tier": "small"
  },
  {
    "id": "S09",
    "name": "情报保险单",
    "price": 2,
    "effect": "每轮可选择免费保护一次调查，免除该次调查事件的负金币效果。",
    "tier": "small"
  },
  {
    "id": "S10",
    "name": "应急口粮票",
    "price": 1,
    "effect": "余额不超过5金币时，可选择固定基础收入3金币的工作，每轮限1次。",
    "tier": "small"
  },
  {
    "id": "S11",
    "name": "押金凭条",
    "price": 3,
    "effect": "每轮竞拍提交前或交易阶段可存入2金币，下轮领回3金币；第16轮不可存入。",
    "tier": "small"
  },
  {
    "id": "S12",
    "name": "拆解许可证",
    "price": 2,
    "effect": "竞拍提交前、本人行动时、调查结算后或交易阶段，可销毁一张已生效的私人委托换2金币，每轮限1次。",
    "tier": "small"
  },
  {
    "id": "L01",
    "name": "自动化生产线",
    "price": 7,
    "effect": "工作可选择超负荷生产，随机基础收入1—6金币，可与废品加工机叠加。",
    "tier": "large"
  },
  {
    "id": "L02",
    "name": "中央情报终端",
    "price": 5,
    "effect": "每次调查抽取最多2张情报，选择1张结算，未选牌返回抽牌堆底。",
    "tier": "large"
  },
  {
    "id": "L03",
    "name": "地下物流网络",
    "price": 3,
    "effect": "每轮公共与私人委托完成上限提高至2张，仍须消耗行动权；公共竞拍仍只能报价一次。",
    "tier": "large"
  },
  {
    "id": "L04",
    "name": "时间复制装置",
    "price": 4,
    "effect": "竞拍提交前支付1金币增加本轮1枚行动权，整局限2次，每轮限1次；本轮总行动权不超过2。",
    "tier": "large"
  },
  {
    "id": "L05",
    "name": "黑市交易终端",
    "price": 6,
    "effect": "买入行动权时可选择银行承担最多2金币成交价，卖家仍获得完整报价。",
    "tier": "large"
  },
  {
    "id": "L06",
    "name": "风险投资协议",
    "price": 4,
    "effect": "竞拍提交前或交易阶段投入1—3金币，2/3概率收回双倍本金，否则损失本金；每轮限1次，第16轮可在竞拍前使用。",
    "tier": "large"
  },
  {
    "id": "L07",
    "name": "订单复印机",
    "price": 3,
    "effect": "竞拍提交前、本人行动时或交易阶段支付1金币，生成私人委托（费用1、报酬5），有效至下一轮结束，每轮限1次。",
    "tier": "large"
  },
  {
    "id": "L08",
    "name": "精密工具",
    "price": 5,
    "effect": "工作时可选择投入1金币，基础收入固定4金币，每轮限1次。",
    "tier": "large"
  },
  {
    "id": "L09",
    "name": "双路采集器",
    "price": 2,
    "effect": "工作可选择随机抽取两次1—3金币，取较高基础收入。",
    "tier": "large"
  },
  {
    "id": "L10",
    "name": "回收中枢",
    "price": 4,
    "effect": "竞拍提交前、本人行动时、调查结算后或交易阶段，可销毁一张已生效的私人委托换3金币，每轮限1次，与拆解许可证共享次数。",
    "tier": "large"
  },
  {
    "id": "L11",
    "name": "批量订单协议",
    "price": 3,
    "effect": "竞拍提交前或本人行动时投入1金币，使本轮下一张完成的委托报酬+2，每轮限1次；未完成不退款。",
    "tier": "large"
  },
  {
    "id": "L12",
    "name": "卖方担保券",
    "price": 4,
    "effect": "交易阶段可支付1金币登记担保，若本轮成功卖出行动权则银行额外奖励3金币，每轮限1次。",
    "tier": "large"
  }
];
const TRINKET_BY_ID=Object.fromEntries(TRINKETS.map(c=>[c.id,c]));
const has=(p,id)=>p.trinkets.includes(id);
const investigationLimit=()=>null; // no lifetime or round limit
const commissionLimit=p=>has(p,'L03')?2:1;
const canBuy=p=>!p.boughtThisRound&&(!p.tradedThisRound||has(p,'S06'));
const canSell=p=>!p.soldThisRound&&(!p.tradedThisRound||has(p,'S06'));

const ROLES = [
  { id: 'ron', name: '罗恩', title: '机械工人', skill: '每轮第 1 次工作额外 +1 金币', image: '/assets/role-ron.webp' },
  { id: 'villa', name: '维拉', title: '黑市商人', skill: '每轮合法完成 1 笔行动权交易，立即获得 1 金币', image: '/assets/role-villa.webp' },
  { id: 'edmund', name: '埃德蒙', title: '银行家', skill: '每轮第 1 次成功完成公共或私人委托，实际支付费用 -1，最低 0', image: '/assets/role-edmund.webp' },
  { id: 'erin', name: '艾琳', title: '地下信使', skill: '每轮第 1 次成功完成委托，额外 +1 金币', image: '/assets/role-erin.webp' },
  { id: 'noah', name: '诺亚', title: '情报贩子', skill: '每次完成调查额外获得 1 金币。调查次数不受限制，仍消耗行动权', image: '/assets/role-noah.webp' },
  { id: 'margaret', name: '玛格丽特', title: '工厂主管', skill: '每轮真实完成 2 次行动时，连续行动奖励额外 +1 金币', image: '/assets/role-margaret.webp' },
];

const EVENTS = [
  { id: 'E01', name: '产业复苏', effect: '本轮所有工作行动收入 +1 金币。', image: '/assets/event-e01.webp' },
  { id: 'E02', name: '物流畅通', effect: '本轮所有公共与私人委托报酬 +1 金币。', image: '/assets/event-e02.webp' },
  { id: 'E03', name: '双班补贴', effect: '本轮连续行动基础奖励 +1 金币（由 2 变为 3）。', image: '/assets/event-e03.webp' },
  { id: 'E04', name: '紧急征税', effect: '揭示时每名玩家向银行交 1 金币；不足则交出全部现有金币，不负债。', image: '/assets/event-e04.webp' },
  { id: 'E05', name: '设备维修', effect: '本轮公共委托起拍价 +1 金币、私人委托费用 +1 金币。', image: '/assets/event-e05.webp' },
  { id: 'E06', name: '工作限薪', effect: '本轮所有工作行动收入 -1 金币（最低1；角色奖励另计）。', image: '/assets/event-e06.webp' },
  { id: 'E07', name: '最低保障', effect: '揭示时金币 ≤5 的玩家立即从银行获得 2 金币；资格按发钱前余额判定。', image: '/assets/event-e07.webp' },
  { id: 'E08', name: '封闭仓库', effect: '本轮公开 2 张委托，但第 2 张不可竞拍，公开后弃置。', image: '/assets/event-e08.webp' },
  { id: 'E09', name: '能源配给', effect: '本轮工作收入 -1 金币（最低 1）；所有公共与私人委托报酬 +1 金币。', image: '/assets/event-e09.webp' },
  { id: 'E10', name: '黑市热潮', effect: '本轮公共委托报酬额外 +1 金币。', image: '/assets/event-e10.webp' },
  { id: 'E11', name: '地下广播', effect: '本轮每笔成功的行动权交易，买卖双方各从银行获得 1 金币。', image: '/assets/event-e11.webp' },
  { id: 'E12', name: '中央清算', effect: '本轮结束时，金币 ≥15 的玩家向银行缴纳 2 金币。', image: '/assets/event-e12.webp' },
  {"id":"E13","name":"废料充裕","effect":"每人本轮首次工作收入额外 +1 金币（奇物修正后）。","image":"/assets/event-e13.svg"},
  {"id":"E14","name":"仓储清点","effect":"本轮私人委托报酬 +1 金币。","image":"/assets/event-e14.svg"},
  {"id":"E15","name":"通行检修","effect":"本轮公共委托起拍价 +1 金币，私人委托不受影响。","image":"/assets/event-e15.svg"},
  {"id":"E16","name":"清仓奖励","effect":"本轮结束时，完成过至少一张委托的玩家额外获得 1 金币。","image":"/assets/event-e16.svg"},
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
  {"id":"C13","name":"修理信号塔","cost":2,"reward":7,"image":"/assets/commission-c13.svg"},
  {"id":"C14","name":"搜寻工业滤芯","cost":1,"reward":5,"image":"/assets/commission-c14.svg"},
  {"id":"C15","name":"清运废旧机械","cost":0,"reward":4,"image":"/assets/commission-c15.svg"},
  {"id":"C16","name":"护送应急物资","cost":3,"reward":8,"image":"/assets/commission-c16.svg"},
];

const INTEL_EVENTS = [
  { id: 'I07', type: 'event', name: '空头消息', effect: '线索落空，本次事件没有金币变化。', delta: 0, image: '/assets/card-back-blue.webp' },
  { id: 'I01', type: 'event', name: '废料红包', effect: '从废弃售货机里找到零钱，立即获得 3 金币。', delta: 3, image: '/assets/event-e01.webp' },
  { id: 'I02', type: 'event', name: '临时补贴', effect: '黑市中介发来补贴，立即获得 2 金币。', delta: 2, image: '/assets/event-e02.webp' },
  { id: 'I03', type: 'event', name: '意外货款', effect: '一笔被遗忘的货款到账，立即获得 4 金币。', delta: 4, image: '/assets/event-e07.webp' },
  { id: 'I04', type: 'event', name: '巡逻罚单', effect: '巡逻队开出罚单，立即失去 1 金币；金币不足则降至 0。', delta: -1, image: '/assets/event-e04.webp' },
  { id: 'I05', type: 'event', name: '设备损耗', effect: '随身设备损坏，立即失去 2 金币；金币不足则降至 0。', delta: -2, image: '/assets/event-e05.webp' },
  { id: 'I06', type: 'event', name: '黑市诈骗', effect: '遭遇假中介，立即失去 3 金币；金币不足则降至 0。', delta: -3, image: '/assets/event-e06.webp' },
];

const PRIVATE_COMMISSIONS = [
  { id: 'P07', type: 'privateCommission', name: '整理旧零件', cost: 0, reward: 5, effect: '整理废弃零件并交给回收站。', image: '/assets/card-back-ochre.webp' },
  { id: 'P01', type: 'privateCommission', name: '回收废线缆', cost: 0, reward: 5, effect: '把废线缆送到回收站。', image: '/assets/commission-c01.webp' },
  { id: 'P02', type: 'privateCommission', name: '送达净水滤芯', cost: 1, reward: 6, effect: '将净水滤芯送到居民区。', image: '/assets/commission-c02.webp' },
  { id: 'P03', type: 'privateCommission', name: '搜集废弃芯片', cost: 1, reward: 7, effect: '从旧终端中拆出可用芯片。', image: '/assets/commission-c03.webp' },
  { id: 'P04', type: 'privateCommission', name: '维修照明灯组', cost: 2, reward: 7, effect: '恢复一段地下通道的照明。', image: '/assets/commission-c04.webp' },
  { id: 'P05', type: 'privateCommission', name: '清理通风口', cost: 2, reward: 8, effect: '清除通风口的堵塞物。', image: '/assets/commission-c06.webp' },
  { id: 'P06', type: 'privateCommission', name: '传递密封药剂', cost: 3, reward: 8, effect: '把药剂安全送到指定诊所。', image: '/assets/commission-c05.webp' },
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
    trinkets: [], trinketUses: {}, trinketLifetime: {}, boughtThisRound:false, soldThisRound:false, deposit:0, forecast:null, pendingChoice:null, rewardBoost:false, sellerBond:false,
  };
}
function createRoom({ hostName, maxPlayers = 6 } = {}) {
  if (!Number.isInteger(maxPlayers) || maxPlayers < 3 || maxPlayers > 6) throw new Error('房间人数必须为 3—6 人');
  const host = createPlayer(hostName || '房主', true);
  const room = {
    code: makeRoomCode(), hostId: host.id, maxPlayers, status: 'lobby', players: [host], round: 0,
    startPlayerIndex: 0, roundFinalStartPlayerIndex: null, phase: 'lobby', circle: 1, turnIndex: 0,
    currentEvent: null, eventDeck: [], commissionDeck: [], commissionDiscard: [], intelDeck: [], intelDiscard: [], actionDeadlineAt:null,
    market: [], auctionSubmissions: {}, auctionDeadlineAt: null, auctionResults: [],
    contracts: [], tradeMarket: { deadlineAt: null, listings: [] }, winnerId: null,
    logs: [{ id: makeId('L'), text: '第零贸易城连接成功。等待其他幸存者加入。', time: Date.now() }],
    chatMessages: [], createdAt: Date.now(), revision: 0, gameEpoch: 0, shop:null, reservedIds:[],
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
function effectiveCommissionCost(room, player, card, bid = null, memberDiscount = false) {
  const raw = bid == null ? card.cost : bid;
  const eventAdjusted = bid == null ? raw + (room.currentEvent?.id === 'E05' ? 1 : 0) : raw;
  const discounted = player.roleId === 'edmund' && player.commissionCountThisRound === 0 ? eventAdjusted - 1 : eventAdjusted;
  return Math.max(0, discounted - (bid != null && memberDiscount && has(player,'S03') ? 1 : bid == null && has(player,'S08') ? 1 : 0));
}
function commissionReward(room, player, card) {
  let reward = card.reward;
  if (room.currentEvent?.id === 'E02' || room.currentEvent?.id === 'E09' || (room.currentEvent?.id === 'E10' && card.id.startsWith('C'))) reward += 1;
  if (player.roleId === 'erin' && player.commissionCountThisRound === 0) reward += 1;
  if(room.currentEvent?.id==='E14' && card.type==='privateCommission') reward+=1;
  if(player.rewardBoost) reward+=2;
  return reward;
}
function payAndCompleteCommission(room, player, card, paidAmount, sourceLabel) {
  if (player.commissionCountThisRound >= commissionLimit(player)) throw new Error('本轮公共与私人委托完成次数已达上限（普通最多完成 1 张）');
  if (player.coins < paidAmount) throw new Error(`金币不足：需要 ${paidAmount} 金币`);
  consumeToken(player, 'consumed');
  player.coins -= paidAmount;
  const reward = commissionReward(room, player, card);
  player.coins += reward;
  player.rewardBoost=false;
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
  room.intelDeck = shuffle(INTEL_DECK_CARDS, rng); room.intelDiscard=[];
  room.contracts = []; room.round = 1; room.startPlayerIndex = 0; room.status = 'playing';
  addLog(room, '十六轮交易周期启动。每位玩家获得 5 金币与一张公开角色卡。');
  startRound(room, 1, rng);
}

const SYNERGIES={S01:['L01','L08'],S02:['L04','L05'],S03:['L03','L11'],S04:['L01','L09'],S05:['L03','L11'],S06:['L05','L12'],S07:['L08','L04'],S08:['L03','L07'],S09:['L02','L10'],S10:['L04','L08'],S11:['L06','L05'],S12:['L02','L07','L10']};
function shopOptions(p,tier,rng){
 const pool=shuffle(TRINKETS.filter(c=>c.tier===tier).map(c=>c.id),rng);
 const linked=tier==='large'?pool.filter(id=>(SYNERGIES[p.trinkets.find(id=>id.startsWith('S'))]||[]).includes(id)):[];
 const chosen=linked[0];const options=chosen?[chosen,...pool.filter(id=>id!==chosen).slice(0,2)]:pool.slice(0,3);
 // Preserve the guaranteed synergy; if possible offer at least one affordable choice.
 if(!options.some(id=>TRINKET_BY_ID[id].price<=p.coins)){
   const affordable=pool.find(id=>TRINKET_BY_ID[id].price<=p.coins);
   if(affordable)options[2]=affordable;
 }
 return shuffle(options,rng);
}
function startRound(room, round, rng = Math.random) {
  if (round > MAX_ROUNDS) throw new Error('已达到最终轮次');
  room.round = round; room.phase = 'distribution'; room.circle = 1; room.turnIndex = 0;
  room.currentEvent = null; room.market = []; room.auctionSubmissions = {}; room.auctionResults = [];
  room.auctionDeadlineAt = null; room.actionDeadlineAt=null; room.tradeMarket = { deadlineAt: null, listings: [] }; room.shop=null; room.reservedIds=[];
  if (round === MAX_ROUNDS) room.roundFinalStartPlayerIndex = room.startPlayerIndex;
  for (const player of room.players) {
    player.actionTokens = [{ id: makeId('A'), source: 'base', ownerId: player.id, status: 'available' }];
    player.completedActions = 0; player.workCountThisRound = 0; player.commissionCountThisRound = 0;
    player.investigatedThisRound = false; player.chainRewardClaimed = false;
    player.firstCircleStatus = 'pending'; player.secondCircleStatus = 'pending'; player.tradedThisRound = false;
    player.boughtThisRound=false;player.soldThisRound=false;player.trinketUses={};player.pendingChoice=null;player.rewardBoost=false;player.sellerBond=false;player.forecast=null;
    if(player.deposit){player.coins+=player.deposit;addLog(room,`${player.name} 收回押金 ${player.deposit} 金币。`);player.deposit=0;}
    for(const card of player.privateCommissions)if(card.expiresRound<round)releasePrivate(room,card);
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
    const startPrice = Math.max(1, commission.cost) + (['E05','E15'].includes(eventId) ? 1 : 0);
    room.market.push({ ...commission, status: 'available', enabled: eventId !== 'E08' || i === 0, completedBy: null, auctionPrice: null, startPrice });
  }
  if (eventId === 'E08') addLog(room, '封闭仓库生效：第 2 张公开委托不可竞拍。');
  if(round===5||round===10){const tier=round===5?'small':'large';room.shop={tier,deadlineAt:Date.now()+30000,choices:Object.fromEntries(room.players.map(p=>[p.id,shopOptions(p,tier,rng)])),submissions:{}};room.phase='shop';addLog(room,`第 ${round} 轮黑市奇物开放，30秒三选一。`);}else beginAuction(room);
}
function beginAuction(room){room.phase='auction';room.auctionDeadlineAt=Date.now()+45000;addLog(room,`第 ${room.round} 轮密封竞拍开始，45秒后统一揭晓。`);}
function resolveShop(room){if(room.phase!=='shop')return;for(const p of room.players)if(!Object.hasOwn(room.shop.submissions,p.id))room.shop.submissions[p.id]=null;room.shop.deadlineAt=null;beginAuction(room);}
function buyTrinket(room,p,id){if(room.phase!=='shop'||Object.hasOwn(room.shop.submissions,p.id))throw new Error('本轮已选择或商店关闭');if(Date.now()>=room.shop.deadlineAt)throw new Error('购买时间已结束');if(id){const c=TRINKET_BY_ID[id];if(!c||!room.shop.choices[p.id].includes(id))throw new Error('不是你的奇物选项');if(p.coins<c.price)throw new Error('金币不足');p.coins-=c.price;p.trinkets.push(id);addLog(room,`${p.name} 购买了「${c.name}」 (${c.price}金币)。`);}room.shop.submissions[p.id]=id||null;if(Object.keys(room.shop.submissions).length===room.players.length)resolveShop(room);}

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
    const fee = effectiveCommissionCost(room, winner, card, winning.bid, winning.memberDiscount);
    if (!winner || availableTokens(winner).length < 1 || winner.commissionCountThisRound >= commissionLimit(winner) || winner.coins < fee) {
      card.status = 'unsold'; results.push({ commissionId: card.id, commissionName: card.name, winnerId: null, winnerName: null, bid: null, result: '报价失效' }); continue;
    }
    card.status = 'completed'; card.completedBy = winner.id; card.auctionPrice = winning.bid;
    payAndCompleteCommission(room, winner, card, fee, '公共委托'); winner.firstCircleStatus='acted';
    results.push({ commissionId: card.id, commissionName: card.name, winnerId: winner.id, winnerName: winner.name, bid: winning.bid, paid: fee, result: '成交' });
  }
  room.auctionResults = results; room.auctionDeadlineAt = null; room.phase = 'actions'; room.circle = 1; room.turnIndex = 0;
  addLog(room, '密封竞拍揭晓，公共委托成交结果已公开。');
  normalizeActionTurn(room);
}

function releasePrivate(room,card){if(card.originalCommissionId)room.commissionDiscard.push(card.originalCommissionId);else if(card.intelSourceId)room.intelDiscard.push(card.intelSourceId);}
function noteIntelStatus(p,card,status){if(p.lastIntel?.id===card.id){p.lastIntel.resolved=true;p.lastIntel.disposition=status;}}
function expirePrivate(room){for(const p of room.players){for(const c of p.privateCommissions)if(c.expiresRound<=room.round){releasePrivate(room,c);noteIntelStatus(p,c,'expired');}p.privateCommissions=p.privateCommissions.filter(c=>c.expiresRound>room.round);}}
function applyEndRoundEvent(room) {
  if(room.currentEvent?.id==='E16')for(const p of room.players)if(p.commissionCountThisRound>0){p.coins++;addLog(room,`${p.name} 获得清仓奖励 +1金币。`);}
  if (room.currentEvent?.id === 'E12') {
    for (const p of room.players) if (p.coins >= 15) {
      const tax = Math.min(2, p.coins); p.coins -= tax; addLog(room, `${p.name} 缴纳中央清算税 ${tax} 金币。`);
    }
  }
}
function finishActionPhase(room) {
  room.actionDeadlineAt=null;
  for (const player of room.players) for (const token of player.actionTokens) if (token.status === 'available') token.status = 'expired';
  if (room.round === MAX_ROUNDS) {
    applyEndRoundEvent(room); expirePrivate(room);
    room.status = 'finished'; room.phase = 'finished'; room.winnerId = determineWinner(room).id;
    const winner = playerById(room, room.winnerId); addLog(room, `十六轮结束。${winner.name} 获得地表通行许可证，成为最终赢家。`);
  } else {
    room.phase = 'trade'; room.tradeMarket = { deadlineAt: Date.now() + 60000, listings: [], readyIds:[] };
    addLog(room, `第 ${room.round} 轮行动结束，公开行动权市场开放 60 秒。`);
  }
}
function closeTradeMarket(room) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  for (const listing of room.tradeMarket.listings) if (listing.status === 'open') listing.status = 'expired';
  room.tradeMarket.deadlineAt = null;
  applyEndRoundEvent(room); expirePrivate(room);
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
    room.actionDeadlineAt=Date.now()+45000;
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
function spend(p,n){if(p.coins<n)throw new Error('金币不足');p.coins-=n;}
function useOnce(p,key){if(p.trinketUses[key])throw new Error('本轮已使用');p.trinketUses[key]=1;}
function payOnce(p,key,cost){if(p.trinketUses[key])throw new Error('本轮已使用');spend(p,cost);p.trinketUses[key]=1;}
function workResult(room,p,base,boost){
  let income=boost?Math.min(8,base*2):base;const event=room.currentEvent?.id;
  if(event==='E01'||(event==='E13'&&p.workCountThisRound===0))income++;
  if(event==='E06'||event==='E09')income--;
  income=Math.max(1,income);if(p.roleId==='ron'&&p.workCountThisRound===0)income++;
  consumeToken(p);p.workCountThisRound++;p.coins+=income;
  completeNormalAction(room,p,`工作（基础 ${base}，实际收入 ${income} 金币）`);
}
function resolveWork(room,p,reroll,rng=Math.random){
 const pending=p.pendingChoice;if(pending?.type!=='work')throw new Error('无待选工作结果');
 let base=pending.base;
 if(reroll){useOnce(p,'S04');base=1+Math.floor(rng()*pending.sides);if(pending.mode==='double')base=Math.max(base,1+Math.floor(rng()*3));}
 p.pendingChoice=null;workResult(room,p,base,pending.boost);advanceActionTurn(room);
}
function drawIntel(room,rng){if(!room.intelDeck.length&&room.intelDiscard.length){room.intelDeck=shuffle(room.intelDiscard,rng);room.intelDiscard=[];}return room.intelDeck.shift()||null;}
function settleIntel(room,p,intelId,insured){
 const intel=INTEL_BY_ID[intelId];
 if(intel.type==='event'){
  const before=p.coins;p.coins=Math.max(0,p.coins+(insured?Math.max(0,intel.delta):intel.delta));
  p.lastIntel={...intel,actualDelta:p.coins-before,obtainedRound:room.round,expiresRound:null,resolved:true};
  room.intelDiscard.push(intelId);
  addLog(room,`${p.name} 调查事件结算，金币变化 ${p.coins-before}。`);
 }else{
  const card={...intel,id:makeId('P'),intelSourceId:intel.id,expiresRound:Math.min(MAX_ROUNDS,room.round+1)};
  p.privateCommissions.push(card);p.lastIntel={...card,obtainedRound:room.round,resolved:false};addLog(room,`${p.name} 获得一张私人委托。`);
 }
 if(p.roleId==='noah'){p.coins++;addLog(room,`${p.name} 诺亚技能 +1金币。`);}
 consumeToken(p);p.investigationCount++;p.investigatedThisRound=true;completeNormalAction(room,p,'调查');
 if(intel.type==='privateCommission'&&!p.trinketUses.scrap&&(has(p,'S12')||has(p,'L10')))p.pendingChoice={type:'scrap',cardId:p.lastIntel.id,deadlineAt:Date.now()+15000};
}
function resolveIntel(room,p,id){
 const pending=p.pendingChoice;if(pending?.type!=='intel'||!pending.ids.includes(id))throw new Error('无有效情报选项');
 const rest=[...pending.ids];rest.splice(rest.indexOf(id),1);room.intelDeck.push(...rest);p.pendingChoice=null;
 settleIntel(room,p,id,pending.insured);if(!p.pendingChoice)advanceActionTurn(room);
}
function scrapPrivate(room,p,cardId){
 const card=p.privateCommissions.find(c=>c.id===cardId&&c.expiresRound>=room.round&&(c.availableRound??0)<=room.round);
 if(!card||(!has(p,'S12')&&!has(p,'L10')))throw new Error('无可拆解委托');
 useOnce(p,'scrap');releasePrivate(room,card);noteIntelStatus(p,card,'scrapped');p.privateCommissions=p.privateCommissions.filter(c=>c.id!==cardId);
 const reward=has(p,'L10')?3:2;p.coins+=reward;addLog(room,`${p.name} 拆解私人委托获得 ${reward} 金币。`);
}
function resolveScrap(room,p,scrap){const pending=p.pendingChoice;if(pending?.type!=='scrap')throw new Error('无待处理委托');if(scrap)scrapPrivate(room,p,pending.cardId);p.pendingChoice=null;advanceActionTurn(room);}
function resolvePending(room,rng=Math.random){
 if(room.phase!=='actions')return false;const p=playerAt(room,room.turnIndex);if(!p)return false;
 if(p.pendingChoice){if(Date.now()<p.pendingChoice.deadlineAt)return false;
  if(p.pendingChoice.type==='work')resolveWork(room,p,false,rng);
  else if(p.pendingChoice.type==='intel')resolveIntel(room,p,p.pendingChoice.ids[0]);
  else resolveScrap(room,p,false);return true;
 }
 if(!room.actionDeadlineAt||Date.now()<room.actionDeadlineAt)return false;
 addLog(room,`${p.name} 行动超时，自动执行普通工作。`);workResult(room,p,1+Math.floor(rng()*3),false);advanceActionTurn(room);return true;
}
function executeAction(room, player, action, rng = Math.random) {
  const eventId = room.currentEvent?.id;
  if(action.type==='WORK'){
    const mode=action.mode||'normal',boost=Boolean(action.boost);
    const required={over:'L01',steady:'S07',emergency:'S10',precision:'L08',double:'L09'}[mode];
    if(mode!=='normal'&&(!required||!has(player,required)))throw new Error('未拥有该工作奇物');
    if(boost&&!has(player,'S01'))throw new Error('未拥有加工机');
    const cost=(boost?1:0)+(mode==='precision'?1:0);
    if(mode==='emergency'&&player.coins>5)throw new Error('余额须不超过5金币');
    const once=mode==='emergency'?'S10':mode==='precision'?'L08':null;
    if(once)payOnce(player,once,cost);else spend(player,cost);
    const sides=mode==='over'?6:3;
    let base=mode==='steady'?2:mode==='emergency'?3:mode==='precision'?4:1+Math.floor(rng()*sides);
    if(mode==='double')base=Math.max(base,1+Math.floor(rng()*3));
    if(!['steady','emergency','precision'].includes(mode)&&has(player,'S04')&&!player.trinketUses.S04){
      player.pendingChoice={type:'work',base,sides,mode,boost,deadlineAt:Date.now()+30000};return;
    }
    workResult(room,player,base,boost);return;
  }
  if(action.type==='INVESTIGATE'){
    if(!room.intelDeck.length&&!room.intelDiscard.length)throw new Error('情报全部被持有，暂时无法调查');
    const insured=Boolean(action.insured);if(insured){if(!has(player,'S09'))throw new Error('未拥有保险单');useOnce(player,'S09');}
    const first=drawIntel(room,rng);
    if(has(player,'L02')){
      const second=drawIntel(room,rng);
      if(second){player.pendingChoice={type:'intel',ids:[first,second],insured,deadlineAt:Date.now()+30000};return;}
    }
    settleIntel(room,player,first,insured);return;
  }
  if (action.type === 'PRIVATE_COMMISSION') {
    const card = player.privateCommissions.find((c) => c.id === action.commissionId);
    if (!card) throw new Error('没有这张私人委托');
    if (card.expiresRound < room.round || (card.availableRound??0)>room.round) throw new Error('私人委托尚未生效或已过期');
    if (player.commissionCountThisRound >= commissionLimit(player)) throw new Error('本轮公共与私人委托完成次数已达上限（普通最多完成 1 张）');
    const fee = effectiveCommissionCost(room, player, card);
    if (player.coins < fee) throw new Error(`金币不足：需要 ${fee} 金币`);
    payAndCompleteCommission(room, player, card, fee, '私人委托');
    releasePrivate(room,card);noteIntelStatus(player,card,'completed');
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

function operateTrinket(room,p,command,rng){
 if((room.phase==='auction'&&Date.now()>=room.auctionDeadlineAt)||(room.phase==='trade'&&Date.now()>=room.tradeMarket.deadlineAt))throw new Error('本阶段已结束');
 const id=command.id,hasTurn=room.phase==='actions'&&Date.now()<room.actionDeadlineAt&&playerAt(room,room.turnIndex)?.id===p.id&&!p.pendingChoice;
 const beforeBid=room.phase==='auction'&&!room.auctionSubmissions[p.id], trade=room.phase==='trade'&&!room.tradeMarket.readyIds?.includes(p.id);
 if(!has(p,id))throw new Error('未拥有该奇物');
 if(id==='S02'){if(!(beforeBid||trade)||room.round===MAX_ROUNDS)throw new Error('此时不可查看下一轮');useOnce(p,id);p.forecast=EVENT_BY_ID[room.eventDeck[0]];return;}
 if(id==='S11'){if(!(beforeBid||trade)||room.round===MAX_ROUNDS)throw new Error('此时不可存入');payOnce(p,id,2);p.deposit=3;return;}
 if(id==='L04'){if(!beforeBid||p.actionTokens.length>=2||(p.trinketLifetime[id]||0)>=2)throw new Error('时间复制不可用');payOnce(p,id,1);p.trinketLifetime[id]=(p.trinketLifetime[id]||0)+1;p.actionTokens.push({id:makeId('A'),source:'trinket',ownerId:p.id,status:'available'});return;}
 if(id==='L06'){if(!(beforeBid||trade))throw new Error('此时不可投资');const n=Number(command.amount);if(!Number.isInteger(n)||n<1||n>3)throw new Error('投入1—3金币');payOnce(p,id,n);const win=rng()<2/3;if(win)p.coins+=2*n;addLog(room,`${p.name} 风险投资 ${win?'盈利':'亏损'} ${n} 金币。`);return;}
 if(id==='S05'){if(!(hasTurn||trade)||room.round===MAX_ROUNDS)throw new Error('此时不可保留流拍委托');const c=room.market.find(x=>x.id===command.cardId&&x.status==='unsold'&&!room.reservedIds.includes(x.id));if(!c)throw new Error('委托已被保留或不可用');payOnce(p,id,1);room.reservedIds.push(c.id);p.privateCommissions.push({...c,id:makeId('P'),type:'privateCommission',effect:'保留的流拍委托',originalCommissionId:c.id,availableRound:room.round+1,expiresRound:room.round+1});return;}
 if(id==='S12'||id==='L10'){if(!(beforeBid||hasTurn||trade))throw new Error('此时不可拆解');scrapPrivate(room,p,command.cardId);return;}
 if(id==='L07'){if(!(beforeBid||hasTurn||trade))throw new Error('此时不可复印');payOnce(p,id,1);p.privateCommissions.push({id:makeId('P'),type:'privateCommission',name:'复印订单',cost:1,reward:5,effect:'复印机生成的委托',image:'/assets/card-back-ochre.webp',expiresRound:Math.min(MAX_ROUNDS,room.round+1)});return;}
 if(id==='L11'){if(!(beforeBid||hasTurn))throw new Error('此时不可登记');payOnce(p,id,1);p.rewardBoost=true;return;}
 if(id==='L12'){if(!trade||!canSell(p))throw new Error('此时不可登记');payOnce(p,id,1);p.sellerBond=true;return;}
 throw new Error('该奇物需通过对应行动使用');
}
function openListing(room, player, price) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  if(room.tradeMarket.readyIds?.includes(player.id))throw new Error('请先取消结束交易');
  if (room.round >= MAX_ROUNDS) throw new Error('最终轮不能出售下一轮行动权');
  if (!canSell(player)) throw new Error('你本轮已达出售次数上限');
  if (!Number.isInteger(price) || price < 1 || price > 8) throw new Error('挂牌价格必须为 1—8 金币');
  if (room.contracts.some((c) => c.status === 'pending' && c.executeRound === room.round + 1 && c.sellerId === player.id)) throw new Error('你已经出售了下一轮基础行动权');
  if (room.tradeMarket.listings.some((l) => l.sellerId === player.id && l.status === 'open')) throw new Error('你已经有一张待成交挂牌');
  const listing = { id: makeId('M'), sellerId: player.id, sellerName: player.name, askPrice: price, status: 'open', offers: [] };
  room.tradeMarket.listings.push(listing); addLog(room, `${player.name} 挂牌出售第 ${room.round + 1} 轮基础行动权，底价 ${price} 金币。`);
}
function placeOffer(room, buyer, listingId, price, subsidy=false) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  if (room.tradeMarket.readyIds?.includes(buyer.id))throw new Error('请先取消结束交易');
  if (!canBuy(buyer)) throw new Error('你本轮已达购买次数上限');
  const listing = room.tradeMarket.listings.find((l) => l.id === listingId && l.status === 'open');
  if (!listing) throw new Error('挂牌不存在或已关闭');
  if (listing.sellerId === buyer.id) throw new Error('不能购买自己的行动权');
  if (!Number.isInteger(price) || price < 1 || price > 8) throw new Error('报价必须为 1—8 金币');
  if (price < listing.askPrice) throw new Error('报价不能低于卖方底价');
  subsidy=Boolean(subsidy)&&has(buyer,'L05');
  if (buyer.coins < price-(subsidy?Math.min(2,price):0)) throw new Error('金币不足，无法提交该报价');
  for (const l of room.tradeMarket.listings) l.offers = l.offers.filter((o) => o.buyerId !== buyer.id);
  listing.offers.push({ id: makeId('O'), buyerId: buyer.id, buyerName: buyer.name, price, subsidy, time: Date.now() });
  addLog(room, `${buyer.name} 对 ${listing.sellerName} 的行动权挂牌报价 ${price} 金币。`);
}
function acceptOffer(room, seller, listingId, offerId) {
  if (room.phase !== 'trade') throw new Error('当前不是行动权交易市场');
  const listing = room.tradeMarket.listings.find((l) => l.id === listingId && l.status === 'open');
  if (!listing || listing.sellerId !== seller.id) throw new Error('只有挂牌卖方可以接受报价');
  if (!canSell(seller)) throw new Error('你本轮已达出售次数上限');
  const offer = listing.offers.find((o) => o.id === offerId);
  if (!offer) throw new Error('报价不存在或已撤回');
  const buyer = playerById(room, offer.buyerId);
  if (!buyer || room.tradeMarket.readyIds?.includes(buyer.id) || !canBuy(buyer) || buyer.coins < offer.price-(offer.subsidy&&has(buyer,'L05')?Math.min(2,offer.price):0)) throw new Error('买方已失去交易资格或余额不足');
  if (room.contracts.some((c) => c.status === 'pending' && c.executeRound === room.round + 1 && c.sellerId === seller.id)) throw new Error('卖方已出售下一轮基础行动权');
  const villaEligible=[buyer,seller].filter(p=>p.roleId==='villa'&&!p.tradedThisRound);
  buyer.coins -= offer.price-(offer.subsidy&&has(buyer,'L05')?Math.min(2,offer.price):0); seller.coins += offer.price;
  buyer.boughtThisRound=true;seller.soldThisRound=true;buyer.tradedThisRound = true; seller.tradedThisRound = true; seller.soldCount += 1;
  if(seller.sellerBond){seller.coins+=3;seller.sellerBond=false;}
  const contract = { id: makeId('T'), signRound: room.round, executeRound: room.round + 1, buyerId: buyer.id, sellerId: seller.id, price: offer.price, status: 'pending' };
  room.contracts.push(contract); listing.status = 'accepted';
  if (villaEligible.length) {
    const villa = villaEligible[0]; villa.coins += 1; addLog(room, `${villa.name} 触发维拉技能：合法完成交易 +1 金币。`);
  }
  if (room.currentEvent?.id === 'E11') { buyer.coins += 1; seller.coins += 1; addLog(room, '地下广播生效：本笔交易双方各获得 +1 金币。'); }
  for (const l of room.tradeMarket.listings) {
    if (l.sellerId === buyer.id && l.status === 'open' && !canSell(buyer)) l.status = 'cancelled';
    l.offers = l.offers.filter(o=>{const p=playerById(room,o.buyerId);return p&&canBuy(p);});
  }
  addLog(room, `交易成交：${seller.name} 以 ${offer.price} 金币出售第 ${room.round + 1} 轮基础行动权给 ${buyer.name}。`);
}

function determineWinner(room) {
  const start = room.roundFinalStartPlayerIndex ?? room.startPlayerIndex;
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
  if(command.type==='BUY_TRINKET'){buyTrinket(room,player,command.id);return;}
  if(command.type==='TRINKET_USE'){operateTrinket(room,player,command,rng);return;}
  if (command.type === 'CHAT_MESSAGE') {
    if (!['shop','auction', 'actions', 'trade', 'round_end'].includes(room.phase)) throw new Error('当前阶段不能发送消息');
    const message = String(command.message || '').trim().slice(0, 200);
    if (!message) throw new Error('消息不能为空');
    room.chatMessages.push({ id: makeId('C'), playerId, playerName: player.name, message, time: Date.now() });
    if (room.chatMessages.length > 60) room.chatMessages = room.chatMessages.slice(-60);
    return;
  }
  if (room.phase === 'auction') {
    if (command.type === 'AUCTION_SUBMIT') {
      if(Date.now()>=room.auctionDeadlineAt)throw new Error('竞拍时间已结束');
      if (room.auctionSubmissions[playerId]) throw new Error('你已经提交过本轮竞拍选择');
      const commissionId = command.commissionId || null;
      if (commissionId) {
        const card = room.market.find((c) => c.id === commissionId && c.enabled && c.status === 'available');
        if (!card) throw new Error('该委托不可竞拍');
        if (!availableTokens(player).length) throw new Error('你没有可用行动权，不能竞拍');
        if (player.commissionCountThisRound >= commissionLimit(player)) throw new Error('你本轮已经完成委托');
        const bid = Number(command.bid);
        if (!Number.isSafeInteger(bid) || bid < card.startPrice) throw new Error(`报价必须为不低于 ${card.startPrice} 金币的整数`);
        const memberDiscount=Boolean(command.memberDiscount)&&has(player,'S03');
        const fee = effectiveCommissionCost(room, player, card, bid, memberDiscount);
        if (player.coins < fee) throw new Error(`金币不足：中标后需要支付 ${fee} 金币`);
        room.auctionSubmissions[playerId] = { playerId, commissionId, bid, memberDiscount, passed: false };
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
    const current=playerAt(room,room.turnIndex);
    if(current?.id!==playerId)throw new Error('还没有轮到你行动');
    if(current.pendingChoice){
      if(Date.now()>=current.pendingChoice.deadlineAt)throw new Error('选择时间已结束');
      if(command.type==='WORK_CHOICE'&&current.pendingChoice.type==='work'){resolveWork(room,current,Boolean(command.reroll),rng);return;}
      if(command.type==='INTEL_CHOICE'&&current.pendingChoice.type==='intel'){resolveIntel(room,current,command.id);return;}
      if(command.type==='SCRAP_CHOICE'&&current.pendingChoice.type==='scrap'){resolveScrap(room,current,Boolean(command.scrap));return;}
      throw new Error('请先确认当前奇物选择');
    }
    const active=assertActionTurn(room,playerId);
    if(Date.now()>=room.actionDeadlineAt)throw new Error('行动时间已结束');
    const circleKey = room.circle === 1 ? 'firstCircleStatus' : 'secondCircleStatus';
    if (command.type === 'ABANDON') {
      consumeToken(active, 'forfeited'); active[circleKey] = 'forfeited'; addLog(room, `${active.name} 明确放弃 1 枚行动权。`); advanceActionTurn(room); return;
    }
    if (command.type === 'END_ACTION') {
      if (room.circle !== 2) throw new Error('第一圈必须选择行动或明确放弃');
      active.secondCircleStatus = 'ended'; addLog(room, `${active.name} 结束本轮行动；未使用的行动权将在轮末自然到期。`); advanceActionTurn(room); return;
    }
    if (command.type === 'ACT') { executeAction(room, active, command.action || {}, rng); if(!active.pendingChoice)advanceActionTurn(room); return; }
    throw new Error('行动阶段不支持该指令');
  }
  if (room.phase === 'trade') {
    if(command.type!=='TRADE_CLOSE'&&Date.now()>=room.tradeMarket.deadlineAt)throw new Error('市场已结束');
    if(command.type==='TRADE_READY'){
      const ids=room.tradeMarket.readyIds??(room.tradeMarket.readyIds=[]);
      if(command.ready===false){room.tradeMarket.readyIds=ids.filter(id=>id!==playerId);return;}
      if(!ids.includes(playerId)){
        // Cancel the player's open orders before marking done; no unexpected late settlement.
        for(const l of room.tradeMarket.listings){if(l.sellerId===playerId&&l.status==='open')l.status='cancelled';l.offers=l.offers.filter(o=>o.buyerId!==playerId);}
        ids.push(playerId);addLog(room,`${player.name} 已结束本轮交易。`);
      }
      if(ids.length===room.players.length)closeTradeMarket(room);return;
    }
    if(command.type!=='TRADE_CLOSE'&&room.tradeMarket.readyIds?.includes(playerId))throw new Error('请先取消结束交易');
    if (command.type === 'TRADE_LIST') { openListing(room, player, Number(command.askPrice)); return; }
    if (command.type === 'TRADE_OFFER') { placeOffer(room, player, command.listingId, Number(command.price),command.subsidy); return; }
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
    room.commissionDiscard.push(...room.market.filter(card=>!room.reservedIds.includes(card.id)).map((card) => card.id)); room.market = [];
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
    actionDeadlineAt:activeActionPlayer?.pendingChoice?.deadlineAt||room.actionDeadlineAt, intelAvailable:room.intelDeck.length+room.intelDiscard.length>0,
    shop: room.phase==='shop'?{tier:room.shop.tier,deadlineAt:room.shop.deadlineAt,choices:room.shop.choices[playerId].map(id=>TRINKET_BY_ID[id]),submitted:Object.hasOwn(room.shop.submissions,playerId),submittedCount:Object.keys(room.shop.submissions).length}:null,
    auctionDeadlineAt: room.auctionDeadlineAt,
    auctionSubmittedCount: Object.keys(room.auctionSubmissions).length,
    auctionSubmitted: Boolean(room.auctionSubmissions[playerId]),
    myAuctionSubmission: room.auctionSubmissions[playerId] ? { ...room.auctionSubmissions[playerId] } : null,
    auctionResults: room.auctionResults,
    tradeMarket: { deadlineAt: room.tradeMarket.deadlineAt, listings, readyIds:room.tradeMarket.readyIds||[] },
    players: room.players.map((p) => ({
      id: p.id, name: p.name, isHost: p.isHost, role: p.roleId ? ROLE_BY_ID[p.roleId] : null,
      coins: p.coins, commissionCount: p.commissionCount, soldCount: p.soldCount,
      availableActions: availableTokens(p).length, completedActions: p.completedActions,
      firstCircleStatus: p.firstCircleStatus, secondCircleStatus: p.secondCircleStatus,
      tradedThisRound: p.tradedThisRound, canBuy:canBuy(p),canSell:canSell(p),trinkets:p.trinkets.map(id=>TRINKET_BY_ID[id]), investigationCount: p.investigationCount, investigationLimit: investigationLimit(p),
      privateCommissionCount: p.privateCommissions.length,
    })),
    currentEvent: room.currentEvent, market: room.market.map(c=>({...c,myReward:commissionReward(room,me,c),myMinimumFee:effectiveCommissionCost(room,me,c,c.startPrice,has(me,'S03'))})),
    contracts: publicContracts,
    my: {
      id: me.id, name: me.name, isHost: me.isHost, role, coins: me.coins,
      availableActions: availableTokens(me).length, completedActions: me.completedActions,
      commissionCountThisRound: me.commissionCountThisRound, investigationCount: me.investigationCount, investigationLimit:null,
      canAct: activeActionPlayer?.id === me.id, lastIntel: me.lastIntel,
      trinkets:me.trinkets.map(id=>TRINKET_BY_ID[id]),trinketUses:me.trinketUses,trinketLifetime:me.trinketLifetime,forecast:me.forecast,deposit:me.deposit,canBuy:canBuy(me),canSell:canSell(me),allocatedActions:me.actionTokens.length,commissionLimit:commissionLimit(me),reservedIds:room.reservedIds,pendingChoice:me.pendingChoice?{...me.pendingChoice,cards:me.pendingChoice.type==='intel'?me.pendingChoice.ids.map(id=>INTEL_BY_ID[id]):null}:null,
      privateCommissions: me.privateCommissions.map(c=>({...c,effectiveCost:effectiveCommissionCost(room,me,c),effectiveReward:commissionReward(room,me,c)})),
      auctionSubmission: room.auctionSubmissions[playerId] ? { ...room.auctionSubmissions[playerId] } : null,
    },
    winner: room.status === 'finished' ? (() => { const w = determineWinner(room); return { id: w.id, name: w.name, coins: w.coins, commissionCount: w.commissionCount, soldCount: w.soldCount }; })() : null,
    logs: room.logs.slice(-35), chatMessages: room.chatMessages.slice(-30),
  };
}

module.exports = {
  MAX_ROUNDS, ROLES, EVENTS, COMMISSIONS, INTEL_EVENTS, PRIVATE_COMMISSIONS,
  createRoom, joinRoom, startGame, startRound, applyCommand, makeView, determineWinner,
  availableTokens, resolveAuction, closeTradeMarket, resolveShop, resolvePending, TRINKETS,
};
