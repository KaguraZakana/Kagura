'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRoom, joinRoom, startGame, applyCommand, makeView, determineWinner, EVENTS, COMMISSIONS, MAX_ROUNDS, TRINKETS, resolveShop, resolvePending } = require('../server/game');
function setup(roleIds=['ron','villa','edmund','noah']) {
  const {room,playerId:a}=createRoom({hostName:'A',maxPlayers:4});
  const ids=[a,joinRoom(room,'B'),joinRoom(room,'C'),joinRoom(room,'D')];
  startGame(room,a,()=>0,roleIds); return {room,ids};
}
function auctionPass(room,ids) { if(room.phase==='shop')resolveShop(room); for(const id of ids) if(!room.auctionSubmissions[id]) applyCommand(room,id,{type:'AUCTION_SUBMIT',commissionId:null,bid:0}); }
function burnActions(room,ids) { while(room.phase==='actions') { const id=makeView(room,ids[0]).turnPlayerId; applyCommand(room,id,{type:'ABANDON'}); } }
function closeTrade(room,id) { if(room.phase==='trade') applyCommand(room,id,{type:'TRADE_CLOSE'}); }
function nextRound(room,id) { closeTrade(room,id); if(room.phase==='round_end') applyCommand(room,id,{type:'ADVANCE_ROUND'}); }
test('V3.4.1 uses sixteen events and sixteen public commissions',()=>{assert.equal(MAX_ROUNDS,16);assert.equal(EVENTS.length,16);assert.equal(COMMISSIONS.length,16);});
test('sealed auction keeps bids hidden until all players submit and resolves highest bid',()=>{
 const {room,ids}=setup(); const card=room.market.find(c=>c.enabled); const bid=card.startPrice;
 applyCommand(room,ids[0],{type:'AUCTION_SUBMIT',commissionId:card.id,bid});
 assert.equal(room.phase,'auction'); assert.equal(makeView(room,ids[1]).auctionSubmittedCount,1);
 applyCommand(room,ids[1],{type:'AUCTION_SUBMIT',commissionId:card.id,bid:card.startPrice+1});
 applyCommand(room,ids[2],{type:'AUCTION_SUBMIT',commissionId:null,bid:0});
 applyCommand(room,ids[3],{type:'AUCTION_SUBMIT',commissionId:null,bid:0});
 assert.equal(room.phase,'actions'); assert.equal(room.auctionResults.find(r=>r.commissionId===card.id).winnerId,ids[1]);
});
test('auction enforces start price and affordability',()=>{const {room,ids}=setup();const c=room.market.find(c=>c.enabled);assert.throws(()=>applyCommand(room,ids[0],{type:'AUCTION_SUBMIT',commissionId:c.id,bid:c.startPrice-1}),/报价必须/);});
test('Noah gets one extra coin and random intel',()=>{
 const {room,ids}=setup(['noah','ron','villa','edmund']); auctionPass(room,ids);
 applyCommand(room,ids[0],{type:'ACT',action:{type:'INVESTIGATE'}});
 assert.equal(room.players[0].investigationCount,1); assert.equal(room.players[0].coins,9);
 assert.ok(room.players[0].lastIntel); assert.equal(makeView(room,ids[1]).my.lastIntel,null);
});
test('each player can complete at most one public/private commission per round',()=>{const {room,ids}=setup();auctionPass(room,ids);const active=makeView(room,ids[0]).turnPlayerId;const p=room.players.find(p=>p.id===active);p.commissionCountThisRound=1;p.privateCommissions.push({id:'P01',type:'privateCommission',name:'回收废线缆',cost:0,reward:3,expiresRound:2});assert.throws(()=>applyCommand(room,active,{type:'ACT',action:{type:'PRIVATE_COMMISSION',commissionId:'P01'}}),/最多完成 1 张/);});
test('action-right market listing and offer create next-round contract',()=>{
 const {room,ids}=setup();auctionPass(room,ids);burnActions(room,ids);assert.equal(room.phase,'trade');
 applyCommand(room,ids[0],{type:'TRADE_LIST',askPrice:2});const listing=room.tradeMarket.listings[0];
 applyCommand(room,ids[1],{type:'TRADE_OFFER',listingId:listing.id,price:3});const offer=listing.offers[0];
 applyCommand(room,ids[0],{type:'TRADE_ACCEPT_OFFER',listingId:listing.id,offerId:offer.id});
 assert.equal(room.contracts.length,1);assert.equal(room.contracts[0].executeRound,2);
 nextRound(room,ids[0]);assert.equal(room.round,2);assert.equal(room.players[0].actionTokens.filter(t=>t.status==='available').length,0);assert.equal(room.players[1].actionTokens.filter(t=>t.status==='available').length,2);
});
test('full game runs sixteen rounds and finishes with one winner',()=>{
 const {room,ids}=setup();
 for(let r=1;r<=16;r++){
   assert.equal(room.round,r);auctionPass(room,ids);burnActions(room,ids);
   if(r<16) nextRound(room,ids[0]);
 }
 assert.equal(room.status,'finished');assert.equal(room.round,16);assert.ok(room.players.some(p=>p.id===room.winnerId));
});
test('final round allows investigation but no next-round action sale',()=>{
 const {room,ids}=setup();
 for(let r=1;r<16;r++){auctionPass(room,ids);burnActions(room,ids);nextRound(room,ids[0]);}
 auctionPass(room,ids);const active=makeView(room,ids[0]).turnPlayerId;
 const p=room.players.find(p=>p.id===active);applyCommand(room,active,{type:'ACT',action:{type:'INVESTIGATE'}});
 assert.equal(p.investigationCount,1);burnActions(room,ids);assert.equal(room.phase,'finished');
});
test('winner tie-break uses coins, commission count, sold count, then round-16 start order',()=>{
 const {room,ids}=setup();room.roundFinalStartPlayerIndex=1;
 room.players[0].coins=room.players[1].coins=room.players[2].coins=10;
 room.players[1].commissionCount=2;room.players[2].commissionCount=2;room.players[1].soldCount=1;room.players[2].soldCount=1;
 assert.equal(determineWinner(room).id,ids[1]);
});

