const axios = require('axios');

// Psyonix Stats API — requires registration at https://www.rocketleague.com/en/developer/stats-api
// Ballchasing.com is also supported as a richer alternative (replay uploads & stats)

const RL_BASE = process.env.RL_API_BASE_URL || 'https://api.rocketleague.com/v1';
const BC_BASE = 'https://ballchasing.com/api';

function rlClient() {
  return axios.create({
    baseURL: RL_BASE,
    headers: {
      Authorization: `Bearer ${process.env.RL_API_KEY}`,
      'Content-Type': 'application/json',
    },
  });
}

function bcClient() {
  return axios.create({
    baseURL: BC_BASE,
    headers: {
      Authorization: process.env.BALLCHASING_TOKEN,
    },
  });
}

// ─── Psyonix Stats API ───────────────────────────────────────────────────────

async function getPlayerStats(platformId, platform = 'steam') {
  try {
    const { data } = await rlClient().get('/stats/players', {
      params: { platformId, platform },
    });
    return data;
  } catch (err) {
    throw new Error(`RL API: ${err.response?.data?.message || err.message}`);
  }
}

async function getPlayerRank(platformId, platform = 'steam', playlist = 'ranked-doubles') {
  try {
    const { data } = await rlClient().get('/stats/players/rank', {
      params: { platformId, platform, playlist },
    });
    return data;
  } catch (err) {
    throw new Error(`RL API rank: ${err.response?.data?.message || err.message}`);
  }
}

// ─── Ballchasing.com API ─────────────────────────────────────────────────────

async function searchReplays({ title, playerId, uploader, season, playlist, page = 1 } = {}) {
  const params = { count: 20, page: page - 1 };
  if (title) params['title'] = title;
  if (playerId) params['player-id'] = playerId;
  if (uploader) params['uploader'] = uploader;
  if (season) params['season'] = season;
  if (playlist) params['playlist'] = playlist;

  try {
    const { data } = await bcClient().get('/replays', { params });
    return data;
  } catch (err) {
    throw new Error(`Ballchasing: ${err.response?.data?.error || err.message}`);
  }
}

async function getReplayStats(replayId) {
  try {
    const { data } = await bcClient().get(`/replays/${replayId}`);
    return data;
  } catch (err) {
    throw new Error(`Ballchasing replay: ${err.response?.data?.error || err.message}`);
  }
}

async function getGroupStats(groupId) {
  try {
    const { data } = await bcClient().get(`/groups/${groupId}`);
    return data;
  } catch (err) {
    throw new Error(`Ballchasing group: ${err.response?.data?.error || err.message}`);
  }
}

// ─── Normalised player stat format ──────────────────────────────────────────

function normalizeBallchasingPlayer(bcPlayer) {
  const stats = bcPlayer.stats;
  return {
    name: bcPlayer.name,
    platform: bcPlayer.id?.platform,
    platformId: bcPlayer.id?.id,
    teamColor: bcPlayer.team,
    stats: {
      score: stats?.core?.score ?? 0,
      goals: stats?.core?.goals ?? 0,
      assists: stats?.core?.assists ?? 0,
      saves: stats?.core?.saves ?? 0,
      shots: stats?.core?.shots ?? 0,
      demos: stats?.demo?.inflicted ?? 0,
      mvp: stats?.core?.mvp ?? false,
      shootingPct: stats?.core?.shooting_percentage ?? 0,
      boostAvgAmount: stats?.boost?.avg_amount ?? 0,
    },
  };
}

function normalizeReplaySummary(replay) {
  const orange = replay.orange?.players?.map(normalizeBallchasingPlayer) ?? [];
  const blue = replay.blue?.players?.map(normalizeBallchasingPlayer) ?? [];

  return {
    id: replay.id,
    title: replay.title,
    duration: replay.duration,
    date: replay.date,
    overtime: replay.overtime,
    winner: replay.orange?.stats?.core?.goals > replay.blue?.stats?.core?.goals ? 'orange' : 'blue',
    score: {
      orange: replay.orange?.stats?.core?.goals ?? 0,
      blue: replay.blue?.stats?.core?.goals ?? 0,
    },
    teams: {
      orange: {
        name: replay.orange?.name || 'Orange',
        goals: replay.orange?.stats?.core?.goals ?? 0,
        players: orange,
      },
      blue: {
        name: replay.blue?.name || 'Blue',
        goals: replay.blue?.stats?.core?.goals ?? 0,
        players: blue,
      },
    },
  };
}

module.exports = {
  getPlayerStats,
  getPlayerRank,
  searchReplays,
  getReplayStats,
  getGroupStats,
  normalizeBallchasingPlayer,
  normalizeReplaySummary,
};
