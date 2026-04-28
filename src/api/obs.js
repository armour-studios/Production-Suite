const OBSWebSocket = require('obs-websocket-js').default;
const store = require('../state/store');

const obs = new OBSWebSocket();
let connected = false;

async function connect() {
  const host = process.env.OBS_HOST || 'localhost';
  const port = process.env.OBS_PORT || 4455;
  const password = process.env.OBS_PASSWORD || '';

  try {
    await obs.connect(`ws://${host}:${port}`, password);
    connected = true;
    store.patch('obs.connected', true);

    const { scenes, currentProgramSceneName } = await obs.call('GetSceneList');
    store.patchDeep({
      obs: {
        connected: true,
        currentScene: currentProgramSceneName,
        scenes: scenes.map(s => s.sceneName),
      },
    });

    obs.on('CurrentProgramSceneChanged', ({ sceneName }) => {
      store.patch('obs.currentScene', sceneName);
    });

    obs.on('ConnectionClosed', () => {
      connected = false;
      store.patch('obs.connected', false);
    });

    console.log(`[OBS] Connected — current scene: "${currentProgramSceneName}"`);
    return { success: true, scenes };
  } catch (err) {
    connected = false;
    store.patch('obs.connected', false);
    console.error('[OBS] Connection failed:', err.message);
    throw err;
  }
}

async function disconnect() {
  await obs.disconnect();
  connected = false;
  store.patch('obs.connected', false);
}

function isConnected() {
  return connected;
}

async function getScenes() {
  ensureConnected();
  const { scenes, currentProgramSceneName } = await obs.call('GetSceneList');
  return { scenes: scenes.map(s => s.sceneName), currentScene: currentProgramSceneName };
}

async function setScene(sceneName) {
  ensureConnected();
  await obs.call('SetCurrentProgramScene', { sceneName });
  return { success: true, sceneName };
}

async function getInputs() {
  ensureConnected();
  const { inputs } = await obs.call('GetInputList');
  return inputs;
}

async function setBrowserSourceUrl(inputName, url) {
  ensureConnected();
  await obs.call('SetInputSettings', {
    inputName,
    inputSettings: { url },
  });
  return { success: true, inputName, url };
}

async function setBrowserSourceVisibility(sceneName, sourceName, visible) {
  ensureConnected();
  const { sceneItems } = await obs.call('GetSceneItemList', { sceneName });
  const item = sceneItems.find(i => i.sourceName === sourceName);
  if (!item) throw new Error(`Source "${sourceName}" not found in scene "${sceneName}"`);

  await obs.call('SetSceneItemEnabled', {
    sceneName,
    sceneItemId: item.sceneItemId,
    sceneItemEnabled: visible,
  });
  return { success: true, sourceName, visible };
}

async function getSceneItems(sceneName) {
  ensureConnected();
  const { sceneItems } = await obs.call('GetSceneItemList', { sceneName });
  return sceneItems;
}

async function triggerHotkey(hotkeyName) {
  ensureConnected();
  await obs.call('TriggerHotkeyByName', { hotkeyName });
  return { success: true, hotkeyName };
}

async function startStreaming() {
  ensureConnected();
  await obs.call('StartStream');
  return { success: true };
}

async function stopStreaming() {
  ensureConnected();
  await obs.call('StopStream');
  return { success: true };
}

async function startRecording() {
  ensureConnected();
  await obs.call('StartRecord');
  return { success: true };
}

async function stopRecording() {
  ensureConnected();
  await obs.call('StopRecord');
  return { success: true };
}

async function getStreamStatus() {
  ensureConnected();
  return await obs.call('GetStreamStatus');
}

function ensureConnected() {
  if (!connected) throw new Error('OBS is not connected. Use POST /api/obs/connect first.');
}

module.exports = {
  connect,
  disconnect,
  isConnected,
  getScenes,
  setScene,
  getInputs,
  setBrowserSourceUrl,
  setBrowserSourceVisibility,
  getSceneItems,
  triggerHotkey,
  startStreaming,
  stopStreaming,
  startRecording,
  stopRecording,
  getStreamStatus,
};