test('six players investigate without lifetime limits while preserving physical intel cards',()=>{
 const {room,playerId}=createRoom({hostName:'A',maxPlayers:6});
 const ids=[playerId,...['B','C','D','E','F'].map(n=>joinRoom(room,n))];
 startGame(room,playerId,()=>0,['noah','ron','villa','edmund','erin','margaret']);
 for(let r=1;r<=6;r++){
  auctionPass(room,ids);
  while(room.phase==='actions'){
    const id=makeView(room,ids[0]).turnPlayerId;
    if(makeView(room,id).intelAvailable)applyCommand(room,id,{type:'ACT',action:{type:'INVESTIGATE'}},()=>0);
    else applyCommand(room,id,{type:'ABANDON'});
    const all=[...room.intelDeck,...room.intelDiscard,...room.players.flatMap(p=>p.privateCommissions.map(c=>c.intelSourceId).filter(Boolean))];
    assert.equal(all.length,14);assert.equal(new Set(all).size,14);
  }
  nextRound(room,ids[0]);
 }
 assert.ok(room.players.some(p=>p.investigationCount>4));
});
test('auction has no buyout, waits for all bids and accepts higher affordable bid',()=>{
 const {room,ids}=setup(); const c=room.market.find(c=>c.enabled);
 room.players[0].coins=30; room.players[1].coins=30;
 applyCommand(room,ids[0],{type:'AUCTION_SUBMIT',commissionId:c.id,bid:10});
 assert.equal(room.phase,'auction'); assert.throws(()=>applyCommand(room,ids[0],{type:'AUCTION_RESOLVE'}),/等待/);
 applyCommand(room,ids[1],{type:'AUCTION_SUBMIT',commissionId:c.id,bid:11});
 auctionPass(room,ids); assert.equal(room.auctionResults.find(x=>x.commissionId===c.id).winnerId,ids[1]);
});
test('competing trade offers do not erase unrelated offers or settle twice',()=>{
 const {room,ids}=setup();auctionPass(room,ids);burnActions(room,ids);
 applyCommand(room,ids[0],{type:'TRADE_LIST',askPrice:2});
 applyCommand(room,ids[1],{type:'TRADE_LIST',askPrice:2});
 const [l1,l2]=room.tradeMarket.listings;
 applyCommand(room,ids[2],{type:'TRADE_OFFER',listingId:l1.id,price:3});
 applyCommand(room,ids[3],{type:'TRADE_OFFER',listingId:l1.id,price:4});
 const [o1,o2]=l1.offers;
 applyCommand(room,ids[0],{type:'TRADE_ACCEPT_OFFER',listingId:l1.id,offerId:o1.id});
 assert.throws(()=>applyCommand(room,ids[0],{type:'TRADE_ACCEPT_OFFER',listingId:l1.id,offerId:o2.id}));
 assert.equal(room.contracts.length,1);
 applyCommand(room,ids[3],{type:'TRADE_OFFER',listingId:l2.id,price:4});
 applyCommand(room,ids[1],{type:'TRADE_ACCEPT_OFFER',listingId:l2.id,offerId:l2.offers[0].id});
 assert.equal(room.contracts.length,2);
});

