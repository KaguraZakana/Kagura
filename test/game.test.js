'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRoom, joinRoom, startGame, applyCommand, makeView, determineWinner, EVENTS, COMMISSIONS, MAX_ROUNDS } = require('../server/game');
function setup(roleIds=['ron','villa','edmund','noah']) {
  const {room,playerId:a}=createRoom({hostName:'A',maxPlayers:4});
  const ids=[a,joinRoom(room,'B'),joinRoom(room,'C'),joinRoom(room,'D')];
  startGame(room,a,()=>0,roleIds); return {room,ids};
}
function auctionPass(room,ids) { for(const id of ids) if(!room.auctionSubmissions[id]) applyCommand(room,id,{type:'AUCTION_SUBMIT',commissionId:null,bid:0}); }
function burnActions(room,ids) { while(room.phase==='actions') { const id=makeView(room,ids[0]).turnPlayerId; applyCommand(room,id,{type:'ABANDON'}); } }
function closeTrade(room,id) { if(room.phase==='trade') applyCommand(room,id,{type:'TRADE_CLOSE'}); }
function nextRound(room,id) { closeTrade(room,id); if(room.phase==='round_end') applyCommand(room,id,{type:'ADVANCE_ROUND'}); }
test('V3.3 uses twelve events and twelve public commissions',()=>{assert.equal(MAX_ROUNDS,12);assert.equal(EVENTS.length,12);assert.equal(COMMISSIONS.length,12);});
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
 assert.equal(room.players[0].investigationCount,1); assert.equal(room.players[0].coins,8);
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
test('full game runs twelve rounds and finishes with one winner',()=>{
 const {room,ids}=setup();
 for(let r=1;r<=12;r++){
   assert.equal(room.round,r);auctionPass(room,ids);burnActions(room,ids);
   if(r<12) nextRound(room,ids[0]);
 }
 assert.equal(room.status,'finished');assert.equal(room.round,12);assert.ok(room.players.some(p=>p.id===room.winnerId));
});
test('no investigation or next-round action sale in round twelve',()=>{
 const {room,ids}=setup();
 for(let r=1;r<12;r++){auctionPass(room,ids);burnActions(room,ids);nextRound(room,ids[0]);}
 auctionPass(room,ids);const active=makeView(room,ids[0]).turnPlayerId;
 assert.throws(()=>applyCommand(room,active,{type:'ACT',action:{type:'INVESTIGATE'}}),/第 12 轮不能调查/);
});
test('winner tie-break uses coins, commission count, sold count, then round-12 start order',()=>{
 const {room,ids}=setup();room.roundTwelveStartPlayerIndex=1;
 room.players[0].coins=room.players[1].coins=room.players[2].coins=10;
 room.players[1].commissionCount=2;room.players[2].commissionCount=2;room.players[1].soldCount=1;room.players[2].soldCount=1;
 assert.equal(determineWinner(room).id,ids[1]);
});

test('six players have sufficient intel for Noah four and everyone else two',()=>{
 const {room,playerId}=createRoom({hostName:'A',maxPlayers:6});
 const ids=[playerId,...['B','C','D','E','F'].map(n=>joinRoom(room,n))];
 startGame(room,playerId,()=>0,['noah','ron','villa','edmund','erin','margaret']);
 assert.equal(room.intelDeck.length,14);
 assert.equal(makeView(room,ids[0]).my.investigationLimit,4);
 assert.equal(makeView(room,ids[1]).my.investigationLimit,2);
 for(let r=1;r<=4;r++){
  auctionPass(room,ids);
  while(room.phase==='actions'){
    const id=makeView(room,ids[0]).turnPlayerId, p=room.players.find(p=>p.id===id);
    if(p.investigationCount<(p.roleId==='noah'?4:2)) applyCommand(room,id,{type:'ACT',action:{type:'INVESTIGATE'}});
    else applyCommand(room,id,{type:'ABANDON'});
  }
  nextRound(room,ids[0]);
 }
 assert.equal(room.players[0].investigationCount,4); assert.equal(room.intelDeck.length,0);
 assert.ok(makeView(room,ids[0]).my.lastIntel.effect);
 assert.equal(makeView(room,ids[1]).my.investigationCount,2);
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
  if(phase==='finished'){for(let r=2;r<=12;r++){nextRound(room,ids[0]);auctionPass(room,ids);burnActions(room,ids);if(r<12)closeTrade(room,ids[0]);}}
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
