const router = require('express').Router();
const store = require('../state/store');

// Lower third controls
router.post('/lower-third/show', (req, res) => {
  const { line1, line2 = '', type = 'player', logoUrl = '' } = req.body;
  if (!line1) return res.status(400).json({ error: 'line1 is required' });
  store.showLowerThird(line1, line2, type, logoUrl);
  res.json({ success: true });
});

router.post('/lower-third/hide', (req, res) => {
  store.hideLowerThird();
  res.json({ success: true });
});

// Override theme/settings
router.patch('/settings', (req, res) => {
  const allowed = ['theme', 'primaryColor', 'secondaryColor', 'accentColor', 'showLogos', 'showRecords', 'animationsEnabled'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  store.patchDeep({ overlaySettings: updates });
  res.json({ success: true, overlaySettings: store.getState().overlaySettings });
});

router.get('/settings', (req, res) => {
  res.json(store.getState().overlaySettings);
});

// Trigger a custom notification
router.post('/notify', (req, res) => {
  const { message, type = 'info', team = null, duration = 4000 } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });
  store.showNotification(message, type, team, duration);
  res.json({ success: true });
});

module.exports = router;
