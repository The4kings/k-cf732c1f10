/* Chor Raja Sipahi: screens, sound and touch. */
(function () {
  "use strict";
  const L = window.CRS;
  const SUPABASE_URL = "https://odppglanseyjrflvpalj.supabase.co";
  const SUPABASE_KEY = "sb_publishable_DgbuaTaPzXrnUSTv-J9h-g_Vds5-6Vl";
  const JOIN_TIMEOUT_MS = 12000;
  const app = document.getElementById("app");
  const fx = document.getElementById("fx");
  const toastEl = document.getElementById("toast");
  const SEAT_COLORS = ["#ff7a59", "#2fc4b2", "#ffc145", "#8f7bff"];
  const REACTIONS = ["😂", "😱", "🤔", "😏", "👀", "🙏"];

  /* ---------------- small helpers ---------------- */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = n => Number(n || 0).toLocaleString("en-IN");
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  function toast(msg, ms) {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove("show"), ms || 2600);
  }

  /* ---------------- art (drawn for this game) ---------------- */
  const ART = {
    raja: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 46 6 20l14 12 12-20 12 20 14-12-4 26z" fill="currentColor"/><rect x="10" y="48" width="44" height="7" rx="2" fill="currentColor" opacity=".8"/><circle cx="6" cy="18" r="4" fill="currentColor"/><circle cx="32" cy="10" r="4.5" fill="currentColor"/><circle cx="58" cy="18" r="4" fill="currentColor"/><circle cx="32" cy="36" r="4" fill="#fff" opacity=".85"/><circle cx="19" cy="40" r="2.6" fill="#fff" opacity=".6"/><circle cx="45" cy="40" r="2.6" fill="#fff" opacity=".6"/></svg>`,
    mantri: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="14" y="10" width="34" height="44" rx="4" fill="currentColor"/><rect x="10" y="6" width="42" height="9" rx="4.5" fill="currentColor" opacity=".75"/><rect x="10" y="49" width="42" height="9" rx="4.5" fill="currentColor" opacity=".75"/><path d="M21 24h20M21 31h20M21 38h13" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M50 30 58 6l3 2-6 25z" fill="currentColor"/><path d="m50 30 1 5 3-3z" fill="#fff" opacity=".8"/></svg>`,
    sipahi: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 52 13v17c0 13-9 22-20 28C21 52 12 43 12 30V13z" fill="currentColor"/><path d="M32 13 45 18v12c0 9-6 15-13 19-7-4-13-10-13-19V18z" fill="#fff" opacity=".22"/><path d="m24 32 6 6 11-13" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chor: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 26c6-8 16-10 26-10s20 2 26 10c-2 9-9 14-16 14-5 0-7-4-10-4s-5 4-10 4C15 40 8 35 6 26z" fill="currentColor"/><ellipse cx="21" cy="27" rx="6" ry="4" fill="#160c2b"/><ellipse cx="43" cy="27" rx="6" ry="4" fill="#160c2b"/><path d="M22 50c3-3 7-4 10-4s7 1 10 4" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M48 44h10l-2 14H50z" fill="currentColor" opacity=".8"/><text x="53" y="55" font-size="8" text-anchor="middle" fill="#160c2b" font-weight="700">₹</text></svg>`,
    seal: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3l6 5 8-1 3 7 7 4-1 8 5 6-5 6 1 8-7 4-3 7-8-1-6 5-6-5-8 1-3-7-7-4 1-8-5-6 5-6-1-8 7-4 3-7 8 1z" fill="#a3262a"/><circle cx="32" cy="32" r="17" fill="none" stroke="#e7b9a0" stroke-width="2" opacity=".6"/><text x="32" y="39" text-anchor="middle" font-size="18" fill="#f6d7c3" font-family="serif">रा</text></svg>`,
    share: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    board: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    sound: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
    mute: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    exit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    x: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 7 7 .6-5.3 4.6 1.6 7L12 17.5 5.7 21.2l1.6-7L2 9.6 9 9z" fill="currentColor"/></svg>`
  };
  const roleArt = r => `<span class="art art-${r}" style="color:${L.ROLE_INFO[r].color}">${ART[r]}</span>`;

  /* ---------------- sound and touch ---------------- */
  let audio = null;
  let muted = get("crs:muted", false);
  function ac() {
    if (muted) return null;
    if (!audio) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; audio = new C(); }
    if (audio.state === "suspended") audio.resume();
    return audio;
  }
  function tone(freq, start, dur, type, vol) {
    const a = ac(); if (!a) return;
    const t = a.currentTime + (start || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function rustle() {
    const a = ac(); if (!a) return;
    const len = Math.floor(a.sampleRate * 0.35), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2) * (0.5 + 0.5 * Math.sin(i / 90));
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 0.7; g.gain.value = 0.5;
    src.buffer = buf; src.connect(f).connect(g).connect(a.destination); src.start();
  }
  const SFX = {
    tap: () => tone(660, 0, 0.08, "triangle", 0.08),
    open: () => { rustle(); tone(523, 0.18, 0.35, "triangle", 0.12); tone(784, 0.26, 0.45, "sine", 0.1); },
    gong: () => { tone(110, 0, 1.6, "sine", 0.35); tone(220, 0, 1.1, "sine", 0.12); tone(331, 0.01, 0.8, "triangle", 0.06); },
    caught: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35, "square", 0.07)),
    escaped: () => [392, 370, 311, 262].forEach((f, i) => tone(f, i * 0.16, 0.3, "triangle", 0.14)),
    join: () => { tone(880, 0, 0.12, "sine", 0.1); tone(1175, 0.1, 0.18, "sine", 0.08); },
    win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.4, "triangle", 0.12))
  };
  function play(name) { try { SFX[name](); } catch (e) { /* sound is optional */ } }

  // iPhone Safari has no vibration API; tapping a hidden switch gives a light haptic on iOS 18 and later.
  let hapticLabel = null;
  function buzz(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 25); return; } catch (e) { /* */ } }
    try {
      if (!hapticLabel) {
        hapticLabel = document.createElement("label");
        hapticLabel.className = "haptic"; hapticLabel.setAttribute("aria-hidden", "true");
        hapticLabel.innerHTML = '<input type="checkbox" switch tabindex="-1">';
        document.body.appendChild(hapticLabel);
      }
      hapticLabel.click();
    } catch (e) { /* not supported */ }
  }

  /* ---------------- effects ---------------- */
  function confetti(n) {
    const colors = ["#f2b631", "#ff7a59", "#35b9a6", "#8f7bff", "#ffffff", "#5b8def"];
    for (let i = 0; i < (n || 70); i++) {
      const p = document.createElement("i");
      p.className = "confetti";
      p.style.left = Math.random() * 100 + "vw";
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.6 + "s";
      p.style.animationDuration = 1.8 + Math.random() * 1.6 + "s";
      p.style.setProperty("--drift", (Math.random() * 160 - 80) + "px");
      p.style.setProperty("--spin", (Math.random() * 900 - 450) + "deg");
      fx.appendChild(p);
      setTimeout(() => p.remove(), 4200);
    }
  }
  function floatEmoji(emoji, name, seat) {
    const b = document.createElement("div");
    b.className = "float-emoji";
    const el = seat != null && seat >= 0 ? document.querySelector(`[data-seat="${seat}"]`) : document.querySelector(".me-seat");
    let x = window.innerWidth / 2, y = window.innerHeight * 0.6;
    if (el) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    b.style.left = x + "px"; b.style.top = y + "px";
    b.innerHTML = `<span>${esc(emoji)}</span>${name ? `<small>${esc(name)}</small>` : ""}`;
    fx.appendChild(b);
    setTimeout(() => b.remove(), 2400);
  }

  /* ---------------- app state ---------------- */
  let room = null;
  let screen = "home";
  let rejectReason = null;
  let joinTimer = null;
  const ui = { openFor: null, justOpened: null, pick: null, sheet: null, lastV: 0, lastPhase: null, lastSeats: 0, roundShown: null, finalShown: false, status: "online", confirmLeave: false };
  let client = null;
  function sb() {
    if (!client) client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 20 } }
    });
    return client;
  }

  function params() { return new URLSearchParams(location.search); }
  function setRoomInUrl(code) {
    const u = new URL(location.href);
    if (code) u.searchParams.set("room", code); else u.searchParams.delete("room");
    history.replaceState(null, "", u.pathname + u.search);
  }
  function inviteLink(code) { return location.origin + location.pathname + "?room=" + code; }

  /* ---------------- joining ---------------- */
  function enterRoom(code, name, create) {
    code = L.cleanCode(code); name = L.cleanName(name);
    if (!name) { toast("Type your name first"); return; }
    if (code.length !== 4) { toast("Room codes have 4 letters"); return; }
    put("crs:name", name);
    put("crs:last", { code, name, at: Date.now() });
    rejectReason = null;
    if (room) room.close(false);
    ui.openFor = null; ui.pick = null; ui.sheet = null; ui.lastV = 0; ui.lastPhase = null; ui.lastSeats = 0; ui.roundShown = null; ui.finalShown = false;
    ac();   // unlock sound on this tap
    room = new window.CRSRoom({
      client: sb(), code, name, create,
      onState: () => { clearTimeout(joinTimer); if (screen !== "game") { screen = "game"; } onNewState(); },
      onRole: () => render(),
      onReact: r => { floatEmoji(r.emoji, r.mine ? "" : r.name, r.mine ? null : r.seat); if (!r.mine) play("tap"); },
      onStatus: s => { ui.status = s; if (screen === "game") renderStatus(); if (s === "error" && screen === "joining") { screen = "reject"; rejectReason = "server"; render(); } },
      onReject: reason => { clearTimeout(joinTimer); if (room) room.close(reason === "kicked"); room = null; rejectReason = reason; screen = "reject"; render(); },
      onNotice: reason => { if (reason === "need4") toast("You need exactly 4 players to start"); }
    });
    setRoomInUrl(code);
    screen = room.state ? "game" : "joining";
    render();
    room.connect().catch(err => { console.error(err); rejectReason = "server"; screen = "reject"; render(); });
    clearTimeout(joinTimer);
    if (!create) joinTimer = setTimeout(() => {
      if (room && (!room.state || room.seat < 0)) { room.close(false); room = null; rejectReason = ui.status === "error" ? "server" : "notfound"; screen = "reject"; render(); }
    }, JOIN_TIMEOUT_MS);
  }

  function leaveRoom() {
    if (room) room.close(true);
    room = null; screen = "home"; ui.sheet = null;
    put("crs:last", null);
    setRoomInUrl(null);
    render();
  }

  function onNewState() {
    const st = room.state;
    if (st.v === ui.lastV) { render(); return; }
    const prevPhase = ui.lastPhase;
    if (st.notice === "hostchange" && st.v !== ui.lastV) {
      const h = st.seats.find(p => p.id === st.hostId);
      toast((h ? h.name : "Someone") + " is the host now" + (L.PLAYING.includes(st.phase) ? ". Fresh chits for this round." : "."), 3500);
    }
    if (st.phase === "lobby" && st.seats.length > ui.lastSeats && ui.lastSeats) play("join");
    if (prevPhase !== st.phase) {
      ui.pick = null;
      if (st.phase === "peek") { ui.openFor = null; }
      if (st.phase === "sipahi" && prevPhase === "raja") { play("gong"); buzz(30); }
      if (st.phase === "guess" && prevPhase === "sipahi") { play("gong"); buzz(30); }
      if (st.phase === "result" && ui.roundShown !== st.round) {
        ui.roundShown = st.round;
        const h = st.history[st.history.length - 1];
        if (h && h.caught) { play("caught"); confetti(45); } else play("escaped");
        buzz(60);
      }
      if (st.phase === "final" && !ui.finalShown) { ui.finalShown = true; play("win"); confetti(110); }
      if (st.phase !== "final") ui.finalShown = false;
    }
    ui.lastV = st.v; ui.lastPhase = st.phase; ui.lastSeats = st.seats.length;
    render();
  }

  /* ---------------- rendering ---------------- */
  function render() {
    document.body.dataset.screen = screen;
    if (screen === "home") return renderHome();
    if (screen === "joining") return renderJoining();
    if (screen === "reject") return renderReject();
    return renderGame();
  }

  function logo(small) {
    return `<div class="logo${small ? " small" : ""}">
      <div class="logo-chits">${["chor", "raja", "sipahi"].map((r, i) => `<span class="mini-chit c${i}">${roleArt(r)}</span>`).join("")}</div>
      <h1><span class="hi">चोर राजा सिपाही</span><span class="en">Chor Raja Sipahi</span></h1>
    </div>`;
  }

  function renderHome() {
    const name = get("crs:name", "");
    const code = L.cleanCode(params().get("room") || "");
    const last = get("crs:last", null);
    const recent = last && Date.now() - last.at < 6 * 3600 * 1000 && last.code;
    app.innerHTML = `
      <section class="home">
        ${logo()}
        <p class="tagline">Four friends, four phones, one secret each.</p>
        ${recent ? `<button class="rejoin" id="rejoin">${ART.exit}<span>Back to room <b>${esc(last.code)}</b> as ${esc(last.name)}</span></button>` : ""}
        <div class="card form">
          <label class="field"><span>Your name</span>
            <input id="name" maxlength="14" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" placeholder="e.g. Anu" value="${esc(name)}"></label>
          <div class="join-row ${code ? "focus" : ""}">
            <label class="field code-field"><span>Room code</span>
              <input id="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text" placeholder="ABCD" value="${esc(code)}"></label>
            <button class="btn gold" id="join">Join</button>
          </div>
          <div class="or"><span>or</span></div>
          <button class="btn ghost wide" id="create">Start a new room</button>
        </div>
        <details class="rules card">
          <summary>How to play</summary>
          ${rulesHtml()}
        </details>
        <p class="foot">Made for your evenings at home. No sign-up, your name only lives in this room.</p>
      </section>`;
    const $ = id => document.getElementById(id);
    const codeIn = $("code");
    codeIn.addEventListener("input", () => { const c = L.cleanCode(codeIn.value); if (codeIn.value !== c) codeIn.value = c; });
    $("join").onclick = () => enterRoom(codeIn.value, $("name").value, false);
    codeIn.addEventListener("keydown", e => { if (e.key === "Enter") $("join").click(); });
    $("create").onclick = () => enterRoom(L.makeCode(), $("name").value, true);
    if ($("rejoin")) $("rejoin").onclick = () => enterRoom(last.code, last.name, false);
  }

  function rulesHtml() {
    return `<ol class="rules-list">
      <li>Four chits are shuffled and each player secretly opens one.</li>
      <li>The <b>Raja</b> announces himself. Then the <b>Sipahi</b> steps forward.</li>
      <li>The Sipahi has one guess: which of the other two is the <b>Chor</b>?</li>
      <li><b>Caught:</b> everyone keeps their chit's points. <b>Wrong:</b> the Sipahi and the Chor swap points.</li>
      <li>Most points after the last round wins.</li>
    </ol>
    <div class="points">${L.ROLES.map(r => `<div class="pt">${roleArt(r)}<b>${L.ROLE_INFO[r].en}</b><span>${num(L.POINTS[r])}</span></div>`).join("")}</div>`;
  }

  function renderJoining() {
    app.innerHTML = `<section class="center-screen">${logo(true)}
      <div class="spinner"><i></i><i></i><i></i></div>
      <p>Knocking on the door of room <b>${esc(room ? room.code : "")}</b>…</p>
      <button class="btn ghost" id="cancel">Cancel</button></section>`;
    document.getElementById("cancel").onclick = leaveRoom;
  }

  function renderReject() {
    const msgs = {
      nametaken: ["That name is taken", "Someone with that name is already in this room. Try a different name."],
      started: ["The game has started", "This room is already playing. Ask them to finish, or start a new room."],
      full: ["The room is full", "This room already has 4 players."],
      kicked: ["You were removed", "The host removed you from this room."],
      notfound: ["Room not found", "Nobody answered in that room. Check the code, and make sure the host has the game open."],
      server: ["Can't reach the game", "The game server didn't answer. Check your internet and try again. If it keeps happening, the free server may be asleep."]
    };
    const [title, body] = msgs[rejectReason] || msgs.notfound;
    app.innerHTML = `<section class="center-screen">${logo(true)}
      <div class="card msg"><h2>${esc(title)}</h2><p>${esc(body)}</p></div>
      <button class="btn gold" id="home">Back</button></section>`;
    document.getElementById("home").onclick = () => { screen = "home"; put("crs:last", null); render(); };
  }

  function seatName(st, i) { return st.seats[i] ? st.seats[i].name : ""; }

  function renderGame() {
    const st = room.state, me = room.seat, playing = L.PLAYING.includes(st.phase) || st.phase === "result";
    const myRole = room.role && room.role.dealId === st.dealId ? room.role.role : null;
    const host = st.seats.find(p => p.id === st.hostId);
    const isHost = room.isHost;
    let html = `<header class="bar">
      <button class="code-pill" id="share" aria-label="Share room code">${ART.share}<span>Room</span><b>${esc(st.code)}</b></button>
      ${st.phase !== "lobby" ? `<div class="round-pill">Round <b>${Math.min(st.round, st.rounds)}</b>/${st.rounds}</div>` : ""}
      <div class="bar-btns">
        <span id="status" class="status"></span>
        ${st.phase !== "lobby" ? `<button class="icon" id="scores" aria-label="Scoreboard">${ART.board}</button>` : ""}
        <button class="icon" id="mute" aria-label="${muted ? "Sound on" : "Sound off"}">${muted ? ART.mute : ART.sound}</button>
        <button class="icon" id="leave" aria-label="Leave room">${ART.exit}</button>
      </div></header>`;

    if (st.phase === "lobby") html += lobbyHtml(st, me, isHost, host);
    else if (st.phase === "final") html += finalHtml(st, me, isHost, host);
    else html += tableHtml(st, me, myRole, isHost, host);

    if (playing) html += `<div class="reacts" role="group" aria-label="Reactions">${REACTIONS.map(e => `<button data-react="${e}">${e}</button>`).join("")}</div>`;
    if (ui.sheet === "scores") html += scoresSheet(st, isHost);
    if (ui.pick != null && st.phase === "guess") html += pickSheet(st);
    if (ui.confirmLeave) html += leaveSheet(st);
    app.innerHTML = html;
    bindGame(st, me, myRole, isHost);
    renderStatus();
  }

  function renderStatus() {
    const el = document.getElementById("status"); if (!el) return;
    const s = ui.status;
    el.className = "status " + s;
    el.textContent = s === "online" ? "" : s === "error" ? "Offline" : "Connecting";
    el.title = s === "online" ? "Connected" : s === "error" ? "Can't reach the game server" : "Reconnecting";
  }

  function avatar(st, i, extra) {
    const p = st.seats[i];
    const initial = p ? esc(Array.from(p.name)[0].toUpperCase()) : "?";
    return `<span class="avatar ${extra || ""}" style="--c:${SEAT_COLORS[i]}">${initial}</span>`;
  }

  function lobbyHtml(st, me, isHost, host) {
    const n = st.seats.length;
    let seats = "";
    for (let i = 0; i < 4; i++) {
      const p = st.seats[i];
      if (p) {
        const on = room.online.has(p.id);
        seats += `<li class="lobby-seat ${on ? "" : "away"}">${avatar(st, i)}<span class="nm">${esc(p.name)}${i === me ? " <em>(you)</em>" : ""}</span>
          ${p.id === st.hostId ? `<span class="tag host">${ART.star}Host</span>` : on ? "" : `<span class="tag">away</span>`}
          ${isHost && p.id !== st.hostId ? `<button class="kick" data-kick="${i}" aria-label="Remove ${esc(p.name)}">${ART.x}</button>` : ""}</li>`;
      } else seats += `<li class="lobby-seat empty"><span class="avatar ghost">?</span><span class="nm">Waiting for a player…</span></li>`;
    }
    return `<section class="lobby">
      <div class="card invite">
        <p class="eyebrow">Share this code with 3 friends</p>
        <div class="big-code">${st.code.split("").map(c => `<span>${esc(c)}</span>`).join("")}</div>
        <button class="btn ghost" id="invite">${ART.share} Send invite</button>
      </div>
      <ul class="lobby-seats">${seats}</ul>
      ${isHost ? `<div class="card rounds">
          <p class="eyebrow">How many rounds?</p>
          <div class="chips">${L.ROUND_CHOICES.map(r => `<button class="chip ${st.rounds === r ? "on" : ""}" data-rounds="${r}">${r}</button>`).join("")}</div>
        </div>
        <button class="btn gold wide big" id="start" ${n === 4 ? "" : "disabled"}>${n === 4 ? "Shuffle the chits" : `Waiting for ${4 - n} more`}</button>`
        : `<p class="wait-note">${n === 4 ? `All set. ${esc(host ? host.name : "The host")} will start the game.` : `${4 - n} more to go. ${st.rounds} rounds, set by ${esc(host ? host.name : "the host")}.`}</p>`}
    </section>`;
  }

  /* Seats sit around the table with you at the bottom. */
  function posFor(i, me) { return ["bottom", "left", "top", "right"][(i - me + 4) % 4]; }

  function seatRole(st, i) {
    if (st.phase === "result") { const h = st.history[st.history.length - 1]; return h ? h.roles[i] : null; }
    if (st.rajaSeat === i) return "raja";
    if (st.sipahiSeat === i) return "sipahi";
    return null;
  }

  function tableHtml(st, me, myRole, isHost, host) {
    const last = st.phase === "result" ? st.history[st.history.length - 1] : null;
    const suspects = st.phase === "guess" ? [0, 1, 2, 3].filter(i => i !== st.rajaSeat && i !== st.sipahiSeat) : [];
    const iAmSipahi = st.phase === "guess" && st.sipahiSeat === me;
    let seats = "";
    for (let i = 0; i < 4; i++) {
      if (i === me) continue;
      const p = st.seats[i]; if (!p) continue;
      const role = seatRole(st, i);
      const on = room.online.has(p.id);
      const canPick = iAmSipahi && suspects.includes(i);
      const caughtHere = last && last.guess === i;
      seats += `<button class="seat pos-${posFor(i, me)} ${on ? "" : "away"} ${canPick ? "suspect" : ""} ${st.phase === "guess" && suspects.includes(i) ? "under-watch" : ""} ${caughtHere ? (last.caught ? "nabbed" : "wrong") : ""}" data-seat="${i}" ${canPick ? "" : "tabindex=\"-1\""}>
        ${avatar(st, i)}
        <span class="nm">${esc(p.name)}${p.id === st.hostId ? `<i class="hostdot">${ART.star}</i>` : ""}</span>
        <span class="sc">${num(st.totals[i])}</span>
        ${role ? `<span class="role-badge flip-in" style="--rc:${L.ROLE_INFO[role].color}">${roleArt(role)}<b>${L.ROLE_INFO[role].en}</b>${last ? `<em>+${num(last.pts[i])}</em>` : ""}</span>` : ""}
        ${st.phase === "peek" ? `<span class="peek-mark ${st.opened[i] ? "done" : ""}">${st.opened[i] ? "opened" : "opening…"}</span>` : ""}
        ${on ? "" : `<span class="away-tag">away</span>`}
      </button>`;
    }
    return `<section class="table">
      <div class="darbar">
        <div class="rug"><div class="rug-inner">${centerHtml(st, me, myRole, last, host)}</div></div>
        ${seats}
      </div>
      <div class="me-area">
        ${myChit(st, me, myRole, last)}
        <div class="me-seat" data-seat="${me}">${avatar(st, me, "me")}<span class="nm">${esc(st.seats[me].name)} · you</span><span class="sc">${num(st.totals[me])}</span></div>
        <div class="actions">${actionsHtml(st, me, myRole, isHost, host, last)}</div>
      </div>
    </section>`;
  }

  function centerHtml(st, me, myRole, last, host) {
    const n = i => esc(seatName(st, i));
    switch (st.phase) {
      case "peek": {
        const c = st.opened.filter(Boolean).length;
        return `<p class="hi-line">अपनी चिट खोलो</p><p class="phase-line">Everyone, open your chit</p><p class="count">${c} of 4 opened</p>`;
      }
      case "raja":
        return myRole === "raja"
          ? `<p class="hi-line">आप राजा हैं!</p><p class="phase-line">You're the Raja. Tell the court.</p>`
          : `<p class="hi-line">राजा कौन?</p><p class="phase-line">Waiting for the Raja to speak up</p>`;
      case "sipahi":
        return `<p class="hi-line">मेरा सिपाही कौन?</p><p class="phase-line">${n(st.rajaSeat)}${st.rajaSeat === me ? " (you)" : ""} is the Raja. Sipahi, step forward.</p>`;
      case "guess":
        if (st.sipahiSeat === me) return `<p class="hi-line">चोर को पकड़ो!</p><p class="phase-line">Tap the one you think is the Chor</p>`;
        if (myRole === "chor") return `<p class="hi-line">शांत रहो…</p><p class="phase-line">${n(st.sipahiSeat)} is hunting. Keep a straight face.</p>`;
        if (myRole === "mantri") return `<p class="hi-line">शांत रहो…</p><p class="phase-line">${n(st.sipahiSeat)} is hunting. You're innocent, look it.</p>`;
        return `<p class="hi-line">खोज जारी है</p><p class="phase-line">${n(st.sipahiSeat)} is hunting for the Chor</p>`;
      case "result": {
        if (!last) return "";
        const chor = last.roles.indexOf("chor");
        return last.caught
          ? `<p class="hi-line big">पकड़ा गया!</p><p class="phase-line">${n(last.sipahi)} caught ${n(chor)}${chor === me ? " (you)" : ""}, the Chor</p>`
          : `<p class="hi-line big">चोर फ़रार!</p><p class="phase-line">${n(last.sipahi)} accused ${n(last.guess)}, but ${n(chor)}${chor === me ? " (you)" : ""} was the Chor. Points swapped.</p>`;
      }
    }
    return "";
  }

  function myChit(st, me, myRole, last) {
    if (st.phase === "result" && last) {
      const r = last.roles[me];
      return `<div class="chit open settled"><div class="chit-in"><div class="face back" style="--rc:${L.ROLE_INFO[r].color}">${roleArt(r)}<span class="r-hi">${L.ROLE_INFO[r].hi}</span><span class="r-en">${L.ROLE_INFO[r].en}</span><span class="r-pts">+${num(last.pts[me])} this round</span></div></div></div>`;
    }
    if (!myRole) return `<div class="chit waiting"><div class="chit-in"><div class="face front"><span class="fold"></span><span class="spinner small"><i></i><i></i><i></i></span><span class="hint">Your chit is on its way…</span></div></div></div>`;
    const open = ui.openFor === st.dealId;
    const info = L.ROLE_INFO[myRole];
    return `<button class="chit ${open ? "open" : ""} ${ui.justOpened === st.dealId ? "just" : ""}" id="chit" aria-label="${open ? "Fold your chit" : "Open your chit"}">
      <div class="chit-in">
        <div class="face front"><span class="fold"></span>${ART.seal}<span class="hint">${st.opened[me] ? "Tap to peek again" : "Tap to open your chit"}</span></div>
        <div class="face back" style="--rc:${info.color}">${roleArt(myRole)}<span class="r-hi">${info.hi}</span><span class="r-en">${info.en} · ${info.tag}</span><span class="r-pts">${num(L.POINTS[myRole])} points</span><span class="hint dim">Tap to fold</span></div>
      </div></button>`;
  }

  function actionsHtml(st, me, myRole, isHost, host, last) {
    const hostName = esc(host ? host.name : "the host");
    if (st.phase === "raja" && myRole === "raja") return `<button class="btn gold wide big pulse" id="announce">${ART.raja} मैं राजा हूँ · I'm the Raja</button>`;
    if (st.phase === "sipahi" && myRole === "sipahi") return `<button class="btn blue wide big pulse" id="announce">${ART.sipahi} मैं सिपाही हूँ · I'm the Sipahi</button>`;
    if (st.phase === "result") {
      const lastRound = st.round >= st.rounds;
      return isHost ? `<button class="btn gold wide big" id="next">${lastRound ? "See who won" : "Deal next round"}</button>`
        : `<p class="wait-note">${hostName} deals the ${lastRound ? "final scores" : "next round"}</p>`;
    }
    return "";
  }

  function pickSheet(st) {
    const i = ui.pick;
    return `<div class="sheet-wrap" id="pickwrap"><div class="sheet pick">
      ${avatar(st, i, "xl")}
      <h2>Arrest ${esc(seatName(st, i))}?</h2>
      <p>One guess only. If ${esc(seatName(st, i))} isn't the Chor, you swap points with the real one.</p>
      <div class="sheet-btns"><button class="btn ghost" id="pick-no">Wait</button><button class="btn red" id="pick-yes">पकड़ो! Arrest</button></div>
    </div></div>`;
  }

  function leaveSheet(st) {
    return `<div class="sheet-wrap" id="leavewrap"><div class="sheet">
      <h2>Leave room ${esc(st.code)}?</h2>
      <p>${st.phase === "lobby" ? "Your seat opens up for someone else." : "The game waits for you. Rejoin with the same name and code to take your seat back."}</p>
      <div class="sheet-btns"><button class="btn ghost" id="leave-no">Stay</button><button class="btn red" id="leave-yes">Leave</button></div>
    </div></div>`;
  }

  function scoresSheet(st, isHost) {
    const rank = L.ranking(st);
    const rows = st.history.map(h => `<tr><td class="rn">${h.round}</td>${h.pts.map((p, i) => `<td><span class="dotr" style="background:${L.ROLE_INFO[h.roles[i]].color}" title="${L.ROLE_INFO[h.roles[i]].en}"></span>${num(p)}</td>`).join("")}</tr>`).join("");
    return `<div class="sheet-wrap" id="scorewrap"><div class="sheet scores">
      <div class="sheet-head"><h2>Scoreboard</h2><button class="icon" id="close-scores" aria-label="Close">${ART.x}</button></div>
      <ol class="rank">${rank.map((r, k) => `<li>${avatar(st, r.seat)}<span class="nm">${esc(r.name)}</span><b>${num(r.total)}</b>${k === 0 && r.total > 0 ? `<i class="lead">${ART.raja}</i>` : ""}</li>`).join("")}</ol>
      ${st.history.length ? `<div class="tbl-wrap"><table><thead><tr><th>#</th>${st.seats.map((p, i) => `<th>${avatar(st, i, "tiny")}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>
        <p class="legend">${L.ROLES.map(r => `<span><span class="dotr" style="background:${L.ROLE_INFO[r].color}"></span>${L.ROLE_INFO[r].en}</span>`).join("")}</p>` : `<p class="dim">No rounds played yet.</p>`}
      ${isHost && st.phase !== "final" ? `<button class="btn ghost wide" id="endgame">End the game now</button>` : ""}
    </div></div>`;
  }

  function finalHtml(st, me, isHost, host) {
    const rank = L.ranking(st);
    const top = rank[0].total;
    const winners = rank.filter(r => r.total === top);
    const podium = [rank[1], rank[0], rank[2]].filter(Boolean);
    const caughtCount = st.history.filter(h => h.caught).length;
    return `<section class="final">
      <p class="hi-line">दरबार का फ़ैसला</p>
      <h2 class="winner">${winners.map(w => esc(w.name)).join(" & ")} ${winners.length > 1 ? "share the throne" : "wins the throne"}</h2>
      <div class="podium">${podium.map(r => `<div class="step s${rank.indexOf(r) + 1}">${rank.indexOf(r) === 0 ? `<span class="crown">${ART.raja}</span>` : ""}${avatar(st, r.seat, "lg")}<span class="nm">${esc(r.name)}</span><b>${num(r.total)}</b><span class="block">${rank.indexOf(r) + 1}</span></div>`).join("")}</div>
      ${rank[3] ? `<p class="fourth">4th: ${esc(rank[3].name)} · ${num(rank[3].total)}</p>` : ""}
      <p class="dim">${st.history.length} rounds played. The Chor was caught ${caughtCount} ${caughtCount === 1 ? "time" : "times"}.</p>
      <div class="final-btns">
        <button class="btn ghost" id="scores2">${ART.board} Full scoreboard</button>
        ${isHost ? `<button class="btn gold big" id="again">Play again</button><button class="btn ghost" id="tolobby">Back to the lobby</button>` : `<p class="wait-note">${esc(host ? host.name : "The host")} can start another game.</p>`}
      </div>
    </section>`;
  }

  /* ---------------- events ---------------- */
  function bindGame(st, me, myRole, isHost) {
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    on("share", share); on("invite", share);
    on("mute", () => { muted = !muted; put("crs:muted", muted); if (!muted) play("tap"); render(); });
    on("leave", () => { ui.confirmLeave = true; render(); });
    on("leave-no", () => { ui.confirmLeave = false; render(); });
    on("leave-yes", () => { ui.confirmLeave = false; leaveRoom(); });
    on("scores", () => { ui.sheet = "scores"; render(); });
    on("scores2", () => { ui.sheet = "scores"; render(); });
    on("close-scores", () => { ui.sheet = null; render(); });
    on("endgame", () => { ui.sheet = null; room.act({ a: "end" }); });
    on("start", () => { play("tap"); room.act({ a: "start" }); });
    on("next", () => { play("tap"); room.act({ a: "next" }); });
    on("again", () => { play("tap"); room.act({ a: "again" }); });
    on("tolobby", () => room.act({ a: "lobby" }));
    on("announce", () => { buzz(30); room.act({ a: "announce" }); });
    on("chit", () => {
      const opening = ui.openFor !== st.dealId;
      ui.openFor = opening ? st.dealId : null;
      if (opening) { ui.justOpened = st.dealId; play("open"); buzz(35); setTimeout(() => { ui.justOpened = null; }, 800); }
      else play("tap");
      if (opening && !st.opened[me]) room.act({ a: "open", dealId: st.dealId });
      else render();
    });
    on("pick-no", () => { ui.pick = null; render(); });
    on("pick-yes", () => { const t = ui.pick; ui.pick = null; buzz(50); room.act({ a: "guess", target: t }); render(); });
    ["pickwrap", "scorewrap", "leavewrap"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", e => { if (e.target === el) { ui.pick = null; ui.sheet = null; ui.confirmLeave = false; render(); } });
    });
    app.querySelectorAll("[data-rounds]").forEach(b => b.onclick = () => { play("tap"); room.act({ a: "rounds", n: Number(b.dataset.rounds) }); });
    app.querySelectorAll("[data-kick]").forEach(b => b.onclick = () => room.act({ a: "kick", seat: Number(b.dataset.kick) }));
    app.querySelectorAll(".seat.suspect").forEach(b => b.onclick = () => { play("tap"); buzz(15); ui.pick = Number(b.dataset.seat); render(); });
    app.querySelectorAll("[data-react]").forEach(b => b.onclick = () => {
      const now = Date.now(); if (now - (b._t || 0) < 700) return; b._t = now;
      room.react(b.dataset.react);
    });
  }

  async function share() {
    if (!room) return;
    const code = room.code, url = inviteLink(code);
    const text = `Come play Chor Raja Sipahi with me! Room code: ${code}`;
    if (navigator.share) { try { await navigator.share({ title: "Chor Raja Sipahi", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text + "\n" + url); toast("Invite copied. Paste it in WhatsApp."); }
    catch (e) { toast("Room code: " + code, 4000); }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && room && room.ch) { room._hello(true); }
  });

  /* ---------------- start ---------------- */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => { /* works without it */ });
  }
  const last = get("crs:last", null);
  const urlCode = L.cleanCode(params().get("room") || "");
  if (last && urlCode && last.code === urlCode && Date.now() - last.at < 6 * 3600 * 1000) enterRoom(last.code, last.name, false);
  else render();

  window.__crs = { get room() { return room; }, render, enterRoom, leaveRoom, get screen() { return screen; }, ui };
})();