test('host can restart during auction, actions, trade, round_end and finished; preserves identities and clears game',()=>{
 for(const phase of ['auction','actions','trade','round_end','finished']){
  const {room,ids}=setup();
  if(phase!=='auction') auctionPass(room,ids);
  if(['trade','round_end','finished'].includes(phase)) burnActions(room,ids);
  if(['round_end','finished'].includes(phase)) closeTrade(room,ids[0]);
  if(phase==='finished'){for(let r=2;r<=16;r++){nextRound(room,ids[0]);auctionPass(room,ids);burnActions(room,ids);if(r<16)closeTrade(room,ids[0]);}}
  assert.equal(room.phase,phase);
  const code=room.code;
  assert.throws(()=>applyCommand(room,ids[1],{type:'RESTART_ROOM'}),/只有房主/);
  applyCommand(room,ids[0],{type:'RESTART_ROOM'});
  assert.equal(room.code,code);assert.equal(room.status,'lobby');assert.equal(room.phase,'lobby');assert.equal(room.round,0);
  assert.equal(room.gameEpoch,1);assert.deepEqual(room.players.map(p=>p.id),ids);
  assert.ok(room.players.every(p=>p.coins===5&&p.roleId===null&&p.actionTokens.length===0));
  assert.equal(room.contracts.length,0);assert.equal(room.auctionDeadlineAt,null);assert.equal(room.tradeMarket.deadlineAt,null);
  assert.equal(makeView(room,ids[1]).gameEpoch,1);
  startGame(room,ids[0],()=>0,['ron','villa','edmund','noah']);assert.equal(room.round,1);assert.equal(room.phase,'auction');
 }
});

test('work rolls equal thirds for 1, 2, or 3 base coins and preserves role/event modifiers',()=>{
 for(const [rng,base] of [[()=>0,1],[()=>0.34,2],[()=>0.999,3]]){
   for(const [role,event,bonus] of [['villa','E03',0],['ron','E03',1],['villa','E01',1],['villa','E06',-1],['ron','E09',-1]]){
     const {room,ids}=setup([role,role==='ron'?'villa':'ron','edmund','noah']);
     auctionPass(room,ids);
     room.currentEvent=EVENTS.find(e=>e.id===event);
     const id=makeView(room,ids[0]).turnPlayerId;
     assert.equal(id,ids[0]);
     const p=room.players.find(p=>p.id===id), before=p.coins;
     applyCommand(room,id,{type:'ACT',action:{type:'WORK'}},rng);
     const expected=Math.max(1,base+(event==='E01'?1:(event==='E06'||event==='E09')?-1:0))+(role==='ron'?1:0);
     assert.equal(p.coins-before,expected);
   }
 }
});

