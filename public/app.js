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
let commandPending = false;
let renderedScope = null;

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const money = (value) => `${Number(value || 0)} ◉`;
function showToast(message) {
  toastEl.textContent = message; toastEl.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}
function setConnection(status, label) { connectionEl.className = `connection ${status}`; connectionEl.innerHTML = `<i></i>${esc(label)}`; }
async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`);
  return data;
}
function saveSession() { if (roomCode && playerId) localStorage.setItem('ce-last-session', JSON.stringify({ roomCode, playerId })); }
function clearSession() {
  localStorage.removeItem('ce-last-session'); if (eventStream) eventStream.close(); eventStream = null;
  roomCode = null; playerId = null; roomState = null; renderedScope = null; setConnection('', '未连接');
}
function connectRoom(code, id) {
  roomCode = code.toUpperCase(); playerId = id; saveSession(); if (eventStream) eventStream.close();
  setConnection('', '连接中');
  eventStream = new EventSource(`/api/rooms/${encodeURIComponent(roomCode)}/stream?playerId=${encodeURIComponent(playerId)}`);
  const stream = eventStream;
  eventStream.onmessage = (event) => { if (eventStream !== stream) return; try { acceptView(JSON.parse(event.data)); setConnection('online', '实时同步'); } catch { showToast('同步数据读取失败'); } };
  eventStream.onerror = () => setConnection('offline', '重连中');
}
async function createRoom(form) {
  const fd = new FormData(form);
  const data = await request('/api/rooms', { method: 'POST', body: JSON.stringify({ name: fd.get('name'), maxPlayers: Number(fd.get('maxPlayers')) }) });
  connectRoom(data.view.code, data.playerId); showToast(`房间 ${data.view.code} 已创建`);
}
async function joinRoom(form) {
  const fd = new FormData(form); const code = String(fd.get('code') || '').trim().toUpperCase();
  const data = await request(`/api/rooms/${encodeURIComponent(code)}/join`, { method: 'POST', body: JSON.stringify({ name: fd.get('name') }) });
  connectRoom(code, data.playerId); showToast('已加入交易所');
}
function acceptView(view) {
  if (!view || view.code !== roomCode || view.my?.id !== playerId) return;
  if (roomState?.code === view.code && roomState.my?.id === view.my.id && Number(view.revision ?? 0) < Number(roomState.revision ?? 0)) return;
  const restarted = roomState && (view.gameEpoch ?? 0) > (roomState.gameEpoch ?? 0);
  roomState = view; render();
  if (restarted) showToast('房主已结束上一局，全员返回等待大厅');
}
async function sendCommand(command) {
  if (!roomCode || !playerId || commandPending) return false;
  commandPending = true;
  try {
    const data = await request(`/api/rooms/${encodeURIComponent(roomCode)}/command`, { method: 'POST', body: JSON.stringify({ playerId, command, gameEpoch: roomState?.gameEpoch, expectedRound: roomState?.round, expectedPhase: roomState?.phase, expectedCircle: roomState?.circle }) });
    acceptView(data.view); return true;
  } catch (error) { showToast(error.message); return false; }
  finally { commandPending = false; }
}
function phaseName(s) {
  return ({ shop:'黑市奇物', auction: '密封竞拍', actions: `第 ${s.circle} 圈行动`, trade: '行动权公开市场', round_end: '轮次待推进', finished: '终局结算' })[s.phase] || '准备中';
}
function render() { if (!roomState) return; if (roomState.status === 'lobby') { renderedScope = null; renderLobby(); } else renderGame(); }
// Update same-phase DOM in place, preserving focused fields and local draft values.
function syncNode(oldNode, newNode) {
  if (oldNode.nodeType !== newNode.nodeType || oldNode.nodeName !== newNode.nodeName || (oldNode.nodeType === 1 && oldNode.id !== newNode.id)) { oldNode.replaceWith(newNode.cloneNode(true)); return; }
  if (oldNode.nodeType === 3 || oldNode.nodeType === 8) { if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue; return; }
  if (oldNode.nodeType !== 1) return;
  const isInput = oldNode.tagName === 'INPUT' || oldNode.tagName === 'TEXTAREA';
  const isSelect = oldNode.tagName === 'SELECT';
  const draft = (isInput || isSelect) ? oldNode.value : null;
  for (const attr of [...oldNode.attributes]) if (!newNode.hasAttribute(attr.name) && !(isInput && attr.name === 'value')) oldNode.removeAttribute(attr.name);
  for (const attr of [...newNode.attributes]) if (!(isInput && attr.name === 'value') && oldNode.getAttribute(attr.name) !== attr.value) oldNode.setAttribute(attr.name, attr.value);
  if (isInput) {if(oldNode.type==='checkbox'&&newNode.disabled)oldNode.checked=false;return;}
  const oldChildren = [...oldNode.childNodes], nextChildren = [...newNode.childNodes];
  for (let i = 0; i < Math.max(oldChildren.length, nextChildren.length); i++) {
    if (!nextChildren[i]) oldChildren[i]?.remove();
    else if (!oldChildren[i]) oldNode.append(nextChildren[i].cloneNode(true));
    else syncNode(oldChildren[i], nextChildren[i]);
  }
  if (isSelect && [...oldNode.options].some(o => o.value === draft) && oldNode.value !== draft) oldNode.value = draft;
}
function renderScreen(html, scope) {
  if (renderedScope !== scope) { screen.innerHTML = html; renderedScope = scope; return; }
  const next = screen.cloneNode(false); next.innerHTML = html;
  syncNode(screen, next);
}
function renderLobby() {
  const s = roomState;
  const players = s.players.map((p, i) => `<div class="lobby-player"><div class="avatar">${String(i + 1).padStart(2, '0')}</div><div><strong>${esc(p.name)}</strong><small>${p.isHost ? '房间创建者' : '等待开局'} · 已连接</small></div>${p.isHost ? '<span class="host-tag">HOST</span>' : ''}</div>`).join('');
  const canStart = s.my.isHost && s.players.length >= 3;
  screen.innerHTML = `
    <div class="page-heading"><div><div class="section-kicker">ROOM LOBBY / 等待区</div><h1>幸存者集结</h1><p class="muted">至少 3 人，最多 6 人。角色将在开局时随机分配。</p></div><div class="room-code">${esc(s.code)}</div></div>
    <div class="lobby-grid"><section class="panel"><div class="panel-head"><h2>已连接玩家</h2><small>${s.players.length} / ${s.maxPlayers} PLAYERS</small></div><div class="player-list">${players}</div><div class="rule-note" style="margin-top:16px">房间邀请码可以发给朋友。所有玩家进入同一房间后，由房主启动十六轮交易周期。</div></section>
    <aside class="panel lobby-info"><div class="section-kicker">SESSION CONTROL</div><h2 style="margin:0">准备启动</h2><div class="lobby-status">${s.players.length < 3 ? `还差 ${3 - s.players.length} 名玩家即可开始。` : '人数满足开局条件。'}</div>
    <button class="button button-primary" data-action="copy-invite">复制邀请链接 ↗</button>${s.my.isHost ? `<button class="button button-secondary" data-action="start-game" ${canStart ? '' : 'disabled'}>启动交易周期</button>` : '<div class="rule-note">等待房主启动游戏。角色卡会在开局后自动分配。</div>'}
    <div class="rule-note"><b>本局规则</b><br>3—6 人 / 16 轮 / 每人初始 5 金币<br>第5轮小型奇物，第10轮大型奇物，三选一；公共委托采用密封竞拍，无买断；调查不限次数，每次消耗1行动权。<br>行动权市场每轮开放 60 秒；第 16 轮直接终局。</div><button class="button button-quiet" data-action="leave-room">返回入口</button></aside></div>`;
}
function renderPlayerCard(p, s) {
  const active = p.id === s.turnPlayerId; const isMe = p.id === s.my.id; const roleImage = p.role?.image || '/assets/card-back-ochre.webp';
  const turnText = active ? `正在进行第 ${s.circle} 圈行动` : '';
  return `<div class="player-card ${active ? 'active' : ''} ${isMe ? 'me' : ''}"><img class="player-portrait" src="${esc(roleImage)}" alt="${esc(p.role?.name || '角色卡')}" loading="lazy"><div class="player-data"><strong>${esc(p.name)} ${isMe ? '· 你' : ''}</strong><small>${esc(p.role ? `${p.role.name}｜${p.role.title}` : '未分配角色')}</small><div class="player-stats"><span>◉ <b>${p.coins}</b></span><span>行动 <b>${p.availableActions}</b></span><span>委托 <b>${p.commissionCount}</b></span><span>售出 <b>${p.soldCount}</b></span><span>调查 <b>${p.investigationCount}</b></span></div>${p.trinkets?.length?`<small>奇物：${p.trinkets.map(c=>esc(c.name)).join(' / ')}</small>`:''}${turnText ? `<div class="turn-label">◆ ${esc(turnText)}</div>` : ''}</div></div>`;
}
function renderMarketCard(card, s) {
  const completed = card.status === 'completed'; const disabled = !card.enabled;
  let status = completed ? '已完成' : disabled ? '封闭仓库' : card.status === 'unsold' ? '流拍' : card.status === 'discarded' ? '已弃置' : s.phase === 'auction' ? '竞拍中' : '竞拍结束';
  const winner = s.auctionResults?.find((r) => r.commissionId === card.id && r.winnerName);
  if (winner) status = `成交：${winner.winnerName} · ${winner.bid}◉`;
  return `<article class="commission-card ${completed ? 'completed' : ''} ${disabled ? 'disabled' : ''}"><span class="status-ribbon">${esc(status)}</span><img src="${esc(card.image)}" alt="${esc(card.name)}" loading="lazy"><div class="commission-meta"><b>${esc(card.id)} · ${esc(card.name)}</b><small>基础费用 ${card.cost} · 基础报酬 ${card.reward}</small>${s.phase==='auction'?`<small>你的预计报酬 ${card.myReward} · 最低实际支付 ${card.myMinimumFee}${owns(s,'S03')?'（含会员证）':''}</small>`:''}<div class="money"><span>起拍 ${card.startPrice}</span><span>无买断</span></div>${card.auctionPrice != null ? `<small>成交报价 ${card.auctionPrice} 金币</small>` : ''}</div></article>`;
}
const owns=(s,id)=>s.my.trinkets?.some(c=>c.id===id);
const btn=(action,label,attrs='',disabled=false)=>`<button class="button button-secondary button-small" data-action="${action}" ${attrs} ${disabled?'disabled':''}>${esc(label)}</button>`;
function renderShop(s){
 if(s.phase!=='shop'||!s.shop)return '';
 const x=s.shop,seconds=Math.max(0,Math.ceil((x.deadlineAt-Date.now())/1000));
 return `<section class="action-panel trinket-panel"><div class="section-kicker">BLACK MARKET / 奇物商店</div><h2>第 ${s.round} 轮 · ${x.tier==='small'?'小型':'大型'}奇物</h2><div class="status-line">已提交 ${x.submittedCount}/${s.players.length} 人 · 金币 ${s.my.coins} · <span id="shop-countdown">${seconds}</span> 秒</div>${x.submitted?'<p>购买选择已确认，等待其他玩家。</p>':`<div class="trinket-grid">${x.choices.map(c=>`<article class="trinket-card ${x.tier}"><small>${c.id} / ${x.tier==='small'?'SMALL':'LARGE'}</small><h3>${esc(c.name)}</h3><p>${esc(c.effect)}</p>${btn('trinket-buy',c.price+' 金币购买',`data-id="${c.id}"`,s.my.coins<c.price)}</article>`).join('')}</div>${btn('trinket-pass','放弃购买')}`}</section>`;
}
function renderWorkControls(s){
 const options=[['normal','普通随机1—3'],['over','超负荷1—6','L01'],['steady','固定2','S07'],['emergency','应急固定3','S10'],['precision','精密固定4（投入1）','L08'],['double','两次取高','L09']].filter(x=>!x[2]||owns(s,x[2])).filter(x=>x[0]!=='emergency'||(s.my.coins<=5&&!s.my.trinketUses.S10)).filter(x=>x[0]!=='precision'||(s.my.coins>=1&&!s.my.trinketUses.L08));
 if(options.length===1&&!owns(s,'S01')&&!owns(s,'S04'))return '';
 return `<div class="trinket-operations"><label>工作方式</label><select id="work-mode">${options.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select>${owns(s,'S01')?`<label><input type="checkbox" id="work-boost" ${s.my.coins<1?'disabled':''}> 废品加工机：支付1金币，基础收入翻倍（最高8）</label>`:''}</div>`;
}
function renderPending(s){
 const p=s.my.pendingChoice;if(!p)return '';
 if(p.type==='scrap')return `<section class="action-panel"><h2>回收经营 · 刚获得的私人委托</h2><small>选择剩余 <span id="action-countdown">${Math.max(0,Math.ceil((s.actionDeadlineAt-Date.now())/1000))}</span> 秒</small><p>${esc(s.my.lastIntel?.name||'私人委托')} · 可以保留委托，或立即拆解获得${owns(s,'L10')?3:2}金币；15秒后默认保留。</p>${btn('scrap-keep','保留委托')}${btn('scrap-now','立即拆解')}</section>`;
 if(p.type==='work')return `<section class="action-panel"><h2>工作抽取结果：${p.base} 金币</h2><small>选择剩余 <span id="action-countdown">${Math.max(0,Math.ceil((s.actionDeadlineAt-Date.now())/1000))}</span> 秒</small><p>备用工具箱：可免费重抽，必须接受新结果；30秒未选择自动保留。</p>${btn('work-keep','保留')}${btn('work-reroll','免费重抽')}</section>`;
 return `<section class="action-panel"><h2>情报终端 · 二选一</h2><small>选择剩余 <span id="action-countdown">${Math.max(0,Math.ceil((s.actionDeadlineAt-Date.now())/1000))}</span> 秒</small><p>30秒未选择自动结算第一张。</p>${p.cards.map(c=>`<div class="trinket-card"><b>${esc(c.name)}</b><p>${esc(c.effect)}${c.type==='privateCommission'?`（费用${c.cost}，报酬${c.reward}）`:''}</p>${btn('intel-choose','选择此情报',`data-id="${esc(c.id)}"`)}</div>`).join('')}</section>`;
}
function renderTrinkets(s){
 const cards=s.my.trinkets||[];if(!cards.length)return '';
 const before=s.phase==='auction'&&!s.my.auctionSubmission,trade=s.phase==='trade'&&!s.tradeMarket.readyIds.includes(s.my.id),act=s.phase==='actions'&&s.my.canAct&&!s.my.pendingChoice;
 const used=s.my.trinketUses||{},canOp=(before||trade||act), op=(id,label,extra='',disabled=false)=>btn('trinket-use',label,`data-id="${id}" ${extra}`,disabled);
 const scrap=owns(s,'L10')?'L10':owns(s,'S12')?'S12':null;
 return `<section class="panel trinket-panel"><div class="panel-head"><h2>我的奇物</h2><small>经营路线</small></div><div class="trinket-grid">${cards.map(c=>`<article class="trinket-card ${c.tier}"><small>${c.id}</small><b>${esc(c.name)}</b><p>${esc(c.effect)}</p></article>`).join('')}</div><div class="trinket-operations">
 ${(before||trade)&&s.round<16&&owns(s,'S02')&&!used.S02?op('S02','免费查看下轮事件'):''}
 ${s.my.forecast?`<p>私密预告：${esc(s.my.forecast.name)} · ${esc(s.my.forecast.effect)}</p>`:''}
 ${(before||trade)&&s.round<16&&owns(s,'S11')&&!used.S11?op('S11','存2金币，下轮收3','',s.my.coins<2):''}
 ${s.my.deposit?`<p>下轮将收回押金 ${s.my.deposit} 金币</p>`:''}
 ${before&&owns(s,'L04')&&!used.L04?op('L04','支付1：增加行动权','',s.my.coins<1||s.my.allocatedActions>=2||(s.my.trinketLifetime.L04||0)>=2):''}
 ${(before||trade)&&owns(s,'L06')&&!used.L06?[1,2,3].map(n=>op('L06','风险投资 '+n,`data-amount="${n}"`,s.my.coins<n)).join(''):''}
 ${(trade||act)&&s.round<16&&owns(s,'S05')&&!used.S05?s.market.filter(c=>c.status==='unsold'&&!s.my.reservedIds.includes(c.id)).map(c=>op('S05','支付1保留：'+c.name,`data-card="${esc(c.id)}"`,s.my.coins<1)).join(''):''}
 ${canOp&&scrap&&!used.scrap?s.my.privateCommissions.filter(c=>c.expiresRound>=s.round&&(c.availableRound||0)<=s.round).map(c=>op(scrap,'拆解：'+c.name,`data-card="${esc(c.id)}"`)).join(''):''}
 ${canOp&&owns(s,'L07')&&!used.L07?op('L07','支付1：复印订单','',s.my.coins<1):''}
 ${(before||act)&&owns(s,'L11')&&!used.L11?op('L11','支付1：下张委托报酬+2','',s.my.coins<1):''}
 ${trade&&owns(s,'L12')&&!used.L12&&s.my.canSell?op('L12','支付1：卖方担保','',s.my.coins<1):''}
 </div></section>`;
}
function renderAuctionPanel(s) {
  if (s.phase !== 'auction') return '';
  const seconds = Math.max(0, Math.ceil(((s.auctionDeadlineAt || Date.now()) - Date.now()) / 1000));
  const available = s.market.filter((c) => c.enabled && c.status === 'available');
  if (s.my.auctionSubmission) return `<section class="action-panel"><div class="section-kicker">SEALED AUCTION / 密封竞拍</div><h2>报价已封存</h2><p class="action-hint">你的选择已提交。其他玩家的报价在揭晓前不可见。</p><div class="auction-status"><b>${s.auctionSubmittedCount} / ${s.players.length}</b> 名玩家已提交 <strong id="auction-wait-countdown">${seconds}s</strong></div>${s.my.auctionSubmission.passed ? '<div class="status-line">你选择了本轮不竞拍。</div>' : `<div class="status-line">你已提交一份密封报价，目标委托与金额暂不公开。</div>`}<div class="status-line">所有玩家提交或倒计时结束后自动揭晓。</div></section>`;
  const options = available.map((c) => `<option value="${esc(c.id)}">${esc(c.id)} ${esc(c.name)}（起拍 ${c.startPrice}）</option>`).join('');
  return `<section class="action-panel"><div class="section-kicker">SEALED AUCTION / 公共委托密封竞拍</div><div class="action-title"><div><h2>提交本轮竞价</h2><p class="action-hint">每人本轮只能对一张委托提交一次报价，也可以选择放弃竞拍。报价同时提交，统一揭晓，不拼手速。</p></div><div class="token-count" id="auction-countdown">${seconds}<small>剩余秒数</small></div></div>
    <div class="auction-controls"><label for="auction-card">选择委托</label><select id="auction-card"><option value="">本轮不竞拍</option>${options}</select><label for="auction-bid">报价（金币）</label><input id="auction-bid" type="number" min="1" step="1" value="2"><div class="status-line">报价不低于起拍价且必须付得起；无买断，所有报价统一揭晓。最高价中标，同价按本轮起始顺序。埃德蒙中标后减免 1 金币。</div>
    ${owns(s,'S03')?'<label><input type="checkbox" id="member-discount"> 使用黑市会员证（中标减1）</label>':''}<div class="auction-actions"><button class="button button-primary" data-action="auction-submit">提交密封报价</button><button class="button button-quiet" data-action="auction-pass">本轮不竞拍</button></div></div></section>`;
}
function renderActionPanel(s) {
  if (s.phase !== 'actions') return '';
  if (!s.my.canAct) { const active = s.players.find((p) => p.id === s.turnPlayerId); return `<section class="action-panel waiting"><div class="section-kicker">ACTION QUEUE</div><h2 style="margin:7px 0">等待其他玩家行动</h2><p class="action-hint">${active ? `当前轮到 ${esc(active.name)} · 第 ${s.circle} 圈。` : '正在推进行动顺位。'} 你的行动权和金币会由服务器实时同步。</p><div class="phase-steps"><span class="done"></span><span class="${s.circle === 2 ? 'done' : ''}"></span></div></section>`; }
  if(s.my.pendingChoice)return renderPending(s);
  const circleTwo = s.circle === 2;
  const privateCards = (s.my.privateCommissions || []).filter(c=>(c.availableRound||0)<=s.round&&c.expiresRound>=s.round);
  const privateHtml = privateCards.length ? `<div class="private-hand"><b>你的私人委托</b><div class="private-card-list">${privateCards.map((c) => `<div class="private-card"><img src="${esc(c.image)}" alt=""><div><strong>${esc(c.name)}</strong><small>实际支付 ${c.effectiveCost} · 预计报酬 ${c.effectiveReward} · 有效至第 ${c.expiresRound} 轮</small><button class="button button-small button-secondary" data-action="private-commission" data-card="${esc(c.id)}" ${s.my.coins<c.effectiveCost||s.my.commissionCountThisRound>=s.my.commissionLimit?'disabled':''}>完成私人委托</button></div></div>`).join('')}</div></div>` : '';
  return `<section class="action-panel"><div class="action-title"><div><div class="section-kicker">YOUR ACTION / 你的回合</div><h2>轮到你了，${esc(s.my.name)}</h2><small>行动剩余 <span id="action-countdown">${Math.max(0,Math.ceil((s.actionDeadlineAt-Date.now())/1000))}</span> 秒，超时普通工作</small></div><div class="token-count">${s.my.availableActions}<small>可用行动权</small></div></div><p class="action-hint">${circleTwo ? '第二圈：每人本圈最多行动一次。可以工作、调查、完成私人委托、明确放弃，或结束本轮行动。' : '第一圈：每人本圈最多行动一次。可以工作、调查、完成私人委托或明确放弃。没有暂缓操作。'}</p>
    ${renderWorkControls(s)}${owns(s,'S09')&&!s.my.trinketUses.S09?'<label><input type="checkbox" id="intel-insured"> 免费调查保险（每轮1次）</label>':''}<div class="action-buttons"><button class="action-button" data-action="work"><span class="action-icon">🔧</span><b>工作</b><small>随机获得 1—3 金币，受角色和事件影响</small></button><button class="action-button" data-action="investigate" ${!s.intelAvailable ? 'disabled' : ''}><span class="action-icon">🛰️</span><b>调查</b><small>随机事件 / 私人委托 · 不限次数</small></button><button class="action-button danger" data-action="abandon"><span class="action-icon">✕</span><b>明确放弃</b><small>主动扣除 1 枚行动权</small></button>${circleTwo ? '<button class="action-button end" data-action="end-action"><span class="action-icon">↪</span><b>结束本轮行动</b><small>剩余标记轮末自然到期</small></button>' : ''}</div>
    ${privateHtml}<div class="phase-steps"><span class="done"></span><span class="${circleTwo ? 'done' : ''}"></span></div></section>`;
}
function renderHand(s){
 const cards=s.my.privateCommissions||[];if(!cards.length)return '';
 return `<section class="panel"><div class="panel-head"><h2>我的私人委托</h2><small>仅自己可见 · ${cards.length}张</small></div><div class="private-card-list">${cards.map(c=>`<div class="private-card"><div><strong>${esc(c.name)}</strong><small>基础费用 ${c.cost} · 基础报酬 ${c.reward} · 第 ${c.availableRound||s.round}—${c.expiresRound} 轮可完成</small><small>${(c.availableRound||0)>s.round?'尚未生效':`本轮预计支付 ${c.effectiveCost} / 报酬 ${c.effectiveReward}`}</small></div></div>`).join('')}</div></section>`;
}
function renderIntel(s) {
  const c = s.my.lastIntel; if (!c) return '';
  const result = c.type === 'event' ? `已自动结算：${c.actualDelta >= 0 ? '+' : ''}${c.actualDelta ?? c.delta ?? 0} 金币` : c.disposition?({completed:'已完成',scrapped:'已拆解',expired:'已过期'}[c.disposition]||'已处理'):`基础费用 ${c.cost} 金币，基础报酬 ${c.reward} 金币；有效至第 ${c.expiresRound} 轮结束`;
  return `<section class="panel"><div class="panel-head"><h2>你的调查结果</h2><small>仅自己可见 · 第 ${c.obtainedRound ?? s.round} 轮</small></div><div class="intel-result"><img src="/assets/${c.type === 'event' ? 'card-back-blue' : 'card-back-ochre'}.webp" alt="情报卡背"><div><b>${esc(c.name)}</b><p>${esc(c.effect)}</p><strong>${esc(result)}</strong>${s.my.role?.id === 'noah' ? '<small>诺亚调查额外获得 +1 金币</small>' : ''}</div></div></section>`;
}
function renderTradePanel(s) {
  if (s.phase !== 'trade') return '';
  const tm = s.tradeMarket; const seconds = Math.max(0, Math.ceil(((tm.deadlineAt || Date.now()) - Date.now()) / 1000));
  const me = s.players.find((p) => p.id === s.my.id); const ready=tm.readyIds.includes(s.my.id);const canTrade = !ready&&(s.my.canBuy||s.my.canSell) && s.round < 16;
  const openListings = tm.listings.filter((l) => l.status === 'open');
  const listings = tm.listings.length ? tm.listings.map((l) => {
    const mine = l.sellerId === s.my.id; const canAccept = !ready&&mine && l.status === 'open' && s.my.canSell;
    const offers = l.offers.length ? l.offers.map((o) => `<div class="offer-row"><span>${esc(o.buyerName)} 出价 <b>${o.price}◉</b></span>${canAccept ? `<button class="button button-small button-primary" data-action="trade-accept" data-listing="${esc(l.id)}" data-offer="${esc(o.id)}">接受报价</button>` : ''}${o.buyerId === s.my.id && l.status === 'open' ? `<button class="button button-small button-quiet" data-action="trade-withdraw" data-offer="${esc(o.id)}">撤回</button>` : ''}</div>`).join('') : '<small class="muted">暂无报价</small>';
    return `<div class="listing-card ${mine ? 'mine' : ''}"><div class="listing-head"><div><b>${esc(l.sellerName)}</b> 出售第 ${s.round + 1} 轮行动权</div><span>底价 ${l.askPrice}◉ · ${esc(l.status === 'open' ? '挂牌中' : l.status === 'accepted' ? '已成交' : l.status === 'expired' ? '已过期' : '已撤回')}</span></div><div class="offer-list">${offers}</div>${mine && l.status === 'open' ? `<button class="button button-small button-quiet" data-action="trade-cancel" data-listing="${esc(l.id)}">撤回挂牌</button>` : ''}</div>`;
  }).join('') : '<div class="status-line">还没有玩家挂牌。你可以先挂牌，也可以等待其他玩家。</div>';
  const listingOptions = openListings.filter((l) => l.sellerId !== s.my.id).map((l) => `<option value="${esc(l.id)}">${esc(l.sellerName)} · 底价 ${l.askPrice}◉</option>`).join('');
  return `<section class="action-panel"><div class="section-kicker">ACTION RIGHT MARKET / 下一轮行动权公开市场</div><div class="action-title"><div><h2>公开挂牌与还价</h2><p class="action-hint">你可以挂牌出售自己的下一轮基础行动权，也可以对其他玩家的挂牌报价。普通玩家每轮最多成交一笔；契约印章允许一次买入和一次卖出。</p></div><div class="token-count" id="trade-countdown">${seconds}<small>市场剩余秒数</small></div></div>
    ${canTrade ? `<div class="trade-market-forms"><div class="trade-form"><b>出售行动权</b><label for="trade-ask">你的最低价格（1—8）</label><div class="inline-form"><input id="trade-ask" type="number" min="1" max="8" value="3"><button class="button button-secondary" data-action="trade-list" ${s.my.canSell?'':'disabled'}>公开挂牌</button></div></div><div class="trade-form"><b>购买行动权</b><label for="trade-listing">选择挂牌</label><select id="trade-listing"><option value="">选择一张挂牌</option>${listingOptions}</select><label for="trade-offer-price">你的报价（1—8）</label>${owns(s,'L05')?'<label><input type="checkbox" id="trade-subsidy"> 使用交易终端（银行承担最多2金币）</label>':''}<div class="inline-form"><input id="trade-offer-price" type="number" min="1" max="8" value="4"><button class="button button-primary" data-action="trade-offer" ${listingOptions && s.my.canBuy ? '' : 'disabled'}>提交报价</button></div></div></div>` : '<div class="rule-note">你本轮已经完成交易，或本轮没有下一轮行动权可出售。</div>'}
    <div class="listing-list">${listings}</div><div class="rule-note">已结束交易 ${tm.readyIds.length}/${s.players.length} 人。结束会撤回你的未成交挂牌与报价；所有人结束后自动关闭市场。</div>${btn(ready?'trade-unready':'trade-ready',ready?'取消结束，继续交易':'结束本轮交易')}${s.my.isHost ? '<button class="button button-primary" data-action="trade-close">关闭市场，进入下一轮 ↗</button>' : '<div class="status-line">市场将在倒计时结束后自动关闭，房主也可以提前结束。</div>'}</section>`;
}
function renderPhasePanel(s) {
  if (s.phase === 'round_end') return `<section class="action-panel round-end"><div class="section-kicker">ROUND ${s.round} COMPLETE</div><h2>本轮交易结束</h2><p>本轮行动、市场交易和事件结算均已完成。起始玩家将顺时针移交。</p>${s.my.isHost ? '<button class="button button-primary" data-action="advance-round">进入下一轮 ↗</button>' : '<p class="muted">等待房主推进到下一轮。</p>'}</section>`;
  if (s.phase === 'finished') {
    const w = s.winner;
    const ranking = [...s.players].sort((a, b) => b.coins - a.coins || b.commissionCount - a.commissionCount || b.soldCount - a.soldCount || ((s.players.indexOf(a)-s.players.findIndex(p=>p.id===s.startPlayerId)+s.players.length)%s.players.length)-((s.players.indexOf(b)-s.players.findIndex(p=>p.id===s.startPlayerId)+s.players.length)%s.players.length)).map((p, i) => `<div class="rank-row"><span>${i + 1}</span><b>${esc(p.name)}</b><span>${p.coins} 金币</span><small>委托 ${p.commissionCount} · 售出 ${p.soldCount}</small></div>`).join('');
    return `<section class="panel round-end"><div class="section-kicker">FINAL SETTLEMENT / 十六轮终局</div><div class="winner-card"><div class="crown">♛</div><div class="section-kicker">SURVIVOR OF ZERO CITY</div><h2>${esc(w?.name || '未知玩家')}</h2><p>获得地表通行许可证</p><div class="player-stats" style="justify-content:center"><span>金币 <b>${w?.coins ?? 0}</b></span><span>委托 <b>${w?.commissionCount ?? 0}</b></span><span>售出 <b>${w?.soldCount ?? 0}</b></span></div></div><div class="ranking-list">${ranking}</div><p>胜负顺序：金币最多 → 累计完成委托数 → 累计成功出售次数 → 第 16 轮起始玩家顺时针优先。</p><button class="button button-quiet" data-action="leave-room">返回入口</button></section>`;
  }
  return '';
}
function renderChat(s) {
  const messages = (s.chatMessages || []).map((m) => `<div class="chat-line"><b>${esc(m.playerName)}</b><span>${esc(m.message)}</span></div>`).join('') || '<div class="status-line">市场还很安静。主动发起谈判吧。</div>';
  return `<section class="panel chat-panel"><div class="panel-head"><h2>交易大厅 · 公共频道</h2><small>玩家互动</small></div><div class="chat-messages">${messages}</div><form id="chat-form" class="chat-form"><input name="message" maxlength="200" placeholder="发送谈判、报价或消息…" required><button class="button button-secondary" type="submit">发送</button></form></section>`;
}
function renderGame() {
  const s = roomState; const event = s.currentEvent;
  const players = s.players.map((p) => renderPlayerCard(p, s)).join('');
  const market = s.market.map((c) => renderMarketCard(c, s)).join('');
  const contracts = s.contracts.length ? s.contracts.map((c) => `<div class="contract-row"><span>${esc(c.sellerName)} → ${esc(c.buyerName)}</span><span><b>${c.price} 金币</b> · 第 ${c.executeRound} 轮 ${c.status === 'fulfilled' ? '已履约' : '待履约'}</span></div>`).join('') : '<div class="status-line">本局尚无已登记契约。</div>';
  const logs = [...s.logs].reverse().map((l) => `<div class="log-item"><time>${new Date(l.time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</time>${esc(l.text)}</div>`).join('');
  const role = s.my.role;
  const auctionResults = s.auctionResults?.length ? `<div class="auction-results"><b>本轮竞拍结果</b>${s.auctionResults.map((r) => `<div>${esc(r.commissionName)}：${esc(r.result)}${r.winnerName ? ` · ${esc(r.winnerName)} ${r.bid}◉` : ''}</div>`).join('')}</div>` : '';
  renderScreen(`
    <div class="game-topline"><div class="round-mark"><strong>${String(s.round).padStart(2, '0')}</strong><span>OF 16 / 交易周期</span></div><div class="phase-pill">${esc(phaseName(s))}</div><button class="button button-quiet" data-action="copy-invite">邀请码 ${esc(s.code)} ↗</button></div>
    <div class="room-controls" style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 16px">${s.my.isHost ? '<button class="button button-secondary" data-action="restart-room">结束本局 / 重新开局</button>' : ''}<button class="button button-quiet" data-action="leave-room">退出房间 / 返回首页</button></div>
    <div class="game-grid"><div class="main-column">
      ${event ? `<section class="event-panel"><img class="event-image" src="${esc(event.image)}" alt="${esc(event.name)}"><div class="event-copy"><div class="section-kicker">CURRENT EVENT / 本轮事件 ${esc(event.id)}</div><h2>${esc(event.name)}</h2><p>${esc(event.effect)}</p></div></section>` : ''}
      <section class="panel"><div class="panel-head"><h2>公共委托市场 / COMMISSION MARKET</h2><small>本轮公开 ${s.market.length} 张 · 密封竞拍</small></div><div class="market-grid">${market}</div>${auctionResults}</section>
      ${renderShop(s)}${renderAuctionPanel(s)}${renderActionPanel(s)}${renderTradePanel(s)}${renderIntel(s)}${renderHand(s)}${renderTrinkets(s)}${s.phase === 'round_end' || s.phase === 'finished' ? renderPhasePanel(s) : ''}${renderChat(s)}
    </div><aside class="side-column"><section class="panel"><div class="panel-head"><h2>交易所玩家</h2><small>${s.players.length} PLAYERS</small></div><div class="players-grid">${players}</div></section>
      ${role ? `<section class="panel"><div class="panel-head"><h2>你的身份卡</h2><small>ROLE / PUBLIC</small></div><div class="role-banner"><img src="${esc(role.image)}" alt="${esc(role.name)}"><div><b>${esc(role.name)}｜${esc(role.title)}</b><small>${esc(role.skill)}</small></div></div></section>` : ''}
      <section class="panel"><div class="panel-head"><h2>跨轮交易记录</h2><small>${s.contracts.length} CONTRACTS</small></div><div class="contract-list">${contracts}</div></section>
      <section class="panel log-panel"><div class="panel-head"><h2>中央账本 / 实时记录</h2><small>LIVE LOG</small></div><div class="log-list">${logs}</div></section>
    </aside></div>`, `${s.code}:${s.round}:${s.phase}:${s.my.canAct ? s.circle : 'wait'}:${s.my.pendingChoice?.type||'none'}`);
}
async function handleClick(event) {
  const button = event.target.closest('[data-action]'); if (!button) return;
  const action = button.dataset.action;
  if (action === 'copy-invite') { const link = `${location.origin}/?room=${encodeURIComponent(roomCode || roomState?.code || '')}`; try { await navigator.clipboard.writeText(link); showToast('邀请链接已复制'); } catch { showToast(`邀请码：${roomCode || roomState?.code}`); } return; }
  if (action === 'leave-room') { if (roomState?.status === 'playing' && !window.confirm('退出此页面不会结束其他玩家的游戏，你可以重新创建房间。确定退出？')) return; clearSession(); location.replace('/?new=1'); return; }
  if (action === 'restart-room') { if (!window.confirm('确定结束本局？所有玩家将回到同一房间大厅，本局进度、金币和交易全部清零。')) return; return sendCommand({ type: 'RESTART_ROOM' }); }
  if (action === 'start-game') return sendCommand({ type: 'START_GAME' });
  if(action==='trinket-buy'||action==='trinket-pass')return sendCommand({type:'BUY_TRINKET',id:action==='trinket-buy'?button.dataset.id:null});
  if(action==='trinket-use')return sendCommand({type:'TRINKET_USE',id:button.dataset.id,cardId:button.dataset.card,amount:Number(button.dataset.amount)});
  if(action==='work-keep'||action==='work-reroll')return sendCommand({type:'WORK_CHOICE',reroll:action==='work-reroll'});
  if(action==='intel-choose')return sendCommand({type:'INTEL_CHOICE',id:button.dataset.id});
  if(action==='scrap-keep'||action==='scrap-now')return sendCommand({type:'SCRAP_CHOICE',scrap:action==='scrap-now'});
  if (action === 'work') return sendCommand({ type: 'ACT', action: { type: 'WORK',mode:document.getElementById('work-mode')?.value||'normal',boost:!!document.getElementById('work-boost')?.checked } });
  if (action === 'investigate') return sendCommand({ type: 'ACT', action: { type: 'INVESTIGATE',insured:!!document.getElementById('intel-insured')?.checked } });
  if (action === 'private-commission') return sendCommand({ type: 'ACT', action: { type: 'PRIVATE_COMMISSION', commissionId: button.dataset.card } });
  if (action === 'abandon') return sendCommand({ type: 'ABANDON' });
  if (action === 'end-action') return sendCommand({ type: 'END_ACTION' });
  if (action === 'auction-resolve') return sendCommand({ type: 'AUCTION_RESOLVE' });
  if (action === 'auction-submit' || action === 'auction-pass') {
    const commissionId = action === 'auction-pass' ? null : document.getElementById('auction-card')?.value || null;
    if (action === 'auction-submit' && !commissionId) { showToast('请选择要竞拍的委托'); return; }
    const bid = Number(document.getElementById('auction-bid')?.value || 0);
    return sendCommand({ type: 'AUCTION_SUBMIT', commissionId, bid, memberDiscount:!!document.getElementById('member-discount')?.checked });
  }
  if (action === 'trade-list') return sendCommand({ type: 'TRADE_LIST', askPrice: Number(document.getElementById('trade-ask')?.value) });
  if (action === 'trade-offer') { const listingId = document.getElementById('trade-listing')?.value; if (!listingId) { showToast('请选择有效挂牌'); return; } return sendCommand({ type: 'TRADE_OFFER', listingId, price: Number(document.getElementById('trade-offer-price')?.value),subsidy:!!document.getElementById('trade-subsidy')?.checked }); }
  if (action === 'trade-accept') return sendCommand({ type: 'TRADE_ACCEPT_OFFER', listingId: button.dataset.listing, offerId: button.dataset.offer });
  if (action === 'trade-cancel') return sendCommand({ type: 'TRADE_CANCEL_LISTING', listingId: button.dataset.listing });
  if (action === 'trade-withdraw') return sendCommand({ type: 'TRADE_WITHDRAW_OFFER', offerId: button.dataset.offer });
  if (action === 'trade-ready'||action==='trade-unready') return sendCommand({type:'TRADE_READY',ready:action==='trade-ready'});
  if (action === 'trade-close') return sendCommand({ type: 'TRADE_CLOSE' });
  if (action === 'advance-round') return sendCommand({ type: 'ADVANCE_ROUND' });
}

document.addEventListener('submit', async (event) => {
  if (event.target.id === 'create-form' || event.target.id === 'join-form') {
    event.preventDefault(); try { if (event.target.id === 'create-form') await createRoom(event.target); else await joinRoom(event.target); } catch (error) { showToast(error.message); } return;
  }
  if (event.target.id === 'chat-form') {
    event.preventDefault(); const input = event.target.elements.message; const message = input.value.trim(); if (!message) return;
    if (await sendCommand({ type: 'CHAT_MESSAGE', message })) { const current = document.querySelector('#chat-form [name="message"]'); if (current && current.value === message) current.value = ''; }
  }
});
document.addEventListener('click', handleClick);
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); deferredInstallPrompt = event; document.getElementById('install-button').classList.remove('hidden'); });
document.getElementById('install-button').addEventListener('click', async () => { if (!deferredInstallPrompt) return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; document.getElementById('install-button').classList.add('hidden'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
setInterval(() => {
  if (!roomState) return;
  const auctionWait=document.getElementById('auction-wait-countdown');if(auctionWait&&roomState.auctionDeadlineAt)auctionWait.textContent=Math.max(0,Math.ceil((roomState.auctionDeadlineAt-Date.now())/1000))+'s';
  const actionEl=document.getElementById('action-countdown');if(actionEl&&roomState.actionDeadlineAt)actionEl.textContent=Math.max(0,Math.ceil((roomState.actionDeadlineAt-Date.now())/1000));
  const shopEl=document.getElementById('shop-countdown');if(shopEl&&roomState.shop?.deadlineAt)shopEl.textContent=Math.max(0,Math.ceil((roomState.shop.deadlineAt-Date.now())/1000));
  for (const [phase, deadlineKey, id] of [['auction', 'auctionDeadlineAt', 'auction-countdown'], ['trade', 'tradeMarket', 'trade-countdown']]) {
    if (roomState.phase !== phase) continue;
    const deadline = phase === 'auction' ? roomState.auctionDeadlineAt : roomState.tradeMarket?.deadlineAt;
    const el = document.getElementById(id); if (!deadline || !el) continue;
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); el.innerHTML = `${seconds}<small>${phase === 'auction' ? '剩余秒数' : '市场剩余秒数'}</small>`;
  }
}, 1000);
async function restoreSession() {
  const params = new URLSearchParams(location.search); const inviteCode = params.get('room');
  if (params.get('new') === '1') { clearSession(); history.replaceState(null, '', '/'); return; }
  if (inviteCode) { const input = document.getElementById('join-code'); if (input) input.value = inviteCode.toUpperCase(); }
  const raw = localStorage.getItem('ce-last-session'); if (!raw) return;
  try {
    const session = JSON.parse(raw); if (inviteCode && inviteCode.toUpperCase() !== session.roomCode) return;
    const data = await request(`/api/rooms/${encodeURIComponent(session.roomCode)}/state?playerId=${encodeURIComponent(session.playerId)}`);
    roomCode = session.roomCode; playerId = session.playerId; roomState = data; connectRoom(roomCode, playerId); render();
  } catch { localStorage.removeItem('ce-last-session'); }
}
restoreSession();
