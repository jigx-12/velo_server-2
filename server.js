// server.js — Deploy this FREE on Render.com or Railway.app
// It's a tiny WebSocket signaling server

const http = require('http');
const { WebSocketServer } = require('ws');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('VELO Signaling Server OK');
});

const wss = new WebSocketServer({ server });

// rooms: { pin: { host: ws, guest: ws } }
const rooms = {};

wss.on('connection', (ws) => {
  let myPin = null;
  let myRole = null;

  ws.on('message', (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch(e) { return; }

    const { type, pin, payload } = msg;
    if (!pin) return;

    // JOIN room
    if (type === 'join') {
      myPin = pin;
      myRole = msg.role; // 'host' or 'guest'
      if (!rooms[pin]) rooms[pin] = {};
      rooms[pin][myRole] = ws;

      // If guest joined and host exists, tell host
      if (myRole === 'guest' && rooms[pin].host) {
        rooms[pin].host.send(JSON.stringify({ type: 'guest-joined' }));
      }
      // If host joined and guest already waiting, tell host
      if (myRole === 'host' && rooms[pin].guest) {
        ws.send(JSON.stringify({ type: 'guest-joined' }));
      }
      return;
    }

    // RELAY message to the other peer
    if (!rooms[pin]) return;
    const target = myRole === 'host' ? rooms[pin].guest : rooms[pin].host;
    if (target && target.readyState === 1) {
      target.send(JSON.stringify({ type, payload }));
    }
  });

  ws.on('close', () => {
    if (myPin && rooms[myPin]) {
      const other = myRole === 'host' ? rooms[myPin].guest : rooms[myPin].host;
      if (other && other.readyState === 1) {
        other.send(JSON.stringify({ type: 'peer-left' }));
      }
      delete rooms[myPin][myRole];
      if (!rooms[myPin].host && !rooms[myPin].guest) {
        delete rooms[myPin];
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Signaling server on port', PORT));
