import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const rooms = new Map();
const port = process.env.PORT || 10000;

app.get('/health', (_req, res) => res.json({ ok: true, game: 'blackout-echo', rooms: rooms.size }));
app.use(express.static(path.join(__dirname, '../client/dist')));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '../client/dist/index.html')));

const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
const send = (ws, payload) => ws.readyState === 1 && ws.send(JSON.stringify(payload));
const broadcast = (room, payload, except) => room.players.forEach(p => p.ws !== except && send(p.ws, payload));
const cleanName = value => String(value || 'Nightwalker').slice(0, 18).replace(/[<>]/g, '');

wss.on('connection', ws => {
  let player = null;
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === 'join') {
      const code = String(msg.room || 'ABYSS').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'ABYSS';
      let room = rooms.get(code); if (!room) rooms.set(code, room = { players: new Map(), created: Date.now() });
      if (room.players.size >= 4) return send(ws, { type: 'error', message: '이 방은 이미 4명으로 가득 찼습니다.' });
      const id = crypto.randomUUID();
      player = { id, ws, name: cleanName(msg.name), x: 50 + Math.random() * 100, y: 50 + Math.random() * 100 };
      room.players.set(id, player);
      send(ws, { type: 'joined', id, room: code, players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, x: p.x, y: p.y })) });
      broadcast(room, { type: 'player:joined', player: { id, name: player.name, x: player.x, y: player.y } }, ws);
      return;
    }
    if (!player) return;
    const room = [...rooms.values()].find(r => r.players.has(player.id)); if (!room) return;
    if (msg.type === 'move') {
      player.x = Math.max(3, Math.min(97, Number(msg.x) || player.x)); player.y = Math.max(3, Math.min(97, Number(msg.y) || player.y));
      broadcast(room, { type: 'player:moved', id: player.id, x: player.x, y: player.y }, ws);
    } else if (['signal', 'voice:state'].includes(msg.type)) {
      const target = room.players.get(msg.to); if (target) send(target.ws, { ...msg, from: player.id, name: player.name });
    } else if (msg.type === 'pulse') {
      broadcast(room, { type: 'pulse', id: player.id, x: player.x, y: player.y }, ws);
    }
  });
  ws.on('close', () => {
    if (!player) return;
    const room = [...rooms.values()].find(r => r.players.has(player.id)); if (!room) return;
    room.players.delete(player.id); broadcast(room, { type: 'player:left', id: player.id });
    if (!room.players.size) rooms.delete([...rooms.entries()].find(([, r]) => r === room)?.[0]);
  });
});

httpServer.listen(port, '0.0.0.0', () => console.log(`Blackout Echo listening on ${port}`));
