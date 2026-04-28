require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');

const store = require('./src/state/store');
const tournamentRoutes = require('./src/routes/tournament');
const matchRoutes = require('./src/routes/match');
const teamsRoutes = require('./src/routes/teams');
const obsRoutes = require('./src/routes/obs');
const overlayRoutes = require('./src/routes/overlay');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws' });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'dashboard')));
app.use('/overlays', express.static(path.join(__dirname, 'overlays')));

app.use('/api/tournament', tournamentRoutes);
app.use('/api/match', matchRoutes);
app.use('/api/teams', teamsRoutes);
app.use('/api/obs', obsRoutes);
app.use('/api/overlay', overlayRoutes);

app.get('/api/state', (req, res) => {
  res.json(store.getState());
});

// WebSocket broadcast to all connected overlay/dashboard clients
function broadcast(type, payload) {
  const message = JSON.stringify({ type, payload });
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

wss.on('connection', (ws) => {
  // Send full state on connect
  ws.send(JSON.stringify({ type: 'FULL_STATE', payload: store.getState() }));

  ws.on('message', (raw) => {
    try {
      const { type, payload } = JSON.parse(raw);
      if (type === 'PING') ws.send(JSON.stringify({ type: 'PONG' }));
    } catch (_) {}
  });
});

// Broadcast every state change to all clients
store.on('change', (state) => {
  broadcast('STATE_UPDATE', state);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n╔═══════════════════════════════════════════════════╗`);
  console.log(`║   RL BROADCAST SUITE  —  Production Server        ║`);
  console.log(`╠═══════════════════════════════════════════════════╣`);
  console.log(`║  Dashboard  →  http://localhost:${PORT}              ║`);
  console.log(`║  Overlays   →  http://localhost:${PORT}/overlays/    ║`);
  console.log(`║  WebSocket  →  ws://localhost:${PORT}/ws             ║`);
  console.log(`║  API        →  http://localhost:${PORT}/api/         ║`);
  console.log(`╚═══════════════════════════════════════════════════╝\n`);
});

module.exports = { app, broadcast };
