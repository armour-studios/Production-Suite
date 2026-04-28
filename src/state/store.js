const EventEmitter = require('events');

const defaultState = {
  tournament: {
    id: null,
    name: '',
    slug: '',
    startAt: null,
    venue: '',
    city: '',
    events: [],
    activeEventId: null,
  },
  currentMatch: {
    id: null,
    round: '',
    bestOf: 5,
    team1: {
      id: null,
      name: 'Team 1',
      logo: '',
      score: 0,
      wins: 0,
      losses: 0,
      seed: null,
      color: '#ff4500',
      players: [],
    },
    team2: {
      id: null,
      name: 'Team 2',
      logo: '',
      score: 0,
      wins: 0,
      losses: 0,
      seed: null,
      color: '#1e90ff',
      players: [],
    },
    gameHistory: [],
    startggSetId: null,
    status: 'pending',
  },
  standings: [],
  bracket: [],
  teams: {},
  players: {},
  overlaySettings: {
    theme: 'default',
    primaryColor: '#ff4500',
    secondaryColor: '#1e90ff',
    accentColor: '#ffffff',
    showLogos: true,
    showRecords: true,
    animationsEnabled: true,
  },
  lowerThird: {
    visible: false,
    line1: '',
    line2: '',
    type: 'player',
    logoUrl: '',
  },
  notification: {
    visible: false,
    message: '',
    type: 'goal',
    team: null,
  },
  obs: {
    connected: false,
    currentScene: '',
    scenes: [],
  },
};

class StateStore extends EventEmitter {
  constructor() {
    super();
    this.state = JSON.parse(JSON.stringify(defaultState));
  }

  getState() {
    return this.state;
  }

  patch(path, value) {
    const keys = path.split('.');
    let obj = this.state;
    for (let i = 0; i < keys.length - 1; i++) {
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    this.emit('change', this.state);
  }

  patchDeep(updates) {
    this._mergeDeep(this.state, updates);
    this.emit('change', this.state);
  }

  _mergeDeep(target, source) {
    for (const key of Object.keys(source)) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        if (!target[key] || typeof target[key] !== 'object') target[key] = {};
        this._mergeDeep(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
  }

  resetMatch() {
    this.state.currentMatch = JSON.parse(JSON.stringify(defaultState.currentMatch));
    this.emit('change', this.state);
  }

  resetScores() {
    this.state.currentMatch.team1.score = 0;
    this.state.currentMatch.team2.score = 0;
    this.state.currentMatch.gameHistory = [];
    this.emit('change', this.state);
  }

  incrementScore(teamNumber) {
    const team = teamNumber === 1 ? 'team1' : 'team2';
    this.state.currentMatch[team].score += 1;
    this.state.currentMatch.gameHistory.push({
      winner: team,
      timestamp: Date.now(),
    });
    this.emit('change', this.state);
    return this.state.currentMatch[team].score;
  }

  decrementScore(teamNumber) {
    const team = teamNumber === 1 ? 'team1' : 'team2';
    if (this.state.currentMatch[team].score > 0) {
      this.state.currentMatch[team].score -= 1;
      this.state.currentMatch.gameHistory.pop();
    }
    this.emit('change', this.state);
    return this.state.currentMatch[team].score;
  }

  showNotification(message, type = 'goal', team = null, duration = 4000) {
    this.state.notification = { visible: true, message, type, team };
    this.emit('change', this.state);
    setTimeout(() => {
      this.state.notification = { visible: false, message: '', type: 'goal', team: null };
      this.emit('change', this.state);
    }, duration);
  }

  showLowerThird(line1, line2 = '', type = 'player', logoUrl = '') {
    this.state.lowerThird = { visible: true, line1, line2, type, logoUrl };
    this.emit('change', this.state);
  }

  hideLowerThird() {
    this.state.lowerThird.visible = false;
    this.emit('change', this.state);
  }
}

module.exports = new StateStore();
