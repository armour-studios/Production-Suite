const axios = require('axios');

const GQL_ENDPOINT = 'https://api.start.gg/gql/alpha';

function client() {
  return axios.create({
    baseURL: GQL_ENDPOINT,
    headers: {
      Authorization: `Bearer ${process.env.STARTGG_API_KEY}`,
      'Content-Type': 'application/json',
    },
  });
}

async function query(gql, variables = {}) {
  const { data } = await client().post('', { query: gql, variables });
  if (data.errors) throw new Error(data.errors[0].message);
  return data.data;
}

// ─── Queries ────────────────────────────────────────────────────────────────

const TOURNAMENT_QUERY = `
  query TournamentBySlug($slug: String!) {
    tournament(slug: $slug) {
      id
      name
      slug
      startAt
      endAt
      venueAddress
      city
      countryCode
      images { url type }
      events {
        id
        name
        type
        numEntrants
        startAt
        state
      }
    }
  }
`;

const EVENT_STANDINGS_QUERY = `
  query EventStandings($eventId: ID!, $page: Int!, $perPage: Int!) {
    event(id: $eventId) {
      id
      name
      standings(query: { page: $page, perPage: $perPage }) {
        nodes {
          placement
          entrant {
            id
            name
            team {
              id
              name
              images { url type }
            }
            participants {
              id
              prefix
              gamerTag
              user {
                id
                images { url type }
              }
            }
          }
        }
      }
    }
  }
`;

const EVENT_SETS_QUERY = `
  query EventSets($eventId: ID!, $page: Int!, $perPage: Int!, $state: [ActivityState]) {
    event(id: $eventId) {
      id
      sets(
        page: $page
        perPage: $perPage
        filters: { state: $state }
        sortType: RECENT
      ) {
        nodes {
          id
          fullRoundText
          identifier
          state
          startedAt
          completedAt
          winnerId
          totalGames
          slots {
            id
            standing {
              placement
              stats { score { value } }
            }
            entrant {
              id
              name
              team {
                id
                name
                images { url type }
              }
              participants {
                gamerTag
                prefix
              }
            }
          }
        }
      }
    }
  }
`;

const SET_DETAIL_QUERY = `
  query SetDetail($setId: ID!) {
    set(id: $setId) {
      id
      fullRoundText
      state
      totalGames
      winnerId
      games {
        id
        gameNum
        winnerId
        orderNum
        selections {
          entrant { id name }
          selectionValue
        }
      }
      slots {
        id
        standing {
          placement
          stats { score { value } }
        }
        entrant {
          id
          name
          team {
            id
            name
            images { url type }
          }
          participants {
            gamerTag
            prefix
            user { images { url type } }
          }
        }
      }
    }
  }
`;

const ENTRANT_QUERY = `
  query EventEntrants($eventId: ID!, $page: Int!, $perPage: Int!) {
    event(id: $eventId) {
      entrants(query: { page: $page, perPage: $perPage }) {
        nodes {
          id
          name
          initialSeedNum
          team {
            id
            name
            images { url type }
          }
          participants {
            gamerTag
            prefix
            user { images { url type } }
          }
        }
      }
    }
  }
`;

// ─── API Functions ───────────────────────────────────────────────────────────

async function getTournament(slug) {
  const data = await query(TOURNAMENT_QUERY, { slug });
  return data.tournament;
}

async function getEventStandings(eventId, page = 1, perPage = 32) {
  const data = await query(EVENT_STANDINGS_QUERY, { eventId, page, perPage });
  return data.event.standings.nodes;
}

async function getEventSets(eventId, { page = 1, perPage = 20, state = null } = {}) {
  const variables = { eventId, page, perPage };
  if (state) variables.state = state;
  const data = await query(EVENT_SETS_QUERY, variables);
  return data.event.sets.nodes;
}

async function getSetDetail(setId) {
  const data = await query(SET_DETAIL_QUERY, { setId });
  return data.set;
}

async function getEventEntrants(eventId, page = 1, perPage = 64) {
  const data = await query(ENTRANT_QUERY, { eventId, page, perPage });
  return data.event.entrants.nodes;
}

// Convert a start.gg set into the suite's match format
function parseSetToMatch(set) {
  const [slot1, slot2] = set.slots;
  const parseTeam = (slot, fallbackColor) => ({
    id: slot.entrant?.id ?? null,
    name: slot.entrant?.name ?? 'TBD',
    logo: slot.entrant?.team?.images?.[0]?.url ?? '',
    score: slot.standing?.stats?.score?.value ?? 0,
    seed: null,
    players: (slot.entrant?.participants ?? []).map(p => ({
      tag: p.gamerTag,
      prefix: p.prefix,
      avatar: p.user?.images?.[0]?.url ?? '',
    })),
    color: fallbackColor,
  });

  return {
    startggSetId: set.id,
    round: set.fullRoundText,
    bestOf: set.totalGames ?? 5,
    status: stateToStatus(set.state),
    team1: parseTeam(slot1, '#ff4500'),
    team2: parseTeam(slot2, '#1e90ff'),
    gameHistory: [],
  };
}

function stateToStatus(state) {
  const map = { 1: 'pending', 2: 'in_progress', 3: 'completed', 7: 'bye' };
  return map[state] ?? 'pending';
}

module.exports = {
  getTournament,
  getEventStandings,
  getEventSets,
  getSetDetail,
  getEventEntrants,
  parseSetToMatch,
};
