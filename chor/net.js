/* Chor Raja Sipahi: room sync over a realtime channel.
 * One player's phone (the host) runs the rules. Everyone else sends actions to it.
 * Each chit is encrypted for its owner, so other phones never receive it. */
(function (root) {
  "use strict";
  const L = root.CRS;
  const subtle = (root.crypto || globalThis.crypto).subtle;
  const HOST_GRACE_MS = 9000;     // how long the host may vanish before someone else takes over
  const SYNC_WAIT_MS = 900;
  const AUTO_NEXT_MS = 8000;      // pause on the result before the next round deals itself
  const CHAT_KEEP = 60;

  const b64 = buf => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
  const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  const ECDH = { name: "ECDH", namedCurve: "P-256" };

  async function sharedKey(priv, pubJwk) {
    const pub = await subtle.importKey("jwk", pubJwk, ECDH, false, []);
    return subtle.deriveKey({ name: "ECDH", public: pub }, priv, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  function store(key, val) {
    try { if (val === undefined) return JSON.parse(root.localStorage.getItem(key) || "null"); root.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { return null; }
  }

  class Room {
    constructor(opts) {
      this.client = opts.client;
      this.code = opts.code;
      this.name = L.cleanName(opts.name);
      this.avatar = L.cleanAvatar(opts.avatar);
      this.chat = (store("crs:chat:" + opts.code) || []).slice(-CHAT_KEEP);
      this.cb = opts;                     // onState, onRole, onReact, onStatus, onReject, onNotice
      const saved = store("crs:me:" + this.code) || {};
      this.id = saved.id || L.randomId(12);
      this.since = saved.since || Date.now();
      store("crs:me:" + this.code, { id: this.id, since: this.since });
      this.state = null; this.deal = null; this.role = null;
      this.pubs = {}; this.online = new Map(); this.hostGoneAt = null;
      this.syncing = false; this.copies = []; this.pending = []; this.lastHello = 0; this.closed = false; this.created = !!opts.create;
      if (opts.create) {
        this.state = L.newState(this.code, { id: this.id, name: this.name, avatar: this.avatar });
      } else {
        const keep = store("crs:state:" + this.code);
        if (keep && keep.state && L.seatOf(keep.state, this.id) >= 0) {
          this.state = keep.state;
          if (keep.deal && keep.state.hostId === this.id) this.deal = keep.deal;
        }
      }
    }

    get isHost() { return !!this.state && this.state.hostId === this.id; }
    get seat() { return L.seatOf(this.state, this.id); }

    async connect() {
      this.keys = await subtle.generateKey(ECDH, false, ["deriveKey"]);
      this.pub = await subtle.exportKey("jwk", this.keys.publicKey);
      this.pubs[this.id] = this.pub;
      const ch = this.client.channel("crs-room-" + this.code, {
        config: { broadcast: { self: false, ack: false }, presence: { key: this.id } }
      });
      this.ch = ch;
      ch.on("broadcast", { event: "m" }, ({ payload }) => { this._msg(payload).catch(err => console.warn(err)); });
      ch.on("presence", { event: "sync" }, () => this._presence());
      this._status("connecting");
      ch.subscribe(async status => {
        if (this.closed) return;
        if (status === "SUBSCRIBED") {
          await ch.track({ id: this.id, name: this.name, since: this.since });
          this._status("online");
          this._hello(true);
          if (this.created) this.created = false; else this._resync();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          this._status("error");
        } else if (status === "CLOSED") {
          this._status("offline");
        }
      });
      this.timer = setInterval(() => this._tick(), 2000);
      this._ownRole();
      if (this.state) this._emit();
    }

    close(leave) {
      if (leave && this.state && this.state.phase === "lobby") this.act({ a: "leave" });
      this.closed = true;
      clearInterval(this.timer); clearTimeout(this.autoT);
      try { this.client.removeChannel(this.ch); } catch (e) { /* already gone */ }
      if (leave) { try { root.localStorage.removeItem("crs:state:" + this.code); root.localStorage.removeItem("crs:chat:" + this.code); } catch (e) { /* */ } }
    }

    /* ---------- sending ---------- */
    _send(payload) {
      if (!this.ch) return;
      payload.from = this.id;
      this.ch.send({ type: "broadcast", event: "m", payload });
    }
    _hello(force) {
      const now = Date.now();
      if (!force && now - this.lastHello < 3000) return;
      this.lastHello = now;
      this._send({ t: "hello", name: this.name, avatar: this.avatar, since: this.since, pub: this.pub });
    }
    act(action) {
      if (this.isHost) this._apply(action, this.id);
      else this._send({ t: "act", act: action });
    }
    say(text) {
      text = String(text || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 160);
      if (!text || this.seat < 0) return false;
      const msg = { id: L.randomId(10), sid: this.id, text, at: Date.now() };
      this._send({ t: "chat", msg });
      this._addChat(msg);
      return true;
    }
    _addChat(msg) {
      if (!msg || typeof msg.text !== "string" || typeof msg.id !== "string" || this.chat.some(m => m.id === msg.id)) return false;
      const seat = L.seatOf(this.state, msg.sid);
      const clean = { id: msg.id.slice(0, 16), sid: String(msg.sid || ""), text: msg.text.slice(0, 160), at: Number(msg.at) || Date.now(),
        name: seat >= 0 ? this.state.seats[seat].name : (msg.name ? L.cleanName(msg.name) : "?"), seat };
      this.chat.push(clean);
      this.chat.sort((a, b) => a.at - b.at);
      if (this.chat.length > CHAT_KEEP) this.chat = this.chat.slice(-CHAT_KEEP);
      store("crs:chat:" + this.code, this.chat);
      return clean;
    }
    react(emoji) {
      this._send({ t: "react", emoji });
      if (this.cb.onReact) this.cb.onReact({ emoji, name: this.name, mine: true });
    }

    /* ---------- host side ---------- */
    _apply(action, fromId) {
      if (action.a === "join" || action.a === "leave") action.online = [...this.online.keys()];
      const r = L.apply(this.state, this.deal, action, fromId);
      if (!r.ok) {
        if (["nametaken", "started", "full"].includes(r.reason)) this._send({ t: "reject", to: fromId, reason: r.reason });
        if (fromId === this.id && this.cb.onNotice) this.cb.onNotice(r.reason);
        return false;
      }
      this.state = r.state; this.deal = r.deal;
      this._publish();
      if (r.newDeal) this._dealAll();
      return true;
    }
    _publish() {
      this._save();
      this._send({ t: "state", state: this.state });
      this._emit();
      this._autoNext();
    }
    /* After a result the host deals the next round by itself. */
    _autoNext() {
      const st = this.state;
      if (!this.isHost || !st || st.phase !== "result") { clearTimeout(this.autoT); this.autoKey = null; return; }
      const key = st.code + ":" + st.round + ":" + st.history.length;
      if (this.autoKey === key) return;
      clearTimeout(this.autoT);
      this.autoKey = key;
      this.autoT = setTimeout(() => {
        const s2 = this.state;
        if (this.closed || !this.isHost || s2.phase !== "result" || s2.code + ":" + s2.round + ":" + s2.history.length !== key) return;
        this._apply({ a: "next" }, this.id);
      }, AUTO_NEXT_MS);
    }
    _dealAll() { this.state.seats.forEach(p => this._dealTo(p.id)); }
    async _dealTo(id) {
      if (!this.isHost || !this.deal || this.deal.dealId !== this.state.dealId) return;
      const seat = L.seatOf(this.state, id);
      if (seat < 0) return;
      if (id === this.id) { this._setRole({ dealId: this.deal.dealId, role: this.deal.roles[seat] }); return; }
      const pub = this.pubs[id];
      if (!pub) return;                       // they will say hello and ask again
      const key = await sharedKey(this.keys.privateKey, pub);
      const iv = (root.crypto || globalThis.crypto).getRandomValues(new Uint8Array(12));
      const body = new TextEncoder().encode(JSON.stringify({ dealId: this.deal.dealId, role: this.deal.roles[seat], to: id }));
      const ct = await subtle.encrypt({ name: "AES-GCM", iv }, key, body);
      this._send({ t: "role", to: id, hostPub: this.pub, iv: b64(iv), ct: b64(ct) });
    }

    /* ---------- receiving ---------- */
    async _msg(m) {
      if (!m || typeof m !== "object" || this.closed) return;
      const from = m.from;
      switch (m.t) {
        case "hello":
          if (m.pub) this.pubs[from] = m.pub;
          if (this.syncing) { this.pending.push(m); break; }
          if (this.isHost) {
            const seat = L.seatOf(this.state, from);
            if (seat < 0 || this.state.seats[seat].name !== L.cleanName(m.name) || (this.state.seats[seat].avatar || null) !== L.cleanAvatar(m.avatar)) {
              if (!this._apply({ a: "join", name: m.name, avatar: m.avatar }, from)) this._send({ t: "state", state: this.state });
            } else this._send({ t: "state", state: this.state });
            this._dealTo(from);
            if (L.seatOf(this.state, from) >= 0 && this.chat.length) this._send({ t: "chatlog", to: from, items: this.chat.slice(-30) });
          }
          break;
        case "state":
          if (this.syncing) this.copies.push(m.state);
          this._adopt(m.state);
          break;
        case "role": {
          if (m.to !== this.id) return;
          try {
            const key = await sharedKey(this.keys.privateKey, m.hostPub);
            const plain = await subtle.decrypt({ name: "AES-GCM", iv: unb64(m.iv) }, key, unb64(m.ct));
            const r = JSON.parse(new TextDecoder().decode(plain));
            if (r.to === this.id) this._setRole(r);
          } catch (e) { /* sealed for an older key of ours; the host sends it again after our hello */ }
          break;
        }
        case "act":
          if (this.syncing) { this.pending.push(m); break; }
          if (this.isHost && m.act && typeof m.act.a === "string") this._apply(m.act, from);
          break;
        case "react":
          if (this.cb.onReact && typeof m.emoji === "string" && m.emoji.length <= 8) {
            const seat = L.seatOf(this.state, from);
            this.cb.onReact({ emoji: m.emoji, name: seat >= 0 ? this.state.seats[seat].name : "", seat });
          }
          break;
        case "chat": {
          if (!m.msg || m.msg.sid !== from || L.seatOf(this.state, from) < 0) break;
          const added = this._addChat(m.msg);
          if (added && this.cb.onChat) this.cb.onChat(added, false);
          break;
        }
        case "chatlog": {
          if (m.to !== this.id || !Array.isArray(m.items)) break;
          let any = false;
          m.items.slice(-30).forEach(x => { if (this._addChat(x)) any = true; });
          if (any && this.cb.onChat) this.cb.onChat(null, true);
          break;
        }
        case "need":
          if (this.state) this._send({ t: "state", state: this.state });
          this._hello(true);
          break;
        case "reject":
          if (m.to === this.id && this.seat < 0 && this.cb.onReject) this.cb.onReject(m.reason);
          break;
      }
    }

    _adopt(st) {
      if (!st || typeof st.v !== "number" || !Array.isArray(st.seats)) return;
      if (st.code !== this.code) return;
      if (L.seatOf(st, this.id) < 0 && st.kicked !== this.id) this._hello();   // the host has not seated us yet
      if (this.state && st.v <= this.state.v) return;
      const wasHostDeal = this.deal;
      this.state = st;
      if (wasHostDeal && st.hostId === this.id && wasHostDeal.dealId === st.dealId) this.deal = wasHostDeal;
      else if (st.hostId !== this.id) this.deal = null;
      this._ownRole();
      this._save();
      this._autoNext();
      if (st.kicked === this.id) { this.closed = true; clearInterval(this.timer); if (this.cb.onReject) this.cb.onReject("kicked"); return; }
      if (this.seat < 0) { this._hello(); return; }   // not seated yet: the host answers our hello
      if (st.dealId && (!this.role || this.role.dealId !== st.dealId) && L.PLAYING.includes(st.phase)) this._hello();
      this._emit();
    }

    /* The host deals its own chit locally, also after its page reloads. */
    _ownRole() {
      if (this.isHost && this.deal && this.state && this.deal.dealId === this.state.dealId && this.seat >= 0 &&
          (!this.role || this.role.dealId !== this.deal.dealId)) {
        this.role = { dealId: this.deal.dealId, role: this.deal.roles[this.seat] };
      }
    }

    _setRole(r) {
      if (!this.state || r.dealId !== this.state.dealId) { this.role = r; return; }
      this.role = r;
      if (this.cb.onRole) this.cb.onRole(r);
      this._emit();
    }

    _presence() {
      const ps = this.ch.presenceState();
      this.online = new Map();
      Object.keys(ps).forEach(k => {
        const meta = ps[k] && ps[k][0];
        if (meta && meta.id) this.online.set(meta.id, meta);
      });
      this.online.set(this.id, { id: this.id, name: this.name, since: this.since });
      this._emit();
    }

    /* Ask everyone for their copy of the game, keep the newest. */
    _resync() {
      if (this.syncing) return Promise.resolve();
      this.syncing = true; this.copies = [];
      this._send({ t: "need" });
      return new Promise(res => setTimeout(() => {
        this.syncing = false;
        if (this.isHost && this.seat >= 0) this._send({ t: "state", state: this.state });
        const queued = this.pending; this.pending = [];
        queued.forEach(m => this._msg(m));
        res();
      }, SYNC_WAIT_MS));
    }

    async _tick() {
      if (this.closed || this.syncing || this.status !== "online" || !this.state || this.seat < 0) return;
      const st = this.state;
      const hostOnline = this.online.has(st.hostId);
      if (this.isHost) {
        this._send({ t: "state", state: st });      // heartbeat, so late or reconnected phones catch up
        this._autoNext();
        return;
      }
      if (hostOnline) { this.hostGoneAt = null; return; }
      if (!this.hostGoneAt) { this.hostGoneAt = Date.now(); return; }
      if (Date.now() - this.hostGoneAt < HOST_GRACE_MS) return;
      // host has been away a while: the seated player who joined earliest takes over
      const candidates = st.seats.map(p => this.online.get(p.id)).filter(Boolean)
        .sort((a, b) => (a.since - b.since) || (a.id < b.id ? -1 : 1));
      if (!candidates.length || candidates[0].id !== this.id) return;
      await this._resync();
      if (this.closed || this.online.has(this.state.hostId) || this.state.hostId === this.id) return;
      const s = JSON.parse(JSON.stringify(this.state));
      s.hostId = this.id; s.v += 1; s.notice = null;
      this.hostGoneAt = null;
      if (L.PLAYING.includes(s.phase)) {
        const r = L.redeal(s, "hostchange");
        this.state = r.state; this.deal = r.deal;
        this.state.v = s.v;
        this._publish(); this._dealAll();
      } else {
        this.state = s; this.deal = null;
        this.state.notice = "hostchange";
        this._publish();
      }
    }

    _save() {
      if (!this.state) return;
      store("crs:state:" + this.code, { state: this.state, deal: this.isHost ? this.deal : null, at: Date.now() });
    }
    _status(s) { this.status = s; if (this.cb.onStatus) this.cb.onStatus(s); }
    _emit() { if (this.cb.onState && this.state && this.seat >= 0) this.cb.onState(this.state, this); }
  }

  Room.AUTO_NEXT_MS = AUTO_NEXT_MS;
  root.CRSRoom = Room;
})(typeof window !== "undefined" ? window : globalThis);
