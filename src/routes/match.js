const router = require('express').Router();
const startgg = require('../api/startgg');
const store = require('../state/store');

// Load a match from a start.gg set ID
router.post('/load-set', async (req, res) => {
  const { setId } = req.body;
  if (!setId) return res.status(400).json({ error: 'setId is required' });

  try {
    const set = await startgg.getSetDetail(setId);
    const matchData = startgg.parseSetToMatch(set);
    store.patchDeep({ currentMatch: matchData });
    res.json({ success: true, match: store.getState().currentMatch });
  } catch (err) {
    console.error('[Match] load-set error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Manually configure a match (no start.gg required)
router.post('/configure', (req, res) => {
  const { team1, team2, bestOf, round } = req.body;
  const updates = {};

  if (round !== undefined) updates.round = round;
  if (bestOf !== undefined) updates.bestOf = parseInt(bestOf);
  if (team1) updates.team1 = { ...store.getState().currentMatch.team1, ...team1 };
  if (team2) updates.team2 = { ...store.getState().currentMatch.team2, ...team2 };

  store.patchDeep({ currentMatch: updates });
  res.json({ success: true, match: store.getState().currentMatch });
});

// Score endpoints
router.post('/score/increment', (req, res) => {
  const { team } = req.body;
  if (![1, 2].includes(parseInt(team))) return res.status(400).json({ error: 'team must be 1 or 2' });

  const score = store.incrementScore(parseInt(team));
  const match = store.getState().currentMatch;
  const teamKey = team === 1 ? 'team1' : 'team2';

  store.showNotification(
    `${match[teamKey].name} scores!`,
    'goal',
    team,
  );

  res.json({ success: true, team, score, match });
});

router.post('/score/decrement', (req, res) => {
  const { team } = req.body;
  if (![1, 2].includes(parseInt(team))) return res.status(400).json({ error: 'team must be 1 or 2' });

  const score = store.decrementScore(parseInt(team));
  res.json({ success: true, team, score });
});

router.post('/score/set', (req, res) => {
  const { team1Score, team2Score } = req.body;
  const updates = {};

  if (team1Score !== undefined) {
    updates.team1 = { ...store.getState().currentMatch.team1, score: parseInt(team1Score) };
  }
  if (team2Score !== undefined) {
    updates.team2 = { ...store.getState().currentMatch.team2, score: parseInt(team2Score) };
  }

  store.patchDeep({ currentMatch: updates });
  res.json({ success: true, match: store.getState().currentMatch });
});

router.post('/score/reset', (req, res) => {
  store.resetScores();
  res.json({ success: true, match: store.getState().currentMatch });
});

// Team details
router.patch('/team/:teamNum', (req, res) => {
  const teamNum = parseInt(req.params.teamNum);
  if (![1, 2].includes(teamNum)) return res.status(400).json({ error: 'teamNum must be 1 or 2' });

  const teamKey = teamNum === 1 ? 'team1' : 'team2';
  const current = store.getState().currentMatch[teamKey];
  const updated = { ...current, ...req.body };

  store.patchDeep({ currentMatch: { [teamKey]: updated } });
  res.json({ success: true, team: store.getState().currentMatch[teamKey] });
});

// Record update (wins/losses)
router.patch('/team/:teamNum/record', (req, res) => {
  const teamNum = parseInt(req.params.teamNum);
  if (![1, 2].includes(teamNum)) return res.status(400).json({ error: 'teamNum must be 1 or 2' });

  const teamKey = teamNum === 1 ? 'team1' : 'team2';
  const { wins, losses } = req.body;
  const current = store.getState().currentMatch[teamKey];
  store.patchDeep({ currentMatch: { [teamKey]: { ...current, wins, losses } } });
  res.json({ success: true });
});

// Status
router.post('/status', (req, res) => {
  const { status } = req.body;
  const valid = ['pending', 'in_progress', 'completed'];
  if (!valid.includes(status)) return res.status(400).json({ error: `status must be one of: ${valid.join(', ')}` });

  store.patch('currentMatch.status', status);
  res.json({ success: true, status });
});

// Reset entire match
router.post('/reset', (req, res) => {
  store.resetMatch();
  res.json({ success: true, match: store.getState().currentMatch });
});

// Get current match
router.get('/', (req, res) => {
  res.json(store.getState().currentMatch);
});

// Notification
router.post('/notify', (req, res) => {
  const { message, type = 'info', team = null, duration = 4000 } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });

  store.showNotification(message, type, team, duration);
  res.json({ success: true });
});

module.exports = router;
