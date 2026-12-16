/* Chor Raja Sipahi: game rules. Pure functions, no network or screen code. */
(function (root) {
  "use strict";

  const ROLES = ["raja", "mantri", "sipahi", "chor"];
  const POINTS = { raja: 1000, mantri: 800, sipahi: 500, chor: 0 };
  const ROLE_INFO = {
    raja:   { hi: "राजा",   en: "Raja",   tag: "The King",     color: "#f2b631" },
    mantri: { hi: "मंत्री",  en: "Mantri", tag: "The Minister", color: "#35b9a6" },
    sipahi: { hi: "सिपाही", en: "Sipahi", tag: "The Soldier",  color: "#5b8def" },
    chor:   { hi: "चोर",    en: "Chor",   tag: "The Thief",    color: "#b45cf0" }
  };
  const SEATS = 4;
  const ROUND_CHOICES = [5, 10, 15];
  const PLAYING = ["peek", "raja", "sipahi", "guess"];
  const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const AVATARS = ["🦁", "🐯", "🦚", "🐘", "🐒", "🦊", "🐼", "🦉", "🐸", "🐻", "🐵", "🦄"];
  const cleanAvatar = a => AVATARS.includes(a) ? a : null;

  function rand(n) {
    const a = new Uint32Array(1);
    // rejection sampling so every value is equally likely
    const limit = Math.floor(0x100000000 / n) * n;
    do { (root.crypto || globalThis.crypto).getRandomValues(a); } while (a[0] >= limit);
    return a[0] % n;
  }
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function randomId(len) {
    const chars = "abcdefghijkmnpqrstuvwxyz23456789";
    let s = ""; for (let i = 0; i < len; i++) s += chars[rand(chars.length)];
    return s;
  }
  function makeCode() {
    let s = ""; for (let i = 0; i < 4; i++) s += CODE_LETTERS[rand(CODE_LETTERS.length)];
    return s;
  }
  function cleanCode(s) {
    return String(s || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
  }
  function cleanName(s) {
    return String(s || "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
  }
  function sameName(a, b) { return cleanName(a).toLowerCase() === cleanName(b).toLowerCase(); }

  function newState(code, host) {
    return {
      v: 1, code, hostId: host.id,
      phase: "lobby", rounds: 5, round: 0,
      seats: [{ id: host.id, name: host.name, avatar: cleanAvatar(host.avatar) }],
      totals: [0, 0, 0, 0], history: [],
      dealId: null, opened: [false, false, false, false],
      rajaSeat: null, sipahiSeat: null, guess: null, notice: null
    };
  }

  function seatOf(state, id) {
    if (!state) return -1;
    return state.seats.findIndex(s => s.id === id);
  }

  function startRound(state) {
    const deal = { dealId: randomId(8), roles: shuffle(ROLES) };
    state.dealId = deal.dealId;
    state.opened = [false, false, false, false];
    state.rajaSeat = null; state.sipahiSeat = null; state.guess = null;
    state.phase = "peek";
    return deal;
  }

  function scoreRound(roles, target) {
    const caught = roles[target] === "chor";
    const pts = roles.map(r => {
      if (caught) return POINTS[r];
      if (r === "sipahi") return POINTS.chor;     // wrong guess: Sipahi and Chor swap
      if (r === "chor") return POINTS.sipahi;
      return POINTS[r];
    });
    return { caught, pts };
  }

  /*
   * The host runs every action through here.
   * Returns { ok, state, deal, newDeal, reason }. The caller broadcasts state
   * and, when newDeal is true, hands each player their own chit.
   */
  function apply(state, deal, act, fromId) {
    const s = JSON.parse(JSON.stringify(state));
    const seat = seatOf(s, fromId);
    const isHost = fromId === s.hostId;
    let newDeal = false;
    const fail = reason => ({ ok: false, state, deal, newDeal: false, reason });
    s.notice = null; s.kicked = null;

    switch (act.a) {
      case "join": {
        const name = cleanName(act.name);
        if (!name) return fail("noname");
        const avatar = cleanAvatar(act.avatar);
        if (seat >= 0) {
          if (s.seats[seat].name === name && (s.seats[seat].avatar || null) === avatar) return fail("same");
          if (s.seats.some((p, i) => i !== seat && sameName(p.name, name))) return fail("nametaken");
          s.seats[seat].name = name; s.seats[seat].avatar = avatar; break;
        }
        const byName = s.seats.findIndex(p => sameName(p.name, name));
        if (byName >= 0) {
          if (act.online && act.online.includes(s.seats[byName].id)) return fail("nametaken");
          s.seats[byName].id = fromId;               // came back on a new device or tab
          s.seats[byName].avatar = avatar || s.seats[byName].avatar || null;
          break;
        }
        if (s.phase !== "lobby") return fail("started");
        if (s.seats.length >= SEATS) return fail("full");
        s.seats.push({ id: fromId, name, avatar });
        break;
      }
      case "leave": {
        if (seat < 0) return fail("notseated");
        if (s.phase !== "lobby") return fail("started");
        s.seats.splice(seat, 1);
        if (fromId === s.hostId) {
          const next = (act.online || []).find(id => s.seats.some(p => p.id === id));
          if (!next) return fail("nohost");
          s.hostId = next;
        }
        break;
      }
      case "kick": {
        const k = act.seat;
        if (!isHost || s.phase !== "lobby" || !(k >= 0 && k < s.seats.length) || s.seats[k].id === s.hostId) return fail("bad");
        s.kicked = s.seats[k].id;
        s.seats.splice(k, 1);
        break;
      }
      case "rounds": {
        if (!isHost || s.phase !== "lobby" || !ROUND_CHOICES.includes(act.n)) return fail("bad");
        s.rounds = act.n; break;
      }
      case "start": {
        if (!isHost || s.phase !== "lobby") return fail("bad");
        if (s.seats.length !== SEATS) return fail("need4");
        s.round = 1; s.totals = [0, 0, 0, 0]; s.history = [];
        deal = startRound(s); newDeal = true; break;
      }
      case "open": {
        if (seat < 0 || s.phase !== "peek" || act.dealId !== s.dealId) return fail("bad");
        s.opened[seat] = true;
        if (s.opened.every(Boolean)) s.phase = "raja";
        break;
      }
      case "announce": {
        if (seat < 0 || !deal || deal.dealId !== s.dealId) return fail("bad");
        if (s.phase === "raja" && deal.roles[seat] === "raja") { s.rajaSeat = seat; s.phase = "sipahi"; break; }
        if (s.phase === "sipahi" && deal.roles[seat] === "sipahi") { s.sipahiSeat = seat; s.phase = "guess"; break; }
        return fail("bad");
      }
      case "guess": {
        const t = act.target;
        if (s.phase !== "guess" || seat !== s.sipahiSeat || !deal || deal.dealId !== s.dealId) return fail("bad");
        if (!(t >= 0 && t < SEATS) || t === s.rajaSeat || t === s.sipahiSeat) return fail("bad");
        const { caught, pts } = scoreRound(deal.roles, t);
        s.guess = t;
        s.history.push({ round: s.round, roles: deal.roles.slice(), pts, caught, guess: t, sipahi: s.sipahiSeat });
        s.totals = s.totals.map((x, i) => x + pts[i]);
        s.phase = "result";
        break;
      }
      case "next": {
        if (!isHost || s.phase !== "result") return fail("bad");
        if (s.round >= s.rounds) { s.phase = "final"; break; }
        s.round += 1; deal = startRound(s); newDeal = true; break;
      }
      case "end": {
        if (!isHost || !(PLAYING.includes(s.phase) || s.phase === "result")) return fail("bad");
        s.phase = "final"; s.dealId = null; break;
      }
      case "again": {
        if (!isHost || s.phase !== "final") return fail("bad");
        s.round = 1; s.totals = [0, 0, 0, 0]; s.history = [];
        deal = startRound(s); newDeal = true; break;
      }
      case "lobby": {
        if (!isHost || s.phase !== "final") return fail("bad");
        s.phase = "lobby"; s.round = 0; s.dealId = null; break;
      }
      default: return fail("unknown");
    }
    s.v = state.v + 1;
    return { ok: true, state: s, deal, newDeal };
  }

  /* Used when a new host takes over in the middle of a round it did not deal. */
  function redeal(state, notice) {
    const s = JSON.parse(JSON.stringify(state));
    const deal = startRound(s);
    s.notice = notice || "redeal";
    return { state: s, deal };
  }

  function ranking(state) {
    return state.seats.map((p, i) => ({ seat: i, name: p.name, total: state.totals[i] || 0 }))
      .sort((a, b) => b.total - a.total);
  }

  const api = { AVATARS, cleanAvatar, ROLES, POINTS, ROLE_INFO, SEATS, ROUND_CHOICES, PLAYING, newState, apply, redeal, seatOf,
    scoreRound, shuffle, randomId, makeCode, cleanCode, cleanName, sameName, ranking };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CRS = api;
})(typeof window !== "undefined" ? window : globalThis);
