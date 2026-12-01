'use strict';

const screen = document.getElementById('screen');
const connectionEl = document.getElementById('connection-status');
const toastEl = document.getElementById('toast');
let roomCode = null;
let playerId = null;
let roomState = null;
let eventStream = null;
let toastTimer = null;
let deferredInstallPrompt = null;

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const money = (value) => `${Number(value || 0)} ◉`;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function setConnection(status, label) {
  connectionEl.className = `connection ${status}`;
  connectionEl.innerHTML = `<i></i>${esc(label)}`;
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`);
  return data;
}

function saveSession() {
  if (!roomCode || !playerId) return;
  localStorage.setItem('ce-last-session', JSON.stringify({ roomCode, playerId }));
}

function clearSession() {
  localStorage.removeItem('ce-last-session');
  if (eventStream) eventStream.close();
  eventStream = null;
  roomCode = null;
  playerId = null;
  roomState = null;
  setConnection('', '未连接');
}

function connectRoom(code, id) {
  roomCode = code.toUpperCase();
  playerId = id;
  saveSession();
  if (eventStream) eventStream.close();
  setConnection('', '连接中');
  eventStream = new EventSource(`/api/rooms/${encodeURIComponent(roomCode)}/stream?playerId=${encodeURIComponent(playerId)}`);
  eventStream.onmessage = (event) => {
    try {
      roomState = JSON.parse(event.data);
      setConnection('online', '实时同步');
      render();
    } catch {
      showToast('同步数据读取失败');
    }
  };
  eventStream.onerror = () => setConnection('offline', '重连中');
}

async function createRoom(form) {
  const formData = new FormData(form);
  const data = await request('/api/rooms', {
    method: 'POST',
    body: JSON.stringify({ name: formData.get('name'), maxPlayers: Number(formData.get('maxPlayers')) }),
  });
  connectRoom(data.view.code, data.playerId);
  showToast(`房间 ${data.view.code} 已创建`);
}

async function joinRoom(form) {
  const formData = new FormData(form);
  const code = String(formData.get('code') || '').trim().toUpperCase();
  const data = await request(`/api/rooms/${encodeURIComponent(code)}/join`, {
    method: 'POST', body: JSON.stringify({ name: formData.get('name') }),
  });
  connectRoom(code, data.playerId);
  showToast('已加入交易所');
}

async function sendCommand(command) {
  if (!roomCode || !playerId) return;
  try {
    const data = await request(`/api/rooms/${encodeURIComponent(roomCode)}/command`, {
      method: 'POST', body: JSON.stringify({ playerId, command }),
    });
    roomState = data.view;
    render();
  } catch (error) {
    showToast(error.message);
  }
}

function phaseName(state) {
  if (state.phase === 'actions') return `第 ${state.circle} 圈行动`;
  if (state.phase === 'negotiation') return '自由谈判 · 最多 3 分钟';
  if (state.phase === 'trade') return '正式签约确认';
  if (state.phase === 'round_end') return '轮次待推进';
  if (state.phase === 'finished') return '终局结算';
  return '准备中';
}

function render() {
  if (!roomState) return;
  if (roomState.status === 'lobby') renderLobby();
  else renderGame();
}

function renderLobby() {
  const s = roomState;
  const players = s.players.map((p, index) => `
    <div class="lobby-player">
      <div class="avatar">${String(index + 1).padStart(2, '0')}</div>
      <div><strong>${esc(p.name)}</strong><small>${p.isHost ? '房间创建者' : '等待开局'} · 已连接</small></div>
      ${p.isHost ? '<span class="host-tag">HOST</span>' : ''}
    </div>`).join('');
  const canStart = s.my.isHost && s.players.length >= 3;
  screen.innerHTML = `
    <div class="page-heading">
      <div><div class="section-kicker">ROOM LOBBY / 等待区</div><h1>幸存者集结</h1><p class="muted">至少 3 人，最多 6 人。角色将在开局时随机分配。</p></div>
      <div class="room-code">${esc(s.code)}</div>
    </div>
    <div class="lobby-grid">
      <section class="panel">
        <div class="panel-head"><h2>已连接玩家</h2><small>${s.players.length} / ${s.maxPlayers} PLAYERS</small></div>
        <div class="player-list">${players}</div>
        <div class="rule-note" style="margin-top:16px">房间邀请码可以发给朋友。所有玩家进入同一房间后，由房主启动六轮交易周期。</div>
      </section>
      <aside class="panel lobby-info">
        <div class="section-kicker">SESSION CONTROL</div>
        <h2 style="margin:0">准备启动</h2>
        <div class="lobby-status">${s.players.length < 3 ? `还差 ${3 - s.players.length} 名玩家即可开始。` : '人数满足开局条件。'} </div>
        <button class="button button-primary" data-action="copy-invite">复制邀请链接 ↗</button>
        ${s.my.isHost ? `<button class="button button-secondary" data-action="start-game" ${canStart ? '' : 'disabled'}>启动交易周期</button>` : '<div class="rule-note">等待房主启动游戏。角色卡会在开局后自动分配。</div>'}
        <div class="rule-note"><b>本局规则</b><br>3—6 人 / 6 轮 / 每人初始 5 金币<br>第一圈允许暂缓，只有明确放弃才扣除行动权。<br>第 6 轮不交易、不调查，行动结束立即结算。</div>
        <button class="button button-quiet" data-action="leave-room">返回入口</button>
      </aside>
    </div>`;
}

function renderPlayerCard(p, index, s) {
  const active = p.id === s.turnPlayerId || p.id === s.tradeTurnPlayerId;
  const isMe = p.id === s.my.id;
  const roleImage = p.role?.image || '/assets/card-back-ochre.webp';
  const turnText = p.id === s.turnPlayerId ? `正在进行第 ${s.circle} 圈行动` : p.id === s.tradeTurnPlayerId ? '当前交易顺位' : '';
  return `<div class="player-card ${active ? 'active' : ''} ${isMe ? 'me' : ''}">
    <img class="player-portrait" src="${esc(roleImage)}" alt="${esc(p.role?.name || '角色卡')}" loading="lazy">
    <div class="player-data">
      <strong>${esc(p.name)} ${isMe ? '· 你' : ''}</strong>
      <small>${esc(p.role ? `${p.role.name}｜${p.role.title}` : '未分配角色')}</small>
      <div class="player-stats"><span>◉ <b>${p.coins}</b></span><span>行动 <b>${p.availableActions}</b></span><span>委托 <b>${p.commissionCount}</b></span><span>售出 <b>${p.soldCount}</b></span></div>
      ${turnText ? `<div class="turn-label">◆ ${esc(turnText)}</div>` : ''}
    </div>
  </div>`;
}

function renderMarketCard(card, s) {
  const available = card.status === 'available' && card.enabled;
  const completed = card.status === 'completed';
  const fee = Math.max(0, card.cost + (s.currentEvent?.id === 'E05' ? 1 : 0) - (s.my.role?.id === 'edmund' ? 1 : 0));
  const reward = card.reward + (s.currentEvent?.id === 'E02' ? 1 : 0) + (s.my.role?.id === 'erin' ? 1 : 0);
  const canTake = s.phase === 'actions' && s.my.canAct && available && s.my.completedActions < 2 && s.my.commissionCountThisRound < 1 && s.my.coins >= fee;
  let ribbon = '';
  if (completed) ribbon = '<span class="status-ribbon">已完成</span>';
  else if (!card.enabled) ribbon = '<span class="status-ribbon">封闭仓库</span>';
  else if (card.status !== 'available') ribbon = '<span class="status-ribbon">已弃置</span>';
  return `<article class="commission-card ${available ? 'available' : ''} ${completed ? 'completed' : ''} ${!card.enabled ? 'disabled' : ''}">
    ${ribbon}<img src="${esc(card.image)}" alt="${esc(card.name)}" loading="lazy">
    <div class="commission-meta"><b>${esc(card.id)} · ${esc(card.name)}</b><small>基础费用 ${card.cost} · 基础报酬 ${card.reward}</small>
      <div class="money"><span>支付 ${fee}</span><span>获得 ${reward}</span></div>
      ${canTake ? `<button class="commission-action" data-action="commission" data-card="${esc(card.id)}">接取委托</button>` : ''}
    </div>
  </article>`;
}

function renderActionPanel(s) {
  if (s.phase !== 'actions') return '';
  if (!s.my.canAct) {
    const active = s.players.find((p) => p.id === s.turnPlayerId);
    return `<section class="action-panel waiting"><div class="section-kicker">ACTION QUEUE</div><h2 style="margin:7px 0">等待其他玩家行动</h2><p class="action-hint">${active ? `当前轮到 ${esc(active.name)} · 第 ${s.circle} 圈。` : '正在推进行动顺位。'} 你的行动权和金币会由服务器实时同步。</p><div class="phase-steps"><span class="done"></span><span class="${s.circle === 2 ? 'done' : ''}"></span></div></section>`;
  }
  const circleOne = s.circle === 1;
  return `<section class="action-panel">
    <div class="action-title"><div><div class="section-kicker">YOUR ACTION / 你的回合</div><h2>轮到你了，${esc(s.my.name)}</h2></div><div class="token-count">${s.my.availableActions}<small>可用行动权</small></div></div>
    <p class="action-hint">${circleOne ? '第一圈：你可以执行行动、暂缓到第二圈，或明确放弃一枚行动权。暂缓不扣标记；第二圈仍最多行动一次，多余标记轮末到期。' : '第二圈：每人本圈最多行动一次。可以执行行动、明确放弃，或结束本轮行动；未使用标记轮末自然到期。'}</p>
    <div class="action-buttons">
      <button class="action-button" data-action="work"><span class="action-icon">🔧</span><b>工作</b><small>获得 3 金币，受事件影响</small></button>
      <button class="action-button" data-action="investigate" ${s.round >= 6 || s.my.investigatedThisRound ? 'disabled' : ''}><span class="action-icon">🛰️</span><b>调查</b><small>获得 2 / 诺亚 3 金币</small></button>
      ${circleOne ? '<button class="action-button defer" data-action="defer"><span class="action-icon">⏳</span><b>暂缓行动</b><small>保留到第二圈，不扣标记</small></button>' : '<button class="action-button end" data-action="end-action"><span class="action-icon">↪</span><b>结束本轮行动</b><small>剩余标记轮末自然到期</small></button>'}
      <button class="action-button danger" data-action="abandon"><span class="action-icon">✕</span><b>明确放弃</b><small>主动扣除 1 枚行动权</small></button>
    </div>
    ${s.my.privateEvent ? `<div class="intel-box">🔒 你的调查情报：下一轮事件是 <b>${esc(s.my.privateEvent.id)} · ${esc(s.my.privateEvent.name)}</b>。此信息仅你可见。</div>` : ''}
    <div class="phase-steps"><span class="done"></span><span class="${circleOne ? '' : 'done'}"></span></div>
  </section>`;
}

function renderNegotiationPanel(s) {
  if (s.phase !== 'negotiation') return '';
  const seconds = Math.max(0, Math.ceil(((s.negotiationDeadlineAt || Date.now()) - Date.now()) / 1000));
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `<section class="action-panel"><div class="section-kicker">OPEN NEGOTIATION / 自由谈判</div><div class="action-title"><div><h2 style="margin:7px 0">讨论下一轮行动权价格</h2><p class="action-hint">V3.2 允许最多 3 分钟自由谈判。正式签约时，将按本轮起始玩家顺时针逐人确认。</p></div><div class="token-count" id="negotiation-countdown">${mm}:${ss}<small>剩余谈判时间</small></div></div>${s.my.isHost ? '<button class="button button-primary" data-action="start-trade-confirmation">结束谈判，开始正式签约 ↗</button>' : '<div class="status-line">等待房主开始正式签约，或等待 3 分钟谈判时间结束。</div>'}</section>`;
}

function renderTradePanel(s) {
  if (s.phase !== 'trade') return '';
  const pending = s.pendingTrade;
  if (pending) {
    if (s.my.isTradeRecipient) {
      return `<section class="action-panel"><div class="section-kicker">CONTRACT APPROVAL</div><h2 style="margin:7px 0">有人向你发起交易</h2><div class="trade-pending"><b>${esc(pending.initiatorName)}</b> 提议：<b>${esc(pending.sellerName)}</b> 出售第 ${s.round + 1} 轮基础行动权给 <b>${esc(pending.buyerName)}</b>，价格 <b>${pending.price} 金币</b>。<br>接受后立即付款并登记契约。</div><div class="trade-accept-row"><button class="button button-primary" data-action="trade-accept">接受交易</button><button class="button button-quiet" data-action="trade-decline">拒绝</button></div></section>`;
    }
    if (s.my.id === pending.initiatorId) return `<section class="action-panel waiting"><div class="section-kicker">CONTRACT APPROVAL</div><h2 style="margin:7px 0">等待交易确认</h2><p class="action-hint">${esc(pending.targetName)} 正在确认 ${esc(pending.sellerName)} → ${esc(pending.buyerName)} 的 ${pending.price} 金币契约。</p><button class="button button-quiet" data-action="trade-withdraw">撤回提议并跳过</button></section>`;
    return `<section class="action-panel waiting"><div class="section-kicker">CONTRACT APPROVAL</div><h2 style="margin:7px 0">等待交易确认</h2><p class="action-hint">${esc(pending.targetName)} 正在确认 ${esc(pending.sellerName)} → ${esc(pending.buyerName)} 的 ${pending.price} 金币契约。</p></section>`;
  }
  if (s.my.canTrade) {
    const targets = s.tradeEligibleTargets;
    if (!targets.length) return `<section class="action-panel"><div class="section-kicker">TRADE WINDOW</div><h2 style="margin:7px 0">你的签约顺位</h2><p class="action-hint">目前没有仍有资格的后续交易对象。你可以跳过本轮签约。</p><button class="button button-quiet" data-action="skip-trade">跳过签约</button></section>`;
    return `<section class="action-panel"><div class="section-kicker">TRADE WINDOW / 下一轮行动权交易</div><h2 style="margin:7px 0">轮到你签约</h2><p class="action-hint">只能出售自己的下一轮 1 枚基础行动权。价格 1—8 金币；买方需当场付款。每人每轮最多参与一笔交易。</p>
      <div class="trade-controls">
        <div><label for="trade-direction">交易方向</label><select id="trade-direction"><option value="sell">我出售行动权</option><option value="buy">我购买行动权</option></select></div>
        <div><label for="trade-target">交易对象（仅当前仍有资格的玩家）</label><select id="trade-target">${targets.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>
        <div class="form-row"><div class="grow"><label for="trade-price">成交价格（1—8 金币）</label><input id="trade-price" type="number" min="1" max="8" step="1" value="3"></div><button class="button button-primary" data-action="trade-propose">提出交易</button></div>
        <button class="button button-quiet" data-action="skip-trade">跳过本轮签约</button>
      </div></section>`;
  }
  const active = s.players.find((p) => p.id === s.tradeTurnPlayerId);
  return `<section class="action-panel waiting"><div class="section-kicker">TRADE WINDOW</div><h2 style="margin:7px 0">等待签约顺位</h2><p class="action-hint">当前轮到 ${active ? esc(active.name) : '其他玩家'} 确认是否发起一笔交易。你可以查看已登记的契约。</p></section>`;
}

function renderPhasePanel(s) {
  if (s.phase === 'trade') return '';
  if (s.phase === 'round_end') {
    return `<section class="action-panel round-end"><div class="section-kicker">ROUND ${s.round} COMPLETE</div><h2>本轮交易确认完毕</h2><p>已完成本轮行动、行动权到期与交易登记。起始玩家将顺时针移交。</p>${s.my.isHost ? '<button class="button button-primary" data-action="advance-round">进入下一轮 ↗</button>' : '<p class="muted">等待房主推进到下一轮。</p>'}</section>`;
  }
  if (s.phase === 'finished') {
    const winner = s.winner;
    return `<section class="panel round-end"><div class="section-kicker">FINAL SETTLEMENT / 六轮终局</div><div class="winner-card"><div class="crown">♛</div><div class="section-kicker">SURVIVOR OF ZERO CITY</div><h2>${esc(winner?.name || '未知玩家')}</h2><p>获得地表通行许可证</p><div class="player-stats" style="justify-content:center"><span>金币 <b>${winner?.coins ?? 0}</b></span><span>委托 <b>${winner?.commissionCount ?? 0}</b></span><span>售出 <b>${winner?.soldCount ?? 0}</b></span></div></div><p>胜负顺序：金币最多 → 累计完成委托数 → 累计成功出售次数 → 第 6 轮起始玩家顺时针优先。</p><button class="button button-quiet" data-action="leave-room">返回入口</button></section>`;
  }
  return '';
}

function renderGame() {
  const s = roomState;
  const event = s.currentEvent;
  const players = s.players.map((p, i) => renderPlayerCard(p, i, s)).join('');
  const market = s.market.map((card) => renderMarketCard(card, s)).join('');
  const contracts = s.contracts.length ? s.contracts.map((c) => `<div class="contract-row"><span>${esc(c.sellerName)} → ${esc(c.buyerName)}</span><span><b>${c.price} 金币</b> · 第 ${c.executeRound} 轮 ${c.status === 'fulfilled' ? '已履约' : '待履约'}</span></div>`).join('') : '<div class="status-line">本局尚无已登记契约。</div>';
  const logs = [...s.logs].reverse().map((log) => `<div class="log-item"><time>${new Date(log.time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</time>${esc(log.text)}</div>`).join('');
  const role = s.my.role;
  screen.innerHTML = `
    <div class="game-topline"><div class="round-mark"><strong>0${s.round}</strong><span>OF 06 / 交易周期</span></div><div class="phase-pill">${esc(phaseName(s))}</div><button class="button button-quiet" data-action="copy-invite">邀请码 ${esc(s.code)} ↗</button></div>
    <div class="game-grid">
      <div class="main-column">
        ${event ? `<section class="event-panel"><img class="event-image" src="${esc(event.image)}" alt="${esc(event.name)}"><div class="event-copy"><div class="section-kicker">CURRENT EVENT / 本轮事件 ${esc(event.id)}</div><h2>${esc(event.name)}</h2><p>${esc(event.effect)}</p>${s.my.privateEvent ? `<div class="intel-box">🔒 调查情报：下一轮将出现 <b>${esc(s.my.privateEvent.name)}</b></div>` : ''}</div></section>` : ''}
        <section class="panel"><div class="panel-head"><h2>委托市场 / COMMISSION MARKET</h2><small>本轮公开 ${s.market.length} 张 · 先到先得</small></div><div class="market-grid">${market}</div></section>
        ${renderActionPanel(s)}
        ${renderNegotiationPanel(s)}
        ${renderTradePanel(s)}
        ${s.phase === 'round_end' || s.phase === 'finished' ? renderPhasePanel(s) : ''}
      </div>
      <aside class="side-column">
        <section class="panel"><div class="panel-head"><h2>交易所玩家</h2><small>${s.players.length} PLAYERS</small></div><div class="players-grid">${players}</div></section>
        ${role ? `<section class="panel"><div class="panel-head"><h2>你的身份卡</h2><small>ROLE / PUBLIC</small></div><div class="role-banner"><img src="${esc(role.image)}" alt="${esc(role.name)}"><div><b>${esc(role.name)}｜${esc(role.title)}</b><small>${esc(role.skill)}</small></div></div></section>` : ''}
        <section class="panel"><div class="panel-head"><h2>跨轮交易记录</h2><small>${s.contracts.length} CONTRACTS</small></div><div class="contract-list">${contracts}</div></section>
        <section class="panel log-panel"><div class="panel-head"><h2>中央账本 / 实时记录</h2><small>LIVE LOG</small></div><div class="log-list">${logs}</div></section>
      </aside>
    </div>`;
}

async function handleClick(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'copy-invite') {
    const link = `${location.origin}/?room=${encodeURIComponent(roomCode || roomState?.code || '')}`;
    try { await navigator.clipboard.writeText(link); showToast('邀请链接已复制'); }
    catch { showToast(`邀请码：${roomCode || roomState?.code}`); }
    return;
  }
  if (action === 'leave-room') {
    clearSession();
    location.href = '/';
    return;
  }
  if (action === 'start-game') return sendCommand({ type: 'START_GAME' });
  if (action === 'start-trade-confirmation') return sendCommand({ type: 'START_TRADE_CONFIRMATION' });
  if (action === 'work') return sendCommand({ type: 'ACT', action: { type: 'WORK' } });
  if (action === 'investigate') return sendCommand({ type: 'ACT', action: { type: 'INVESTIGATE' } });
  if (action === 'commission') return sendCommand({ type: 'ACT', action: { type: 'COMMISSION', commissionId: button.dataset.card } });
  if (action === 'defer') return sendCommand({ type: 'DEFER' });
  if (action === 'abandon') return sendCommand({ type: 'ABANDON' });
  if (action === 'end-action') return sendCommand({ type: 'END_ACTION' });
  if (action === 'skip-trade') return sendCommand({ type: 'TRADE_SKIP' });
  if (action === 'trade-accept') return sendCommand({ type: 'TRADE_ACCEPT' });
  if (action === 'trade-decline') return sendCommand({ type: 'TRADE_DECLINE' });
  if (action === 'trade-withdraw') return sendCommand({ type: 'TRADE_WITHDRAW' });
  if (action === 'advance-round') return sendCommand({ type: 'ADVANCE_ROUND' });
  if (action === 'trade-propose') {
    const targetId = document.getElementById('trade-target')?.value;
    const direction = document.getElementById('trade-direction')?.value || 'sell';
    const price = Number(document.getElementById('trade-price')?.value);
    return sendCommand({ type: 'TRADE_PROPOSE', targetId, direction, price });
  }
}

document.addEventListener('submit', async (event) => {
  if (event.target.id !== 'create-form' && event.target.id !== 'join-form') return;
  event.preventDefault();
  try {
    if (event.target.id === 'create-form') await createRoom(event.target);
    else await joinRoom(event.target);
  } catch (error) { showToast(error.message); }
});
document.addEventListener('click', handleClick);

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  document.getElementById('install-button').classList.remove('hidden');
});
document.getElementById('install-button').addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  document.getElementById('install-button').classList.add('hidden');
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

setInterval(() => {
  if (!roomState || roomState.phase !== 'negotiation' || !roomState.negotiationDeadlineAt) return;
  const el = document.getElementById('negotiation-countdown');
  if (!el) return;
  const seconds = Math.max(0, Math.ceil((roomState.negotiationDeadlineAt - Date.now()) / 1000));
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  el.innerHTML = `${mm}:${ss}<small>剩余谈判时间</small>`;
}, 1000);

async function restoreSession() {
  const params = new URLSearchParams(location.search);
  const inviteCode = params.get('room');
  if (inviteCode) {
    const input = document.getElementById('join-code');
    if (input) input.value = inviteCode.toUpperCase();
  }
  const raw = localStorage.getItem('ce-last-session');
  if (!raw) return;
  try {
    const session = JSON.parse(raw);
    if (inviteCode && inviteCode.toUpperCase() !== session.roomCode) return;
    const data = await request(`/api/rooms/${encodeURIComponent(session.roomCode)}/state?playerId=${encodeURIComponent(session.playerId)}`);
    roomCode = session.roomCode;
    playerId = session.playerId;
    roomState = data;
    connectRoom(roomCode, playerId);
    render();
  } catch {
    localStorage.removeItem('ce-last-session');
  }
}

restoreSession();
