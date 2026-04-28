/* ── RL Broadcast Suite — Dashboard App ─────────────────────────────────── */

const BASE = `${location.protocol}//${location.host}`;
const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

const OVERLAYS = [
  { name: 'Scoreboard',  path: '/overlays/scoreboard/index.html' },
  { name: 'Series',      path: '/overlays/series/index.html' },
  { name: 'Standings',   path: '/overlays/standings/index.html' },
  { name: 'Team 1 Card', path: '/overlays/teamcard/index.html?team=1' },
  { name: 'Team 2 Card', path: '/overlays/teamcard/index.html?team=2' },
  { name: 'Player Card', path: '/overlays/playercard/index.html?team=1&player=0' },
  { name: 'Lower Third', path: '/overlays/lowerthird/index.html' },
];

/* ──────────────────────────────────────────────────────────────────────── */
const app = (() => {
  let state = null;
  let ws = null;
  let updateDebounce = null;

  // ── WebSocket ────────────────────────────────────────────────────────────

  function initWS() {
    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      document.getElementById('ws-dot').classList.add('connected');
      document.getElementById('ws-label').textContent = 'Connected';
    };
    ws.onclose = () => {
      document.getElementById('ws-dot').classList.remove('connected');
      document.getElementById('ws-label').textContent = 'Reconnecting…';
      setTimeout(initWS, 2000);
    };
    ws.onmessage = (e) => {
      try {
        const { type, payload } = JSON.parse(e.data);
        if (type === 'FULL_STATE' || type === 'STATE_UPDATE') {
          state = payload;
          syncUI(payload);
        }
      } catch (_) {}
    };
  }

  // ── API helpers ──────────────────────────────────────────────────────────

  async function api(method, path, body) {
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  const get  = (p)    => api('GET',   p);
  const post = (p, b) => api('POST',  p, b);
  const patch = (p, b) => api('PATCH', p, b);

  // ── UI sync ──────────────────────────────────────────────────────────────

  function syncUI(s) {
    if (!s) return;
    const m = s.currentMatch;

    // Header
    document.getElementById('tournament-name').textContent = s.tournament?.name || '';
    const badge = document.getElementById('match-status-badge');
    badge.textContent = m.status === 'in_progress' ? 'LIVE' : m.status === 'completed' ? 'Final' : 'Standby';
    badge.className = `status-badge ${m.status}`;

    // Scores
    const t1 = m.team1, t2 = m.team2;
    setText('t1-score', t1.score);
    setText('t2-score', t2.score);
    setText('t1-score-name', t1.name || 'TEAM 1');
    setText('t2-score-name', t2.name || 'TEAM 2');
    setStyle('t1-score', 'color', t1.color || '#ff4500');
    setStyle('t2-score', 'color', t2.color || '#1e90ff');
    setStyle('t1-score-name', 'color', t1.color || '#ff4500');
    setStyle('t2-score-name', 'color', t2.color || '#1e90ff');
    setStyle('t1-color-bar', 'background', t1.color || '#ff4500');
    setStyle('t2-color-bar', 'background', t2.color || '#1e90ff');

    // Status select
    setVal('status-select', m.status);
    setVal('bestof-select', String(m.bestOf || 5));

    // Round
    const ri = document.getElementById('round-input');
    if (ri && document.activeElement !== ri) ri.value = m.round || '';

    // OBS state
    const obsDot = document.getElementById('obs-status-dot');
    if (obsDot) obsDot.classList.toggle('connected', s.obs?.connected);

    // Scenes
    if (s.obs?.scenes?.length) renderScenes(s.obs.scenes, s.obs.currentScene);

    // Overlay URLs
    renderOverlayUrls();
  }

  function renderScenes(scenes, currentScene) {
    const grid = document.getElementById('scene-grid');
    grid.innerHTML = '';
    scenes.forEach(name => {
      const btn = document.createElement('button');
      btn.className = 'scene-btn' + (name === currentScene ? ' active' : '');
      btn.textContent = name;
      btn.title = name;
      btn.onclick = () => switchScene(name);
      grid.appendChild(btn);
    });
  }

  function renderOverlayUrls() {
    const container = document.getElementById('overlay-urls');
    container.innerHTML = '';
    OVERLAYS.forEach(ov => {
      const url = `${BASE}${ov.path}`;
      const row = document.createElement('div');
      row.className = 'overlay-url-item';
      row.innerHTML = `
        <span class="overlay-name">${ov.name}</span>
        <span class="overlay-url" title="${url}">${url}</span>
        <button class="btn btn-ghost btn-sm copy-btn" data-url="${url}">Copy</button>
      `;
      row.querySelector('.copy-btn').onclick = () => copyToClipboard(url);
      container.appendChild(row);
    });
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val ?? '';
  }
  function setStyle(id, prop, val) {
    const el = document.getElementById(id);
    if (el) el.style[prop] = val;
  }
  function setVal(id, val) {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = val ?? '';
  }

  // ── Debounced team update ────────────────────────────────────────────────

  function updateTeam(teamNum) {
    clearTimeout(updateDebounce);
    updateDebounce = setTimeout(() => _flushTeamUpdate(teamNum), 300);
  }

  function _flushTeamUpdate(teamNum) {
    const t = teamNum;
    const name = document.getElementById(`t${t}-name`)?.value;
    const color = document.getElementById(`t${t}-color`)?.value;
    const logo = document.getElementById(`t${t}-logo`)?.value;
    const seed = document.getElementById(`t${t}-seed`)?.value;
    const wins = parseInt(document.getElementById(`t${t}-wins`)?.value || '0');
    const losses = parseInt(document.getElementById(`t${t}-losses`)?.value || '0');
    const rosterRaw = document.getElementById(`t${t}-roster`)?.value || '';

    const players = rosterRaw.split('\n').filter(l => l.trim()).map(line => {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 2) return { prefix: parts[0], tag: parts.slice(1).join(' '), avatar: '', stats: {} };
      return { prefix: '', tag: parts[0], avatar: '', stats: {} };
    });

    patch(`/match/team/${t}`, { name, color, logo, seed: seed ? parseInt(seed) : null, wins, losses, players })
      .catch(err => toast(err.message, 'error'));
  }

  // ── Tournament ───────────────────────────────────────────────────────────

  async function loadTournament() {
    const slug = document.getElementById('tournament-slug').value.trim();
    if (!slug) return toast('Enter a tournament slug', 'error');
    try {
      const { tournament } = await post('/tournament/load', { slug });
      toast(`Loaded: ${tournament.name}`, 'success');
      renderEventSelector(tournament.events);
      document.getElementById('tournament-actions').style.display = 'flex';
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderEventSelector(events) {
    const sel = document.getElementById('event-select');
    const wrap = document.getElementById('event-selector');
    sel.innerHTML = events.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
    wrap.classList.remove('hidden');
  }

  async function setEvent() {
    const eventId = document.getElementById('event-select').value;
    try {
      await post('/tournament/event', { eventId });
      await fetchSets();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function fetchSets() {
    try {
      const { sets } = await get('/tournament/sets');
      renderSets(sets);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderSets(sets) {
    const list = document.getElementById('sets-list');
    list.innerHTML = '';
    if (!sets?.length) {
      list.innerHTML = '<div class="text-muted text-sm" style="padding:8px;">No sets found.</div>';
      return;
    }
    sets.forEach(set => {
      const div = document.createElement('div');
      div.className = 'set-item' + (state?.currentMatch?.startggSetId === set.id ? ' active' : '');
      const slots = set.slots || [];
      const t1 = slots[0]?.entrant?.name || 'TBD';
      const t2 = slots[1]?.entrant?.name || 'TBD';
      div.innerHTML = `
        <div class="set-round">${set.fullRoundText || 'Unknown Round'}</div>
        <div class="set-teams">${t1} <span style="color:var(--text-muted)">vs</span> ${t2}</div>
      `;
      div.onclick = () => loadSet(set.id);
      list.appendChild(div);
    });
  }

  async function loadSet(setId) {
    try {
      const { match } = await post('/match/load-set', { setId });
      populateTeamFields(match);
      toast(`Loaded: ${match.team1.name} vs ${match.team2.name}`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function fetchStandings() {
    try {
      await get('/tournament/standings');
      toast('Standings updated', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ── Match controls ───────────────────────────────────────────────────────

  async function incrementScore(team) {
    try { await post('/match/score/increment', { team }); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function decrementScore(team) {
    try { await post('/match/score/decrement', { team }); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function resetScores() {
    try { await post('/match/score/reset'); toast('Scores reset', 'info'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function resetMatch() {
    if (!confirm('Reset the entire match (scores + teams)?')) return;
    try { await post('/match/reset'); toast('Match reset', 'info'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function setStatus() {
    const status = document.getElementById('status-select').value;
    try { await post('/match/status', { status }); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function setBestOf() {
    const bestOf = parseInt(document.getElementById('bestof-select').value);
    try { await post('/match/configure', { bestOf }); }
    catch (err) { toast(err.message, 'error'); }
  }

  let roundDebounce;
  async function setRound() {
    clearTimeout(roundDebounce);
    roundDebounce = setTimeout(async () => {
      const round = document.getElementById('round-input').value;
      try { await post('/match/configure', { round }); }
      catch (_) {}
    }, 400);
  }

  function populateTeamFields(match) {
    const fill = (t, team) => {
      setVal(`t${t}-name`, team.name);
      setVal(`t${t}-color`, team.color || (t === 1 ? '#ff4500' : '#1e90ff'));
      setVal(`t${t}-logo`, team.logo);
      setVal(`t${t}-seed`, team.seed);
      setVal(`t${t}-wins`, team.wins ?? 0);
      setVal(`t${t}-losses`, team.losses ?? 0);
      const roster = (team.players || []).map(p => p.prefix ? `${p.prefix} ${p.tag}` : p.tag).join('\n');
      const ta = document.getElementById(`t${t}-roster`);
      if (ta) ta.value = roster;
    };
    fill(1, match.team1);
    fill(2, match.team2);
    setVal('bestof-select', String(match.bestOf || 5));
    setVal('round-input', match.round || '');
  }

  // ── Lower thirds ─────────────────────────────────────────────────────────

  async function showLowerThird() {
    const line1 = document.getElementById('lt-line1').value;
    const line2 = document.getElementById('lt-line2').value;
    const type = document.getElementById('lt-type').value;
    const logoUrl = document.getElementById('lt-logo-url').value;
    if (!line1) return toast('Line 1 is required', 'error');
    try {
      await post('/overlay/lower-third/show', { line1, line2, type, logoUrl });
      toast('Lower third shown', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function hideLowerThird() {
    try { await post('/overlay/lower-third/hide'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function sendNotification(type, team) {
    const t = team === 1 ? state?.currentMatch?.team1 : state?.currentMatch?.team2;
    const message = `${t?.name || 'Team ' + team} scores!`;
    try { await post('/match/notify', { message, type, team }); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function sendCustomNotification() {
    const message = document.getElementById('notif-message').value;
    if (!message) return toast('Enter a message', 'error');
    try { await post('/overlay/notify', { message }); toast('Notification sent', 'success'); }
    catch (err) { toast(err.message, 'error'); }
  }

  // ── Theme ────────────────────────────────────────────────────────────────

  let themeDebounce;
  async function updateTheme() {
    clearTimeout(themeDebounce);
    themeDebounce = setTimeout(async () => {
      try {
        await patch('/overlay/settings', {
          primaryColor:   document.getElementById('theme-primary').value,
          secondaryColor: document.getElementById('theme-secondary').value,
          accentColor:    document.getElementById('theme-accent').value,
          showLogos:      document.getElementById('show-logos').checked,
          showRecords:    document.getElementById('show-records').checked,
          animationsEnabled: document.getElementById('animations').checked,
        });
      } catch (_) {}
    }, 300);
  }

  // ── OBS ──────────────────────────────────────────────────────────────────

  async function obsConnect() {
    // Update env-level config by passing through query (dev convenience)
    try {
      await post('/obs/connect');
      toast('OBS connected', 'success');
    } catch (err) { toast(err.message, 'error'); }
  }

  async function obsDisconnect() {
    try { await post('/obs/disconnect'); toast('OBS disconnected', 'info'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function refreshScenes() {
    try {
      const { scenes, currentScene } = await get('/obs/scenes');
      renderScenes(scenes, currentScene);
    } catch (err) { toast(err.message, 'error'); }
  }

  async function switchScene(sceneName) {
    try { await post('/obs/scenes/set', { sceneName }); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function startStream() {
    if (!confirm('Start streaming?')) return;
    try { await post('/obs/stream/start'); toast('Stream started', 'success'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function stopStream() {
    if (!confirm('Stop streaming?')) return;
    try { await post('/obs/stream/stop'); toast('Stream stopped', 'info'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function startRecord() {
    try { await post('/obs/record/start'); toast('Recording started', 'success'); }
    catch (err) { toast(err.message, 'error'); }
  }

  async function stopRecord() {
    try { await post('/obs/record/stop'); toast('Recording stopped', 'info'); }
    catch (err) { toast(err.message, 'error'); }
  }

  // ── Tabs ─────────────────────────────────────────────────────────────────

  function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId)?.classList.add('active');
    btn?.classList.add('active');
  }

  // ── Toast ────────────────────────────────────────────────────────────────

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  // ── Clipboard ────────────────────────────────────────────────────────────

  function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard', 'success'));
  }

  // ── Init ─────────────────────────────────────────────────────────────────

  function init() {
    initWS();
    renderOverlayUrls();
    // Fetch initial state
    fetch(`${BASE}/api/state`).then(r => r.json()).then(s => { state = s; syncUI(s); });
  }

  init();

  // Public API
  return {
    loadTournament, setEvent, fetchSets, fetchStandings,
    loadSet, incrementScore, decrementScore, resetScores, resetMatch,
    setStatus, setBestOf, setRound, updateTeam,
    showLowerThird, hideLowerThird, sendNotification, sendCustomNotification,
    updateTheme, obsConnect, obsDisconnect, refreshScenes,
    startStream, stopStream, startRecord, stopRecord,
    switchTab, copyToClipboard,
  };
})();