test('two shops offer three private choices and charge once, then advance automatically',()=>{
 const {room,ids}=setup();assert.equal(TRINKETS.length,24);
 for(let r=1;r<=10;r++){
   if(r===5||r===10){
     assert.equal(room.phase,'shop');const v=makeView(room,ids[0]);assert.equal(v.shop.choices.length,3);assert.equal(new Set(v.shop.choices.map(c=>c.id)).size,3);
     assert.equal(v.shop.tier,r===5?'small':'large');assert.equal(v.shop.choices.every(c=>c.tier===v.shop.tier),true);
     const p=room.players[0];p.coins=20;const c=v.shop.choices[0];applyCommand(room,ids[0],{type:'BUY_TRINKET',id:c.id});assert.equal(p.coins,20-c.price);
     assert.throws(()=>applyCommand(room,ids[0],{type:'BUY_TRINKET',id:c.id}));
     for(const id of ids.slice(1))applyCommand(room,id,{type:'BUY_TRINKET',id:null});assert.equal(room.phase,'auction');
   }
   auctionPass(room,ids);burnActions(room,ids);nextRound(room,ids[0]);
 }
 assert.equal(room.players[0].trinkets.length,2);
});
test('trinket work boosts base and fixed work works',()=>{
 const {room,ids}=setup(['villa','ron','edmund','noah']);auctionPass(room,ids);room.currentEvent=EVENTS.find(e=>e.id==='E03');
 const p=room.players[0];p.trinkets=['S01','L01'];p.coins=10;
 applyCommand(room,ids[0],{type:'ACT',action:{type:'WORK',mode:'over',boost:true}},()=>0.999);
 assert.equal(p.coins,17);
});
test('time copier adds one token and risk is bounded',()=>{
 const {room,ids}=setup();const p=room.players[0];p.trinkets=['L04','L06'];p.coins=10;
 applyCommand(room,ids[0],{type:'TRINKET_USE',id:'L04'});assert.equal(p.actionTokens.length,2);assert.equal(p.coins,9);
 assert.throws(()=>applyCommand(room,ids[0],{type:'TRINKET_USE',id:'L04'}));
 applyCommand(room,ids[0],{type:'TRINKET_USE',id:'L06',amount:3},()=>0);assert.equal(p.coins,12);
});
test('intel terminal offers two choices and waits for private selection',()=>{
 const {room,ids}=setup(['noah','villa','edmund','ron']);room.players[0].trinkets=['L02'];auctionPass(room,ids);
 assert.equal(makeView(room,ids[0]).my.investigationLimit,null);
 applyCommand(room,ids[0],{type:'ACT',action:{type:'INVESTIGATE'}},()=>0);
 const v=makeView(room,ids[0]);assert.equal(v.my.pendingChoice.cards.length,2);assert.equal(makeView(room,ids[1]).my.pendingChoice,null);
 applyCommand(room,ids[0],{type:'INTEL_CHOICE',id:v.my.pendingChoice.cards[0].id});assert.equal(room.players[0].investigationCount,1);
});
test('contract seal supports buying and selling without duplicating base action rights',()=>{
 const {room,ids}=setup();auctionPass(room,ids);burnActions(room,ids);room.players[0].trinkets=['S06'];room.players.forEach(p=>p.coins=10);
 applyCommand(room,ids[0],{type:'TRADE_LIST',askPrice:2});applyCommand(room,ids[1],{type:'TRADE_LIST',askPrice:2});
 const [l1,l2]=room.tradeMarket.listings;
 applyCommand(room,ids[0],{type:'TRADE_OFFER',listingId:l2.id,price:2});applyCommand(room,ids[1],{type:'TRADE_ACCEPT_OFFER',listingId:l2.id,offerId:l2.offers[0].id});
 applyCommand(room,ids[2],{type:'TRADE_OFFER',listingId:l1.id,price:2});applyCommand(room,ids[0],{type:'TRADE_ACCEPT_OFFER',listingId:l1.id,offerId:l1.offers[0].id});
 nextRound(room,ids[0]);assert.equal(room.players[0].actionTokens.length,1);assert.equal(room.players.reduce((n,p)=>n+p.actionTokens.length,0),4);
});

