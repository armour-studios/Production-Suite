const router = require('express').Router();
const rl = require('../api/rocketleague');
const store = require('../state/store');

// Get all cached teams
router.get('/', (req, res) => {
  res.json(store.getState().teams);
});

// Upsert a team manually
router.put('/:teamId', (req, res) => {
  const { teamId } = req.params;
  const teams = store.getState().teams;
  teams[teamId] = { ...teams[teamId], ...req.body, id: teamId };
  store.patch('teams', teams);
  res.json({ success: true, team: teams[teamId] });
});

// Get all players
router.get('/players', (req, res) => {
  res.json(store.getState().players);
});

// Upsert a player manually
router.put('/players/:playerId', (req, res) => {
  const { playerId } = req.params;
  const players = store.getState().players;
  players[playerId] = { ...players[playerId], ...req.body, id: playerId };
  store.patch('players', players);
  res.json({ success: true, player: players[playerId] });
});

// Fetch RL Stats for a player from Psyonix API
router.get('/players/:playerId/rl-stats', async (req, res) => {
  const { playerId } = req.params;
  const { platform = 'steam' } = req.query;

  try {
    const stats = await rl.getPlayerStats(playerId, platform);
    res.json({ success: true, stats });
  } catch (err) {
    console.error('[Teams] rl-stats error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Search Ballchasing replays for a player
router.get('/players/:playerId/replays', async (req, res) => {
  const { playerId } = req.params;
  const { page = 1 } = req.query;

  try {
    const replays = await rl.searchReplays({ playerId, page });
    res.json({ success: true, replays });
  } catch (err) {
    console.error('[Teams] replays error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Get full stats from a Ballchasing replay
router.get('/replays/:replayId', async (req, res) => {
  try {
    const raw = await rl.getReplayStats(req.params.replayId);
    res.json({ success: true, replay: rl.normalizeReplaySummary(raw) });
  } catch (err) {
    console.error('[Teams] replay detail error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Load a Ballchasing group (e.g. a tournament series)
router.get('/groups/:groupId', async (req, res) => {
  try {
    const group = await rl.getGroupStats(req.params.groupId);
    res.json({ success: true, group });
  } catch (err) {
    console.error('[Teams] group error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
