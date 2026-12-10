'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { createRoom, joinRoom, applyCommand, makeView, resolveAuction, closeTradeMarket, resolveShop, resolvePending } = require('./game');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const rooms = new Map();
const streams = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64 * 1024) {
        reject(new Error('请求内容过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(new Error('请求格式不是有效 JSON')); }
    });
    req.on('error', reject);
  });
}

function getRoom(code) {
  return rooms.get(String(code || '').toUpperCase());
}

function addStream(code, client) {
  if (!streams.has(code)) streams.set(code, new Set());
  streams.get(code).add(client);
}

function removeStream(code, client) {
  const set = streams.get(code);
  if (!set) return;
  set.delete(client);
  if (set.size === 0) streams.delete(code);
}

function broadcast(code) {
  const room = getRoom(code);
  const set = streams.get(code);
  if (!room || !set) return;
  for (const client of [...set]) {
    try {
      const view = makeView(room, client.playerId);
      client.res.write(`data: ${JSON.stringify(view)}\n\n`);
    } catch {
      client.res.end();
      removeStream(code, client);
    }
  }
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.resolve(PUBLIC_DIR, `.${decodeURIComponent(safePath)}`);
  if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`) && filePath !== path.join(PUBLIC_DIR, 'index.html')) {
    json(res, 403, { error: '禁止访问' });
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      json(res, 404, { error: '页面不存在' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': ['.html', '.js', '.css', '.json'].includes(ext) ? 'no-cache' : 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && pathname === '/api/health') {
    json(res, 200, { ok: true, service: 'countdown-exchange', version: '3.4.1', rooms: rooms.size });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/rooms') {
    try {
      const body = await readBody(req);
      const { room, playerId } = createRoom({ hostName: body.name, maxPlayers: Number(body.maxPlayers || 6) });
      while (rooms.has(room.code)) room.code = `${room.code.slice(0, 5)}${Math.floor(Math.random() * 10)}`;
      rooms.set(room.code, room);
      json(res, 201, { playerId, view: makeView(room, playerId) });
    } catch (error) {
      json(res, 400, { error: error.message || '创建房间失败' });
    }
    return;
  }

  const joinMatch = pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/join$/i);
  if (req.method === 'POST' && joinMatch) {
    try {
      const room = getRoom(joinMatch[1]);
      if (!room) throw new Error('房间不存在，请检查邀请码');
      const body = await readBody(req);
      const playerId = joinRoom(room, body.name);
      room.revision += 1;
      broadcast(room.code);
      json(res, 201, { playerId, view: makeView(room, playerId) });
    } catch (error) {
      json(res, 400, { error: error.message || '加入房间失败' });
    }
    return;
  }

  const stateMatch = pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/state$/i);
  if (req.method === 'GET' && stateMatch) {
    try {
      const room = getRoom(stateMatch[1]);
      if (!room) throw new Error('房间不存在或服务器已重启');
      const playerId = url.searchParams.get('playerId');
      json(res, 200, makeView(room, playerId));
    } catch (error) {
      json(res, 404, { error: error.message || '无法读取房间' });
    }
    return;
  }

  const streamMatch = pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/stream$/i);
  if (req.method === 'GET' && streamMatch) {
    const code = String(streamMatch[1]).toUpperCase();
    const room = getRoom(code);
    const playerId = url.searchParams.get('playerId');
    if (!room || !room.players.some((p) => p.id === playerId)) {
      json(res, 404, { error: '房间或玩家身份无效' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`data: ${JSON.stringify(makeView(room, playerId))}\n\n`);
    const client = { res, playerId };
    addStream(code, client);
    req.on('close', () => removeStream(code, client));
    return;
  }

  const commandMatch = pathname.match(/^\/api\/rooms\/([A-Z0-9]+)\/command$/i);
  if (req.method === 'POST' && commandMatch) {
    const code = String(commandMatch[1]).toUpperCase();
    try {
      const body = await readBody(req);
      const room = getRoom(code);
      if (!room) { json(res, 404, { error: '房间不存在或服务器已重启' }); return; }
      const command = body.command || {};
      if (body.gameEpoch != null && body.gameEpoch !== (room.gameEpoch ?? 0)) throw new Error('本局已重开，请重新操作');
      if (!['CHAT_MESSAGE', 'RESTART_ROOM'].includes(command.type) && ((body.expectedRound != null && body.expectedRound !== room.round) || (body.expectedPhase != null && body.expectedPhase !== room.phase) || (body.expectedCircle != null && body.expectedCircle !== room.circle))) throw new Error('阶段已更新，请重新操作');
      const draft = structuredClone(room);
      applyCommand(draft, body.playerId, command);
      draft.revision = room.revision + 1;
      rooms.set(code, draft);
      broadcast(code);
      json(res, 200, { ok: true, view: makeView(draft, body.playerId) });
    } catch (error) {
      json(res, 400, { error: error.message || '操作失败' });
    }
    return;
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    if (req.method === 'HEAD') {
      const safePath = pathname === '/' ? '/index.html' : pathname;
      const filePath = path.resolve(PUBLIC_DIR, `.${decodeURIComponent(safePath)}`);
      if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`) && filePath !== path.join(PUBLIC_DIR, 'index.html')) { json(res, 403, { error: '禁止访问' }); return; }
      fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) { json(res, 404, { error: '页面不存在' }); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-cache' });
        res.end();
      });
      return;
    }
    serveStatic(req, res, pathname);
    return;
  }

  json(res, 405, { error: '不支持的请求方法' });
});

setInterval(() => {
  for (const room of rooms.values()) {
    try {
      if(room.phase==='shop'&&room.shop?.deadlineAt&&Date.now()>=room.shop.deadlineAt){resolveShop(room);room.revision++;broadcast(room.code);}
      else if(room.phase==='actions'&&resolvePending(room)){room.revision++;broadcast(room.code);}
      else if (room.phase === 'auction' && room.auctionDeadlineAt && Date.now() >= room.auctionDeadlineAt) {
        resolveAuction(room);
        room.revision += 1;
        broadcast(room.code);
      } else if (room.phase === 'trade' && room.tradeMarket?.deadlineAt && Date.now() >= room.tradeMarket.deadlineAt) {
        closeTradeMarket(room);
        room.revision += 1;
        broadcast(room.code);
      }
    } catch { /* room may have changed between timer ticks */ }
  }
}, 1000).unref();

setInterval(() => {
  for (const set of streams.values()) {
    for (const client of set) {
      try { client.res.write(': ping\n\n'); } catch { /* closed stream */ }
    }
  }
}, 25000).unref();

server.listen(PORT, HOST, () => {
  process.stdout.write(`Countdown Exchange running at http://${HOST}:${PORT}\n`);
});

module.exports = { server, rooms };