test('S04 re-roll and S09 insurance are real choices',()=>{
 const {room,ids}=setup(['villa','ron','edmund','noah']);auctionPass(room,ids);room.currentEvent=EVENTS.find(e=>e.id==='E03');
 const p=room.players[0];p.trinkets=['S04'];p.coins=10;
 applyCommand(room,ids[0],{type:'ACT',action:{type:'WORK'}},()=>0);
 assert.equal(p.pendingChoice.base,1);assert.equal(p.coins,10);
 applyCommand(room,ids[0],{type:'WORK_CHOICE',reroll:true},()=>0.999);assert.equal(p.coins,13);
 const q=room.players[1];q.trinkets=['S09'];q.coins=5;room.intelDeck=['I06'];
 applyCommand(room,ids[1],{type:'ACT',action:{type:'INVESTIGATE',insured:true}},()=>0);assert.equal(q.coins,5);assert.equal(q.lastIntel.actualDelta,0);
});
test('S02 forecast is private, S11 deposit matures next round',()=>{
 const {room,ids}=setup();const p=room.players[0];p.trinkets=['S02','S11'];p.coins=10;
 applyCommand(room,ids[0],{type:'TRINKET_USE',id:'S02'});assert.equal(p.forecast.id,room.eventDeck[0]);assert.equal(makeView(room,ids[1]).my.forecast,null);
 applyCommand(room,ids[0],{type:'TRINKET_USE',id:'S11'});assert.equal(p.coins,8);
 auctionPass(room,ids);burnActions(room,ids);nextRound(room,ids[0]);assert.equal(p.coins,11);assert.equal(p.deposit,0);
});
test('S03 member discount and L11 reward boost stack with role cost',()=>{
 const {room,ids}=setup();const p=room.players[2];p.trinkets=['S03','L11'];p.coins=20;room.currentEvent=EVENTS.find(e=>e.id==='E03');
 const c=room.market.find(c=>c.enabled);applyCommand(room,p.id,{type:'TRINKET_USE',id:'L11'});
 applyCommand(room,p.id,{type:'AUCTION_SUBMIT',commissionId:c.id,bid:3,memberDiscount:true});auctionPass(room,ids);
 assert.equal(p.coins,19-1+c.reward+2);assert.equal(p.rewardBoost,false);
});
test('S05 reserves an exclusive unsold commission for next round',()=>{
 const {room,ids}=setup();room.players[0].trinkets=['S05'];room.players[1].trinkets=['S05'];auctionPass(room,ids);burnActions(room,ids);
 const c=room.market.find(c=>c.status==='unsold');applyCommand(room,ids[0],{type:'TRINKET_USE',id:'S05',cardId:c.id});
 assert.throws(()=>applyCommand(room,ids[1],{type:'TRINKET_USE',id:'S05',cardId:c.id}));
 const card=room.players[0].privateCommissions[0];assert.equal(card.availableRound,2);nextRound(room,ids[0]);assert.ok(!room.commissionDeck.includes(c.id));assert.ok(!room.commissionDiscard.includes(c.id));
});
test('L07 copies private order, L10 scraps it with shared limit',()=>{
 const {room,ids}=setup();const p=room.players[0];p.trinkets=['L07','L10','S12'];p.coins=5;
 applyCommand(room,p.id,{type:'TRINKET_USE',id:'L07'});const c=p.privateCommissions[0];assert.equal(p.coins,4);
 applyCommand(room,p.id,{type:'TRINKET_USE',id:'L10',cardId:c.id});assert.equal(p.coins,7);assert.equal(p.privateCommissions.length,0);
});
test('L05 subsidy and L12 seller bond settle money once',()=>{
 const {room,ids}=setup();auctionPass(room,ids);burnActions(room,ids);const seller=room.players[0],buyer=room.players[1];seller.trinkets=['L12'];buyer.trinkets=['L05'];seller.coins=5;buyer.coins=5;room.currentEvent=EVENTS.find(e=>e.id==='E03');
 applyCommand(room,seller.id,{type:'TRINKET_USE',id:'L12'});applyCommand(room,seller.id,{type:'TRADE_LIST',askPrice:3});const l=room.tradeMarket.listings[0];
 applyCommand(room,buyer.id,{type:'TRADE_OFFER',listingId:l.id,price:3,subsidy:true});applyCommand(room,seller.id,{type:'TRADE_ACCEPT_OFFER',listingId:l.id,offerId:l.offers[0].id});
 assert.equal(seller.coins,10);assert.equal(buyer.coins,5); // Villa pays 1 and receives 1.
});
test('S07 S10 L08 L09 work modes yield their advertised income',()=>{
 for(const [id,mode,coins,expected] of [['S07','steady',10,2],['S10','emergency',3,3],['L08','precision',10,3],['L09','double',10,3]]){
   const {room,ids}=setup(['villa','ron','edmund','noah']);auctionPass(room,ids);room.currentEvent=EVENTS.find(e=>e.id==='E03');const p=room.players[0];p.trinkets=[id];p.coins=coins;
   applyCommand(room,p.id,{type:'ACT',action:{type:'WORK',mode}},()=>0.99);assert.equal(p.coins-coins,expected);
 }
});
test('S08 reduces private payment; L03 permits a second commission',()=>{
 const {room,ids}=setup(['villa','ron','edmund','noah']);const p=room.players[0];p.trinkets=['S08','L03'];p.coins=10;p.actionTokens.push({...p.actionTokens[0],id:'extra-test'});
 auctionPass(room,ids);room.currentEvent=EVENTS.find(e=>e.id==='E03');p.commissionCountThisRound=1;
 p.privateCommissions.push({id:'P01',type:'privateCommission',name:'订单',cost:2,reward:4,expiresRound:2});
 applyCommand(room,p.id,{type:'ACT',action:{type:'PRIVATE_COMMISSION',commissionId:'P01'}});assert.equal(p.coins,13);assert.equal(p.commissionCountThisRound,2);
});

