const router = require('express').Router();
const startgg = require('../api/startgg');
const store = require('../state/store');

// Load tournament by start.gg slug
router.post('/load', async (req, res) => {
  const { slug } = req.body;
  if (!slug) return res.status(400).json({ error: 'slug is required' });

  try {
    const tournament = await startgg.getTournament(slug);
    if (!tournament) return res.status(404).json({ error: 'Tournament not found' });

    store.patchDeep({
      tournament: {
        id: tournament.id,
        name: tournament.name,
        slug: tournament.slug,
        startAt: tournament.startAt,
        venue: tournament.venueAddress || '',
        city: tournament.city || '',
        events: tournament.events || [],
        activeEventId: tournament.events?.[0]?.id ?? null,
      },
    });

    res.json({ success: true, tournament: store.getState().tournament });
  } catch (err) {
    console.error('[Tournament] load error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Set the active event within the loaded tournament
router.post('/event', async (req, res) => {
  const { eventId } = req.body;
  if (!eventId) return res.status(400).json({ error: 'eventId is required' });

  store.patch('tournament.activeEventId', eventId);
  res.json({ success: true, activeEventId: eventId });
});

// Fetch standings for the active event
router.get('/standings', async (req, res) => {
  const { activeEventId } = store.getState().tournament;
  if (!activeEventId) return res.status(400).json({ error: 'No active event selected' });

  try {
    const page = parseInt(req.query.page) || 1;
    const perPage = parseInt(req.query.perPage) || 32;
    const standings = await startgg.getEventStandings(activeEventId, page, perPage);

    const normalized = standings.map(node => ({
      placement: node.placement,
      entrantId: node.entrant.id,
      name: node.entrant.name,
      logo: node.entrant.team?.images?.[0]?.url ?? '',
      players: (node.entrant.participants ?? []).map(p => ({
        tag: p.gamerTag,
        prefix: p.prefix,
        avatar: p.user?.images?.[0]?.url ?? '',
      })),
    }));

    store.patch('standings', normalized);
    res.json({ success: true, standings: normalized });
  } catch (err) {
    console.error('[Tournament] standings error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Fetch bracket sets for the active event
router.get('/sets', async (req, res) => {
  const { activeEventId } = store.getState().tournament;
  if (!activeEventId) return res.status(400).json({ error: 'No active event selected' });

  try {
    const state = req.query.state ? [parseInt(req.query.state)] : null;
    const page = parseInt(req.query.page) || 1;
    const sets = await startgg.getEventSets(activeEventId, { page, perPage: 20, state });

    store.patch('bracket', sets);
    res.json({ success: true, sets });
  } catch (err) {
    console.error('[Tournament] sets error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Fetch entrant list
router.get('/entrants', async (req, res) => {
  const { activeEventId } = store.getState().tournament;
  if (!activeEventId) return res.status(400).json({ error: 'No active event selected' });

  try {
    const entrants = await startgg.getEventEntrants(activeEventId);
    res.json({ success: true, entrants });
  } catch (err) {
    console.error('[Tournament] entrants error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Get current tournament state
router.get('/', (req, res) => {
  res.json(store.getState().tournament);
});

module.exports = router;
