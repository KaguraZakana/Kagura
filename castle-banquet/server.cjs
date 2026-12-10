'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const names=['','骑士','宫廷弄臣','修道院修士','狡猾窃贼','女伯爵','皇家卫兵','炼金术士','游侠猎人','领主赏赐','丰收献礼','比武得胜','游吟诗人颂歌','商队馈赠','圣水祈福','猎获野猪','国王的宴请','骑士凯旋','贵族联姻','宝藏发现','领主的偏爱','神秘占卜','宴席失窃','流言蜚语','暴雨封门','醉酒失态','马厩骚乱','瘟疫谣言','贵族决斗','金库失窃','宴会迟到','领主震怒','黑市骗局','城堡封锁','贵族特许令','猎鹰','银质酒杯','皇家印章','隐形斗篷','黄金天平','时间沙漏'];
const desc=['','一局一次：免疫针对自己的祸事。','每轮一次：放弃正常抽牌，令其他玩家额外抽牌。','普通徽章少于2枚时获得永久神圣徽章（最多1枚）。','每轮一次：从徽章更多的玩家偷1枚，代替抽牌。','每轮首次从其他玩家处获得徽章，额外获得1枚。','一局一次：取消针对自己的徽章转移。','一局一次：支付1枚普通徽章，复刻指定弃牌中的好运。','一局一次：抽到祸事时弃置并重抽。','自己+1徽章。','所有玩家+1徽章。','自己+1徽章，再额外抽1张。','指定任意玩家+1徽章。','复刻弃牌中的任意其他好运。','清除自身1个负面状态。','自己+1徽章，阻止下一次其他玩家获得的1枚徽章。','自己+1徽章，其他最少徽章者+1。','自己+1；若结算前独自最少，再+1。','自己与指定其他玩家各+1。','自己+1，可从弃牌取1件道具（未满时）。','徽章最少者+1，并列由你选。','查看顶部3张，选择1张结算，其余按自选顺序置底。','自己失去1枚徽章。','指定他人在本轮不能获得徽章。','跳过下次正常回合。','说出中世纪赞美台词，否则失去1徽章。','交给指定他人1枚徽章。','选择最多2名其他有徽章者，各失1枚。','自己及指定他人各失1枚。','从指定其他玩家偷1枚徽章。','有徽章则失1枚，否则下回合禁用主动身份。','最多徽章者失1枚，并列由你选。','弃1道具，没有则失1徽章。','指定他人下回合禁用主动身份。','响应：免疫针对自己的祸事。','代替抽牌：看顶部2张，选择1张，其余置底。','正常回合：从徽章更多者转移1枚给自己。','正常回合+1徽章；或响应取消一次转移。','响应：取消一次徽章损失或转移。','指定两名其他玩家，多者给少者1枚，并列选择方向。','复刻自己上次正常回合的指定好运。'];
const cards=names.slice(1).map((name,i)=>({id:i+1,name,desc:desc[i+1],type:i<8?'身份':i<21?'好运':i<33?'祸事':'道具'}));
const card=id=>cards[id-1],copyable=[9,12,17,20],rooms=new Map(),sessions=new Map();
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const total=p=>p.badges+(p.holy?1:0),player=(r,i)=>r.players[i],others=(r,i)=>r.players.map((_,j)=>j).filter(j=>j!==i),all=r=>r.players.map((_,i)=>i);
const log=(r,s)=>{r.logs.push(s);if(r.logs.length>100)r.logs.shift();r.version++};
function end(r,w,reason){r.status='ended';r.winners=w;r.reason=reason;r.pending=null;log(r,reason+'：'+w.map(i=>player(r,i).name).join('、'))}
function check(r){if(r.status!=='playing')return true;let a=all(r).filter(i=>total(player(r,i))>=5);if(!a.length)return false;a.sort((i,j)=>total(player(r,j))-total(player(r,i))||((i-r.active+r.players.length)%r.players.length)-((j-r.active+r.players.length)%r.players.length));end(r,[a[0]],'荣誉胜利');return true}
function choose(r,i,title,options){if(!options.length)return Promise.resolve(null);return new Promise(resolve=>{const id=crypto.randomUUID();let timer;const finish=v=>{if(r.pending?.id!==id)return;clearTimeout(timer);r.pending=null;r.resolve=null;r.version++;resolve(v)};r.pending={id,player:i,title,options};r.resolve=finish;r.version++;timer=setTimeout(()=>{log(r,player(r,i).name+' 选择超时，执行默认选项');finish(options[0].value)},90000);timer.unref()})}
const opt=(value,label,detail)=>({value,label,detail});
async function target(r,i,title,ids,pass=false){if(!ids.length)return null;if(ids.length===1&&!pass)return ids[0];return choose(r,i,title,[...(pass?[opt(-1,'不再选择')]:[]),...ids.map(j=>opt(j,player(r,j).name,total(player(r,j))+' 枚徽章'))])}
async function pickCard(r,i,title,ids,pass=false){if(!ids.length)return null;return choose(r,i,title,[...(pass?[opt(-1,'放弃')]:[]),...ids.map(id=>opt(id,card(id).name,card(id).desc))])}
const stateName={blocked:'流言蜚语',skip:'暴雨封门',late:'宴会迟到',lock:'城堡封锁',boar:'猎获野猪'};
function discard(r,p,id){let k=p.items.indexOf(id);if(k>=0){p.items.splice(k,1);r.discard.push(id)}}
function canGain(p){return !p.states.blocked&&total(p)<7}
function preventGain(r,i,n){if(!n||!canGain(player(r,i)))return 0;for(let k=1;k<r.players.length&&n>0;k++){let j=(i+k)%r.players.length,p=player(r,j);if(p.states.boar){delete p.states.boar;n--;log(r,p.name+' 的猎获野猪阻止 '+player(r,i).name+' 获得1枚徽章')}}return Math.min(n,7-total(player(r,i)))}
function monk(r,i){const p=player(r,i);if(p.role===3&&!p.holy&&p.badges<2&&canGain(p)&&preventGain(r,i,1)){p.holy=true;log(r,p.name+' 获得神圣徽章')}}
function gain(r,i,n=1,transfer=false){const p=player(r,i);n=preventGain(r,i,n);if(n){p.badges+=n;log(r,p.name+' 获得 '+n+' 枚徽章');if(transfer&&p.role===5&&!p.roundUsed){p.roundUsed=true;gain(r,i,1)}}return n}
async function defendBad(r,i,id){const p=player(r,i),a=[opt(0,'承受祸事')];if(p.role===1&&!p.once.includes(1))a.push(opt(1,'骑士守护'));if(p.items.includes(34))a.push(opt(34,'使用贵族特许令'));if(a.length===1)return false;const v=await choose(r,i,'响应：'+card(id).name,a);if(!v)return false;if(v===1)p.once.push(1);else discard(r,p,v);log(r,p.name+' 抵消了针对自己的祸事');return true}
async function defendLoss(r,i,transfer){const p=player(r,i),a=[opt(0,'接受'+(transfer?'转移':'损失'))];if(transfer&&p.role===6&&!p.once.includes(6))a.push(opt(6,'忠诚守卫'));if(transfer&&p.items.includes(37))a.push(opt(37,'皇家印章'));if(p.items.includes(38))a.push(opt(38,'隐形斗篷'));if(a.length===1)return false;const v=await choose(r,i,transfer?'徽章转移响应':'徽章损失响应',a);if(!v)return false;if(v===6)p.once.push(6);else discard(r,p,v);log(r,p.name+' 取消了此次徽章'+(transfer?'转移':'损失'));return true}
async function loss(r,i,n=1){const p=player(r,i);if(!p.badges||await defendLoss(r,i,false))return;const v=Math.min(p.badges,n);p.badges-=v;log(r,p.name+' 失去 '+v+' 枚徽章');monk(r,i)}
async function move(r,from,to){if(from===to)return;const a=player(r,from),b=player(r,to);if(!a.badges||!canGain(b))return;if(await defendLoss(r,from,true))return;if(!preventGain(r,to,1))return;a.badges--;b.badges++;log(r,a.name+' → '+b.name+' 转移1枚徽章');if(b.role===5&&!b.roundUsed){b.roundUsed=true;gain(r,to,1)}monk(r,from)}
function extreme(r,ids,max=false){if(!ids.length)return [];let n=(max?Math.max:Math.min)(...ids.map(i=>total(player(r,i))));return ids.filter(i=>total(player(r,i))===n)}
async function getItem(r,i,id){const p=player(r,i);if(p.items.length<2){p.items.push(id);return}let v=await pickCard(r,i,'道具已满，选择弃置的卡',[id,...p.items]);if(v===id)r.discard.push(id);else{discard(r,p,v);p.items.push(id)}}
async function replay(r,i,id){if(id==null||id<0)return;let k=r.discard.indexOf(id);if(k>=0)r.discard.splice(k,1);await resolveCard(r,i,id,true,false)}
async function inspect(r,i,n){const ids=r.deck.splice(0,n);if(!ids.length)return;const id=await pickCard(r,i,'选择立即结算的卡牌（其余置底）',ids);const rest=ids.filter(x=>x!==id);while(rest.length>1){const x=await pickCard(r,i,'选择下一张放到牌堆底部的卡',rest);r.deck.push(x);rest.splice(rest.indexOf(x),1)}r.deck.push(...rest);await resolveCard(r,i,id,false,true)}
async function draw(r,i,extra=false){if(!r.deck.length){if(!extra)r.exhausted=true;log(r,'抽牌堆已空');return}await resolveCard(r,i,r.deck.shift(),false,true)}
async function resolveCard(r,i,id,replayed=false,drawn=false){const p=player(r,i);r.last={id,player:i,replayed};log(r,p.name+(replayed?' 重现 ':' 翻开 ')+card(id).name);
if(id<=8){if(!p.role){p.role=id;monk(r,i);return}const keep=await choose(r,i,'选择身份',[opt(p.role,'保留 '+card(p.role).name,card(p.role).desc),opt(id,'更换为 '+card(id).name,card(id).desc)]);if(keep===id){r.discard.push(p.role);p.role=id;monk(r,i)}else r.discard.push(id);return}
if(id>=34){await getItem(r,i,id);return}
if(id>=22&&drawn&&p.role===8&&!p.once.includes(8)){const v=await choose(r,i,'荒野直觉：是否重抽？',[opt(0,'正常结算'),opt(1,'弃置并重抽')]);if(v){p.once.push(8);r.discard.push(id);await draw(r,i,true);return}}
if(id<=21&&i===r.active&&r.currentGood&&!r.extraActor)r.currentGood.push(id);
const other=others(r,i),has=other.filter(j=>player(r,j).badges>0);
let j,k,v,ids;
switch(id){
case 9:gain(r,i);break;
case 10:for(let j of [i,...other.sort((a,b)=>(a-i+r.players.length)%r.players.length-(b-i+r.players.length)%r.players.length)])gain(r,j);break;
case 11:gain(r,i);await draw(r,i,true);break;
case 12:j=await target(r,i,'选择获得徽章的玩家',all(r));if(j!==null)gain(r,j);break;
case 13:ids=r.discard.filter(x=>x>=9&&x<=21&&x!==13);v=await pickCard(r,i,'选择重现的好运',ids);await replay(r,i,v);break;
case 14:ids=Object.keys(p.states).filter(x=>x!=='boar');if(ids.length){v=await choose(r,i,'清除负面状态',ids.map(x=>opt(x,stateName[x])));delete p.states[v]}break;
case 15:gain(r,i);p.states.boar=true;break;
case 16:gain(r,i);j=await target(r,i,'选择其他徽章最少的玩家',extreme(r,other));if(j!==null)gain(r,j);break;
case 17:v=other.every(j=>total(p)<total(player(r,j)));gain(r,i,v?2:1);break;
case 18:j=await target(r,i,'选择联姻对象',other);gain(r,i);if(j!==null)gain(r,j);break;
case 19:gain(r,i);if(p.items.length<2){v=await pickCard(r,i,'从弃牌获取道具',r.discard.filter(x=>x>=34));if(v!=null){r.discard.splice(r.discard.indexOf(v),1);p.items.push(v)}}break;
case 20:j=await target(r,i,'选择徽章最少的玩家',extreme(r,all(r)));if(j!==null)gain(r,j);break;
case 21:await inspect(r,i,3);break;
case 22:if(p.badges&&!await defendBad(r,i,id))await loss(r,i);break;
case 23:j=await target(r,i,'指定本轮禁止获得徽章的玩家',other);if(j!==null&&!await defendBad(r,j,id))player(r,j).states.blocked=true;break;
case 24:if(!await defendBad(r,i,id))p.states.skip=true;break;
case 25:if(!await defendBad(r,i,id)){v=await choose(r,i,'请说出一句中世纪赞美台词，例如：愿国王的荣耀照耀整个王国！',[opt(0,'拒绝／无法完成（失去1枚）'),opt(1,'我已说出台词')]);if(!v)await loss(r,i)}break;
case 26:if(p.badges){j=await target(r,i,'选择获得你1枚徽章的人',other);if(j!==null&&!await defendBad(r,i,id)&&!await defendBad(r,j,id))await move(r,i,j)}break;
case 27:ids=has.slice();let selected=[];for(let c=0;c<2&&ids.length;c++){j=await target(r,i,'选择受瘟疫影响的玩家（最多2名）',ids,true);if(j===-1||j===null)break;selected.push(j);ids=ids.filter(x=>x!==j)}for(j of selected)if(!await defendBad(r,j,id))await loss(r,j);break;
case 28:j=await target(r,i,'选择决斗对象',other);if(p.badges&&!await defendBad(r,i,id))await loss(r,i);if(j!==null&&player(r,j).badges&&!await defendBad(r,j,id))await loss(r,j);break;
case 29:j=await target(r,i,'选择偷取目标',has);if(j!==null&&!await defendBad(r,j,id)&&!await defendBad(r,i,id))await move(r,j,i);break;
case 30:if(!await defendBad(r,i,id)){if(total(p))await loss(r,i);else p.states.late=true}break;
case 31:ids=extreme(r,all(r),true).filter(j=>total(player(r,j))>0);j=await target(r,i,'选择徽章最多的玩家',ids);if(j!==null&&!await defendBad(r,j,id))await loss(r,j);break;
case 32:if(!await defendBad(r,i,id)){if(p.items.length){v=await pickCard(r,i,'选择弃置的道具',p.items);discard(r,p,v)}else await loss(r,i)}break;
case 33:j=await target(r,i,'选择下次回合禁止主动身份的玩家',other);if(j!==null&&!await defendBad(r,j,id))player(r,j).states.lock=true;break;
}
r.discard.push(id);
}
async function items(r,i){const p=player(r,i);while(r.status==='playing'){let a=[opt(0,'结束回合')];for(const id of p.items){if(id===36&&others(r,i).some(j=>total(player(r,j))>total(p)&&player(r,j).badges))a.push(opt(id,card(id).name,card(id).desc));if(id===37&&canGain(p))a.push(opt(id,card(id).name,card(id).desc));if(id===39&&r.players.length>=3)a.push(opt(id,card(id).name,card(id).desc));if(id===40&&p.lastGood.some(x=>copyable.includes(x)))a.push(opt(id,card(id).name,card(id).desc))}
if(a.length===1)return;let id=await choose(r,i,'道具阶段',a);if(!id)return;discard(r,p,id);log(r,p.name+' 使用 '+card(id).name);let j,k,v;
if(id===36){j=await target(r,i,'选择领先玩家',others(r,i).filter(j=>total(player(r,j))>total(p)&&player(r,j).badges));if(j!==null)await move(r,j,i)}
if(id===37)gain(r,i);
if(id===39){j=await target(r,i,'选择第一名其他玩家',others(r,i));k=await target(r,i,'选择第二名其他玩家',others(r,i).filter(x=>x!==j));if(j!==null&&k!==null){if(total(player(r,j))<total(player(r,k)))[j,k]=[k,j];else if(total(player(r,j))===total(player(r,k))){v=await target(r,i,'选择提供徽章的玩家',[j,k]);if(v===k)[j,k]=[k,j]}await move(r,j,k)}}
if(id===40){v=await pickCard(r,i,'复刻上次正常回合好运',[...new Set(p.lastGood.filter(x=>copyable.includes(x)))]);if(v!==null)await resolveCard(r,i,v,true,false);if(v!==null)r.discard.splice(r.discard.lastIndexOf(v),1)}
if(check(r))return}}
async function turn(r,i){const p=player(r,i);r.active=i;r.currentGood=[];log(r,'第 '+r.round+' 轮 · '+p.name+' 的回合');const locked=p.states.late||p.states.lock;delete p.states.late;delete p.states.lock;if(p.states.skip){delete p.states.skip;p.lastGood=[];log(r,p.name+' 跳过正常回合');return}
let drew=false;
while(!drew&&r.status==='playing'){const a=[opt('draw','正常抽牌','从统一牌堆抽取1张')];if(p.items.includes(35)&&r.deck.length)a.push(opt('falcon','使用猎鹰',card(35).desc));if(!locked){if(p.role===2&&!p.roundUsed)a.push(opt('jester','愚弄宾客',card(2).desc));if(p.role===4&&!p.roundUsed&&others(r,i).some(j=>total(player(r,j))>total(p)&&player(r,j).badges))a.push(opt('thief','暗中行窃',card(4).desc));if(p.role===7&&!p.once.includes(7)&&p.badges&&r.discard.some(x=>copyable.includes(x)))a.push(opt('alchemy','炼金重现',card(7).desc))}
const act=await choose(r,i,'抽牌前 · 选择行动',a);
if(act==='draw'){await draw(r,i);drew=true}
if(act==='falcon'){discard(r,p,35);await inspect(r,i,2);drew=true}
if(act==='jester'){const j=await target(r,i,'指定额外抽牌的玩家',others(r,i));p.roundUsed=true;r.extraActor=true;await draw(r,j,true);r.extraActor=false;drew=true}
if(act==='thief'){const j=await target(r,i,'指定领先玩家',others(r,i).filter(j=>total(player(r,j))>total(p)&&player(r,j).badges));p.roundUsed=true;await move(r,j,i);drew=true}
if(act==='alchemy'){const id=await pickCard(r,i,'选择重现的好运',r.discard.filter(x=>copyable.includes(x)));if(id!==null){p.badges--;p.once.push(7);log(r,p.name+' 支付1枚徽章');await replay(r,i,id)}}
if(check(r))return}
await items(r,i);p.lastGood=[...new Set(r.currentGood)];r.currentGood=null;check(r)}
function exhaustion(r){let tied=extreme(r,all(r),true);if(tied.length===1)return end(r,tied,'牌堆耗尽');let pool=shuffle(r.discard);while(pool.length){for(const i of tied){if(!pool.length)break;let c=pool.pop();log(r,player(r,i).name+' 加赛翻开 '+card(c).name);if(c>=9&&c<=21)return end(r,[i],'加赛胜利')}}end(r,tied,'牌堆耗尽 · 平局')}
async function game(r){try{r.status='playing';r.deck=shuffle(cards.map(x=>x.id));r.discard=[];r.start=crypto.randomInt(r.players.length);r.round=1;r.exhausted=false;r.winners=[];log(r,'宴会开始！随机起始玩家：'+player(r,r.start).name);while(r.status==='playing'){for(let t=0;t<r.players.length;t++){await turn(r,(r.start+t)%r.players.length);if(r.status!=='playing')return;if(r.exhausted&&t!==r.players.length-1){exhaustion(r);return}}for(let i of all(r))monk(r,i);for(let p of r.players){delete p.states.blocked;p.roundUsed=false}if(check(r))return;if(r.exhausted){exhaustion(r);return}r.start=(r.start+1)%r.players.length;r.round++;log(r,'新一轮开始，轮次能力恢复')}}catch(e){console.error(e);r.status='error';r.pending=null;log(r,'结算异常，请重新创建房间')}}
function add(r,name){const token=crypto.randomBytes(24).toString('hex');const i=r.players.length;r.players.push({name,badges:0,holy:false,role:0,items:[],states:{},once:[],roundUsed:false,lastGood:[]});sessions.set(token,{r,i});log(r,name+' 加入宴会');return {room:r.code,token}}
function view(r,i){const p=r.pending;return {code:r.code,me:i,status:r.status,round:r.round||0,active:r.active??-1,players:r.players.map(x=>({...x,total:total(x)})),remaining:r.deck?.length??40,discard:r.discard?.length??0,logs:r.logs.slice(-45),last:r.last,pending:p?{id:p.id,player:p.player,title:p.player===i?p.title:'等待 '+player(r,p.player).name+' 作出选择',options:p.player===i?p.options:[]}:null,winners:r.winners||[],reason:r.reason,version:r.version}}
function send(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function body(req){let s='';for await(const x of req){s+=x;if(s.length>16384)throw Error('请求过大')}return JSON.parse(s||'{}')}
const server=http.createServer(async(req,res)=>{try{let u=new URL(req.url,'http://localhost'),p=u.pathname;if(p==='/health'){return send(res,200,{ok:true,game:'castle-banquet',cards:cards.length})}if(p==='/api/cards')return send(res,200,cards);if(p==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});return res.end(fs.readFileSync(path.join(__dirname,'index.html')))}if((req.method==='GET'||req.method==='HEAD')&&/^\/assets\/(?:card-(?:0[1-9]|[1-3][0-9]|40)|back-role|back-deck|badge)\.webp$/.test(p)){const file=path.join(__dirname,'assets',path.basename(p));if(!fs.existsSync(file))return send(res,404,{error:'素材未找到'});res.writeHead(200,{'Content-Type':'image/webp','Content-Length':fs.statSync(file).size,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'});if(req.method==='HEAD')return res.end();return fs.createReadStream(file).pipe(res)}if(!p.startsWith('/api/'))return send(res,404,{error:'未找到'});if(req.method==='GET'&&p==='/api/state'){const s=sessions.get(req.headers.authorization);if(!s)return send(res,401,{error:'房间已失效，请重新加入'});return send(res,200,view(s.r,s.i))}if(req.method!=='POST')return send(res,405,{error:'请求方法错误'});let b=await body(req);if(p==='/api/create'||p==='/api/join'){let name=String(b.name||'').trim().slice(0,16);if(!name)throw Error('请输入昵称');let r;if(p.endsWith('create')){if(rooms.size>=300)throw Error('房间已满，请稍后再试');let code;do{code=crypto.randomInt(100000,1000000).toString()}while(rooms.has(code));r={code,players:[],status:'lobby',logs:[],version:0};rooms.set(code,r);setTimeout(()=>{rooms.delete(code);for(const [t,s] of sessions)if(s.r===r)sessions.delete(t)},12*3600000).unref()}else{r=rooms.get(String(b.code||''));if(!r||r.status!=='lobby')throw Error('房间不存在或游戏已开始');if(r.players.length>=6)throw Error('房间已满')}return send(res,200,add(r,name))}const s=sessions.get(req.headers.authorization);if(!s)throw Error('会话无效');const {r,i}=s;if(p==='/api/start'){if(i!==0||r.status!=='lobby'||r.players.length<2)throw Error('仅房主可在2–6人时开始');game(r);return send(res,200,{ok:true})}if(p==='/api/choose'){let q=r.pending;if(!q||q.player!==i||q.id!==b.id||!q.options.some(x=>x.value===b.value))throw Error('该行动已经失效或不合法');r.resolve(b.value);return send(res,200,{ok:true})}return send(res,404,{error:'未找到'})}catch(e){return send(res,400,{error:e.message||'请求失败'})}});
server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Castle Banquet ready'));
