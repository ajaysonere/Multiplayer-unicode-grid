const http = require('http');
const { randomUUID } = require('crypto');
const { URL } = require('url');

const GRID_SIZE = 10;
const PORT = process.env.PORT || 4000;
const COOLDOWN_MS = 60_000; // Set to 0 to disable cooldown based re-submissions.

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => ({
      value: '',
      updatedBy: null,
      updatedAt: null,
    })),
  );
}

const grid = createEmptyGrid();
const history = [];
const playerState = new Map(); // playerId -> { updatesMade, cooldownUntil }

const sseClients = new Map(); // clientId -> { res, playerId, heartbeat }
const playerPresence = new Map(); // playerId -> connection count

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Player-Id');
}

function handleOptions(req, res) {
  setCorsHeaders(res);
  res.writeHead(204);
  res.end();
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1e6) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function broadcast(event, payload) {
  const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const { res } of sseClients.values()) {
    res.write(serialized);
  }
}

function pushOnlineCount() {
  broadcast('online_count', { onlinePlayers: playerPresence.size });
}

function attachClient(res, playerId) {
  const clientId = randomUUID();
  const existingPresence = playerPresence.get(playerId) || 0;
  playerPresence.set(playerId, existingPresence + 1);

  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 25_000);

  sseClients.set(clientId, { res, playerId, heartbeat });
  pushOnlineCount();
  res.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(clientId);
    const current = playerPresence.get(playerId) || 0;
    if (current <= 1) {
      playerPresence.delete(playerId);
    } else {
      playerPresence.set(playerId, current - 1);
    }
    pushOnlineCount();
  });
}

function getPlayerSnapshot(playerId) {
  const state = playerState.get(playerId) || {
    updatesMade: 0,
    cooldownUntil: 0,
  };
  return {
    updatesMade: state.updatesMade,
    cooldownUntil: state.cooldownUntil,
    canUpdate: canPlayerUpdate(playerId),
  };
}

function canPlayerUpdate(playerId) {
  const state = playerState.get(playerId);
  if (!state) return true;
  if (COOLDOWN_MS === 0 && state.updatesMade > 0) {
    return false;
  }
  if (state.updatesMade === 0) return true;
  return Date.now() >= state.cooldownUntil;
}

function handleInitStream(res, playerId) {
  const projectedOnline = playerPresence.has(playerId)
    ? playerPresence.size
    : playerPresence.size + 1;
  const payload = {
    grid,
    history,
    playerId,
    player: getPlayerSnapshot(playerId),
    config: {
      gridSize: GRID_SIZE,
      cooldownMs: COOLDOWN_MS,
    },
    onlinePlayers: projectedOnline,
  };
  res.write(`event: init\ndata: ${JSON.stringify(payload)}\n\n`);
}

async function handleUpdate(req, res) {
  try {
    const body = await readBody(req);
    const playerId = (body.playerId || '').trim();
    const value = (body.value || '').trim();
    const row = Number(body.row);
    const col = Number(body.col);

    if (!playerId) {
      throw new Error('Missing playerId');
    }
    if (!Number.isInteger(row) || !Number.isInteger(col)) {
      throw new Error('Invalid coordinates');
    }
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) {
      throw new Error('Cell out of range');
    }
    if (!value) {
      throw new Error('Missing value');
    }
    if (value.length > 2) {
      throw new Error('Value too long');
    }
    const char = Array.from(value)[0];
    const cell = grid[row][col];
    if (cell.value) {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Cell already filled' }));
      return;
    }
    if (!canPlayerUpdate(playerId)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Update restricted for this player' }));
      return;
    }

    const now = Date.now();
    grid[row][col] = {
      value: char,
      updatedBy: playerId,
      updatedAt: now,
    };

    const state = playerState.get(playerId) || {
      updatesMade: 0,
      cooldownUntil: 0,
    };
    state.updatesMade += 1;
    state.cooldownUntil = COOLDOWN_MS > 0 ? now + COOLDOWN_MS : Number.MAX_SAFE_INTEGER;
    playerState.set(playerId, state);

    const entry = {
      row,
      col,
      value: char,
      updatedBy: playerId,
      timestamp: now,
    };
    history.push(entry);

    const response = {
      grid,
      history,
      player: getPlayerSnapshot(playerId),
      updatedCell: { row, col },
    };

    broadcast('grid_update', {
      grid,
      updatedCell: { row, col },
      historyEntry: entry,
    });
    broadcast('player_state', {
      playerId,
      player: getPlayerSnapshot(playerId),
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(response));
  } catch (err) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message || 'Invalid request' }));
  }
}

function handleGetState(res) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      grid,
      history,
      config: { gridSize: GRID_SIZE, cooldownMs: COOLDOWN_MS },
    }),
  );
}

function handleGetHistory(res) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ history }));
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    handleOptions(req, res);
    return;
  }

  const { pathname, searchParams } = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && pathname === '/state') {
    handleGetState(res);
    return;
  }

  if (req.method === 'GET' && pathname === '/history') {
    handleGetHistory(res);
    return;
  }

  if (req.method === 'GET' && pathname === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      Connection: 'keep-alive',
      'Cache-Control': 'no-cache',
    });
    const playerId = (searchParams.get('playerId') || '').trim() || randomUUID();
    handleInitStream(res, playerId);
    attachClient(res, playerId);
    return;
  }

  if (req.method === 'POST' && pathname === '/update') {
    await handleUpdate(req, res);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`Multiplayer grid server listening on http://localhost:${PORT}`);
});
