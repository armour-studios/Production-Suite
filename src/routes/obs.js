const router = require('express').Router();
const obs = require('../api/obs');

router.post('/connect', async (req, res) => {
  try {
    const result = await obs.connect();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/disconnect', async (req, res) => {
  try {
    await obs.disconnect();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/status', (req, res) => {
  res.json({ connected: obs.isConnected() });
});

router.get('/scenes', async (req, res) => {
  try {
    res.json(await obs.getScenes());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/scenes/set', async (req, res) => {
  const { sceneName } = req.body;
  if (!sceneName) return res.status(400).json({ error: 'sceneName is required' });
  try {
    res.json(await obs.setScene(sceneName));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/inputs', async (req, res) => {
  try {
    res.json(await obs.getInputs());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/browser-source/url', async (req, res) => {
  const { inputName, url } = req.body;
  if (!inputName || !url) return res.status(400).json({ error: 'inputName and url are required' });
  try {
    res.json(await obs.setBrowserSourceUrl(inputName, url));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/browser-source/visibility', async (req, res) => {
  const { sceneName, sourceName, visible } = req.body;
  if (!sceneName || !sourceName || visible === undefined) {
    return res.status(400).json({ error: 'sceneName, sourceName, and visible are required' });
  }
  try {
    res.json(await obs.setBrowserSourceVisibility(sceneName, sourceName, visible));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/scene-items/:sceneName', async (req, res) => {
  try {
    res.json(await obs.getSceneItems(req.params.sceneName));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/stream/start', async (req, res) => {
  try { res.json(await obs.startStreaming()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/stream/stop', async (req, res) => {
  try { res.json(await obs.stopStreaming()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/stream/status', async (req, res) => {
  try { res.json(await obs.getStreamStatus()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/record/start', async (req, res) => {
  try { res.json(await obs.startRecording()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/record/stop', async (req, res) => {
  try { res.json(await obs.stopRecording()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