test('two investigations in a round, optional immediate scrap after final token, no duplicate intel',()=>{
 const {room,ids}=setup(['villa','ron','edmund','noah']);const p=room.players[0];p.trinkets=['S12'];p.actionTokens.push({...p.actionTokens[0],id:'extra'});room.intelDeck=['I01','P01'];room.intelDiscard=[];
 auctionPass(room,ids);applyCommand(room,p.id,{type:'ACT',action:{type:'INVESTIGATE'}});while(room.phase==='actions'&&makeView(room,p.id).turnPlayerId!==p.id)applyCommand(room,makeView(room,p.id).turnPlayerId,{type:'ABANDON'});
 applyCommand(room,p.id,{type:'ACT',action:{type:'INVESTIGATE'}});assert.equal(p.pendingChoice.type,'scrap');assert.equal(makeView(room,p.id).my.availableActions,0);
 const coins=p.coins;applyCommand(room,p.id,{type:'SCRAP_CHOICE',scrap:true});assert.equal(p.coins,coins+2);assert.equal(p.investigationCount,2);assert.ok(room.intelDiscard.includes('P01'));
});
test('last available intel resolves without a duplicate choice',()=>{
 const {room,ids}=setup();const p=room.players[0];p.trinkets=['L02'];room.intelDeck=['I07'];room.intelDiscard=[];
 auctionPass(room,ids);applyCommand(room,p.id,{type:'ACT',action:{type:'INVESTIGATE'}});assert.equal(p.pendingChoice,null);assert.equal(p.investigationCount,1);assert.deepEqual(room.intelDiscard,['I07']);
});
test('ordinary action timeout performs work and pending timeout keeps first result',()=>{
 const {room,ids}=setup(['villa','ron','edmund','noah']);auctionPass(room,ids);room.currentEvent=EVENTS.find(e=>e.id==='E03');room.actionDeadlineAt=Date.now()-1;
 assert.equal(resolvePending(room,()=>0.99),true);assert.equal(room.players[0].coins,8);assert.equal(makeView(room,ids[0]).turnPlayerId,ids[1]);
 const p=room.players[1];p.trinkets=['S04'];applyCommand(room,p.id,{type:'ACT',action:{type:'WORK'}},()=>0);p.pendingChoice.deadlineAt=Date.now()-1;assert.equal(resolvePending(room),true);assert.equal(p.coins,7);
});
test('auction winner spends first circle; zero fee base gets event increase',()=>{
 const {room,ids}=setup();const p=room.players[0];p.actionTokens.push({...p.actionTokens[0],id:'extra'});const c=room.market[0];
 applyCommand(room,p.id,{type:'AUCTION_SUBMIT',commissionId:c.id,bid:c.startPrice});auctionPass(room,ids);
 assert.equal(p.firstCircleStatus,'acted');assert.notEqual(makeView(room,p.id).turnPlayerId,p.id);
 while(room.phase==='actions'&&makeView(room,p.id).turnPlayerId!==p.id)applyCommand(room,makeView(room,p.id).turnPlayerId,{type:'ABANDON'});
 assert.equal(room.circle,2);assert.equal(makeView(room,p.id).my.availableActions,1);
});
test('large shop guarantees a linked card, with three distinct choices',()=>{
 const {room,ids}=setup();for(let r=1;r<10;r++){if(r===5){room.players[0].trinkets=['S01'];}auctionPass(room,ids);burnActions(room,ids);nextRound(room,ids[0]);}
 const choices=makeView(room,ids[0]).shop.choices.map(c=>c.id);assert.equal(new Set(choices).size,3);assert.ok(choices.some(id=>['L01','L08'].includes(id)));
});
test('private commission rewards compensate investigation time',()=>{
 const {room,ids}=setup();room.intelDeck=['P01'];auctionPass(room,ids);applyCommand(room,ids[0],{type:'ACT',action:{type:'INVESTIGATE'}});assert.equal(room.players[0].privateCommissions[0].reward,5);
});

