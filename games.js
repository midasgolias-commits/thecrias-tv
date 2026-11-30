/* =====================================================================
   THE CRIAS TV — ANIMAÇÕES DOS JOGOS
   ---------------------------------------------------------------------
   Cada jogo tem uma arte SVG animada própria (não é emoji, não é logo
   oficial: é arte nossa, feita com formas e movimento).

   Uso:
     CriasGames.art("VALORANT", 34)   -> HTML
     CriasGames.label("VALORANT")     -> "VALORANT"
     CriasGames.push("VALORANT")      -> guarda nos últimos jogos
     CriasGames.recent()              -> [{ n, ts }]
   ===================================================================== */
(function () {
  'use strict';

  /* ---------------- catálogo ---------------- */
  const GAMES = {
    valorant: {
      n: 'VALORANT',
      keys: ['valorant', 'riot valorant'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <g class="g-spin-slow" style="transform-origin:32px 32px">
          <circle cx="32" cy="32" r="24" fill="none" stroke="#ff4655" stroke-width="2" stroke-dasharray="6 9" opacity=".85"/>
        </g>
        <path d="M32 9 55 32 32 55 9 32Z" fill="#ff4655" opacity=".92"/>
        <path d="M32 17 47 32 32 47 17 32Z" fill="#0f1923"/>
        <g class="g-pulse" stroke="#fff" stroke-width="2" stroke-linecap="round">
          <path d="M32 22v6M32 36v6M22 32h6M36 32h6"/>
        </g>
        <circle cx="32" cy="32" r="3.2" fill="#fff"/>
      </svg>`
    },
    league: {
      n: 'League of Legends',
      keys: ['league', 'lol', 'league of legends', 'leagueclient'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="23" fill="none" stroke="#c8aa6e" stroke-width="2" opacity=".55"/>
        <g class="g-spin" style="transform-origin:32px 32px">
          <circle cx="32" cy="9" r="3" fill="#0ac8b9"/>
          <circle cx="32" cy="55" r="2.2" fill="#c8aa6e"/>
        </g>
        <path d="M32 15 45 32 32 49 19 32Z" fill="#c8aa6e" opacity=".95"/>
        <path d="M32 21 39.5 32 32 43 24.5 32Z" fill="#1b1a2e"/>
        <path class="g-glow" d="M32 26 35 32 32 38 29 32Z" fill="#0ac8b9"/>
      </svg>`
    },
    cs2: {
      n: 'Counter-Strike 2',
      keys: ['cs2', 'counter-strike', 'counter strike', 'csgo', 'cs:go'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="21" fill="none" stroke="#f5a623" stroke-width="1.6" opacity=".5"/>
        <g stroke="#f5a623" stroke-width="2.6" stroke-linecap="round">
          <path d="M32 14v10M32 40v10M14 32h10M40 32h10"/>
        </g>
        <circle cx="32" cy="32" r="2.6" fill="#fff"/>
        <path class="g-tracer" d="M46 18 58 6" stroke="#ffe08a" stroke-width="2.4" stroke-linecap="round"/>
        <path class="g-tracer d2" d="M18 46 6 58" stroke="#ffe08a" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`
    },
    fortnite: {
      n: 'Fortnite',
      keys: ['fortnite', 'fortniteclient'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <g class="g-spin" style="transform-origin:32px 34px">
          <path d="M32 10c12 0 21 8 21 19s-8 17-15 17-10-4-10-9 4-8 8-8 6 2 6 5-2 4-4 4" fill="none" stroke="#9d4dff" stroke-width="3.4" stroke-linecap="round"/>
        </g>
        <path class="g-flick" d="M40 14 31 31h7l-3 15 12-19h-8z" fill="#ffe45e"/>
      </svg>`
    },
    gta: {
      n: 'Grand Theft Auto V',
      keys: ['gta', 'gta5', 'grand theft auto', 'fivem', 'gtav'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="gtaSun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#ffe45e"/><stop offset="1" stop-color="#ff5f9e"/>
          </linearGradient>
        </defs>
        <rect x="6" y="30" width="52" height="28" rx="3" fill="#1b0b2e"/>
        <circle class="g-rise" cx="32" cy="34" r="13" fill="url(#gtaSun)"/>
        <path d="M6 44h52M6 50h52" stroke="#ff4fd8" stroke-width="1.6" opacity=".55"/>
        <path d="M14 58c0-10 3-16 5-20M14 58c2-6 6-8 9-9M50 58c0-9-3-15-5-19" stroke="#0b0512" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <path class="g-flick" d="M44 8 38 18h5l-2 8 7-11h-5z" fill="#fff" opacity=".85"/>
      </svg>`
    },
    minecraft: {
      n: 'Minecraft',
      keys: ['minecraft', 'javaw', 'java'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <g class="g-bob">
          <rect x="14" y="24" width="36" height="28" rx="2" fill="#8b5a2b"/>
          <rect x="14" y="24" width="36" height="9" rx="2" fill="#4caf50"/>
          <rect x="20" y="36" width="8" height="8" fill="#6d4520"/>
          <rect x="34" y="42" width="10" height="6" fill="#6d4520"/>
          <rect x="38" y="28" width="6" height="5" fill="#7ccf5a"/>
        </g>
        <g class="g-drift">
          <rect x="40" y="8" width="16" height="7" rx="2" fill="#e9f2ff" opacity=".9"/>
          <rect x="46" y="6" width="9" height="5" rx="2" fill="#fff" opacity=".8"/>
        </g>
      </svg>`
    },
    roblox: {
      n: 'Roblox',
      keys: ['roblox', 'robloxplayer'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <g class="g-tilt" style="transform-origin:32px 32px">
          <rect x="17" y="17" width="30" height="30" rx="3" fill="#e2231a" transform="rotate(12 32 32)"/>
          <rect x="23" y="23" width="18" height="18" rx="2" fill="#fff" transform="rotate(12 32 32)"/>
        </g>
        <path class="g-spark" d="M50 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffe45e"/>
        <path class="g-spark d2" d="M12 44l1.4 4 4 1.4-4 1.4L12 55l-1.4-4.2-4-1.4 4-1.4z" fill="#00d9ff"/>
      </svg>`
    },
    rocketleague: {
      n: 'Rocket League',
      keys: ['rocketleague', 'rocket league'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <path class="g-flame" d="M8 40c6-2 10-6 14-12-1 8 2 11 6 13-2-6 1-11 4-14 0 7 4 9 8 11 3-4 4-8 4-12 4 6 8 9 12 10-4 6-10 9-18 9H20c-5 0-9-2-12-5z" fill="#ff7a3c"/>
        <circle cx="42" cy="24" r="12" fill="#e8f0ff"/>
        <circle cx="42" cy="24" r="12" fill="none" stroke="#2f5bff" stroke-width="2" opacity=".6"/>
        <path d="M36 18h12M36 24h12M36 30h12" stroke="#2f5bff" stroke-width="1.4" opacity=".5"/>
      </svg>`
    },
    apex: {
      n: 'Apex Legends',
      keys: ['apex', 'r5apex'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 8 54 46H10Z" fill="none" stroke="#da292a" stroke-width="3" stroke-linejoin="round"/>
        <path class="g-pulse" d="M32 20 44 42H20Z" fill="#da292a" opacity=".9"/>
        <path d="M32 28v10" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
        <g class="g-scan" stroke="#fff" stroke-width="1.2" opacity=".55">
          <path d="M12 54h40"/>
        </g>
      </svg>`
    },
    cod: {
      n: 'Call of Duty',
      keys: ['call of duty', 'warzone', 'modernwarfare', 'cod', 'codmw'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <g class="g-pulse">
          <circle cx="32" cy="32" r="20" fill="none" stroke="#b8c4d8" stroke-width="2" opacity=".45"/>
          <circle cx="32" cy="32" r="11" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/>
        </g>
        <path d="M32 6v14M32 44v14M6 32h14M44 32h14" stroke="#e8eefc" stroke-width="2.2" stroke-linecap="round"/>
        <circle class="g-blink" cx="32" cy="32" r="2.6" fill="#ff3b30"/>
      </svg>`
    },
    overwatch: {
      n: 'Overwatch 2',
      keys: ['overwatch'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <g class="g-spin" style="transform-origin:32px 32px">
          <path d="M32 8 46 22 32 56 18 22Z" fill="none" stroke="#f99e1a" stroke-width="3" stroke-linejoin="round"/>
          <path d="M18 22h28" stroke="#f99e1a" stroke-width="2" opacity=".7"/>
        </g>
        <circle cx="32" cy="27" r="5" fill="#f99e1a" opacity=".9"/>
      </svg>`
    },
    freefire: {
      n: 'Free Fire',
      keys: ['freefire', 'free fire', 'garena'],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="21" fill="none" stroke="#ff8a00" stroke-width="2" opacity=".55"/>
        <path class="g-flame" d="M32 12c7 8 4 12 9 16 3-3 3-6 3-6 5 6 6 11 6 14 0 9-8 16-18 16S14 45 14 36c0-6 4-10 8-14-1 5 1 8 4 9-3-8 1-13 6-19z" fill="#ff6a00"/>
        <path d="M32 30c3 4 2 6 4 8 2-2 2-3 2-3 2 3 3 5 3 7 0 4-4 7-9 7s-9-3-9-7c0-3 2-5 4-7-1 3 1 4 2 5-2-4 0-7 3-10z" fill="#ffe45e" opacity=".9"/>
      </svg>`
    },
    fallback: {
      n: 'Jogando',
      keys: [],
      art: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="10" y="22" width="44" height="24" rx="12" fill="#2a1a52"/>
        <rect x="10" y="22" width="44" height="24" rx="12" fill="none" stroke="#8b6bff" stroke-width="2" opacity=".8"/>
        <g class="g-pulse" fill="#8b6bff">
          <circle cx="24" cy="34" r="2.6"/><circle cx="31" cy="34" r="2.6"/><circle cx="38" cy="34" r="2.6"/>
        </g>
        <circle class="g-blink" cx="46" cy="30" r="2.2" fill="#35e0ff"/>
      </svg>`
    }
  };

  const norm = (s) =>
    String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  function idOf(name) {
    const t = norm(name);
    if (!t) return '';
    for (const id in GAMES) {
      const g = GAMES[id];
      if (!g.keys.length) continue;
      for (const k of g.keys) {
        const kn = norm(k);
        if (!kn) continue;
        if (t === kn || t.includes(kn)) return id;
      }
    }
    return '';
  }

  function label(name) {
    const id = idOf(name);
    return id ? GAMES[id].n : String(name || '').slice(0, 32);
  }

  function art(name, size) {
    const id = idOf(name);
    const g = id ? GAMES[id] : GAMES.fallback;
    const s = Math.max(14, Math.min(160, Number(size) || 34));
    return `<span class="gart" data-g="${id || 'generic'}" style="--gs:${s}px" title="${label(name)}">${g.art}</span>`;
  }

  function chip(name, size) {
    return `<span class="gchip">${art(name, size || 20)}<b>${label(name)}</b></span>`;
  }

  /* ---------------- últimos jogos ---------------- */
  const KEY = 'tc_recent_games';
  const MAX = 8;

  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v.filter((x) => x && x.n) : [];
    } catch { return []; }
  }
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch {}
  }
  function push(name) {
    const n = String(name || '').trim().slice(0, 40);
    if (!n) return load();
    const id = idOf(n) || norm(n);
    const list = load().filter((x) => (idOf(x.n) || norm(x.n)) !== id);
    list.unshift({ n, ts: Date.now() });
    const out = list.slice(0, MAX);
    save(out);
    return out;
  }
  function recent() {
    return load();
  }

  const listeners = [];
  function onGame(cb) {
    if (typeof cb === 'function') listeners.push(cb);
  }
  function emit(name) {
    push(name);
    listeners.forEach((cb) => { try { cb(name); } catch {} });
  }

  window.CriasGames = {
    GAMES, norm, id: idOf, label, art, chip,
    push, recent, onGame, emit,
    ids: Object.keys(GAMES)
  };
})();