// Full deterministic stress games: multiple sizes, shops, trade chains, all card zones,
// pending choices and unlimited investigation. No wall-clock sleeps.
test('V3.4.2 simulates 40 complete 16-round games across 3–6 players',()=>{
 for(let n=3;n<=6;n++)for(let seed=1;seed<=10;seed++){
  let state=seed*7919+n;const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const {room,playerId}=createRoom({hostName:'A',maxPlayers:n});const ids=[playerId,...Array.from({length:n-1},(_,i)=>joinRoom(room,'P'+i))];startGame(room,playerId,rng);
  const cmd=(p,c)=>applyCommand(room,p.id,c,rng);
  function invariant(){
   assert.ok(room.players.every(p=>Number.isSafeInteger(p.coins)&&p.coins>=0&&p.actionTokens.length<=2));
   const intel=[...room.intelDeck,...room.intelDiscard,...room.players.flatMap(p=>p.privateCommissions.map(c=>c.intelSourceId).filter(Boolean)),...room.players.flatMap(p=>p.pendingChoice?.type==='intel'?p.pendingChoice.ids:[])];
   assert.equal(intel.length,14);assert.equal(new Set(intel).size,14);
   const pub=[...room.commissionDeck,...room.commissionDiscard,...room.market.filter(c=>!room.reservedIds.includes(c.id)).map(c=>c.id),...room.players.flatMap(p=>p.privateCommissions.map(c=>c.originalCommissionId).filter(Boolean))];assert.equal(pub.length,16);assert.equal(new Set(pub).size,16);
  }
  for(let r=1;r<=16;r++){
   assert.equal(room.round,r);invariant();
   if(room.phase==='shop'){for(const p of room.players){const choices=makeView(room,p.id).shop.choices.filter(c=>p.coins>=c.price);cmd(p,{type:'BUY_TRINKET',id:choices.length?choices[Math.floor(rng()*choices.length)].id:null});}}
   for(const p of room.players){
    if(p.trinkets.includes('L04')&&p.actionTokens.length<2&&p.coins>=1&&(p.trinketLifetime.L04||0)<2)cmd(p,{type:'TRINKET_USE',id:'L04'});
    if(p.trinkets.includes('S11')&&r<16&&p.coins>=2)cmd(p,{type:'TRINKET_USE',id:'S11'});
    const c=room.market.find(c=>c.enabled&&p.coins>=c.startPrice);const bid=p.actionTokens.length&&c&&rng()<0.55;
    cmd(p,{type:'AUCTION_SUBMIT',commissionId:bid?c.id:null,bid:bid?c.startPrice:0,memberDiscount:p.trinkets.includes('S03')});
   }
   let guard=0;while(room.phase==='actions'){
    assert.ok(++guard<80);const p=room.players.find(p=>p.id===makeView(room,ids[0]).turnPlayerId);
    if(p.pendingChoice){if(p.pendingChoice.type==='work')cmd(p,{type:'WORK_CHOICE',reroll:p.pendingChoice.base===1});else if(p.pendingChoice.type==='intel')cmd(p,{type:'INTEL_CHOICE',id:p.pendingChoice.ids[0]});else cmd(p,{type:'SCRAP_CHOICE',scrap:true});}
    else{
      const view=makeView(room,p.id);const c=view.my.privateCommissions.find(c=>(c.availableRound||0)<=r&&p.coins>=c.effectiveCost&&p.commissionCountThisRound<view.my.commissionLimit);
      if(c)cmd(p,{type:'ACT',action:{type:'PRIVATE_COMMISSION',commissionId:c.id}});
      else if(view.intelAvailable&&rng()<0.45)cmd(p,{type:'ACT',action:{type:'INVESTIGATE',insured:p.trinkets.includes('S09')&&!p.trinketUses.S09}});
      else cmd(p,{type:'ACT',action:{type:'WORK',mode:p.trinkets.includes('L01')?'over':'normal',boost:p.trinkets.includes('S01')&&p.coins>=1}});
    }
    invariant();
   }
   if(room.phase==='trade'){
    const seller=room.players[Math.floor(rng()*n)],buyer=room.players.find(p=>p.id!==seller.id&&p.coins>=3);
    if(buyer&&rng()<0.8){cmd(seller,{type:'TRADE_LIST',askPrice:3});const l=room.tradeMarket.listings[0];cmd(buyer,{type:'TRADE_OFFER',listingId:l.id,price:3});cmd(seller,{type:'TRADE_ACCEPT_OFFER',listingId:l.id,offerId:l.offers[0].id});}
    for(const p of room.players)cmd(p,{type:'TRADE_READY',ready:true});
    assert.equal(room.phase,'round_end');invariant();cmd(room.players[0],{type:'ADVANCE_ROUND'});
   }
  }
  assert.equal(room.status,'finished');assert.ok(room.winnerId);
 }
});
test('repeated paid trinket command does not deduct money',()=>{
 const {room,ids}=setup();const p=room.players[0];p.trinkets=['S11','L06'];p.coins=20;
 applyCommand(room,p.id,{type:'TRINKET_USE',id:'S11'});const before=p.coins;
 assert.throws(()=>applyCommand(room,p.id,{type:'TRINKET_USE',id:'S11'}));assert.equal(p.coins,before);
 applyCommand(room,p.id,{type:'TRINKET_USE',id:'L06',amount:3},()=>0);const after=p.coins;
 assert.throws(()=>applyCommand(room,p.id,{type:'TRINKET_USE',id:'L06',amount:3}));assert.equal(p.coins,after);
});
test('ready cancels open orders, permits undo, and everyone ready closes',()=>{
 const {room,ids}=setup();auctionPass(room,ids);burnActions(room,ids);
 applyCommand(room,ids[0],{type:'TRADE_LIST',askPrice:1});const l=room.tradeMarket.listings[0];
 applyCommand(room,ids[1],{type:'TRADE_OFFER',listingId:l.id,price:1});applyCommand(room,ids[1],{type:'TRADE_READY',ready:true});assert.equal(l.offers.length,0);
 assert.throws(()=>applyCommand(room,ids[1],{type:'TRADE_OFFER',listingId:l.id,price:1}));
 applyCommand(room,ids[1],{type:'TRADE_READY',ready:false});assert.equal(room.tradeMarket.readyIds.length,0);
 for(const id of ids)applyCommand(room,id,{type:'TRADE_READY',ready:true});assert.equal(room.phase,'round_end');assert.equal(l.status,'cancelled');
});
test('zero-coin player sees affordable small choice; linked option retained',()=>{
 const {room,ids}=setup();for(let r=1;r<5;r++){auctionPass(room,ids);burnActions(room,ids);room.players[0].coins=0;nextRound(room,ids[0]);}
 assert.ok(makeView(room,ids[0]).shop.choices.some(c=>c.price===0));
});
