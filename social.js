/* =====================================================================
   The Crias TV — camada social estilo Discord
   ---------------------------------------------------------------------
   Contas, amigos, servidores, canais de texto e voz, cargos e mensagens.

   Fala com a API em /api (netlify/functions/api.mjs) e reaproveita o que a
   página já tem: connect()/vJoin() pra voz, av() pra avatar, pres[] pra
   presença dos amigos.
   ===================================================================== */
(function () {
  'use strict';

  const el = (id) => document.getElementById(id);
  const has = (n) => typeof window[n] !== 'undefined';
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function say(t) {
    try { toast(t); } catch { /* sem toast, segue o jogo */ }
  }

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  const tokenStore = {
    get() { try { return localStorage.getItem('tc_api_token') || ''; } catch { return ''; } },
    set(v) { try { localStorage.setItem('tc_api_token', v); } catch {} },
    clear() { try { localStorage.removeItem('tc_api_token'); } catch {} }
  };

  const S = {
    token: tokenStore.get(),
    me: null,
    friends: [],
    incoming: [],
    outgoing: [],
    servers: [],
    dms: [],
    dmUnread: {},
    presence: [],
    srv: null,
    ch: null,
    mode: 'home', // home | text | dm | voice | friends
    vTab: 'stage',
    msgs: [],
    lastId: '',
    search: '',
    timer: 0,
    busy: false,
    voiceCh: null,
    voiceJoinedAt: 0,
    voiceConnecting: false,
    collapsed: store.get('tc_cat', {}),
    frTab: 'friends', // friends | online | all | pending | add
    frQuery: ''
  };

  /* ------------------------------------------------------------------ */
  /* API                                                                */
  /* ------------------------------------------------------------------ */
  const PUBLIC_ORIGIN = (() => {
    try { if (window.CRIAS_PUBLIC_ORIGIN) return String(window.CRIAS_PUBLIC_ORIGIN).replace(/\/$/, ''); } catch {}
    return location.protocol === 'file:' ? 'https://thecriastv.netlify.app' : location.origin;
  })();
  const API_BASE = (() => {
    try { if (window.CRIAS_API_BASE) return String(window.CRIAS_API_BASE).replace(/\/$/, '') + '/api'; } catch {}
    return location.protocol === 'file:' ? 'https://thecriastv.netlify.app/api' : '/api';
  })();
  async function api(path, opts) {
    opts = opts || {};
    const headers = {};
    if (opts.body) headers['content-type'] = 'application/json';
    if (S.token) headers.authorization = 'Bearer ' + S.token;
    let r;
    try {
      r = await fetch(API_BASE + path, {
        method: opts.method || 'GET',
        headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    } catch {
      throw new Error('Sem conexão com o servidor.');
    }
    let data = {};
    try { data = await r.json(); } catch {}
    if (r.status === 401 && S.me) signOutLocal();
    if (!r.ok) {
      const e = new Error(data.error || 'Erro ' + r.status);
      e.status = r.status;
      e.data = data;
      e.needVerify = !!data.needVerify;
      e.email = data.email || '';
      e.name = data.name || '';
      e.tag = data.tag || '';
      e.wait = Number(data.wait) || 0;
      throw e;
    }
    return data;
  }

  /* ------------------------------------------------------------------ */
  /* convites por link (estilo Discord)                                 */
  /* ------------------------------------------------------------------ */
  const inviteUrl = (code) => PUBLIC_ORIGIN + '/convite/' + encodeURIComponent(code);
  const appInviteUrl = (code) => 'thecrias://convite/' + encodeURIComponent(code);
  /* só o app novo sabe abrir thecrias://; instaladores antigos continuam
     recebendo link https pra não quebrar. */
  const inDesktopApp = () => {
    try { return !!(window.criasDesktop && typeof window.criasDesktop.onInvite === 'function'); } catch { return false; }
  };
  const inDesktopShell = () => {
    try { return !!(window.criasDesktop && window.criasDesktop.isDesktop); } catch { return false; }
  };

  async function createInvite(opts) {
    const d = await api('/invites', {
      method: 'POST',
      body: {
        kind: opts.kind,
        target: opts.target || '',
        serverId: opts.serverId || '',
        channelId: opts.channelId || '',
        expiresIn: opts.expiresIn != null ? opts.expiresIn : 864e5,
        maxUses: opts.maxUses || 0
      }
    });
    const webUrl = inviteUrl(d.invite.code);
    const appUrl = appInviteUrl(d.invite.code);
    /* no app, o link principal já é o thecrias:// (abre o app, não o
       navegador); o link https fica como reserva pra quem não instalou. */
    return Object.assign({}, d.invite, {
      webUrl,
      appUrl,
      url: inDesktopApp() ? appUrl : webUrl
    });
  }
  async function previewInvite(code) {
    const d = await api('/invites/' + encodeURIComponent(code));
    return d.invite;
  }
  async function acceptInvite(code) {
    return api('/invites/' + encodeURIComponent(code) + '/join', { method: 'POST' });
  }
  function inviteCodeFromUrl() {
    const m = location.pathname.match(/\/convite\/([A-Za-z0-9_-]{4,40})\/?$/);
    if (m) return m[1];
    const q = new URLSearchParams(location.search);
    const c = q.get('convite') || q.get('invite');
    if (c) return c;
    const h = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    return h.get('convite') || h.get('invite') || '';
  }

  function inviteCodeFromLink(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    /* thecrias://convite/CODIGO (o "convite" vira o host na URL) */
    const app = s.match(/^thecrias:\/\/(?:convite|invite)\/([A-Za-z0-9_-]{4,40})\/?$/i);
    if (app) return app[1];
    try {
      const u = new URL(s, location.origin);
      const m = u.pathname.match(/\/convite\/([A-Za-z0-9_-]{4,40})\/?$/);
      if (m) return m[1];
      const q = u.searchParams.get('convite') || u.searchParams.get('invite');
      if (q) return q;
      const h = new URLSearchParams((u.hash || '').replace(/^#/, ''));
      return h.get('convite') || h.get('invite') || '';
    } catch {
      return '';
    }
  }

  let pendingInvite = '';
  let pendingAppInvite = '';
  let socialBooted = false;

  /** convite que chegou pelo link thecrias:// (Windows abriu o app) */
  function openIncomingInvite(code) {
    code = String(code || '').trim();
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(code)) return;
    /* o app pode receber o link antes de terminar de carregar a conta */
    if (!socialBooted) { pendingAppInvite = code; return; }
    try { clearInviteParams(); } catch {}
    if (!S.me) {
      pendingInvite = code;
      authModal('login');
      return;
    }
    openInviteLanding(code);
  }

  function flushAppInvite() {
    socialBooted = true;
    if (!pendingAppInvite) return;
    const code = pendingAppInvite;
    pendingAppInvite = '';
    openIncomingInvite(code);
  }

  /** tira o convite da URL sem recarregar a página */
  function clearInviteParams() {
    try {
      const clean = new URL(location.href);
      clean.searchParams.delete('convite');
      clean.searchParams.delete('invite');
      history.replaceState(null, '', clean.pathname + (clean.search || '') + (clean.hash || ''));
    } catch {}
  }

  /** abre a tela de aceitar convite (o link cai aqui) */
  async function openInviteLanding(code) {
    if (!code) return;
    if (el('inviteLanding')) el('inviteLanding').remove();
    const bg = document.createElement('div');
    bg.id = 'inviteLanding';
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal invLanding"><div class="invLoad">Carregando convite…</div></div>`;
    document.body.appendChild(bg);
    const close = () => {
      bg.remove();
      clearInviteParams();
      /* visitante que dispensou o convite volta para a landing;
         quem já tem conta continua no app. */
      if (!S.me) {
        try { if (window.__criasShowLanding) window.__criasShowLanding(); } catch {}
      }
    };
    bg.onclick = (e) => { if (e.target === bg) close(); };

    let inv;
    try {
      inv = await previewInvite(code);
    } catch (e) {
      bg.querySelector('.invLanding').innerHTML = `
        <h3>Convite inválido</h3>
        <p class="muted">${esc(e.message || 'Esse link não existe ou foi revogado.')}</p>
        <button class="pri" id="invGoHome">Ir para o início</button>`;
      el('invGoHome').onclick = close;
      return;
    }

    const srv = inv.server;
    const title = srv ? srv.name : 'Sala de ' + (inv.inviter ? inv.inviter.name : 'alguém');
    const sub = srv
      ? `${srv.members} ${srv.members === 1 ? 'membro' : 'membros'}${inv.channel ? ' · #' + inv.channel.name : ''}`
      : 'Chamada de vídeo e voz';
    const inviter = inv.inviter
      ? `<div class="invWho">${avHTML(inv.inviter, 34)}<div><b${inv.inviter.color ? ` style="color:${esc(inv.inviter.color)}"` : ''}>${esc(inv.inviter.name)}</b><small>#${esc(inv.inviter.tag)} te convidou</small></div></div>`
      : '';

    bg.querySelector('.invLanding').innerHTML = `
      <div class="invTop">
        ${srv && srv.icon ? `<span class="invIcon">${esc(srv.icon)}</span>` : `<span class="invIcon invIconTxt">${esc((title || '?')[0].toUpperCase())}</span>`}
        <div class="invTopTxt"><h3>${esc(title)}</h3><p class="muted">${esc(sub)}</p></div>
      </div>
      <div class="invBody">
        <p>Você foi convidado para <b>${srv ? 'entrar no servidor' : 'entrar na sala'}</b>.</p>
        ${inviter}
        ${inv.valid ? '' : `<p class="invBad">${inv.expired ? 'Esse convite expirou.' : 'Esse convite já atingiu o limite de usos.'}</p>`}
      </div>
      <div class="invFoot">
        <button id="invCancel">Agora não</button>
        ${inDesktopShell() ? '' : '<button id="invOpenApp">Abrir no aplicativo</button>'}
        <button class="pri" id="invAccept" ${inv.valid ? '' : 'disabled'}>${srv ? 'Entrar no servidor' : 'Entrar na sala'}</button>
      </div>`;
    el('invCancel').onclick = close;
    const openApp = el('invOpenApp');
    if (openApp) openApp.onclick = () => { try { location.href = appInviteUrl(code); } catch {} };
    if (!inv.valid) return;

    el('invAccept').onclick = async () => {
      if (!S.me) {
        pendingInvite = code;
        close();
        return authModal('login');
      }
      const btn = el('invAccept');
      btn.disabled = true;
      btn.textContent = 'Entrando…';
      try {
        await joinInvite(code);
        close();
      } catch (e) {
        btn.disabled = false;
        btn.textContent = srv ? 'Entrar no servidor' : 'Entrar na sala';
        say(e.message);
      }
    };
  }

  /** aceita o convite e já abre o servidor/canal/sala */
  async function joinInvite(code) {
    const d = await acceptInvite(code);
    if (d.server) {
      await refreshAll();
      S.srv = d.server;
      S.mode = 'text';
      renderGuilds();
      renderChannels();
      const ch = (d.server.channels || []).find((c) => c.id === d.channelId);
      if (ch) {
        if (ch.type === 'voice') joinVoice(ch);
        else openText(ch);
      } else {
        const first = (d.server.channels || []).find((c) => c.type === 'text');
        if (first) openText(first);
      }
    }
    if (d.room && !(d.server && d.channelId)) {
      try { joinRoom(d.room); } catch {}
    }
    clearInviteParams();
    say(d.server ? 'Você entrou em ' + d.server.name + '!' : 'Você entrou na sala!');
    return d;
  }

  /** modal de criar link de convite */
  function openInviteModal(opts) {
    opts = opts || {};
    if (!S.me) return authModal('login');
    const isServer = opts.kind === 'servidor';
    if (el('inviteCreate')) el('inviteCreate').remove();
    const bg = document.createElement('div');
    bg.id = 'inviteCreate';
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal invCreate">
      <h3>${isServer ? 'Convidar para o servidor' : 'Convidar para a sala'}</h3>
      <p class="muted">${isServer
        ? 'Gere um link e mande pra quem você quiser. Quem abrir entra no servidor.'
        : 'Gere um link e mande pra quem você quiser. Quem abrir cai direto na sala.'}</p>
      <div class="invOpts">
        <label>Expira em
          <select id="invExp">
            <option value="3600000">1 hora</option>
            <option value="86400000" selected>24 horas</option>
            <option value="604800000">7 dias</option>
            <option value="0">Nunca</option>
          </select>
        </label>
        <label>Máximo de usos
          <select id="invUses">
            <option value="0" selected>Sem limite</option>
            <option value="1">1 uso</option>
            <option value="5">5 usos</option>
            <option value="10">10 usos</option>
            <option value="25">25 usos</option>
          </select>
        </label>
      </div>
      <button class="pri" id="invGen">Gerar link de convite</button>
      <div class="invResult hidden" id="invResult">
        <div class="invLinkRow"><input id="invLink" readonly><button id="invCopy">Copiar</button></div>
        <small class="muted" id="invMeta"></small>
      </div>
      <button class="ghost" id="invClose">Fechar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('invClose').onclick = close;

    el('invGen').onclick = async () => {
      const btn = el('invGen');
      btn.disabled = true;
      btn.textContent = 'Gerando…';
      try {
        const inv = await createInvite({
          kind: opts.kind,
          target: opts.target,
          serverId: opts.serverId,
          channelId: opts.channelId,
          expiresIn: Number(el('invExp').value) || 0,
          maxUses: Number(el('invUses').value) || 0
        });
        const box = el('invResult');
        box.classList.remove('hidden');
        el('invLink').value = inv.url;
        const meta = (inv.expiresAt ? 'Expira em ' + new Date(inv.expiresAt).toLocaleString('pt-BR') : 'Nunca expira')
          + (inv.maxUses ? ' · ' + inv.maxUses + ' usos' : ' · sem limite de usos')
          + (inv.appUrl && inv.url === inv.appUrl ? ' · abre direto no app' : '');
        el('invMeta').innerHTML = esc(meta) + (inv.webUrl && inv.webUrl !== inv.url
          ? ' · <a href="' + esc(inv.webUrl) + '" target="_blank" rel="noopener">link para navegador</a>'
          : '');
        try { await navigator.clipboard.writeText(inv.url); say('Link copiado!'); } catch { el('invLink').select(); }
        btn.textContent = 'Gerar outro link';
        btn.disabled = false;
      } catch (e) {
        btn.disabled = false;
        btn.textContent = 'Gerar link de convite';
        say(e.message);
      }
    };
    el('invCopy').onclick = async () => {
      const v = el('invLink').value;
      try { await navigator.clipboard.writeText(v); say('Link copiado!'); }
      catch { el('invLink').select(); }
    };
  }


  /* ------------------------------------------------------------------ */
  /* convite rápido para a call (estilo Discord)                         */
  /* ------------------------------------------------------------------ */
  function voiceRoomName(ch) {
    if (!S.srv || !ch) return '';
    return 'srv' + String(S.srv.id).replace(/[^a-z0-9]/gi, '') + String(ch.id).replace(/[^a-z0-9]/gi, '');
  }

  function openVoiceInvite(ch) {
    if (!S.me) return authModal('login');
    if (!S.srv) return;
    ch = ch || (S.srv.channels || []).find((c) => c.id === S.voiceCh);
    if (!ch) return say('Entre num canal de voz primeiro.');
    if (el('voiceInvite')) el('voiceInvite').remove();

    const presence = new Map((S.presence || []).map((u) => [u.uid, u]));
    const people = [];
    const seen = new Set();
    const add = (u, friend) => {
      if (!u || !u.id || u.id === S.me.id || seen.has(u.id)) return;
      seen.add(u.id);
      people.push({ u, friend });
    };
    const rank = (u) => {
      const p = presence.get(u.id);
      if (!p) return 5;
      if (p.status === 'idle') return 1;
      if (p.status === 'dnd') return 2;
      return 0;
    };
    const order = (a, b) => rank(a) - rank(b) || String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
    (S.friends || []).slice().sort(order).forEach((f) => add(f, true));
    (S.srv.members || []).slice().sort(order).forEach((m) => add(m, false));

    const bg = document.createElement('div');
    bg.id = 'voiceInvite';
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal voiceInvite">
      <div class="viHead">
        <span class="viChIcon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg></span>
        <div class="viHeadTx"><h3>Convidar para <b>${esc(ch.name)}</b></h3><p class="muted">Chame amigos ou membros do servidor para entrar na call.</p></div>
        <button type="button" class="viX" id="viClose" aria-label="Fechar">×</button>
      </div>
      <div class="viSearch">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>
        <input id="viSearch" placeholder="Buscar amigos ou membros" autocomplete="off">
      </div>
      <div class="viList" id="viList"></div>
      <div class="viLinkBox">
        <label for="viLink">Link do canal</label>
        <div class="viLinkRow">
          <input id="viLink" readonly value="" placeholder="Gerando link…">
          <button type="button" id="viCopy">Copiar</button>
        </div>
        <small class="muted" id="viHint">Quem abrir o link entra no servidor e cai direto nesse canal de voz.</small>
      </div>
    </div>`;
    document.body.appendChild(bg);

    let link = '';
    let linkWeb = '';
    let linkPromise = null;
    const ensureLink = () => {
      if (link) return Promise.resolve(link);
      if (!linkPromise) {
        linkPromise = createInvite({
          kind: 'sala',
          target: voiceRoomName(ch),
          serverId: S.srv && S.srv.id,
          channelId: ch.id,
          expiresIn: 864e5,
          maxUses: 0
        }).then((inv) => {
          link = inv.url;
          linkWeb = inv.webUrl || '';
          const inp = el('viLink');
          if (inp) inp.value = link;
          const hint = el('viHint');
          if (hint && linkWeb && linkWeb !== link) {
            hint.innerHTML = 'Abre direto no app. Sem o app instalado? <a href="' + esc(linkWeb) + '" target="_blank" rel="noopener">usar o link do navegador</a>.';
          }
          return link;
        }).catch((e) => {
          linkPromise = null;
          const hint = el('viHint');
          if (hint) hint.textContent = e.message || 'Não consegui gerar o link agora.';
          throw e;
        });
      }
      return linkPromise;
    };

    const renderList = () => {
      const box = el('viList');
      if (!box) return;
      const q = (el('viSearch').value || '').trim().toLowerCase();
      const list = people.filter(({ u }) => !q || ((u.name || '') + ' ' + (u.tag || '')).toLowerCase().includes(q));
      if (!list.length) {
        box.innerHTML = `<div class="viEmpty">${q ? 'Ninguém com esse nome.' : 'Nenhum amigo ou membro para convidar ainda.'}</div>`;
        return;
      }
      box.innerHTML = list.map(({ u, friend }, i) => {
        const p = presence.get(u.id);
        const st = p ? (p.status || 'online') : 'offline';
        const dot = st === 'idle' ? 'idle' : st === 'dnd' ? 'dnd' : p ? 'on' : 'off';
        const sub = p
          ? (st === 'idle' ? 'Ausente' : st === 'dnd' ? 'Não perturbe' : p.live ? 'Transmitindo agora' : p.vch ? 'Em um canal de voz' : 'Disponível')
          : (friend ? 'Amigo · offline' : 'Membro do servidor');
        return `<div class="viRow">
          <span class="viAv">${avHTML(u, 36)}<i class="viDot ${dot}"></i></span>
          <span class="viWho"><b>${esc(u.name)}</b><small>#${esc(u.tag || '')}${sub ? ' · ' + esc(sub) : ''}</small></span>
          <button type="button" class="viBtn" data-vi="${i}">Convidar</button>
        </div>`;
      }).join('');
      box.querySelectorAll('[data-vi]').forEach((b) => {
        const item = list[+b.dataset.vi];
        b.onclick = async () => {
          const u = item.u;
          b.disabled = true;
          b.textContent = 'Enviando…';
          try {
            const url = await ensureLink();
            const fallback = linkWeb && linkWeb !== url ? `\n\nSem o app instalado: ${linkWeb}` : '';
            await api('/dms/' + u.id + '/messages', {
              method: 'POST',
              body: { text: `🎧 Bora entrar na call de ${S.srv.name} — #${ch.name}?\n${url}${fallback}` }
            });
            b.textContent = 'Convidado ✓';
            b.classList.add('ok');
            say('Convite enviado para ' + u.name + '.');
          } catch (e) {
            b.disabled = false;
            b.textContent = 'Convidar';
            say(e.message || 'Não consegui enviar o convite.');
          }
        };
      });
    };

    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      bg.remove();
    };
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('viClose').onclick = close;
    document.addEventListener('keydown', onKey);
    el('viSearch').oninput = renderList;
    el('viSearch').onkeydown = (e) => { if (e.key === 'Escape') close(); };
    el('viCopy').onclick = async () => {
      const btn = el('viCopy');
      btn.disabled = true;
      try {
        const url = await ensureLink();
        try { await navigator.clipboard.writeText(url); say('Link copiado!'); }
        catch { const inp = el('viLink'); if (inp) { inp.select(); document.execCommand && document.execCommand('copy'); say('Link copiado!'); } }
      } catch {}
      btn.disabled = false;
    };
    renderList();
    setTimeout(() => { const s = el('viSearch'); if (s) s.focus(); }, 60);
    ensureLink().catch(() => {});
  }


  function hueOf(n) {
    try { if (typeof hue === 'function') return hue(n || '?'); } catch {}
    return '#8b6bff';
  }
  function initials(n) {
    const p = String(n || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }
  function avHTML(u, size) {
    const s = size || 34;
    const name = u.name || '?';
    if (u.avatar) {
      return `<span class="av" style="width:${s}px;height:${s}px"><img src="${esc(u.avatar)}" alt=""></span>`;
    }
    return `<span class="av" style="width:${s}px;height:${s}px;background:${hueOf(name)}">${esc(initials(name))}</span>`;
  }
  const hhmm = (ts) => {
    try { return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; }
  };

  /* ------------------------------------------------------------------ */
  /* login / conta                                                       */
  /* ------------------------------------------------------------------ */
  async function finishAuth(d, opts) {
    opts = opts || {};
    S.token = d.token;
    tokenStore.set(d.token);
    S.me = d.user;
    syncPoints();
    const a = el('socAuth');
    if (a) a.remove();
    await refreshAll();
    startPoints();
    try { window.dispatchEvent(new CustomEvent('crias:auth', { detail: { user: S.me } })); } catch {}
    if (opts.isNew) say('Conta criada: ' + d.user.name + '#' + d.user.tag);
    else if (opts.verified) say('E-mail confirmado. Bem-vindo, ' + d.user.name + '!');
    if (opts.mailSkipped) say('A confirmação por e-mail volta assim que o envio for configurado.');
    if (pendingInvite) {
      const invite = pendingInvite;
      pendingInvite = '';
      try { await joinInvite(invite); } catch (e) { say(e.message); }
    }
  }

  function verifyModal(opts) {
    opts = opts || {};
    const email = String(opts.email || '');
    if (el('socAuth')) el('socAuth').remove();
    const bg = document.createElement('div');
    bg.id = 'socAuth';
    bg.innerHTML = `
      <div class="card">
        <h2>Confirme seu e-mail</h2>
        <p>Enviamos um código de 6 dígitos para <b id="vfMail"></b>. Ele vale por 20 minutos.</p>
        <input id="vfCode" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" style="text-align:center;font-size:26px;letter-spacing:10px;font-weight:700">
        <div class="err" id="vfErr"></div>
        <button class="pri" id="vfGo">Confirmar e entrar</button>
        <button class="ghost" id="vfResend">Reenviar código</button>
        <button class="ghost" id="vfBack">Voltar</button>
      </div>`;
    document.body.appendChild(bg);
    el('vfMail').textContent = email;
    const err = (m) => { const e = el('vfErr'); if (e) e.textContent = m || ''; };
    let wait = 0;
    let timer = 0;
    const tick = () => {
      const b = el('vfResend');
      if (!b) { clearInterval(timer); return; }
      if (wait > 0) {
        b.disabled = true;
        b.textContent = 'Reenviar em ' + wait + 's';
        wait--;
      } else {
        b.disabled = false;
        b.textContent = 'Reenviar código';
      }
    };
    const startWait = (s) => {
      wait = Math.max(0, Number(s) || 0);
      clearInterval(timer);
      tick();
      timer = setInterval(tick, 1000);
    };
    const submit = async () => {
      const code = (el('vfCode').value || '').replace(/\D/g, '');
      if (code.length !== 6) return err('Digite os 6 dígitos do código.');
      const btn = el('vfGo');
      btn.disabled = true;
      btn.textContent = 'Confirmando…';
      try {
        const d = await api('/verify-email', { method: 'POST', body: { email, code } });
        clearInterval(timer);
        await finishAuth(d, { verified: true, isNew: !!opts.isNew });
      } catch (e) {
        err(e.message);
        if (el('vfGo')) {
          btn.disabled = false;
          btn.textContent = 'Confirmar e entrar';
        }
        if (e.status === 410 || e.status === 429) startWait(0);
      }
    };
    el('vfGo').onclick = submit;
    el('vfCode').onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    el('vfCode').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };
    el('vfResend').onclick = async () => {
      const b = el('vfResend');
      if (b.disabled) return;
      b.disabled = true;
      b.textContent = 'Enviando…';
      try {
        const d = await api('/resend-code', { method: 'POST', body: { email } });
        err('');
        say('Código enviado de novo para ' + email + '.');
        startWait(d.wait || 60);
      } catch (e) {
        err(e.message);
        if (e.wait) startWait(e.wait);
        else if (el('vfResend')) {
          b.disabled = false;
          b.textContent = 'Reenviar código';
        }
      }
    };
    el('vfBack').onclick = () => { clearInterval(timer); bg.remove(); authModal('login'); };
    bg.onclick = (e) => { if (e.target === bg) { clearInterval(timer); bg.remove(); } };
    setTimeout(() => { const c = el('vfCode'); if (c) c.focus(); }, 60);
  }

  function authModal(mode) {
    if (el('socAuth')) el('socAuth').remove();
    const reg = mode === 'register';
    const bg = document.createElement('div');
    bg.id = 'socAuth';
    bg.innerHTML = `
      <div class="card">
        <h2>${reg ? 'Criar sua conta' : 'Entrar na sua conta'}</h2>
        <p>${reg
          ? 'Sua conta guarda seus amigos, servidores e mensagens. Se a confirmação por e-mail estiver ativa, enviaremos um código.'
          : 'Use o nome e a tag que aparecem no seu perfil.'}</p>
        <input id="auName" placeholder="Seu nome" maxlength="20" autocomplete="username">
        ${reg
          ? '<input id="auEmail" type="email" placeholder="Seu e-mail" maxlength="120" autocomplete="email">'
          : '<div class="two"><input id="auTag" placeholder="tag" maxlength="4" inputmode="numeric" autocomplete="off"></div>'}
        <input id="auPass" type="password" placeholder="Senha (6+ caracteres)" autocomplete="${reg ? 'new-password' : 'current-password'}">
        <div class="err" id="auErr"></div>
        <button class="pri" id="auGo">${reg ? 'Criar conta' : 'Entrar'}</button>
        <button class="ghost" id="auSwap">${reg ? 'Já tenho conta — entrar' : 'Não tenho conta — criar'}</button>
        <button class="ghost" id="auSkip">Agora não</button>
      </div>`;
    document.body.appendChild(bg);

    const err = (m) => { const e = el('auErr'); if (e) e.textContent = m || ''; };
    const submit = async () => {
      const name = (el('auName').value || '').trim();
      const pass = el('auPass').value || '';
      const tag = reg ? '' : (el('auTag').value || '').trim();
      const email = reg ? (el('auEmail').value || '').trim() : '';
      if (name.length < 3) return err('Nome muito curto.');
      if (reg && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err('Digite um e-mail válido.');
      if (pass.length < 6) return err('Senha precisa de 6 caracteres.');
      const btn = el('auGo');
      btn.disabled = true;
      btn.textContent = 'Aguarde…';
      try {
        const code = (typeof MYCODE !== 'undefined' && MYCODE) || '';
        const d = await api(reg ? '/register' : '/login', { method: 'POST', body: { name, tag, pass, code, email } });
        if (d.needVerify) {
          bg.remove();
          say('Código enviado para ' + d.email + '.');
          verifyModal({ email: d.email, name: d.name, tag: d.tag, isNew: true });
          return;
        }
        await finishAuth(d, { isNew: reg, mailSkipped: !!d.mailSkipped });
      } catch (e) {
        if (e.needVerify) {
          bg.remove();
          verifyModal({ email: e.email, name: e.name, tag: e.tag, isNew: false });
          return;
        }
        err(e.message);
        if (el('auGo')) {
          btn.disabled = false;
          btn.textContent = reg ? 'Criar conta' : 'Entrar';
        }
      }
    };

    el('auGo').onclick = submit;
    el('auPass').onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    el('auSwap').onclick = () => authModal(reg ? 'login' : 'register');
    el('auSkip').onclick = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) bg.remove(); };
    setTimeout(() => { const n = el('auName'); if (n) n.focus(); }, 60);
  }

  function signOutLocal() {
    /* avisa o servidor e derruba a call ANTES de apagar o token; sem isso
       a pessoa ficava "online" por até 3 minutos e seguia no LiveKit. */
    try {
      if (S.token) api('/presence', {
        method: 'POST',
        body: { live: false, room: false, srv: '', vch: '', game: '', mute: false, status: 'online' }
      });
    } catch {}
    try { if (S.voiceCh || (typeof lk !== 'undefined' && lk)) leaveVoice(); } catch {}
    S.token = '';
    tokenStore.clear();
    S.me = null;
    S.friends = [];
    S.incoming = [];
    S.outgoing = [];
    S.servers = [];
    S.dms = [];
    S.srv = null;
    S.ch = null;
    try { stopPoll(); } catch {}
    try { stopPresenceSync(); } catch {}
    try { stopMemberSync(); } catch {}
    try { stopInboxSync(); } catch {}
    try { localStorage.removeItem('tc_user'); } catch {}
    try { user = null; } catch {}
    try { const np = document.getElementById('nickPrompt'); if (np) np.remove(); } catch {}
    syncPoints();
    renderGuilds();
    renderChannels();
    try { socHome(); } catch {}
    try { if (typeof renderUser === 'function') renderUser(); } catch {}
    try { window.criasUI && window.criasUI.enhanceDock(); } catch {}
    try { window.dispatchEvent(new Event('crias:logout')); } catch {}
  }

  /* ------------------------------------------------------------------ */
  /* carregar tudo                                                       */
  /* ------------------------------------------------------------------ */
  /* espelha a conta no usuário local (pra perfil e presença funcionarem) */
  function syncLocalUser() {
    try {
      if (!S.me) return;
      const next = {
        name: S.me.name,
        avatar: S.me.avatar || '',
        did: (typeof user !== 'undefined' && user && user.did) || ''
      };
      const changed =
        typeof user === 'undefined' || !user ||
        user.name !== next.name || user.avatar !== next.avatar || user.did !== next.did;
      if (typeof user === 'undefined' || !user) {
        try { user = next; } catch {}
      } else if (changed) {
        user.name = next.name;
        user.avatar = next.avatar;
        user.did = next.did;
      }
      if (changed) {
        try { store.set('tc_user', user); } catch {}
        if (typeof renderUser === 'function') renderUser();
        if (typeof renderProfile === 'function') renderProfile();
      }
    } catch {}
  }

  /* espelha os amigos da conta na lista local (usada pela ATIVO AGORA) */
  function syncLocalFriends() {
    try {
      if (typeof friends === 'undefined' || !Array.isArray(friends)) return;
      const fromApi = (S.friends || [])
        .filter((f) => f.code)
        .map((f) => ({ n: f.name, c: f.code, ph: f.avatar || '', id: f.id }));
      const codes = new Set(fromApi.map((x) => x.c));
      const locals = friends.filter((f) => !f.id && !codes.has(f.c));
      friends = locals.concat(fromApi);
      if (typeof renderFriends === 'function') renderFriends();
    } catch {}
  }

  /* ------------------------------------------------------------------ */
  /* presença no servidor (não depende do P2P)                          */
  /* ------------------------------------------------------------------ */
  let presenceTimer = 0;
  let memberTimer = 0;
  let presenceSig = '';
  function statusNow() {
    try { if (typeof window.criasMyStatus === 'function') return window.criasMyStatus(); } catch {}
    try {
      const s = store.get('tc_status', 'online');
      return ['online', 'idle', 'dnd', 'invisible'].includes(s) ? s : 'online';
    } catch { return 'online'; }
  }
  function presenceState() {
    let live = false, game = '', mute = false, srv = '', vch = '';
    try { live = !!(typeof sharing !== 'undefined' && sharing); } catch {}
    try { srv = (S.srv && S.srv.id) || ''; vch = S.voiceCh || ''; } catch {}
    try { game = (typeof V !== 'undefined' && V.game) || ''; } catch {}
    try { mute = !!(typeof V !== 'undefined' && V.muted); } catch {}
    return { live, room: !!vch, srv, vch, game, mute, status: statusNow() };
  }
  async function presenceBeat() {
    if (!S.me || !S.token) return;
    try { await api('/presence', { method: 'POST', body: presenceState() }); } catch {}
  }
  async function presencePoll() {
    if (!S.me || !S.token) return;
    try {
      const d = await api('/presence');
      const list = d.online || [];
      S.presence = list;
      const stamp = Date.now();
      if (typeof pres !== 'undefined') {
        /* quem veio do servidor e sumiu da lista não pode continuar
           "online" eternamente. presas do P2P (sem _srv) ficam. */
        Object.keys(pres).forEach((k) => {
          if (pres[k] && pres[k]._srv && !list.some((u) => u.code === k)) delete pres[k];
        });
        list.forEach((u) => {
          if (!u.code) return;
          pres[u.code] = Object.assign({}, pres[u.code] || {}, {
            t: stamp,
            _srv: true,
            live: !!u.live,
            room: !!u.room,
            g: u.game || '',
            status: u.status || 'online',
            srv: u.srv || '',
            vch: u.vch || '',
            mute: !!u.mute
          });
        });
        try { savePres(); } catch {}
      }
      const sig = list
        .map((u) => [u.uid, u.status, u.live ? 1 : 0, u.room ? 1 : 0, u.vch, u.mute ? 1 : 0, u.game].join(':'))
        .sort()
        .join('|');
      if (sig !== presenceSig) {
        presenceSig = sig;
        try { renderFriends(); } catch {}
        try { renderMembers(); } catch {}
        try { renderChannels(); } catch {}
        try { renderDmList(); } catch {}
      }
      if (S.voiceCh) { try { renderVoiceView(); } catch {} }
    } catch {}
  }
  function startPresenceSync() {
    if (!S.me || !S.token) return;
    if (!presenceTimer) {
      presenceTimer = setInterval(() => {
        /* o app minimizado continua online: quem manda o status é o usuário,
           não a visibilidade da janela. */
        presenceBeat();
        presencePoll();
      }, 20000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { presenceBeat(); presencePoll(); }
      });
      window.addEventListener('online', () => { presenceBeat(); presencePoll(); });
    }
    presenceBeat();
    presencePoll();
  }
  function stopPresenceSync() {
    if (presenceTimer) clearInterval(presenceTimer);
    presenceTimer = 0;
    presenceSig = '';
    S.presence = [];
  }
  /* o servidor não tem websocket: sem isso, quem saiu continuava na lista
     de membros até você reabrir o servidor. */
  function startMemberSync() {
    if (!S.me || !S.token) return;
    if (!memberTimer) {
      memberTimer = setInterval(() => {
        if (S.srv) reloadServer().catch(() => {});
      }, 8000);
    }
  }
  function stopMemberSync() {
    if (memberTimer) clearInterval(memberTimer);
    memberTimer = 0;
  }

  /* ------------------------------------------------------------------ */
  /* aviso de novas DMs/convites                                        */
  /* ------------------------------------------------------------------ */
  let inboxTimer = 0;
  let inboxAfter = 0;
  let inboxFirst = true;
  let inboxBusy = false;

  function isInviteText(text) {
    return /🎧|Bora entrar na call|\/convite\/|thecrias:\/\//i.test(String(text || ''));
  }

  function dmNotify(m, invite) {
    const peer = m.peer || {};
    const who = peer.name || 'Alguém';
    const preview = String(m.text || '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)[0] || 'Nova mensagem';
    try { if (window.criasDesktop && window.criasDesktop.notify) window.criasDesktop.notify(invite ? 'Convite para a call' : who, preview); } catch {}
    const box = document.createElement('div');
    box.className = 'dmToast';
    box.innerHTML = `<span class="dmToastAv">${avHTML(peer, 34)}</span>
      <span class="dmToastTx"><b>${esc(who)}</b><small>${esc(preview.slice(0, 110))}</small></span>
      <button type="button" class="dmToastGo">${invite ? 'Ver convite' : 'Abrir'}</button>
      <button type="button" class="dmToastX" aria-label="Fechar">×</button>`;
    document.body.appendChild(box);
    const close = () => { try { box.remove(); } catch {} };
    box.querySelector('.dmToastX').onclick = close;
    box.querySelector('.dmToastGo').onclick = () => {
      close();
      if (peer.id) openDM(peer);
    };
    setTimeout(close, 14000);
  }

  async function pollInbox() {
    if (!S.me || !S.token || inboxBusy) return;
    inboxBusy = true;
    try {
      const d = await api('/inbox?after=' + encodeURIComponent(String(inboxAfter || 0)));
      const messages = d.messages || [];
      let maxTs = inboxAfter;
      for (const m of messages) {
        if (!m || !m.peer) continue;
        const peer = m.peer;
        maxTs = Math.max(maxTs, Number(m.ts) || 0);
        const old = (S.dms || []).find((x) => x.id === peer.id);
        const row = Object.assign({}, old || {}, peer);
        S.dms = [row].concat((S.dms || []).filter((x) => x.id !== peer.id));
        const mine = String(m.from || '') === String(S.me.id);
        const viewing = S.mode === 'dm' && S.ch && String(S.ch.uid) === String(peer.id);
        if (!mine && !viewing) {
          const invite = isInviteText(m.text);
          const recentInvite = invite && Date.now() - (Number(m.ts) || 0) < 5 * 60e3;
          /* mensagens antigas viram badge; só as novas (ou um convite
             recente) disparam aviso na tela/notificação do Windows. */
          S.dmUnread[peer.id] = (S.dmUnread[peer.id] || 0) + 1;
          if (!inboxFirst || recentInvite) dmNotify(m, invite);
        }
        if (viewing && !mine) {
          try { await loadMsgs(); } catch {}
        }
      }
      if (messages.length) {
        try { renderDmList(); } catch {}
        try { if (S.mode === 'friends') renderActiveNow(); } catch {}
      }
      /* o relógio do servidor evita perder mensagem por diferença de fuso */
      inboxAfter = Math.max(maxTs, Number(d.now) || 0);
    } catch {}
    inboxFirst = false;
    inboxBusy = false;
  }

  function startInboxSync() {
    if (!S.me || !S.token) return;
    if (!inboxTimer) {
      /* continua consultando minimizado: o aviso também vira notificação
         nativa do Windows, então o convite chega na hora mesmo em segundo
         plano. */
      inboxTimer = setInterval(pollInbox, 5000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) pollInbox();
      });
      window.addEventListener('online', () => pollInbox());
    }
    pollInbox();
  }

  function stopInboxSync() {
    if (inboxTimer) clearInterval(inboxTimer);
    inboxTimer = 0;
    inboxAfter = 0;
    inboxFirst = true;
    inboxBusy = false;
    S.dmUnread = {};
  }

  async function refreshAll() {
    if (!S.token) { renderGuilds(); renderChannels(); return; }
    try {
      const d = await api('/me');
      S.me = d.user;
      syncPoints();
      syncLocalUser();
      S.friends = d.friends || [];
      S.incoming = d.incoming || [];
      S.outgoing = d.outgoing || [];
      S.servers = d.servers || [];
      S.dms = d.dms || [];
      syncLocalFriends();
      // o código da conta é a identidade canônica: cada conta tem o seu,
      // mesmo quando várias pessoas usam o mesmo navegador. o código local
      // (MYCODE) só vale como presença de visitante ou de contas antigas.
      const code = (typeof MYCODE !== 'undefined' && MYCODE) || '';
      const accountCode = String(S.me.code || '').toUpperCase();
      if (accountCode && accountCode !== code) {
        try { window.dispatchEvent(new CustomEvent('crias:account-code', { detail: { code: accountCode } })); } catch {}
      } else if (!accountCode && code) {
        try {
          const d = await api('/me', { method: 'PATCH', body: { code } });
          if (d.user) S.me.code = d.user.code || code;
        } catch {}
      }
      renderGuilds();
      if (S.mode === 'friends') renderFriends();
      if (S.srv) await reloadServer();
      else renderChannels();
      renderRecentGames();
      startPresenceSync();
      startMemberSync();
      startInboxSync();
    } catch (e) {
      if (e.status === 401) { signOutLocal(); renderGuilds(); }
    }
  }

  async function reloadServer() {
    if (!S.srv) return;
    const id = S.srv.id;
    try {
      const d = await api('/servers/' + id);
      /* a resposta pode chegar depois de a pessoa sair do servidor; nesse
         caso ela não pode ressuscitar a tela antiga. */
      if (!S.srv || S.srv.id !== id) return;
      S.srv = d.server;
      const still = (S.srv.channels || []).find((c) => S.ch && c.id === S.ch.id);
      if (still) S.ch = still;
      renderGuilds();
      renderChannels();
      if (S.mode === 'text') renderChannelHeader();
      if (S.mode === 'text') renderMembers();
    } catch (e) {
      if (!S.srv || S.srv.id !== id) return;
      if (e.status === 403 || e.status === 404) {
        /* expulso, servidor apagado ou removido: não pode continuar na
           call ouvindo/transmitindo para quem ficou. */
        S.srv = null;
        S.ch = null;
        try { await leaveVoice(); } catch {}
        renderGuilds();
        renderChannels();
        say('Você não está mais nesse servidor.');
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Cria-Points                                                        */
  /* ------------------------------------------------------------------ */
  let pointsBeatBusy = false;
  let pointsTimer = null;

  function syncPoints() {
    try {
      window.CRIAS_POINTS = (S.me && Math.max(0, Number(S.me.points) || 0)) || 0;
      window.CRIAS_UNLOCKED = (S.me && Array.isArray(S.me.unlocked)) ? S.me.unlocked.slice() : [];
      window.dispatchEvent(new CustomEvent('crias:points', {
        detail: { points: window.CRIAS_POINTS, unlocked: window.CRIAS_UNLOCKED }
      }));
    } catch {}
  }

  async function pointsHeartbeat() {
    if (!S.token || pointsBeatBusy || document.hidden) return null;
    pointsBeatBusy = true;
    try {
      const d = await api('/points/heartbeat', { method: 'POST' });
      if (S.me) {
        S.me.points = d.points;
        S.me.unlocked = d.unlocked || [];
      }
      syncPoints();
      try { if (window.criasUI && window.criasUI.onPoints) window.criasUI.onPoints(); } catch {}
      return d;
    } catch {
      return null;
    } finally {
      pointsBeatBusy = false;
    }
  }

  async function buyItem(itemId) {
    const d = await api('/points/buy', { method: 'POST', body: { itemId } });
    if (S.me) {
      S.me.points = d.points;
      S.me.unlocked = d.unlocked || [];
    }
    syncPoints();
    return d;
  }

  function startPoints() {
    if (pointsTimer) return;
    pointsHeartbeat();
    pointsTimer = setInterval(() => {
      if (!document.hidden) pointsHeartbeat();
    }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pointsHeartbeat();
    });
  }

  /* ------------------------------------------------------------------ */
  /* trilho de servidores                                               */
  /* ------------------------------------------------------------------ */
  function renderGuilds() {
    const g = el('guilds');
    if (!g) return;
    let h = `<button class="guild home${S.mode === 'home' || S.mode === 'friends' ? ' on' : ''}" id="gHome" title="Início">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
      </button><div class="gsep"></div>`;

    (S.servers || []).forEach((s) => {
      const on = S.srv && S.srv.id === s.id;
      const icon = String(s.icon || '');
      const face = icon.startsWith('http') || icon.startsWith('data:')
        ? `<img src="${esc(icon)}" alt="">`
        : esc(icon || (s.name || '?').slice(0, 2).toUpperCase());
      h += `<button class="guild${on ? ' on' : ''}" data-srv="${esc(s.id)}" title="${esc(s.name)}">${face}</button>`;
    });

    h += `<div class="gsep"></div>
      <button class="guild add" id="gAdd" title="Criar ou entrar num servidor">+</button>`;
    g.innerHTML = h;

    el('gHome').onclick = () => socHome();
    const add = el('gAdd');
    if (add) add.onclick = addServerModal;
    g.querySelectorAll('[data-srv]').forEach((b) => {
      b.onclick = () => openServer(b.dataset.srv);
    });
  }

  /* ------------------------------------------------------------------ */
  /* lista de canais                                                    */
  /* ------------------------------------------------------------------ */
  function voiceMembersFor(chId) {
    const out = [];
    const seen = new Set();
    const add = (p, isMe) => {
      if (!p) return;
      let muted = false;
      let live = false;
      try {
        const pub = typeof pubOf === 'function' ? pubOf(p, LK.Track.Source.Microphone) : null;
        muted = !!(pub && pub.isMuted);
        live = !!(pubOf(p, LK.Track.Source.ScreenShare) || pubOf(p, LK.Track.Source.Camera));
      } catch {}
      const id = p.identity || (isMe ? 'me' : '');
      if (id) seen.add(id);
      out.push({
        id,
        name: (isMe && S.me && S.me.name) || p.name || p.identity || 'Você',
        avatar: isMe && S.me ? S.me.avatar : '',
        me: isMe,
        muted,
        live
      });
    };
    const current = !!(S.voiceCh && S.voiceCh === chId);
    try {
      if (current && typeof lk !== 'undefined' && lk) {
        add(lk.localParticipant, true);
        lk.remoteParticipants.forEach((p) => add(p, false));
      }
    } catch {}
    /* com o LiveKit conectado, o roster do canal atual é a fonte da verdade */
    if (current && typeof lk !== 'undefined' && lk) return out;
    /* quem está em outros canais aparece pela presença do servidor */
    const srvId = (S.srv && S.srv.id) || '';
    (S.presence || []).forEach((u) => {
      if (!u || !u.uid) return;
      if (srvId && u.srv !== srvId) return;
      if (u.vch !== chId) return;
      if (seen.has(u.uid)) return;
      const mine = !!(S.me && u.uid === S.me.id);
      seen.add(u.uid);
      out.push({
        id: u.uid,
        name: u.name || 'Alguém',
        avatar: u.avatar || '',
        me: mine,
        muted: !!u.mute,
        live: !!u.live,
        fromServer: true
      });
    });
    return out;
  }

  function voiceTimerText() {
    if (!S.voiceJoinedAt) return '';
    const sec = Math.max(0, Math.floor((Date.now() - S.voiceJoinedAt) / 1000));
    const h = String(Math.floor(sec / 3600)).padStart(2, '0');
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return h + ':' + m + ':' + s;
  }

  function renderChannels() {
    const nav = el('nav');
    const wrap = el('chanWrap');
    if (!nav || !wrap) return;

    if (!S.srv) {
      nav.classList.remove('tcs-srv');
      renderDmNav();
      return;
    }
    nav.classList.remove('tcs-dm');
    nav.classList.add('tcs-srv');

    const canManage = S.srv.me && (S.srv.me.manageChannels || S.srv.me.admin);
    let h = `<div class="srvHead">
      <button class="srvName" id="srvMenuBtn" title="Menu do servidor">
        <b>${esc(S.srv.name)}</b>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <button class="ic" id="srvInvite" title="Convidar pessoas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M19 8v6M16 11h6"/></svg></button>
    </div><div class="chanScroll">`;

    const events = (S.srv.events || []).filter((e) => e.at > Date.now() - 36e5).slice(0, 3);
    if (events.length) {
      h += `<div class="srvRow" id="srvEventsRow" title="Eventos do servidor">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>
        <span>Eventos</span><span class="srvBadge">${events.length}</span>
      </div>`;
      events.forEach((ev) => {
        h += `<div class="srvEvent" data-ev="${esc(ev.id)}" title="${esc(ev.name)}">
          <b>${esc(ev.name)}</b>
          <small>${new Date(ev.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
        </div>`;
      });
    }

    const groups = new Map();
    (S.srv.categories || []).forEach((name) => groups.set(name, []));
    (S.srv.channels || []).forEach((c) => {
      if (!c.category) return;
      const k = c.category;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(c);
    });

    const channelHTML = (c) => {
      const on = (S.mode === 'text' || S.mode === 'voice') && S.ch && S.ch.id === c.id;
      const voice = c.type === 'voice';
      const forum = c.type === 'forum';
      const icon = voice
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>`
        : forum
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17"/></svg>`;
      const lock = c.private
        ? `<svg class="chLock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>`
        : '';
      const invBtn = voice
        ? `<button type="button" class="chInv" data-vinvite="${esc(c.id)}" title="Convidar para ${esc(c.name)}" aria-label="Convidar para ${esc(c.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M19 8v6M16 11h6"/></svg></button>`
        : '';
      let out = `<div class="ch${voice ? ' voice' : ''}${on ? ' on' : ''}" data-ch="${esc(c.id)}" data-type="${voice ? 'voice' : 'text'}" title="${esc(c.name)}">${icon}<span>${esc(c.name)}</span>${invBtn}${lock}</div>`;
      if (voice) {
        const members = voiceMembersFor(c.id);
        const speaking = (id) => {
          try { return !!(typeof V !== 'undefined' && V.speakers && V.speakers.has(id)); } catch { return false; }
        };
        if (c.id === S.voiceCh) {
          const vst = store.get('tc_voice_status', '');
          out += `<div class="vVoiceStatus" data-vstatus="${esc(c.id)}" title="Definir um status do canal">
            <span>${esc(vst || 'Definir um status do canal')}</span><span class="edit">✎</span>
            <span class="vTimer">${voiceTimerText()}</span>
          </div>`;
        }
        if (members.length) {
          out += `<div class="vMembers">${members.map((m) => {
            const mic = m.muted
              ? `<span class="vMic" title="Microfone mutado"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path d="M3 3l18 18"/></svg></span>`
              : '';
            const sp = m.fromServer ? false : speaking(m.id);
            return `<div class="vMem${sp ? ' speaking' : ''}" data-vmem="${esc(m.id)}" title="${esc(m.name)}">
              <span class="vWave" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="vAv">${avHTML(m, 24)}</span>
              <span class="vName">${esc(m.name)}</span>
              ${m.live ? '<span class="vLive">AO VIVO</span>' : ''}
              ${mic}
            </div>`;
          }).join('')}</div>`;
        }
      }
      return out;
    };

    const loose = (S.srv.channels || []).filter((c) => !c.category);
    if (loose.length) h += loose.map(channelHTML).join('');

    groups.forEach((list, name) => {
      const key = S.srv.id + '|' + name;
      const closed = !!S.collapsed[key];
      h += `<div class="cat${closed ? ' closed' : ''}" data-cat="${esc(key)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M6 9l6 6 6-6"/></svg>
        <span>${esc(name)}</span>${canManage ? '<span class="plus">+</span>' : ''}
      </div>`;
      if (closed) return;
      list.forEach((c) => { h += channelHTML(c); });
    });

    h += `</div>`;
    wrap.innerHTML = h;

    const menuBtn = el('srvMenuBtn');
    if (menuBtn) menuBtn.onclick = (e) => { e.stopPropagation(); openServerMenu(menuBtn); };
    const invite = el('srvInvite');
    if (invite) invite.onclick = () => openInviteModal({ kind: 'servidor', serverId: S.srv.id });
    const evRow = el('srvEventsRow');
    if (evRow) evRow.onclick = () => openEventsList();
    wrap.querySelectorAll('.srvEvent').forEach((ev) => {
      ev.onclick = () => openEventDetails(ev.dataset.ev);
    });
    wrap.querySelectorAll('[data-vstatus]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const cur = store.get('tc_voice_status', '');
        const v = prompt('Status do canal de voz:', cur);
        if (v == null) return;
        store.set('tc_voice_status', String(v).trim().slice(0, 48));
        renderChannels();
      };
    });
    wrap.querySelectorAll('[data-vinvite]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const ch = (S.srv.channels || []).find((x) => x.id === b.dataset.vinvite);
        if (ch) openVoiceInvite(ch);
      };
    });

    wrap.querySelectorAll('.cat').forEach((c) => {
      c.onclick = (e) => {
        if (e.target.classList.contains('plus')) {
          openCreateChannel();
          return;
        }
        const k = c.dataset.cat;
        S.collapsed[k] = !S.collapsed[k];
        store.set('tc_cat', S.collapsed);
        renderChannels();
      };
    });
    wrap.querySelectorAll('.ch').forEach((c) => {
      c.onclick = () => {
        const ch = (S.srv.channels || []).find((x) => x.id === c.dataset.ch);
        if (!ch) return;
        if (ch.type === 'voice') joinVoice(ch);
        else openText(ch);
      };
    });
  }

  /* ------------------------------------------------------------------ */
  /* menu do servidor                                                   */
  /* ------------------------------------------------------------------ */
  function serverCanManage() {
    return !!(S.srv && S.srv.me && (S.srv.me.manageChannels || S.srv.me.admin));
  }

  function notifKey(id) { return 'tc_notif_' + id; }
  function notifValue(id) {
    const v = store.get(notifKey(id), 'all');
    return v === 'mentions' || v === 'none' ? v : 'all';
  }
  function notifLabel(v) {
    return v === 'mentions' ? 'Só menções' : v === 'none' ? 'Nada' : 'Tudo';
  }

  function openServerMenu(anchor) {
    document.querySelectorAll('.srvMenu').forEach((m) => m.remove());
    if (!S.srv) return;
    const can = serverCanManage();
    const menu = document.createElement('div');
    menu.className = 'srvMenu';
    const isOwner = S.srv.ownerId === (S.me && S.me.id);
    menu.innerHTML = `
      <button class="smItem" data-sm="invite">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M19 8v6M16 11h6"/></svg>
        <span>Convidar para o servidor</span>
      </button>
      <button class="smItem" data-sm="settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>
        <span>Config. do servidor</span>
      </button>
      <button class="smItem${can ? '' : ' disabled'}" data-sm="channel">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        <span>Criar canal</span>
      </button>
      <button class="smItem${can ? '' : ' disabled'}" data-sm="category">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7h7l2 2h9v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 13v5M9.5 15.5h5"/></svg>
        <span>Criar categoria</span>
      </button>
      <button class="smItem${can ? '' : ' disabled'}" data-sm="event">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>
        <span>Criar evento</span>
      </button>
      <div class="smSep"></div>
      <button class="smItem" data-sm="notif">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
        <span>Notificações do servidor</span>
        <small>${esc(notifLabel(notifValue(S.srv.id)))}</small>
      </button>
      <button class="smItem" data-sm="privacy">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>
        <span>Configurações de privacidade</span>
      </button>
      <button class="smItem" data-sm="apps">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
        <span>Diretório de Apps</span>
      </button>
      <button class="smItem" data-sm="profile">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>
        <span>Editar perfil do servidor</span>
      </button>
      <div class="smSep"></div>
      <button class="smItem danger" data-sm="leave">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/><path d="M15 8l4 4-4 4M9 12h10"/></svg>
        <span>${isOwner ? 'Apagar servidor' : 'Sair do servidor'}</span>
      </button>`;
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - 248)) + 'px';
    menu.style.top = Math.min(r.bottom + 6, innerHeight - 320) + 'px';
    const close = () => menu.remove();
    menu.querySelectorAll('[data-sm]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const a = b.dataset.sm;
        close();
        if ((a === 'channel' || a === 'category' || a === 'event') && !serverCanManage()) {
          return say('Você não tem permissão pra isso.');
        }
        if (a === 'invite') openInviteModal({ kind: 'servidor', serverId: S.srv.id });
        else if (a === 'settings') openServerSettings('geral');
        else if (a === 'channel') openCreateChannel();
        else if (a === 'category') openCategoryModal();
        else if (a === 'event') openEventModal();
        else if (a === 'notif') openNotifModal();
        else if (a === 'privacy') openPrivacyModal();
        else if (a === 'apps') openAppsDirectory();
        else if (a === 'profile') openServerSettings('geral');
        else if (a === 'leave') leaveCurrentServer();
      };
    });
    setTimeout(() => {
      const off = (e) => {
        if (!menu.isConnected) return document.removeEventListener('click', off);
        if (!e.target.closest('.srvMenu') && !e.target.closest('#srvMenuBtn')) {
          menu.remove();
          document.removeEventListener('click', off);
        }
      };
      document.addEventListener('click', off);
    }, 0);
  }

  function openCategoryModal() {
    if (!S.srv) return;
    if (!serverCanManage()) return say('Você não tem permissão pra criar categorias.');
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(420px,100%)">
      <h3>Criar categoria</h3>
      <p class="sub" style="font-size:13px">Organize os canais do servidor em grupos.</p>
      <label for="catName">Nome da categoria</label>
      <input id="catName" maxlength="24" placeholder="Ex: Jogos" autocomplete="off">
      <button class="pri" id="catGo">Criar categoria</button>
      <button id="catCancel">Cancelar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('catCancel').onclick = close;
    const go = async () => {
      const name = (el('catName').value || '').trim();
      if (!name) return say('Dê um nome à categoria.');
      try {
        await api('/servers/' + S.srv.id + '/categories', { method: 'POST', body: { name } });
        close();
        await reloadServer();
        renderChannels();
        say('Categoria "' + name + '" criada.');
      } catch (e) { say(e.message); }
    };
    el('catGo').onclick = go;
    el('catName').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    setTimeout(() => el('catName').focus(), 60);
  }

  function openEventsList() {
    if (!S.srv) return;
    const s = S.srv;
    const events = (s.events || [])
      .filter((e) => e.at > Date.now() - 36e5)
      .sort((a, b) => a.at - b.at);
    const can = serverCanManage();
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(460px,100%)">
      <div class="evHead"><h3>Eventos</h3><button class="ic" id="evlX" aria-label="Fechar">✕</button></div>
      <p class="sub" style="font-size:13px">${esc(s.name)}</p>
      <div class="evList">
        ${events.length ? events.map((ev) => `<button class="evItem" data-ev="${esc(ev.id)}">
          <b>${esc(ev.name)}</b>
          <small>${new Date(ev.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
        </button>`).join('') : '<p class="sub">Nenhum evento marcado.</p>'}
      </div>
      ${can ? '<button class="pri" id="evlNew">Criar evento</button>' : ''}
      <button id="evlClose">Fechar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('evlX').onclick = close;
    el('evlClose').onclick = close;
    bg.querySelectorAll('[data-ev]').forEach((b) => {
      b.onclick = () => { close(); openEventDetails(b.dataset.ev); };
    });
    const n = el('evlNew');
    if (n) n.onclick = () => { close(); openEventModal(); };
  }

  function openEventModal() {
    if (!S.srv) return;
    if (!serverCanManage()) return say('Você não tem permissão pra criar eventos.');
    const now = new Date(Date.now() + 36e5);
    const pad = (n) => String(n).padStart(2, '0');
    const date = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    const time = pad(now.getHours()) + ':' + pad(now.getMinutes());
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(460px,100%)">
      <h3>Criar evento</h3>
      <p class="sub" style="font-size:13px">Marque um horário pra galera se encontrar.</p>
      <label for="evName">Nome do evento</label>
      <input id="evName" maxlength="60" placeholder="Ex: Noite de Valorant" autocomplete="off">
      <label for="evDesc">Descrição (opcional)</label>
      <input id="evDesc" maxlength="200" placeholder="O que vai rolar?" autocomplete="off">
      <div class="two">
        <div><label for="evDate">Data</label><input id="evDate" type="date" value="${date}"></div>
        <div><label for="evTime">Hora</label><input id="evTime" type="time" value="${time}"></div>
      </div>
      <button class="pri" id="evGo">Criar evento</button>
      <button id="evCancel">Cancelar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('evCancel').onclick = close;
    const go = async () => {
      const name = (el('evName').value || '').trim();
      if (!name) return say('Dê um nome ao evento.');
      const at = new Date((el('evDate').value || '') + 'T' + (el('evTime').value || '00:00')).getTime();
      if (!Number.isFinite(at)) return say('Escolha uma data e hora válidas.');
      try {
        await api('/servers/' + S.srv.id + '/events', {
          method: 'POST',
          body: { name, desc: (el('evDesc').value || '').trim(), at }
        });
        close();
        await reloadServer();
        renderChannels();
        say('Evento "' + name + '" criado.');
      } catch (e) { say(e.message); }
    };
    el('evGo').onclick = go;
    el('evName').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    setTimeout(() => el('evName').focus(), 60);
  }

  function openEventDetails(id) {
    if (!S.srv) return;
    const ev = (S.srv.events || []).find((x) => x.id === id);
    if (!ev) return;
    const when = new Date(ev.at).toLocaleString('pt-BR', {
      weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit'
    });
    const can = serverCanManage();
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(440px,100%)">
      <div class="evHead"><span class="evBadge">EVENTO</span><button class="ic" id="evX" aria-label="Fechar">✕</button></div>
      <h3 style="margin-top:6px">${esc(ev.name)}</h3>
      <p class="evWhen">${esc(when)}</p>
      ${ev.desc ? `<p class="sub" style="font-size:13px;line-height:1.55">${esc(ev.desc)}</p>` : ''}
      <button class="pri" id="evInterested">Tenho interesse</button>
      ${can ? '<button class="danger" id="evDel">Apagar evento</button>' : ''}
      <button id="evClose">Fechar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('evX').onclick = close;
    el('evClose').onclick = close;
    el('evInterested').onclick = () => { say('Você marcou interesse em "' + ev.name + '".'); close(); };
    const del = el('evDel');
    if (del) del.onclick = async () => {
      if (!confirm('Apagar o evento "' + ev.name + '"?')) return;
      try {
        await api('/servers/' + S.srv.id + '/events/' + ev.id, { method: 'DELETE' });
        close();
        await reloadServer();
        renderChannels();
        say('Evento apagado.');
      } catch (e) { say(e.message); }
    };
  }

  function openNotifModal() {
    if (!S.srv) return;
    const cur = notifValue(S.srv.id);
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(420px,100%)">
      <h3>Notificações de ${esc(S.srv.name)}</h3>
      <p class="sub" style="font-size:13px">Escolha o que este servidor pode te avisar.</p>
      <label class="notifOpt"><input type="radio" name="notif" value="all" ${cur === 'all' ? 'checked' : ''}><span><b>Tudo</b><small>Mensagens e menções.</small></span></label>
      <label class="notifOpt"><input type="radio" name="notif" value="mentions" ${cur === 'mentions' ? 'checked' : ''}><span><b>Só menções</b><small>Só quando alguém te marcar.</small></span></label>
      <label class="notifOpt"><input type="radio" name="notif" value="none" ${cur === 'none' ? 'checked' : ''}><span><b>Nada</b><small>Silencia o servidor.</small></span></label>
      <button class="pri" id="notifGo">Salvar</button>
      <button id="notifCancel">Cancelar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('notifCancel').onclick = close;
    el('notifGo').onclick = () => {
      const r = bg.querySelector('input[name="notif"]:checked');
      store.set(notifKey(S.srv.id), r ? r.value : 'all');
      close();
      say('Notificações: ' + notifLabel(r ? r.value : 'all'));
    };
  }

  function privacyKey() { return 'tc_srv_privacy_' + (S.srv ? S.srv.id : ''); }
  function privacyValue() {
    const v = store.get(privacyKey(), {}) || {};
    return {
      dms: v.dms !== false,
      safe: v.safe !== false,
      friendReq: v.friendReq !== false,
      analytics: v.analytics !== false
    };
  }

  function openPrivacyModal() {
    if (!S.srv) return;
    const cur = privacyValue();
    const row = (key, title, sub, on) => `<label class="pvRow">
      <span class="grow"><b>${title}</b><small>${sub}</small></span>
      <input type="checkbox" class="pvToggle" data-pv="${key}" ${on ? 'checked' : ''}>
    </label>`;
    const { bg, close, q } = dcModal(`
      <div class="dcHead"><div><h3>Configurações de privacidade</h3><div class="dcSub">${esc(S.srv.name)}</div></div><button class="ic dcX" data-x>✕</button></div>
      <div class="dcBody" style="gap:0">
        <p class="muted" style="margin:0 0 6px">Escolha como as pessoas deste servidor podem falar com você. Vale só para a sua conta.</p>
        ${row('dms', 'Mensagens diretas de membros do servidor', 'Permitir que membros deste servidor te mandem DM.', cur.dms)}
        ${row('safe', 'Filtro de mensagens diretas', 'Bloquear DMs de quem não é seu amigo.', cur.safe)}
        ${row('friendReq', 'Pedidos de amizade do servidor', 'Permitir pedidos de amizade de membros daqui.', cur.friendReq)}
        ${row('analytics', 'Compartilhar dados de uso', 'Ajudar a melhorar o app com dados anônimos.', cur.analytics)}
      </div>
      <div class="dcFoot"><button data-x>Cancelar</button><button class="pri" id="pvSave">Salvar</button></div>`);
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close));
    q('#pvSave').onclick = () => {
      const v = {};
      bg.querySelectorAll('[data-pv]').forEach((i) => { v[i.dataset.pv] = i.checked; });
      store.set(privacyKey(), v);
      close();
      say('Privacidade salva.');
    };
  }

  function openAppsDirectory() {
    const apps = [
      { n: 'YouTube', d: 'Assista junto no canal de voz.', i: '▶', c: '#ff0033' },
      { n: 'Spotify', d: 'Mostre o que você está ouvindo.', i: '♫', c: '#1db954' },
      { n: 'Twitch', d: 'Avisa quando a live começar.', i: '🎮', c: '#9146ff' },
      { n: 'Giphy', d: 'GIFs direto no chat.', i: 'GIF', c: '#00ff99' }
    ];
    const { bg, close, q } = dcModal(`
      <div class="dcHead"><div><h3>Diretório de Apps</h3><div class="dcSub">Apps para deixar o servidor mais divertido</div></div><button class="ic dcX" data-x>✕</button></div>
      <div class="dcBody">
        <div class="apSearch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="apQ" placeholder="Buscar apps" autocomplete="off"></div>
        <div class="apGrid" id="apGrid">
          ${apps.map((a) => `<button class="apCard" data-app="${esc(a.n)}" data-search="${esc((a.n + ' ' + a.d).toLowerCase())}">
            <span class="apIco" style="background:${a.c}">${a.i}</span>
            <span class="grow"><b>${esc(a.n)}</b><small>${esc(a.d)}</small></span>
            <span class="apAdd">Adicionar</span>
          </button>`).join('')}
        </div>
        <p class="muted" style="font-size:13px;margin:0">Apps de exemplo. As integrações reais chegam em uma próxima atualização.</p>
      </div>`);
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close));
    q('#apQ').oninput = () => {
      const text = q('#apQ').value.trim().toLowerCase();
      bg.querySelectorAll('.apCard').forEach((c) => c.classList.toggle('hidden', !!text && !c.dataset.search.includes(text)));
    };
    bg.querySelectorAll('.apCard').forEach((c) => {
      c.onclick = () => say(c.dataset.app + ' adicionado ao servidor (demonstração).');
    });
  }

  async function leaveCurrentServer() {
    if (!S.srv) return;
    const owner = S.srv.ownerId === (S.me && S.me.id);
    if (owner) return openServerSettings('geral');
    if (!confirm('Sair de ' + S.srv.name + '?')) return;
    try {
      await api('/servers/' + S.srv.id + '/leave', { method: 'POST' });
      /* primeiro corta a voz/tela; senão a pessoa continua no LiveKit e
         os outros ainda ouvem/veem ela mesmo depois de sair do servidor. */
      S.srv = null;
      S.ch = null;
      try { await leaveVoice(); } catch {}
      await refreshAll();
      socHome();
      say('Você saiu do servidor.');
    } catch (e) { say(e.message); }
  }

  function openServerProfile() {    if (!S.srv) return;
    const s = S.srv;
    const members = s.members || [];
    const online = members.filter((u) => { try { return isOnline(u); } catch { return false; } }).length;
    const owner = members.find((u) => u.id === s.ownerId);
    const can = serverCanManage();
    const created = s.createdAt ? new Date(s.createdAt).toLocaleDateString('pt-BR') : '';
    const memberText = members.length + (members.length === 1 ? ' membro' : ' membros') + (online ? ' · ' + online + ' online' : '');
    const icon = String(s.icon || '');
    const face = icon.startsWith('http') || icon.startsWith('data:')
      ? `<img src="${esc(icon)}" alt="">`
      : esc(icon || (s.name || '?').slice(0, 2).toUpperCase());
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal srvProfile">
      <div class="spBan" style="background:linear-gradient(135deg,${hueOf(s.name)},#2c2d32)"></div>
      <div class="spTop">
        <div class="spIco">${face}</div>
        <div class="spWho"><h3>${esc(s.name)}</h3><p>${memberText}</p></div>
        <button class="spX" id="spX" aria-label="Fechar">✕</button>
      </div>
      <div class="spStats">
        <div><b>${(s.channels || []).length}</b><small>canais</small></div>
        <div><b>${(s.roles || []).length}</b><small>cargos</small></div>
        <div><b>${created || '—'}</b><small>criado em</small></div>
      </div>
      <p class="spOwner">Dono: <b>${owner ? esc(owner.name) : '—'}</b></p>
      <div class="spActions">
        <button class="pri" id="spInvite">Convidar pessoas</button>
        ${can ? '<button id="spEdit">Editar perfil do servidor</button>' : ''}
      </div>
      <button id="spClose">Fechar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('spX').onclick = close;
    el('spClose').onclick = close;
    el('spInvite').onclick = () => { close(); openInviteModal({ kind: 'servidor', serverId: s.id }); };
    const edit = el('spEdit');
    if (edit) edit.onclick = () => { close(); openServerSettings('geral'); };
  }

  /* ------------------------------------------------------------------ */
  /* coluna de mensagens diretas (tela inicial)                         */
  /* ------------------------------------------------------------------ */
  function renderDmNav() {
    const nav = el('nav');
    const wrap = el('chanWrap');
    if (!nav || !wrap) return;
    nav.classList.add('tcs-dm');
    const pend = (S.incoming || []).length;
    wrap.innerHTML = `
      <div class="dmFind" id="dmFind" role="button" tabindex="0" title="Buscar amigos e conversas">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>
        <span>Encontre ou comece uma conversa</span>
      </div>
      <div class="dmQuick">
        <button class="dmQ" id="dmProfile" title="Perfil">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>
          <span>Perfil</span>
        </button>
        <button class="dmQ" id="dmShop" title="Loja">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l1 13H4z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></svg>
          <span>Loja</span>
        </button>
        <button class="dmQ" id="dmPoints" title="Cria-Points">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/></svg>
          <span>Cria-Points</span>
        </button>
      </div>
      <div class="dmSep"></div>`;
    el('dmFind').onclick = () => socFriends('friends');
    el('dmProfile').onclick = (e) => { e.stopPropagation(); try { window.criasUI && window.criasUI.toggleMeCard(); } catch {} };
    el('dmShop').onclick = () => { try { window.criasUI && window.criasUI.openStore(); } catch { say('A Loja não abriu. Tente de novo.'); } };
    el('dmPoints').onclick = () => { try { window.criasUI && window.criasUI.openPointsInfo(); } catch {} };
    const navFriends = el('nFriends');
    if (navFriends) {
      let badge = navFriends.querySelector('.dmN');
      if (pend) {
        if (!badge) { badge = document.createElement('i'); badge.className = 'dmN'; navFriends.appendChild(badge); }
        badge.textContent = pend > 99 ? '99+' : String(pend);
      } else if (badge) {
        badge.remove();
      }
    }
    renderDmList();
  }

  function renderDmList() {
    const box = el('dmList');
    if (!box) return;
    const list = (S.dms || []).slice();
    const total = Object.values(S.dmUnread || {}).reduce((n, v) => n + (Number(v) || 0), 0);
    const headN = el('dmHeadN');
    if (headN) {
      headN.textContent = total > 99 ? '99+' : String(total);
      headN.classList.toggle('hidden', !total);
    }
    if (!list.length) {
      box.innerHTML = `<div class="dmEmpty">Ainda não tem conversas.<br>Chama um amigo pra trocar ideia.</div>`;
      return;
    }
    box.innerHTML = list.map((u) => {
      const on = isOnline(u);
      const p = liveOf(u) || {};
      const active = S.mode === 'dm' && S.ch && S.ch.uid === u.id;
      const sub = on ? (p.live ? 'Transmitindo' : p.g ? (window.CriasGames ? CriasGames.label(p.g) : p.g) : 'Disponível') : 'Offline';
      const un = Number((S.dmUnread || {})[u.id]) || 0;
      return `<button class="dmRow${active ? ' on' : ''}" data-dmnav="${esc(u.id)}" title="${esc(u.name)}#${esc(u.tag)}">
        <span class="dmAv">${avHTML(u, 32)}<i class="st${on ? ' on' : ''}"></i></span>
        <span class="dmWho"><b>${esc(u.name)}</b><small>${esc(sub)}</small></span>
        ${un ? `<i class="dmUnread">${un > 9 ? '9+' : un}</i>` : ''}
      </button>`;
    }).join('');
    box.querySelectorAll('[data-dmnav]').forEach((b) => {
      b.onclick = () => {
        const u = (S.dms || []).find((x) => x.id === b.dataset.dmnav);
        if (u) openDM(u);
      };
    });
  }

  function openDmExtra(kind) {
    const data = {
      nitro: {
        t: 'Nitro',
        d: 'Deixe o seu perfil com a sua cara: temas, molduras e mais espaço pra personalizar.',
        b: 'Ver temas e molduras',
        go: () => { try { window.criasUI && window.criasUI.openStore(); } catch {} }
      },
      shop: {
        t: 'Loja',
        d: 'A Loja do The Crias ainda está sendo montada. Os temas e molduras já podem ser usados pelo editor de perfil.',
        b: 'Abrir meu perfil',
        go: () => { try { window.criasUI && window.criasUI.openEditProfile(); } catch {} }
      },
      quests: {
        t: 'Missões',
        d: 'Participe dos eventos, converse e jogue com a galera pra ganhar Cria-Points. As missões aparecem aqui quando estiverem ativas.',
        b: 'Ver meu perfil',
        go: () => { try { window.criasUI && window.criasUI.toggleMeCard(); } catch {} }
      }
    }[kind];
    if (!data) return;
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(420px,100%)">
      <h3>${esc(data.t)}</h3>
      <p class="sub" style="font-size:13px;line-height:1.55">${esc(data.d)}</p>
      <button class="pri" id="dmExtraGo">${esc(data.b)}</button>
      <button id="dmExtraClose">Fechar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('dmExtraClose').onclick = close;
    el('dmExtraGo').onclick = () => { close(); data.go(); };
  }

  /* ------------------------------------------------------------------ */
  /* navegação                                                          */
  /* ------------------------------------------------------------------ */
  function hideSoc() {
    const a = el('srv');
    const b = el('socFriends');
    if (a) a.classList.add('hidden');
    if (b) b.classList.add('hidden');
    document.body.classList.remove('tcs-chat');
  }

  function socHome() {
    if (S.me) return socFriends();
    S.mode = 'home';
    S.ch = null;
    S.srv = null;
    hideSoc();
    try { showView('home'); } catch { el('home').classList.remove('hidden'); }
    renderGuilds();
    renderChannels();
  }

  function socFriends(tab) {
    if (!S.me) return authModal('login');
    if (tab) S.frTab = tab;
    S.mode = 'friends';
    S.ch = null;
    S.srv = null;
    hideSoc();
    try { showView('home'); } catch {}
    el('home').classList.add('hidden');
    el('socFriends').classList.remove('hidden');
    document.body.classList.add('tcs-chat');
    renderGuilds();
    renderChannels();
    renderFriends();
    refreshAll();
  }

  async function openServer(id) {
    if (!S.me) return authModal('login');
    /* trocar de servidor não pode deixar a call antiga conectada */
    if (S.voiceCh || (typeof lk !== 'undefined' && lk)) {
      try { await leaveVoice(); } catch {}
    }
    try {
      const d = await api('/servers/' + id);
      S.srv = d.server;
      S.voiceCh = null;
      renderGuilds();
      renderChannels();
      const first = (S.srv.channels || []).find((c) => c.type === 'text');
      if (first) openText(first);
      else if ((S.srv.channels || [])[0]) joinVoice(S.srv.channels[0]);
    } catch (e) {
      say(e.message);
      S.servers = S.servers.filter((s) => s.id !== id);
      renderGuilds();
    }
  }

  /* ------------------------------------------------------------------ */
  /* painéis do cabeçalho do canal                                      */
  /* ------------------------------------------------------------------ */
  function chNotifKey() { return 'tc_ch_notif_' + (S.mode === 'dm' ? 'dm_' + (S.ch && S.ch.uid) : S.ch && S.ch.id); }
  function chNotifValue() {
    const v = store.get(chNotifKey(), 'all');
    return v === 'mentions' || v === 'none' ? v : 'all';
  }

  function openChannelNotifMenu(anchor) {
    document.querySelectorAll('.chNotifMenu').forEach((m) => m.remove());
    const cur = chNotifValue();
    const menu = document.createElement('div');
    menu.className = 'srvMenu chNotifMenu';
    const opt = (id, label, sub) => `<button class="smItem${cur === id ? ' on' : ''}" data-cn="${id}">
      <span class="grow"><b>${label}</b><small>${sub}</small></span>${cur === id ? '<span class="tick">✓</span>' : ''}
    </button>`;
    menu.innerHTML = `<div class="smHead">Notificações de #${esc(S.ch.name)}</div>
      ${opt('all', 'Tudo', 'Mensagens e menções')}
      ${opt('mentions', 'Só menções', 'Só quando te marcarem')}
      ${opt('none', 'Nada', 'Silenciar este canal')}`;
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(r.right - 240, innerWidth - 248)) + 'px';
    menu.style.top = Math.min(r.bottom + 6, innerHeight - 240) + 'px';
    menu.querySelectorAll('[data-cn]').forEach((b) => {
      b.onclick = () => {
        store.set(chNotifKey(), b.dataset.cn);
        menu.remove();
        say('Notificações: ' + (b.dataset.cn === 'all' ? 'tudo' : b.dataset.cn === 'mentions' ? 'só menções' : 'nada'));
      };
    });
    const off = (e) => {
      if (!menu.isConnected) return document.removeEventListener('click', off);
      if (!e.target.closest('.chNotifMenu,#notifBtn')) { menu.remove(); document.removeEventListener('click', off); }
    };
    setTimeout(() => document.addEventListener('click', off), 0);
  }

  function openGifPicker() {
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal gifModal" style="width:min(620px,100%)">
      <div class="gifHead"><b>GIFs</b><button class="ic" id="gifClose" aria-label="Fechar">✕</button></div>
      <div class="gifSearch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="socGifQ" placeholder="Buscar no GIPHY e apertar Enter" autocomplete="off"></div>
      <div class="gifGrid" id="socGifGrid"><div class="gifHint">Digite algo como “cachorro”, “dança” ou “feliz”.</div></div>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('gifClose').onclick = close;
    const search = async (q) => {
      const grid = el('socGifGrid');
      if (!q) return;
      grid.innerHTML = '<div class="gifHint">Buscando…</div>';
      try {
        const key = typeof GIPHY_KEY !== 'undefined' ? GIPHY_KEY : '';
        const j = await (await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${key}&q=${encodeURIComponent(q)}&limit=12&rating=pg-13&lang=pt`)).json();
        grid.innerHTML = '';
        (j.data || []).forEach((x) => {
          const img = document.createElement('img');
          img.src = x.images.fixed_height_small.url;
          img.alt = 'GIF';
          img.onclick = () => {
            const url = x.images.fixed_height.url;
            close();
            sendMsg({ text: url });
          };
          grid.appendChild(img);
        });
        if (!grid.children.length) grid.innerHTML = '<div class="gifHint">Nenhum GIF encontrado.</div>';
      } catch { grid.innerHTML = '<div class="gifHint">Não consegui buscar GIFs agora.</div>'; }
    };
    el('socGifQ').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); search(e.target.value.trim()); } };
    setTimeout(() => el('socGifQ').focus(), 60);
  }

  function openStickerPicker() {
    const stickers = ['😀','😂','🥳','😎','🤯','😭','😡','🥺','👀','🔥','💜','✨','🎮','🎧','🎬','🚀','💀','👑','🌸','⚡','🍕','🐱','🐉','⭐','💎','🏆','🎯','🍿'];
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(420px,100%)">
      <h3>Figurinhas</h3>
      <div class="stickerGrid" id="stickerGrid">${stickers.map((s) => `<button type="button">${s}</button>`).join('')}</div>
      <button id="stickerClose" style="margin-top:12px">Fechar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('stickerClose').onclick = close;
    bg.querySelectorAll('#stickerGrid button').forEach((b) => {
      b.onclick = () => {
        const ta = el('chIn');
        if (ta) { ta.value += b.textContent; ta.focus(); }
        close();
      };
    });
  }

  /* ------------------------------------------------------------------ */
  /* canal de texto                                                     */
  /* ------------------------------------------------------------------ */
  function ensureSrvShell() {
    let srv = el('srv');
    if (srv) return srv;
    srv = document.createElement('section');
    srv.id = 'srv';
    srv.className = 'hidden';
    srv.innerHTML = `
      <div class="srvTop">
        <svg id="srvIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17"/></svg>
        <b id="srvTitle">canal</b>
        <span class="srvDivider"></span>
        <span class="topic" id="srvTopic"></span>
        <div class="sp"></div>
        <div class="srvTools">
          <button class="ic" id="notifBtn" title="Notificações do canal" aria-label="Notificações do canal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></button>
          <button class="ic" id="srvMembersBtn" title="Mostrar membros" aria-label="Membros"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 20c0-2.4-.7-4-2-5"/></svg></button>
          <div class="chSearch" id="chSearchWrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input id="chSearch" placeholder="Buscar" autocomplete="off" aria-label="Buscar mensagens">
            <button class="chSearchX hidden" id="chSearchX" aria-label="Limpar busca">✕</button>
          </div>
        </div>
      </div>
      <div class="srvBody">
        <div class="srvMain">
          <div class="voiceView hidden" id="voiceView">
            <div class="vvTop">
              <div class="vvTabs" id="vvTabs">
                <button type="button" data-vtab="stage" class="on">Palco</button>
                <button type="button" data-vtab="chat">Chat</button>
              </div>
              <div class="vvActions">
                <button type="button" id="vvInvite" class="vvIco" title="Convidar para a call" aria-label="Convidar para a call">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M19 8v6M16 11h6"/></svg>
                </button>
                <button type="button" id="vvShare">Compartilhar tela</button>
                <button type="button" id="vvLeave">Sair da voz</button>
              </div>
            </div>
            <div class="vvStageWrap" id="vvStageWrap">
              <div class="vvStage" id="vvStage">
                <video id="socVid" autoplay playsinline controls></video>
                <div class="vvEmpty" id="vvEmpty">
                  <div class="vvEmptyIcon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M7 12l3-3 3 3 4-4"/></svg></div>
                  <b>Ninguém está transmitindo</b>
                  <span>Compartilhe sua tela pra galera assistir junto.</span>
                  <button type="button" class="pri" id="vvShareEmpty">Compartilhar tela</button>
                </div>
                <div class="vvLiveBar hidden" id="vvLiveBar">
                  <span class="vvLiveDot"></span>
                  <b id="vvWho">—</b>
                  <button type="button" class="vvQuality hidden" id="vvQuality" title="Alterar qualidade"></button>
                  <span class="sp"></span>
                  <button type="button" id="vvFs" title="Tela cheia" aria-label="Tela cheia"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
                </div>
                <div class="vvChips" id="vvChips"></div>
              </div>
              <div class="vvPeople" id="vvPeople"></div>
            </div>
          </div>
          <div class="msgs" id="msgs"></div>
          <div class="composer">
            <form id="chForm">
              <button type="button" class="plusBtn" id="plusBtn" title="Mais" aria-label="Mais">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
              </button>
              <textarea id="chIn" rows="1" placeholder="Escreva aqui…" maxlength="2000"></textarea>
            </form>
            <div class="plusMenu hidden" id="plusMenu">
              <button type="button" data-plus="file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg><span>Enviar arquivo</span></button>
              <button type="button" data-plus="poll"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg><span>Criar enquete</span></button>
              <button type="button" data-plus="apps"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Usar apps</span></button>
              <button type="button" data-plus="schedule"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>Agendar mensagem</span></button>
              <button type="button" data-plus="voice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg><span>Gravar mensagem de voz</span></button>
            </div>
            <input type="file" id="plusFile" hidden>
            <div class="hintk">Enter envia · Shift+Enter quebra a linha</div>
          </div>
        </div>
        <div class="srvMembers hidden" id="srvMembers"></div>
      </div>`;
    document.querySelector('main').appendChild(srv);
    const membersBox = el('srvMembers');
    const setMembers = (on) => {
      membersBox.classList.toggle('hidden', !on);
      store.set('tc_members_on', !!on);
      const b = el('srvMembersBtn');
      if (b) b.classList.toggle('on', !!on);
    };
    setMembers(store.get('tc_members_on', true) !== false);
    el('srvMembersBtn').onclick = () => setMembers(membersBox.classList.contains('hidden'));
    const vvShare = el('vvShare');
    const vvShareEmpty = el('vvShareEmpty');
    const shareNow = () => {
      try {
        if (typeof sharing !== 'undefined' && sharing) stopShare();
        else openShareSetup();
      } catch {}
    };
    if (vvShare) vvShare.onclick = shareNow;
    if (vvShareEmpty) vvShareEmpty.onclick = shareNow;
    const vvLeave = el('vvLeave');
    if (vvLeave) vvLeave.onclick = () => leaveVoice();
    const vvInvite = el('vvInvite');
    if (vvInvite) vvInvite.onclick = () => {
      const ch = (S.srv && (S.srv.channels || []).find((c) => c.id === S.voiceCh)) || S.ch;
      if (ch) openVoiceInvite(ch);
    };
    const vvFs = el('vvFs');
    if (vvFs) vvFs.onclick = () => {
      const v = el('socVid');
      if (v && v.requestFullscreen) v.requestFullscreen().catch(() => {});
    };
    const vvTabs = el('vvTabs');
    if (vvTabs) vvTabs.querySelectorAll('[data-vtab]').forEach((b) => {
      b.onclick = () => { S.vTab = b.dataset.vtab === 'chat' ? 'chat' : 'stage'; renderVoiceView(); };
    });
    el('notifBtn').onclick = (e) => { e.stopPropagation(); openChannelNotifMenu(el('notifBtn')); };
    const searchIn = el('chSearch');
    if (searchIn) {
      searchIn.oninput = () => {
        S.search = searchIn.value.trim();
        el('chSearchX').classList.toggle('hidden', !S.search);
        renderMsgs(true);
      };
      searchIn.onkeydown = (e) => {
        if (e.key === 'Escape') {
          searchIn.value = '';
          S.search = '';
          el('chSearchX').classList.add('hidden');
          renderMsgs(true);
        }
      };
      el('chSearchX').onclick = () => {
        searchIn.value = '';
        S.search = '';
        el('chSearchX').classList.add('hidden');
        renderMsgs(true);
        searchIn.focus();
      };
    }
    el('chForm').onsubmit = (e) => {
      e.preventDefault();
      sendMsg();
    };
    const ta = el('chIn');
    ta.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMsg();
      }
    };
    ta.oninput = () => {
      ta.style.height = 'auto';
      ta.style.height = Math.min(160, ta.scrollHeight) + 'px';
    };

    // menu "+" do compositor (arquivo, enquete, apps, agendamento, voz)
    const plusBtn = el('plusBtn');
    const plusMenu = el('plusMenu');
    if (plusBtn && plusMenu) {
      plusBtn.onclick = (e) => { e.stopPropagation(); plusMenu.classList.toggle('hidden'); };
      plusMenu.querySelectorAll('[data-plus]').forEach((b) => {
        b.onclick = () => { plusMenu.classList.add('hidden'); plusAction(b.dataset.plus); };
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#plusMenu,#plusBtn')) plusMenu.classList.add('hidden');
      });
      el('plusFile').onchange = () => {
        const f = el('plusFile').files && el('plusFile').files[0];
        el('plusFile').value = '';
        if (f) sendFile(f);
      };
    }

    return srv;
  }

  function renderChannelHeader() {
    const icon = el('srvIcon');
    const title = el('srvTitle');
    const topic = el('srvTopic');
    if (!title) return;
    const dmMode = S.mode === 'dm';
    ['notifBtn', 'srvMembersBtn'].forEach((id) => {
      const b = el(id);
      if (b) b.classList.toggle('hidden', dmMode);
    });
    if (dmMode) {
      title.textContent = S.ch.name;
      topic.textContent = S.ch.tag ? '#' + S.ch.tag : '';
      if (icon) icon.innerHTML = '<path d="M4 5h16v12H8l-4 4z"/>';
    } else {
      title.textContent = S.ch.name;
      topic.textContent = S.ch.topic || '';
      if (icon) {
        icon.innerHTML = S.ch.type === 'voice'
          ? '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>'
          : '<path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17"/>';
      }
    }
  }

  async function openText(ch) {
    if (!S.me) return authModal('login');
    ensureSrvShell();
    S.mode = 'text';
    S.ch = ch;
    S.msgs = [];
    S.lastId = '';
    S.search = '';
    try { showView('home'); } catch {}
    el('home').classList.add('hidden');
    el('room').classList.add('hidden');
    el('profile').classList.add('hidden');
    el('socFriends').classList.add('hidden');
    el('srv').classList.remove('hidden');
    document.body.classList.add('tcs-chat');
    const si = el('chSearch');
    if (si) { si.value = ''; el('chSearchX').classList.add('hidden'); }
    el('srvMembers').classList.toggle('hidden', store.get('tc_members_on', true) === false);
    const mb = el('srvMembersBtn');
    if (mb) mb.classList.toggle('on', store.get('tc_members_on', true) !== false);
    renderChannelHeader();
    renderMembers();
    el('msgs').innerHTML = '<div class="emptyCh">Carregando…</div>';
    renderChannels();
    await loadMsgs();
    startPoll();
    const ta = el('chIn');
    if (ta) ta.focus();
  }

  async function openDM(user) {
    if (!S.me) return authModal('login');
    ensureSrvShell();
    S.srv = null;
    S.mode = 'dm';
    S.ch = { id: 'dm:' + user.id, uid: user.id, name: user.name, tag: user.tag };
    if (S.dmUnread && S.dmUnread[user.id]) {
      delete S.dmUnread[user.id];
      try { renderDmList(); } catch {}
    }
    S.msgs = [];
    S.lastId = '';
    S.search = '';
    if (!(S.dms || []).some((x) => x.id === user.id)) {
      S.dms = [{ id: user.id, name: user.name, tag: user.tag, avatar: user.avatar || '', code: user.code || '' }].concat(S.dms || []);
    }
    try { showView('home'); } catch {}
    el('home').classList.add('hidden');
    el('room').classList.add('hidden');
    el('profile').classList.add('hidden');
    el('socFriends').classList.add('hidden');
    el('srv').classList.remove('hidden');
    document.body.classList.add('tcs-chat');
    renderChannelHeader();
    renderGuilds();
    renderChannels();
    el('srvMembers').classList.add('hidden');
    el('msgs').innerHTML = '<div class="emptyCh">Carregando…</div>';
    await loadMsgs();
    startPoll();
    const ta = el('chIn');
    if (ta) ta.focus();
  }

  function msgsPath(extra) {
    if (S.mode === 'dm') return '/dms/' + S.ch.uid + '/messages' + (extra || '');
    return '/channels/' + S.ch.id + '/messages' + (extra || '');
  }

  async function loadMsgs() {
    const mode = S.mode;
    const id = S.ch && S.ch.id;
    try {
      const d = await api(msgsPath('?limit=60'));
      if (S.mode !== mode || (S.ch && S.ch.id !== id)) return;
      S.msgs = d.messages || [];
      S.lastId = S.msgs.length ? S.msgs[S.msgs.length - 1].id : '';
      renderMsgs(true);
    } catch (e) {
      const m = el('msgs');
      if (m) m.innerHTML = `<div class="emptyCh">${esc(e.message)}</div>`;
    }
  }

  function linkify(t) {
    const safe = esc(t);
    return safe
      .replace(/(thecrias:\/\/[^\s<]+)/gi, (u) => {
        /* o link do app fica clicável dentro do próprio app; o que vier
           depois (pontuação) continua como texto. */
        const m = u.match(/^(thecrias:\/\/(?:convite|invite)\/[A-Za-z0-9_-]{4,40})(.*)$/i);
        if (!m) return u;
        return `<a href="${m[1]}" data-app-invite rel="noopener">${m[1]}</a>${m[2]}`;
      })
      .replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  }

  function isGifUrl(t) {
    return /^https:\/\/(media\d*\.giphy\.com|i\.giphy\.com|media\.tenor\.com|c\.tenor\.com|i\.imgur\.com)\/\S+\.(gif|webp|mp4)(\?\S*)?$/i.test(String(t || '').trim());
  }

  function pinnedList() {
    const key = 'tc_pins_' + (S.mode === 'dm' ? 'dm_' + (S.ch && S.ch.uid) : S.ch && S.ch.id);
    const v = store.get(key, []);
    return Array.isArray(v) ? v : [];
  }
  function savePinned(list) {
    const key = 'tc_pins_' + (S.mode === 'dm' ? 'dm_' + (S.ch && S.ch.uid) : S.ch && S.ch.id);
    store.set(key, list.slice(0, 50));
  }
  function isPinned(id) { return pinnedList().some((p) => p.id === id); }
  function togglePin(m) {
    const list = pinnedList();
    const i = list.findIndex((p) => p.id === m.id);
    if (i >= 0) { list.splice(i, 1); say('Mensagem desafixada.'); }
    else {
      list.unshift({ id: m.id, name: m.name, text: String(m.text || '').slice(0, 300), ts: m.ts, uid: m.uid });
      say('Mensagem fixada.');
    }
    savePinned(list);
    renderMsgs();
  }

  function renderMsgs(forceBottom) {
    const box = el('msgs');
    if (!box) return;
    const q = String(S.search || '').toLowerCase();
    const all = S.msgs || [];
    const list = q ? all.filter((m) => ((m.name || '') + ' ' + (m.text || '')).toLowerCase().includes(q)) : all;
    if (!list.length) {
      if (q) {
        box.innerHTML = `<div class="emptyCh big"><div class="emptyIco"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></div><h3>Nenhum resultado</h3><p>Nada encontrado para “${esc(S.search)}”. Tente outra palavra.</p></div>`;
        return;
      }
      const dm = S.mode === 'dm';
      box.innerHTML = `<div class="emptyCh big">
        <div class="emptyIco">${dm ? '💬' : '#'}</div>
        <h3>${dm ? 'Conversa nova' : 'Bem-vindo ao #' + esc(S.ch.name) + '!'}</h3>
        <p>${dm ? 'Mande a primeira mensagem para começar a conversa.' : 'Este é o começo do canal #' + esc(S.ch.name) + '.'}</p>
      </div>`;
      return;
    }
    const nearBottom = forceBottom || box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    let h = '';
    let prev = null;
    list.forEach((m) => {
      const same = prev && prev.uid === m.uid && m.ts - prev.ts < 5 * 60000;
      const color = m.color ? `style="color:${esc(m.color)}"` : '';
      const extra = msgBody(m);
      const gif = isGifUrl(m.text);
      const tx = m.text && !gif ? `<div class="tx">${linkify(m.text)}</div>` : '';
      const gifImg = gif ? `<a class="attImg gifMsg" href="${esc(m.text.trim())}" target="_blank" rel="noopener"><img src="${esc(m.text.trim())}" alt="GIF" loading="lazy"></a>` : '';
      const pinTag = isPinned(m.id) ? `<span class="pinnedTag" title="Mensagem fixada">📌</span>` : '';
      const acts = `<div class="msgActs">
        <button type="button" data-act="pin" data-mid="${esc(m.id)}" title="${isPinned(m.id) ? 'Desafixar' : 'Fixar'}">${isPinned(m.id) ? '📌' : '📍'}</button>
        <button type="button" data-act="copy" data-mid="${esc(m.id)}" title="Copiar texto">⧉</button>
      </div>`;
      if (!same) {
        h += `<div class="msg${m.uid === (S.me && S.me.id) ? ' own' : ''}${prev ? ' grp' : ''}" data-mid="${esc(m.id)}">
          ${avHTML(m, 38)}
          <div class="bd"><div class="hd"><b ${color}>${esc(m.name)}</b>${m.tag ? `<span class="tcsBadge">#${esc(m.tag)}</span>` : ''}<time>${hhmm(m.ts)}</time>${pinTag}</div>
          ${tx}${gifImg}${extra}</div>${acts}</div>`;
      } else {
        h += `<div class="msg${m.uid === (S.me && S.me.id) ? ' own' : ''}" data-mid="${esc(m.id)}"><span class="av ghost" style="width:38px"></span>
          <div class="bd">${pinTag}${tx}${gifImg}${extra}</div>${acts}</div>`;
      }
      prev = m;
    });
    box.innerHTML = h;
    box.querySelectorAll('[data-vote]').forEach((b) => {
      b.onclick = () => {
        const i = b.dataset.vote.indexOf('|');
        const q2 = b.dataset.vote.slice(0, i);
        const o = b.dataset.vote.slice(i + 1);
        sendMsg({ text: '📊 Voto na enquete "' + q2 + '": ' + o });
      };
    });
    box.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = async () => {
        const m = S.msgs.find((x) => x.id === b.dataset.mid);
        if (!m) return;
        if (b.dataset.act === 'pin') togglePin(m);
        else {
          try { await navigator.clipboard.writeText(String(m.text || '')); say('Mensagem copiada.'); }
          catch { say(String(m.text || '')); }
        }
      };
    });
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }

  function fmtSize(n) {
    const v = Number(n) || 0;
    if (v >= 1024 * 1024) return (v / 1024 / 1024).toFixed(1) + ' MB';
    if (v >= 1024) return Math.round(v / 1024) + ' KB';
    return v + ' B';
  }

  /* o Worker devolve /api/files/<id>; no site publicado isso precisa virar
     URL absoluta, senão o anexo tenta abrir no GitHub Pages e dá 404. */
  function fileUrl(raw) {
    const v = String(raw || '');
    if (!v) return '';
    if (/^(https?:|data:|blob:)/i.test(v)) return v;
    try { return new URL(v, API_BASE.replace(/\/api$/, '') + '/').href; } catch { return v; }
  }

  function msgBody(m) {
    let h = '';
    if (m.file && m.file.url) {
      const f = m.file;
      const name = esc(f.name || 'arquivo');
      const url = esc(fileUrl(f.url));
      const type = String(f.type || '');
      if (type.startsWith('image/')) {
        h += `<a class="attImg" href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="${name}" loading="lazy"></a>`;
      } else if (type.startsWith('audio/')) {
        h += `<div class="attAudio"><b>🔊 ${name}</b><audio controls preload="metadata" src="${url}"></audio></div>`;
      } else if (type.startsWith('video/')) {
        h += `<video class="attVideo" controls preload="metadata" src="${url}"></video>`;
      } else {
        h += `<a class="attFile" href="${url}" target="_blank" rel="noopener" download="${name}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/></svg>
          <span><b>${name}</b><small>${fmtSize(f.size)}</small></span></a>`;
      }
    }
    if (m.poll && m.poll.q) {
      const opts = Array.isArray(m.poll.opts) ? m.poll.opts : [];
      h += `<div class="pollBox"><b>${esc(m.poll.q)}</b><div class="pollOpts">${opts
        .map((o) => `<button type="button" class="pollOpt" data-vote="${esc(m.poll.q)}|${esc(o)}">${esc(o)}</button>`)
        .join('')}</div><small>Clique numa opção pra votar.</small></div>`;
    }
    return h;
  }

  async function sendMsg(payload) {
    if (!S.me) return authModal('login');
    const ta = el('chIn');
    const text = payload ? String(payload.text || '').trim() : (ta ? ta.value.trim() : '');
    const file = payload && payload.file ? payload.file : null;
    const poll = payload && payload.poll ? payload.poll : null;
    if (!text && !file && !poll) return;
    if (!payload && ta) {
      ta.value = '';
      ta.style.height = 'auto';
    }

    const tmp = {
      id: 'tmp' + Date.now(),
      uid: S.me.id,
      name: S.me.name,
      tag: S.me.tag,
      avatar: S.me.avatar,
      color: S.me.color,
      text,
      file,
      poll,
      ts: Date.now()
    };
    S.msgs.push(tmp);
    renderMsgs(true);
    const mode = S.mode;
    const id = S.ch && S.ch.id;
    try {
      const d = await api(msgsPath(), { method: 'POST', body: { text, file, poll } });
      if (S.mode !== mode || (S.ch && S.ch.id !== id)) return;
      const i = S.msgs.indexOf(tmp);
      if (i >= 0) S.msgs[i] = d.message;
      S.lastId = d.message.id;
      if (S.mode === 'dm' && S.ch && S.ch.uid) {
        const u = (S.dms || []).find((x) => x.id === S.ch.uid);
        if (u) S.dms = [u].concat(S.dms.filter((x) => x.id !== u.id));
        else S.dms = [{ id: S.ch.uid, name: S.ch.name, tag: S.ch.tag }].concat(S.dms || []);
        if (S.dmUnread) delete S.dmUnread[S.ch.uid];
        renderDmList();
      }
      renderMsgs();
    } catch (e) {
      const i = S.msgs.indexOf(tmp);
      if (i >= 0) S.msgs.splice(i, 1);
      renderMsgs();
      say(e.message);
    }
  }

  /* ------------------------------------------------------------------ */
  /* anexos, enquetes, apps e agendamento                               */
  /* ------------------------------------------------------------------ */
  function blobDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
      fr.readAsDataURL(blob);
    });
  }

  async function uploadBlob(blob, name) {
    if (!blob || !blob.size) throw new Error('Arquivo vazio.');
    if (blob.size > 5 * 1024 * 1024) throw new Error('Arquivo muito grande (máx. 5 MB).');
    const data = await blobDataUrl(blob);
    const d = await api('/files', { method: 'POST', body: { name: name || 'arquivo', data } });
    return d.file;
  }

  async function sendFile(file) {
    try {
      say('Enviando ' + file.name + '…');
      const up = await uploadBlob(file, file.name);
      await sendMsg({ file: up });
    } catch (e) {
      say(e.message);
    }
  }

  function plusAction(action) {
    if (action === 'file') return el('plusFile') && el('plusFile').click();
    if (action === 'poll') return openPollModal();
    if (action === 'apps') return openAppsModal();
    if (action === 'schedule') return openScheduleModal();
    if (action === 'voice') return openVoiceRecorder();
  }

  function dcModal(html, id) {
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    if (id) bg.id = id;
    bg.innerHTML = `<div class="card modal dcModal">${html}</div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    return { bg, close, q: (s) => bg.querySelector(s) };
  }

  function openPollModal() {
    const { bg, close, q } = dcModal(`
      <div class="dcHead"><div><h3>Criar enquete</h3><div class="dcSub">a galera vota no chat</div></div><button class="ic dcX" data-x>✕</button></div>
      <div class="dcBody">
        <div class="dcLabel">Pergunta</div>
        <input id="plQ" maxlength="160" placeholder="Qual o próximo jogo?">
        <div class="dcLabel" style="margin-top:14px">Opções</div>
        <div class="plOpts" id="plOpts">
          <input placeholder="Opção 1" maxlength="80">
          <input placeholder="Opção 2" maxlength="80">
        </div>
        <button type="button" class="ghost" id="plAdd">+ Adicionar opção</button>
      </div>
      <div class="dcFoot"><button data-x>Cancelar</button><button class="pri" id="plSend" disabled>Enviar enquete</button></div>`);
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close));
    const opts = q('#plOpts');
    const send = q('#plSend');
    const sync = () => {
      const n = [...opts.querySelectorAll('input')].filter((i) => i.value.trim()).length;
      send.disabled = !q('#plQ').value.trim() || n < 2;
    };
    q('#plQ').oninput = sync;
    opts.querySelectorAll('input').forEach((i) => (i.oninput = sync));
    q('#plAdd').onclick = () => {
      if (opts.querySelectorAll('input').length >= 6) return;
      const i = document.createElement('input');
      i.placeholder = 'Opção ' + (opts.querySelectorAll('input').length + 1);
      i.maxLength = 80;
      i.oninput = sync;
      opts.appendChild(i);
      i.focus();
    };
    send.onclick = () => {
      const question = q('#plQ').value.trim();
      const list = [...opts.querySelectorAll('input')].map((i) => i.value.trim()).filter(Boolean);
      if (!question || list.length < 2) return;
      close();
      sendMsg({ poll: { q: question, opts: list } });
    };
    sync();
    setTimeout(() => q('#plQ').focus(), 60);
  }

  function openAppsModal() {
    const { bg, close } = dcModal(`
      <div class="dcHead"><div><h3>Usar apps</h3><div class="dcSub">coisas rápidas pra mandar no chat</div></div><button class="ic dcX" data-x>✕</button></div>
      <div class="dcBody appGrid">
        <button class="appCard" data-app="dice"><span>🎲</span><b>Dado</b><small>rola um d6</small></button>
        <button class="appCard" data-app="coin"><span>🪙</span><b>Cara ou coroa</b><small>joga uma moeda</small></button>
        <button class="appCard" data-app="draw"><span>🎯</span><b>Sorteio</b><small>sorteia um amigo</small></button>
        <button class="appCard" data-app="reminder"><span>⏰</span><b>Lembrete</b><small>agenda uma mensagem</small></button>
      </div>`);
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close));
    bg.querySelectorAll('[data-app]').forEach((b) => {
      b.onclick = () => {
        const app = b.dataset.app;
        close();
        if (app === 'dice') return sendMsg({ text: '🎲 Dado: ' + (1 + Math.floor(Math.random() * 6)) });
        if (app === 'coin') return sendMsg({ text: '🪙 Cara ou coroa: ' + (Math.random() < 0.5 ? 'Cara' : 'Coroa') });
        if (app === 'draw') {
          const pool = (S.friends || []).slice();
          if (!pool.length) return say('Adicione amigos primeiro pra fazer um sorteio.');
          const pick = pool[Math.floor(Math.random() * pool.length)];
          return sendMsg({ text: '🎯 Sorteio: ' + pick.name + '#' + pick.tag });
        }
        if (app === 'reminder') return openScheduleModal();
      };
    });
  }

  function scheduleValue(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function openScheduleModal() {
    if (!S.ch) return say('Abra uma conversa ou canal primeiro.');
    const { bg, close, q } = dcModal(`
      <div class="dcHead"><div><h3>Agendar mensagem</h3><div class="dcSub">${S.mode === 'dm' ? 'pra ' + esc(S.ch.name) : 'em #' + esc(S.ch.name)}</div></div><button class="ic dcX" data-x>✕</button></div>
      <div class="dcBody">
        <div class="dcLabel">Mensagem</div>
        <textarea id="scText" rows="4" maxlength="2000" placeholder="O que você quer mandar?"></textarea>
        <div class="dcLabel" style="margin-top:14px">Quando</div>
        <input id="scAt" type="datetime-local" value="${scheduleValue(Date.now() + 3600e3)}">
        <small class="frHint">A mensagem é enviada com o app aberto.</small>
      </div>
      <div class="dcFoot"><button data-x>Cancelar</button><button class="pri" id="scGo">Agendar</button></div>`);
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close));
    q('#scGo').onclick = () => {
      const text = q('#scText').value.trim();
      const at = new Date(q('#scAt').value).getTime();
      if (!text) return say('Escreva a mensagem.');
      if (!at || at < Date.now() + 5000) return say('Escolha um horário daqui pra frente.');
      const list = store.get('tc_sched', []);
      list.push({
        at,
        text,
        mode: S.mode === 'dm' ? 'dm' : 'ch',
        uid: S.mode === 'dm' ? S.ch.uid : '',
        chId: S.mode === 'dm' ? '' : S.ch.id,
        name: S.ch.name
      });
      store.set('tc_sched', list);
      close();
      say('Mensagem agendada pra ' + new Date(at).toLocaleString('pt-BR') + '.');
    };
    setTimeout(() => q('#scText').focus(), 60);
  }

  async function fireScheduled() {
    const list = store.get('tc_sched', []);
    if (!list.length) return;
    const now = Date.now();
    const due = list.filter((x) => x.at <= now);
    if (!due.length) return;
    store.set('tc_sched', list.filter((x) => x.at > now));
    for (const it of due) {
      try {
        if (it.mode === 'dm' && it.uid) await api('/dms/' + it.uid + '/messages', { method: 'POST', body: { text: it.text } });
        else if (it.chId) await api('/channels/' + it.chId + '/messages', { method: 'POST', body: { text: it.text } });
        say('Mensagem agendada enviada' + (it.name ? ' em ' + it.name : '') + '.');
      } catch (e) {
        say('A agendada falhou: ' + e.message);
      }
    }
  }

  async function openVoiceRecorder() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      return say('Este navegador não consegue gravar áudio.');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return say('Permita o microfone pra gravar a mensagem.');
    }
    const { bg, close, q } = dcModal(`
      <div class="dcHead"><div><h3>Mensagem de voz</h3><div class="dcSub">gravando…</div></div><button class="ic dcX" data-x>✕</button></div>
      <div class="dcBody vrBody">
        <div class="vrDot"></div>
        <b id="vrTime">0:00</b>
        <p class="muted">Fale e clique em parar pra enviar.</p>
      </div>
      <div class="dcFoot"><button data-x>Cancelar</button><button class="pri" id="vrStop">Parar e enviar</button></div>`);
    const stopAll = () => { try { stream.getTracks().forEach((t) => t.stop()); } catch {} };
    const mime = typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
    let rec;
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch { stopAll(); close(); return say('Não consegui iniciar a gravação.'); }
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => { try { rec.stop(); } catch {} stopAll(); close(); }));
    const chunks = [];
    let done = false;
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      if (done) return;
      done = true;
      stopAll();
      close();
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      if (blob.size < 900) return say('Gravação muito curta.');
      try {
        say('Enviando mensagem de voz…');
        const up = await uploadBlob(blob, 'mensagem-de-voz.webm');
        await sendMsg({ file: up });
      } catch (e) { say(e.message); }
    };
    const started = Date.now();
    const time = q('#vrTime');
    const tick = setInterval(() => {
      if (!bg.isConnected) { clearInterval(tick); return; }
      const s = Math.floor((Date.now() - started) / 1000);
      if (time) time.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (s >= 120) { try { rec.stop(); } catch {} }
    }, 250);
    q('#vrStop').onclick = () => { try { rec.stop(); } catch { stopAll(); close(); } };
    try { rec.start(); } catch { stopAll(); close(); return say('Não consegui iniciar a gravação.'); }
  }

  function startPoll() {
    stopPoll();
    S.timer = setInterval(async () => {
      if (document.hidden || !S.ch || (S.mode !== 'text' && S.mode !== 'dm')) return;
      const mode = S.mode;
      const id = S.ch.id;
      try {
        const d = await api(msgsPath('?limit=40'));
        if (S.mode !== mode || S.ch.id !== id) return;
        const m = d.messages || [];
        if (m.length && m[m.length - 1].id !== S.lastId) {
          S.msgs = m;
          S.lastId = m[m.length - 1].id;
          renderMsgs();
        }
      } catch {}
    }, 3200);
  }
  function stopPoll() {
    if (S.timer) clearInterval(S.timer);
    S.timer = 0;
  }

  /* ------------------------------------------------------------------ */
  /* membros do servidor                                                */
  /* ------------------------------------------------------------------ */
  function isOnline(u) {
    try { if (S.me && u.id === S.me.id) return true; } catch {}
    try {
      const p = (typeof pres !== 'undefined' && u.code) ? pres[u.code] : null;
      if (p && p.status === 'invisible') return false;
      if (p && typeof p.t === 'number' && Date.now() - p.t < 130000) return true;
      if (typeof isOn === 'function' && u.code) return isOn({ c: u.code });
    } catch {}
    return false;
  }
  function liveOf(u) {
    try {
      if (typeof pres !== 'undefined' && u.code && pres[u.code]) return pres[u.code];
    } catch {}
    return null;
  }

  function roleColor(m) {
    const s = S.srv;
    if (!s) return '';
    let c = '';
    (m.roles || []).forEach((rid) => {
      const r = (s.roles || []).find((x) => x.id === rid);
      if (r && r.color) c = r.color;
    });
    return c;
  }

  function renderMembers() {
    const box = el('srvMembers');
    if (!box || !S.srv) return;
    const roles = (S.srv.roles || []).filter((r) => r.hoist).sort((a, b) => (b.pos || 0) - (a.pos || 0));
    const used = new Set();
    const groups = [];
    roles.forEach((r) => {
      const list = (S.srv.members || []).filter((m) => (m.roles || []).includes(r.id));
      if (list.length) {
        groups.push({ name: r.name, color: r.color, list });
        list.forEach((m) => used.add(m.id));
      }
    });
    const rest = (S.srv.members || []).filter((m) => !used.has(m.id));
    const online = rest.filter(isOnline);
    const offline = rest.filter((m) => !isOnline(m));
    if (online.length) groups.push({ name: 'Disponível', list: online });
    if (offline.length) groups.push({ name: 'Offline', list: offline });

    let h = '';
    groups.forEach((g) => {
      h += `<div class="gh">${esc(g.name)} — ${g.list.length}</div>`;
      g.list.forEach((m) => {
        const on = isOnline(m);
        const live = liveOf(m);
        const col = g.color || roleColor(m);
        h += `<div class="m" title="${esc(m.name)}#${esc(m.tag)}">
          ${avHTML(m, 30)}
          <span style="${col ? `color:${esc(col)}` : ''}">${esc(m.name)}</span>
          <span class="st${on ? (live && live.live ? ' lv' : ' on') : ''}"></span>
        </div>`;
      });
    });
    box.innerHTML = h || '<div class="gh">Sem membros</div>';
  }

  /* ------------------------------------------------------------------ */
  /* canal de voz                                                       */
  /* ------------------------------------------------------------------ */
  function showVoiceShell(ch) {
    ensureSrvShell();
    /* rede de segurança: nenhum caminho antigo pode reabrir a sala de vídeo do site */
    if (!window.__tcsRoomGuard) {
      window.__tcsRoomGuard = true;
      const room = el('room');
      if (room) {
        new MutationObserver(() => {
          if (!window.criasSocialVoice) return;
          if (!room.classList.contains('hidden')) {
            room.classList.add('hidden');
            document.body.classList.remove('inroom');
            const srv = el('srv');
            if (srv) srv.classList.remove('hidden');
          }
        }).observe(room, { attributes: true, attributeFilter: ['class'] });
      }
    }
    S.ch = ch;
    S.mode = 'voice';
    S.vTab = S.vTab || 'stage';
    try { showView('home'); } catch {}
    ['home', 'room', 'profile', 'socFriends'].forEach((id) => {
      const e = el(id);
      if (e) e.classList.add('hidden');
    });
    const srv = el('srv');
    if (srv) srv.classList.remove('hidden');
    document.body.classList.add('tcs-chat');
    document.body.classList.add('tcs-socvoice');
    window.criasSocialVoice = true;
    renderChannelHeader();
    renderChannels();
    renderVoiceView();
  }

  function refreshVoice() {
    const vv = el('voiceView');
    if (!vv) return;
    if (S.mode === 'voice' || !vv.classList.contains('hidden')) renderVoiceView();
  }

  function onVoiceDisconnected() {
    if (typeof lk !== 'undefined' && lk && lk.state === 'connected') return;
    window.criasSocialVoice = false;
    document.body.classList.remove('tcs-socvoice');
    S.voiceConnecting = false;
    if (!S.voiceCh) return;
    S.voiceCh = null;
    S.voiceJoinedAt = 0;
    S.mode = 'home';
    try { presenceBeat(); } catch {}
    const back = S.srv && (S.srv.channels || []).find((c) => c.type === 'text');
    if (back) openText(back);
    else socHome();
  }

  function renderVoiceView() {
    const vv = el('voiceView');
    if (!vv) return;
    const inVoice = !!(S.voiceCh && typeof lk !== 'undefined' && lk);
    vv.classList.toggle('hidden', !inVoice);
    const msgs = el('msgs');
    const comp = document.querySelector('#srv .composer');
    if (!inVoice) {
      if (msgs) msgs.classList.remove('hidden');
      if (comp) comp.classList.remove('hidden');
      return;
    }
    const stage = (S.vTab || 'stage') !== 'chat';
    if (msgs) msgs.classList.toggle('hidden', stage);
    if (comp) comp.classList.toggle('hidden', stage);
    const sw = el('vvStageWrap');
    if (sw) sw.classList.toggle('hidden', !stage);
    const tabs = el('vvTabs');
    if (tabs) tabs.querySelectorAll('[data-vtab]').forEach((b) => {
      b.classList.toggle('on', b.dataset.vtab === (S.vTab || 'stage'));
    });

    const liveMap = (typeof liveNow === 'function') ? liveNow() : {};
    const ids = Object.keys(liveMap);
    const has = ids.length > 0;
    /* `watching` é a fonte da verdade do vídeo. Se ele ficou velho (a pessoa
       parou de transmitir, por exemplo), escolhe outra transmissão e mantém
       o rótulo e o vídeo sincronizados. */
    let cur = (typeof watching !== 'undefined' && watching && liveMap[watching]) ? watching : '';
    if (!cur && ids.length) {
      cur = ids.find((i) => i !== myId) || ids[0];
      try { watching = cur; } catch {}
    }
    const vid = el('socVid');
    if (vid) vid.classList.toggle('hidden', !has);
    const connecting = !!S.voiceConnecting;
    const empty = el('vvEmpty');
    if (empty) {
      empty.classList.toggle('hidden', has && !connecting);
      const b = empty.querySelector('b');
      const sp = empty.querySelector('span');
      if (b) b.textContent = connecting ? 'Conectando ao canal…' : 'Ninguém está transmitindo';
      if (sp) sp.textContent = connecting ? 'Preparando áudio e vídeo.' : 'Compartilhe sua tela pra galera assistir junto.';
    }
    const bar = el('vvLiveBar');
    if (bar) bar.classList.toggle('hidden', !has);
    const who = el('vvWho');
    if (who) who.textContent = cur ? (cur === myId ? 'Sua tela' : ((liveMap[cur] && liveMap[cur].n) || 'Transmissão')) : '';
    const q = el('vvQuality');
    if (q) {
      const cfg = (typeof streamCfg === 'function') ? streamCfg() : null;
      const on = !!(typeof sharing !== 'undefined' && sharing && cfg);
      q.textContent = on ? cfg.label : '';
      q.classList.toggle('hidden', !on);
      q.onclick = () => { try { openShareSetup(); } catch {} };
    }

    const chips = el('vvChips');
    if (chips) {
      chips.innerHTML = ids.map((id) => `<button type="button" class="vvChip${id === cur ? ' on' : ''}" data-watch="${esc(id)}"><i></i>${esc(id === myId ? 'Sua tela' : ((liveMap[id] && liveMap[id].n) || 'Transmissão'))}</button>`).join('');
      chips.querySelectorAll('[data-watch]').forEach((b) => {
        b.onclick = () => watch(b.dataset.watch);
      });
    }

    const people = el('vvPeople');
    if (people) {
      const roster = (typeof rosterNow === 'function' && typeof lk !== 'undefined' && lk) ? rosterNow() : [];
      const speaking = (id) => {
        try { return !!(typeof V !== 'undefined' && V.speakers && V.speakers.has(id)); } catch { return false; }
      };
      const sig = roster.map((p) => [p.id, p.n, p.a || '', p.mic === null ? 'n' : p.mic ? 1 : 0, liveMap[p.id] ? 1 : 0].join(':')).join('|') + '|' + cur;
      /* só recria os cartões quando algo muda de verdade: assim a onda de
         voz e o pulso do avatar não reiniciam a cada segundo. */
      if (people.dataset.rosSig !== sig) {
        people.dataset.rosSig = sig;
        people.innerHTML = roster.map((p) => {
          const isLive = !!liveMap[p.id];
          const isMe = p.id === myId;
          const isSpeaking = speaking(p.id);
          const base = isLive ? 'AO VIVO' : (p.mic === null ? 'Sem microfone' : (p.mic ? 'Mutado' : 'Na voz'));
          const sub = isSpeaking ? 'Falando' : base;
          return `<button type="button" class="vvPerson${isLive ? ' live' : ''}${isLive && p.id === cur ? ' watching' : ''}${isSpeaking ? ' speaking' : ''}" data-vperson="${esc(p.id)}">
            <span class="vvAvRow">
              <span class="vvWave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
              <span class="vvAv">${avHTML({ name: p.n, avatar: p.a }, 44)}${isLive ? '<i class="vvLiveDot"></i>' : ''}</span>
            </span>
            <span class="vvName">${esc(p.n)}${isMe ? ' (você)' : ''}</span>
            <span class="vvSub" data-sub="${esc(base)}">${sub}</span>
            ${isLive ? `<span class="vvWatch">${p.id === cur ? 'Assistindo' : 'Assistir'}</span>` : ''}
          </button>`;
        }).join('');
        people.querySelectorAll('[data-vperson]').forEach((b) => {
          b.onclick = () => { const id = b.dataset.vperson; if (liveMap[id]) watch(id); };
        });
      }
    }

    const isSharing = !!(typeof sharing !== 'undefined' && sharing);
    const sh = el('vvShare');
    const sh2 = el('vvShareEmpty');
    if (sh) { sh.textContent = isSharing ? 'Parar transmissão' : 'Compartilhar tela'; sh.classList.toggle('dng', isSharing); sh.disabled = connecting; }
    if (sh2) sh2.classList.toggle('hidden', isSharing || connecting);
    if (has && typeof attachWatch === 'function') { try { attachWatch(); } catch {} }
    try { if (typeof V !== 'undefined') refreshSpeaking(V.speakers); } catch {}
  }

  /* onda de voz + pulso do avatar, sem redesenhar a tela toda */
  function refreshSpeaking(list) {
    const set = list instanceof Set ? list : new Set(list || []);
    document.querySelectorAll('#vvPeople [data-vperson]').forEach((b) => {
      const on = set.has(b.dataset.vperson);
      if (b.classList.contains('speaking') !== on) b.classList.toggle('speaking', on);
      const sub = b.querySelector('.vvSub');
      if (sub) {
        const base = sub.dataset.sub || '';
        if (base && base !== 'AO VIVO' && base !== 'Mutado' && base !== 'Sem microfone') {
          sub.textContent = on ? 'Falando' : base;
        }
      }
    });
    document.querySelectorAll('.vMem[data-vmem]').forEach((b) => {
      b.classList.toggle('speaking', set.has(b.dataset.vmem));
    });
  }

  async function joinVoice(ch) {
    if (!S.me) return authModal('login');
    if (typeof user === 'undefined' || !user) {
      try { askNick(); } catch {}
      return say('Escolha seu apelido primeiro.');
    }
    if (S.voiceConnecting) return;
    if (S.voiceCh === ch.id && typeof lk !== 'undefined' && lk && lk.state === 'connected') return;
    const roomName = voiceRoomName(ch);
    S.voiceConnecting = true;
    try { if (typeof sharing !== 'undefined' && sharing) await stopShare(); } catch {}
    /* espera a sala antiga desconectar de verdade antes de abrir a nova */
    try { if (typeof cleanup === 'function') await cleanup(); } catch {}
    try { code = ''; } catch {}
    S.voiceCh = ch.id;
    S.voiceJoinedAt = Date.now();
    S.ch = ch;
    S.mode = 'voice';
    S.vTab = 'stage';
    showVoiceShell(ch);
    try { toast('Entrando no canal de voz…'); } catch {}
    try {
      await connect(roomName);
    } catch {
      S.voiceConnecting = false;
      S.voiceCh = null;
      S.voiceJoinedAt = 0;
      S.mode = 'home';
      window.criasSocialVoice = false;
      document.body.classList.remove('tcs-socvoice');
      renderChannels();
      return say('Não consegui entrar no canal de voz.');
    }
    S.voiceConnecting = false;
    if (!lk) {
      S.voiceCh = null;
      S.voiceJoinedAt = 0;
      S.mode = 'home';
      window.criasSocialVoice = false;
      document.body.classList.remove('tcs-socvoice');
      renderChannels();
      return;
    }
    try { await vJoin(); } catch {}
    presenceBeat();
    renderChannels();
    renderVoiceView();
    renderChannelHeader();
  }

  async function leaveVoice() {
    window.criasSocialVoice = false;
    document.body.classList.remove('tcs-socvoice');
    S.voiceCh = null;
    S.voiceJoinedAt = 0;
    S.voiceConnecting = false;
    S.vTab = 'stage';
    try { if (typeof sharing !== 'undefined' && sharing) await stopShare(); } catch {}
    try { code = ''; } catch {}
    /* espera a desconexão terminar: o áudio remoto e a tela têm que sumir
       antes de voltar pro canal de texto. */
    try { if (typeof cleanup === 'function') await cleanup(); } catch {}
    try { if (typeof detachWatch === 'function') detachWatch(); } catch {}
    try { if (typeof V !== 'undefined') { V.in = false; V.speakers.clear(); } } catch {}
    try { await presenceBeat(); } catch {}
    S.mode = 'home';
    const back = S.srv && (S.srv.channels || []).find((c) => c.type === 'text');
    if (back) openText(back);
    else socHome();
    try { renderChannels(); } catch {}
    try { renderVoiceView(); } catch {}
  }

  /* ------------------------------------------------------------------ */
  /* amigos                                                            */
  /* ------------------------------------------------------------------ */
  function ensureFriendsShell() {
    let f = el('socFriends');
    if (f) return f;
    f = document.createElement('section');
    f.id = 'socFriends';
    f.className = 'hidden';
    f.innerHTML = `
      <div class="socHead">
        <div class="frTitle">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 20c0-2.4-.7-4-2-5"/></svg>
          <h2>Amigos</h2>
        </div>
        <div class="frTabs" id="frTabs">
          <button data-tab="friends" class="on">Amigos</button>
          <button data-tab="online">Disponível</button>
          <button data-tab="all">Todos</button>
          <button data-tab="pending">Pendente<span class="frN hidden" id="frPendN">0</span></button>
          <button data-tab="add" class="frAddTab">Adicionar amigo</button>
        </div>
      </div>
      <div class="frWrap">
        <div class="frMain">
          <div class="frSearch hidden" id="frSearchWrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>
            <input id="frSearch" placeholder="Buscar" autocomplete="off">
            <button class="frClear hidden" id="frClear" aria-label="Limpar busca">×</button>
          </div>
          <div class="friendsBody" id="frBody"></div>
        </div>
        <aside class="frSide" id="frSide">
          <div class="frActiveBox">
            <h3>Ativo agora</h3>
            <div id="frActive"></div>
          </div>
          <div class="dmDock" id="dmDock">
            <div class="dmHead">
              <span>Mensagens diretas</span>
              <i class="dmN hidden" id="dmHeadN"></i>
              <button class="ic" id="dmAdd" title="Nova conversa" aria-label="Nova conversa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>
            </div>
            <div class="dmList" id="dmList"></div>
          </div>
        </aside>
      </div>`;
    document.querySelector('main').appendChild(f);
    const dmAdd = el('dmAdd');
    if (dmAdd) dmAdd.onclick = () => socFriends('add');
    el('frTabs').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        S.frTab = b.dataset.tab;
        if (S.frTab === 'add') S.frQuery = '';
        renderFriends();
      };
    });
    const search = el('frSearch');
    search.oninput = () => {
      S.frQuery = search.value.trim().toLowerCase();
      el('frClear').classList.toggle('hidden', !S.frQuery);
      renderFriendList();
    };
    el('frClear').onclick = () => {
      S.frQuery = '';
      search.value = '';
      el('frClear').classList.add('hidden');
      renderFriendList();
    };
    return f;
  }

  async function addFriend() {
    if (!S.me) return authModal('login');
    const inp = el('frAdd');
    const q = (inp.value || '').trim();
    if (!q) return;
    const btn = el('frAddBtn');
    btn.disabled = true;
    try {
      const d = await api('/friends/request', { method: 'POST', body: { q } });
      inp.value = '';
      if (d.became === 'friends') say('Vocês agora são amigos!');
      else say('Pedido enviado pra ' + d.user.name + '#' + d.user.tag);
      S.frTab = d.became === 'friends' ? 'friends' : 'pending';
      await refreshAll();
      renderFriends();
    } catch (e) {
      say(e.message);
    } finally {
      btn.disabled = false;
    }
  }

  function renderFriends() {
    const body = el('frBody');
    if (!body) return;
    const tab = S.frTab || 'friends';
    const tabs = el('frTabs');
    if (tabs) tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const pend = (S.incoming || []).length;
    const pn = el('frPendN');
    if (pn) {
      pn.textContent = pend > 99 ? '99+' : String(pend);
      pn.classList.toggle('hidden', !pend);
    }
    const sw = el('frSearchWrap');
    if (sw) sw.classList.toggle('hidden', tab === 'add' || tab === 'pending');
    const search = el('frSearch');
    if (search && document.activeElement !== search) search.value = S.frQuery || '';
    const clr = el('frClear');
    if (clr) clr.classList.toggle('hidden', !S.frQuery);

    if (tab === 'add') {
      body.innerHTML = `<div class="frAddPane">
        <h3>Adicionar amigo</h3>
        <p>Você pode adicionar amigos pelo nome de usuário e tag. É tudo que você precisa pra mandar um pedido.</p>
        <div class="frAddRow">
          <input id="frAdd" placeholder="nome#1234" maxlength="40" autocomplete="off">
          <button id="frAddBtn" class="pri">Enviar pedido de amigo</button>
        </div>
        <small class="frHint">Exemplo: <b>Henrique#4607</b> — a tag aparece embaixo do nome no perfil.</small>
      </div>`;
      el('frAddBtn').onclick = addFriend;
      el('frAdd').onkeydown = (e) => { if (e.key === 'Enter') addFriend(); };
      setTimeout(() => { if (el('frAdd')) el('frAdd').focus(); }, 60);
    } else if (tab === 'pending') {
      renderPending();
    } else {
      renderFriendList();
    }
    renderActiveNow();
  }

  const friendEmpty = (title) => `<div class="frEmpty">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 20c0-2.4-.7-4-2-5"/></svg>
    <b>${esc(title)}</b>
    <span>Use a aba <b>Adicionar amigo</b> pra mandar um pedido pelo nome#tag.</span>
  </div>`;

  function friendRow(u) {
    const on = isOnline(u);
    const p = liveOf(u) || {};
    let sub = 'Offline';
    if (on) {
      if (p.status === 'idle') sub = 'Ausente';
      else if (p.status === 'dnd') sub = 'Não perturbe';
      else sub = p.live ? '🎥 transmitindo agora' : p.room ? 'em sala com a galera' : p.g ? 'Jogando ' + (window.CriasGames ? CriasGames.label(p.g) : p.g) : 'Disponível';
    }
    const game = p.g && window.CriasGames
      ? `<span class="gtag">${CriasGames.art(p.g, 15)}<b>${esc(CriasGames.label(p.g))}</b></span>`
      : '';
    return `<div class="fRow${on ? ' on' : ''}">
      ${avHTML(u, 40)}
      <div class="who"><b${p.cl ? ` style="color:${esc(p.cl)}"` : ''}>${esc(u.name)}</b><small>${esc(sub)}</small>${game}</div>
      <div class="acts">
        <button class="frIc" data-dm="${esc(u.id)}" data-name="${esc(u.name)}" data-tag="${esc(u.tag)}" title="Mandar mensagem" aria-label="Mandar mensagem">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>
        </button>
        ${p.live ? `<button class="frWatch" data-join="${esc(p.rc || '')}" data-wsrv="${esc(p.srv || '')}" data-wvch="${esc(p.vch || '')}" data-wcode="${esc(u.code || '')}">Assistir</button>` : ''}
        <button class="frIc" data-more="${esc(u.id)}" title="Mais" aria-label="Mais">
          <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>
        </button>
      </div>
      <div class="frMenu hidden" data-menu="${esc(u.id)}">
        <button data-dm2="${esc(u.id)}" data-name="${esc(u.name)}" data-tag="${esc(u.tag)}">Mandar mensagem</button>
        <button data-copy="${esc(u.name)}#${esc(u.tag)}">Copiar nome#tag</button>
        <button class="danger" data-rm="${esc(u.id)}">Remover amigo</button>
      </div>
    </div>`;
  }

  function renderFriendList() {
    const body = el('frBody');
    if (!body) return;
    const q = S.frQuery || '';
    const match = (u) => !q || ((u.name || '') + ' ' + (u.tag || '')).toLowerCase().includes(q);
    let list = (S.friends || []).filter(match);
    const tab = S.frTab || 'friends';
    if (tab === 'online') list = list.filter(isOnline);
    if (tab === 'all') list = list.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    let h = '';
    if (tab === 'online' || tab === 'all') {
      h = list.map(friendRow).join('');
      if (!list.length) h = friendEmpty(tab === 'online' ? 'Nenhum amigo disponível agora.' : 'Ninguém por aqui ainda.');
    } else {
      const online = list.filter(isOnline);
      const offline = list.filter((u) => !isOnline(u));
      if (online.length) h += `<div class="frGh">Online — ${online.length}</div>` + online.map(friendRow).join('');
      if (offline.length) h += `<div class="frGh">Offline — ${offline.length}</div>` + offline.map(friendRow).join('');
      if (!h) h = friendEmpty(q ? 'Ninguém com esse nome.' : 'Ninguém por aqui ainda.');
    }
    body.innerHTML = h;
    wireFriendBody();
  }

  function renderPending() {
    const body = el('frBody');
    if (!body) return;
    let h = '';
    if ((S.incoming || []).length) {
      h += `<div class="frGh">Recebidos — ${S.incoming.length}</div>`;
      S.incoming.forEach((u) => {
        h += `<div class="fRow">${avHTML(u, 40)}
          <div class="who"><b>${esc(u.name)}</b><small>#${esc(u.tag)} quer ser seu amigo</small></div>
          <div class="acts"><button class="pri" data-acc="${esc(u.id)}">Aceitar</button><button data-dec="${esc(u.id)}">Recusar</button></div></div>`;
      });
    }
    if ((S.outgoing || []).length) {
      h += `<div class="frGh">Enviados — ${S.outgoing.length}</div>`;
      S.outgoing.forEach((u) => {
        h += `<div class="fRow">${avHTML(u, 40)}
          <div class="who"><b>${esc(u.name)}</b><small>#${esc(u.tag)} · esperando resposta</small></div>
          <div class="acts"><button data-cancel="${esc(u.id)}">Cancelar</button></div></div>`;
      });
    }
    if (!h) h = `<div class="frEmpty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/></svg>
      <b>Nenhum pedido pendente</b>
      <span>Quando alguém te adicionar, o pedido aparece aqui.</span>
    </div>`;
    body.innerHTML = h;
    wireFriendBody();
  }

  async function watchPresence(b) {
    const srvId = b.dataset.wsrv || '';
    const chId = b.dataset.wvch || '';
    const rc = b.dataset.join || '';
    const code = b.dataset.wcode || '';
    if (srvId && chId) {
      if (!(S.servers || []).some((s) => s.id === srvId)) {
        return say('Entre no servidor dessa pessoa para assistir.');
      }
      await openServer(srvId);
      const ch = S.srv && (S.srv.channels || []).find((c) => c.id === chId);
      if (!ch) return say('Esse canal de voz não existe mais.');
      return joinVoice(ch);
    }
    if (rc) { try { joinRoom(rc); } catch {} return; }
    if (code) { try { joinRoom(code); } catch {} }
  }

  function renderActiveNow() {
    const box = el('frActive');
    if (!box) return;
    const online = (S.friends || []).filter(isOnline);
    const act = online.filter((u) => { const p = liveOf(u) || {}; return p.live || p.room || p.g; });
    const list = (act.length ? act : online).slice(0, 8);
    if (!list.length) {
      box.innerHTML = `<div class="frActiveEmpty">Quando seus amigos entrarem, eles aparecem aqui.</div>`;
      return;
    }
    box.innerHTML = list.map((u) => {
      const p = liveOf(u) || {};
      const what = p.status === 'idle' ? 'Ausente' : p.status === 'dnd' ? 'Não perturbe' : p.live ? 'Transmitindo agora' : p.room ? 'Em uma sala' : p.g ? (window.CriasGames ? CriasGames.label(p.g) : p.g) : 'Disponível';
      const art = p.th
        ? `<img class="frActThumb" src="${esc(p.th)}" alt="">`
        : `<span class="frActArt">${p.g && window.CriasGames ? CriasGames.art(p.g, 38) : avHTML(u, 38)}</span>`;
      return `<div class="frActCard">
        <button class="frActMain" data-adm="${esc(u.id)}">
          ${art}
          <span class="frActWho"><b>${esc(u.name)}</b><small>${esc(what)}</small></span>
        </button>
        ${p.live ? `<button class="frWatch" data-join="${esc(p.rc || '')}" data-wsrv="${esc(p.srv || '')}" data-wvch="${esc(p.vch || '')}" data-wcode="${esc(u.code || '')}">Assistir</button>` : ''}
      </div>`;
    }).join('');
    box.querySelectorAll('[data-adm]').forEach((b) => {
      b.onclick = () => {
        const u = (S.friends || []).find((x) => x.id === b.dataset.adm);
        if (u) openDM(u);
      };
    });
    box.querySelectorAll('[data-join]').forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); watchPresence(b); };
    });
  }

  function wireFriendBody() {
    const body = el('frBody');
    if (!body) return;
    const open = (b) => openDM({ id: b.dataset.dm || b.dataset.dm2, name: b.dataset.name, tag: b.dataset.tag });
    body.querySelectorAll('[data-dm],[data-dm2]').forEach((b) => { b.onclick = () => open(b); });
    body.querySelectorAll('[data-more]').forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const menu = body.querySelector(`[data-menu="${b.dataset.more}"]`);
        body.querySelectorAll('.frMenu').forEach((m) => { if (m !== menu) m.classList.add('hidden'); });
        if (menu) menu.classList.toggle('hidden');
      };
    });
    body.querySelectorAll('[data-copy]').forEach((b) => {
      b.onclick = async () => {
        try { await navigator.clipboard.writeText(b.dataset.copy); say('Copiado: ' + b.dataset.copy); }
        catch { say(b.dataset.copy); }
        body.querySelectorAll('.frMenu').forEach((m) => m.classList.add('hidden'));
      };
    });
    body.querySelectorAll('[data-rm]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Remover esse amigo?')) return;
        try { await api('/friends/remove', { method: 'POST', body: { id: b.dataset.rm } }); await refreshAll(); renderFriends(); }
        catch (e) { say(e.message); }
      };
    });
    body.querySelectorAll('[data-acc]').forEach((b) => {
      b.onclick = async () => {
        try { await api('/friends/accept', { method: 'POST', body: { id: b.dataset.acc } }); await refreshAll(); renderFriends(); }
        catch (e) { say(e.message); }
      };
    });
    body.querySelectorAll('[data-dec]').forEach((b) => {
      b.onclick = async () => {
        try { await api('/friends/decline', { method: 'POST', body: { id: b.dataset.dec } }); await refreshAll(); renderFriends(); }
        catch (e) { say(e.message); }
      };
    });
    body.querySelectorAll('[data-cancel]').forEach((b) => {
      b.onclick = async () => {
        try { await api('/friends/decline', { method: 'POST', body: { id: b.dataset.cancel } }); await refreshAll(); renderFriends(); }
        catch (e) { say(e.message); }
      };
    });
    body.querySelectorAll('[data-join]').forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); watchPresence(b); };
    });
  }

  /* ------------------------------------------------------------------ */
  /* criar / entrar em servidor                                         */
  /* ------------------------------------------------------------------ */
  function addServerModal() {
    if (!S.me) return authModal('login');
    let step = 1;
    let tplName = '';
    let tplIcon = '🎮';
    let kind = 'amigos';
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.id = 'srvCreateBg';
    const box = document.createElement('div');
    box.className = 'card modal srvCreate';
    bg.appendChild(box);
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };

    const TEMPLATES = [
      { n: 'Jogos', i: '🎮', d: 'Junte a galera pra jogar' },
      { n: 'Amigos', i: '👥', d: 'Um cantinho pra conversar' },
      { n: 'Grupo de estudos', i: '📚', d: 'Estude junto com a turma' },
      { n: 'Clube', i: '🎨', d: 'Reúna quem curte a mesma coisa' },
      { n: 'Comunidade', i: '🌎', d: 'Um espaço aberto pra todo mundo' },
      { n: 'Artes', i: '✨', d: 'Mostre suas criações' }
    ];
    const ICONS = ['🎮', '🔥', '💜', '✨', '🚀', '👑', '🌸', '⚡', '🐱', '🐉', '⭐', '💎', '🎧', '🎬', '🍕', '🏆'];

    function render() {
      if (step === 1) {
        box.innerHTML = `
          <div class="scBody">
            <button class="scX" data-sc="close" aria-label="Fechar">✕</button>
            <h2>Criar seu servidor</h2>
            <p>Seu servidor é onde você e seus amigos se encontram. Crie o seu e comece a conversar.</p>
            <button class="scCreate" data-sc="create">
              <span class="scPlus">+</span>
              <span class="scTx"><b>Criar o meu</b><small>Comece do zero com o seu próprio servidor</small></span>
            </button>
            <div class="scTpls">
              ${TEMPLATES.map((t) => `<button class="scTpl" data-tpl="${esc(t.n)}" data-ico="${t.i}"><span>${t.i}</span><span class="scTx"><b>${esc(t.n)}</b><small>${esc(t.d)}</small></span><span class="scArr">›</span></button>`).join('')}
            </div>
            <button class="scJoin" data-sc="join">Entrar em um servidor</button>
          </div>`;
      } else if (step === 2) {
        box.innerHTML = `
          <div class="scBody">
            <button class="scX" data-sc="close" aria-label="Fechar">✕</button>
            <button class="scBack" data-sc="back">‹ Voltar</button>
            <h2>Conte-nos mais sobre o seu servidor</h2>
            <p>Isso ajuda a gente a preparar o seu servidor do jeito certo.</p>
            <button class="scChoice" data-kind="comunidade">
              <span class="scChoiceIc">🏛️</span>
              <span class="scTx"><b>Para um clube ou comunidade</b><small>Um espaço para reunir pessoas com os mesmos interesses.</small></span>
              <span class="scArr">›</span>
            </button>
            <button class="scChoice" data-kind="amigos">
              <span class="scChoiceIc">👥</span>
              <span class="scTx"><b>Para meus amigos e eu</b><small>Um cantinho privado para conversar e jogar.</small></span>
              <span class="scArr">›</span>
            </button>
          </div>`;
      } else {
        box.innerHTML = `
          <div class="scBody">
            <button class="scX" data-sc="close" aria-label="Fechar">✕</button>
            <button class="scBack" data-sc="back">‹ Voltar</button>
            <h2>Personalize o seu servidor</h2>
            <p>Dê um nome e um ícone. Você pode mudar isso depois.</p>
            <div class="scIconRow">
              <button class="scIcon" data-sc="icon" title="Escolher ícone">${tplIcon}</button>
              <div class="scTx"><b>Ícone do servidor</b><small>Clique no emoji para escolher outro.</small></div>
            </div>
            <div class="scEmojis hidden" id="scEmojis">${ICONS.map((i) => `<button type="button" data-emoji="${i}">${i}</button>`).join('')}</div>
            <label for="scName">Nome do servidor</label>
            <input id="scName" maxlength="32" placeholder="Ex: Crias do Valorant" value="${esc(tplName)}" autocomplete="off">
            <div class="scFoot">
              <button data-sc="back">Voltar</button>
              <button class="pri" data-sc="go">Criar</button>
            </div>
          </div>`;
      }
      wire();
    }

    function wire() {
      box.querySelectorAll('[data-sc]').forEach((b) => {
        b.onclick = () => {
          const a = b.dataset.sc;
          if (a === 'close') close();
          else if (a === 'back') { step = Math.max(1, step - 1); render(); }
          else if (a === 'create') { tplName = ''; tplIcon = '🎮'; step = 2; render(); }
          else if (a === 'join') { close(); openJoinServerModal(); }
          else if (a === 'icon') { const g = box.querySelector('#scEmojis'); if (g) g.classList.toggle('hidden'); }
          else if (a === 'go') create();
        };
      });
      box.querySelectorAll('[data-tpl]').forEach((b) => {
        b.onclick = () => { tplName = b.dataset.tpl; tplIcon = b.dataset.ico || '🎮'; step = 2; render(); };
      });
      box.querySelectorAll('[data-kind]').forEach((b) => {
        b.onclick = () => { kind = b.dataset.kind || 'amigos'; step = 3; render(); };
      });
      box.querySelectorAll('[data-emoji]').forEach((b) => {
        b.onclick = () => {
          tplIcon = b.dataset.emoji || '🎮';
          const icon = box.querySelector('.scIcon');
          if (icon) icon.textContent = tplIcon;
          const g = box.querySelector('#scEmojis');
          if (g) g.classList.add('hidden');
        };
      });
      const name = box.querySelector('#scName');
      if (name) name.oninput = () => { tplName = name.value; };
      const back = box.querySelector('[data-sc="back"]');
      if (back && step === 3) back.onclick = () => { step = 2; render(); };
    }

    async function create() {
      const input = box.querySelector('#scName');
      const name = ((input && input.value) || tplName || '').trim();
      if (name.length < 2) return say('Dê um nome ao servidor.');
      try {
        const d = await api('/servers', { method: 'POST', body: { name, icon: tplIcon, kind } });
        close();
        S.servers.push({ id: d.server.id, name: d.server.name, icon: d.server.icon });
        S.srv = d.server;
        renderGuilds();
        renderChannels();
        const first = (S.srv.channels || []).find((c) => c.type === 'text');
        if (first) openText(first);
        say('Servidor criado!');
        openInviteModal({ kind: 'servidor', serverId: d.server.id });
      } catch (e) { say(e.message); }
    }

    render();
  }

  function openJoinServerModal() {
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal" style="width:min(440px,100%)">
      <h3>Entrar em um servidor</h3>
      <p>Cole o link de convite que você recebeu.</p>
      <label for="joinLink">Link de convite</label>
      <input id="joinLink" placeholder="https://thecriastv.netlify.app/convite/..." style="text-transform:none;letter-spacing:0;font-weight:500">
      <button class="pri" id="joinLinkGo">Entrar no servidor</button>
      <button id="joinLinkCancel">Cancelar</button>
    </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    el('joinLinkCancel').onclick = close;
    const go = async () => {
      const code = inviteCodeFromLink(el('joinLink').value);
      if (!code) return say('Cole o link de convite completo.');
      try { close(); await joinInvite(code); }
      catch (e) { say(e.message); }
    };
    el('joinLinkGo').onclick = go;
    el('joinLink').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    setTimeout(() => { const i = el('joinLink'); if (i) i.focus(); }, 60);
  }

  /* ------------------------------------------------------------------ */
  /* criar canal — modal no estilo Discord                              */
  /* ------------------------------------------------------------------ */
  const EMOJIS = ['😀','😂','😎','🥳','😭','😡','🤔','👀','🔥','💜','✨','🎮','🎧','🎬','🚀','💀','👑','🌸','⚡','🍕','🐱','🐉','⭐','💎'];

  function openCreateChannel() {
    if (!S.srv) return;
    if (!(S.srv.me && (S.srv.me.manageChannels || S.srv.me.admin))) {
      return say('Você não tem permissão pra criar canais.');
    }
    const bg = document.createElement('div');
    bg.className = 'modalbg';
    bg.innerHTML = `<div class="card modal dcModal">
      <div class="dcHead">
        <div><h3>Criar canal</h3><div class="dcSub">em <b>${esc(S.srv.name)}</b></div></div>
        <button class="ic dcX" id="dcChX" aria-label="Fechar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="dcBody">
        <div>
          <div class="dcLabel">Tipo de canal</div>
          <div class="chTypes" id="chTypes">
            <label class="chType on" data-type="text">
              <input type="radio" name="chType" value="text" checked>
              <span class="cti"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17"/></svg></span>
              <span class="ctt"><b>Texto</b><small>Envie mensagens, imagens, GIFs, emojis, opiniões e piadas</small></span>
            </label>
            <label class="chType" data-type="voice">
              <input type="radio" name="chType" value="voice">
              <span class="cti"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></svg></span>
              <span class="ctt"><b>Voz</b><small>Passe tempo com a turma com voz, vídeo e compartilhamento de tela</small></span>
            </label>
            <label class="chType" data-type="forum">
              <input type="radio" name="chType" value="forum">
              <span class="cti"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg></span>
              <span class="ctt"><b>Fórum</b><small>Crie um espaço para discussões organizadas</small></span>
            </label>
          </div>
        </div>
        <div>
          <div class="dcLabel">Nome do canal</div>
          <div class="chNameWrap">
            <span class="hash" id="chHash">#</span>
            <input id="chName" placeholder="novo-canal" maxlength="28" autocomplete="off">
            <span class="emojiWrap">
              <button type="button" class="emojiBtn" id="chEmoji" title="Emoji">🙂</button>
              <div class="emojiPop hidden" id="chEmojiPop"></div>
            </span>
          </div>
        </div>
        <div class="chPriv">
          <span class="cti"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>
          <div class="grow"><b>Canal privado</b><small>Somente membros e cargos selecionados poderão visualizar esse canal.</small></div>
          <button type="button" class="toggle" id="chPriv" aria-label="Canal privado"></button>
        </div>
      </div>
      <div class="dcFoot">
        <button id="dcChCancel">Cancelar</button>
        <button class="pri" id="dcChCreate" disabled>Criar canal</button>
      </div>
    </div>`;
    document.body.appendChild(bg);

    const typeOf = () => (bg.querySelector('input[name="chType"]:checked') || {}).value || 'text';
    const nameIn = el('chName');
    const createBtn = el('dcChCreate');
    const sync = () => {
      const t = typeOf();
      bg.querySelectorAll('.chType').forEach((x) => x.classList.toggle('on', x.dataset.type === t));
      el('chHash').textContent = t === 'voice' ? '🔊' : '#';
      nameIn.placeholder = t === 'voice' ? 'Geral' : t === 'forum' ? 'discussões' : 'novo-canal';
      createBtn.disabled = !nameIn.value.trim();
    };
    bg.querySelectorAll('input[name="chType"]').forEach((r) => (r.onchange = sync));
    bg.querySelectorAll('.chType').forEach((x) => {
      x.onclick = () => {
        const r = x.querySelector('input');
        if (r) { r.checked = true; sync(); }
      };
    });
    nameIn.oninput = sync;
    nameIn.onkeydown = (e) => { if (e.key === 'Enter' && !createBtn.disabled) createBtn.click(); };

    // emojis
    const pop = el('chEmojiPop');
    pop.innerHTML = EMOJIS.map((e) => `<button type="button">${e}</button>`).join('');
    pop.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const pos = nameIn.selectionStart == null ? nameIn.value.length : nameIn.selectionStart;
        nameIn.value = nameIn.value.slice(0, pos) + b.textContent + nameIn.value.slice(pos);
        pop.classList.add('hidden');
        nameIn.focus();
        sync();
      };
    });
    el('chEmoji').onclick = (e) => { e.stopPropagation(); pop.classList.toggle('hidden'); };
    document.addEventListener('click', function off(e) {
      if (!bg.isConnected) return document.removeEventListener('click', off);
      if (!e.target.closest('#chEmojiPop,#chEmoji')) pop.classList.add('hidden');
    });

    // privado
    let priv = false;
    el('chPriv').onclick = () => {
      priv = !priv;
      el('chPriv').classList.toggle('on', priv);
    };

    const close = () => bg.remove();
    el('dcChX').onclick = close;
    el('dcChCancel').onclick = close;
    bg.onclick = (e) => { if (e.target === bg) close(); };

    createBtn.onclick = async () => {
      const t = typeOf();
      let name = nameIn.value.trim().replace(/\s+/g, '-').toLowerCase();
      if (!name) return;
      createBtn.disabled = true;
      createBtn.textContent = 'Criando…';
      try {
        const d = await api('/servers/' + S.srv.id + '/channels', {
          method: 'POST',
          body: { name, type: t, private: priv }
        });
        close();
        await reloadServer();
        renderChannels();
        const ch = (S.srv.channels || []).find((c) => c.id === (d.channel && d.channel.id));
        if (ch) {
          if (ch.type === 'voice') joinVoice(ch);
          else openText(ch);
        }
        say('Canal #' + name + ' criado.');
      } catch (e) {
        createBtn.disabled = false;
        createBtn.textContent = 'Criar canal';
        say(e.message);
      }
    };
    sync();
    setTimeout(() => nameIn.focus(), 80);
  }

  /* ------------------------------------------------------------------ */
  /* configurações do servidor                                          */
  /* ------------------------------------------------------------------ */
  function openServerSettings(tab) {
    if (!S.srv) return;
    const s0 = S.srv;
    const ic0 = String(s0.icon || '');
    const face0 = ic0.startsWith('http') || ic0.startsWith('data:')
      ? `<img src="${esc(ic0)}" alt="">`
      : esc(ic0 || (s0.name || '?').slice(0, 2).toUpperCase());
    const bg = document.createElement('div');
    bg.className = 'modalbg srvSettingsBg';
    bg.innerHTML = `<div class="srvSettings">
      <aside class="ssNav">
        <div class="ssServer">
          <div class="ssIco">${face0}</div>
          <div class="grow"><b>${esc(s0.name)}</b><small>Configurações do servidor</small></div>
        </div>
        <div class="ssScroll">
          <div class="ssGroup">Configurações do servidor</div>
          <button data-tab="geral">Perfil do servidor</button>
          <button data-tab="canais">Canais</button>
          <button data-tab="cargos">Cargos</button>
          <button data-tab="membros">Membros</button>
          <button data-tab="convites">Convites</button>
          <div class="ssGroup">Moderação</div>
          <button data-tab="seguranca">Segurança</button>
        </div>
        <div class="ssFoot"><button class="danger" data-tab="danger">Zona de perigo</button></div>
      </aside>
      <section class="ssContent">
        <header class="ssHead"><h2 id="ssTitle">Perfil do servidor</h2>
          <button class="ic" id="csX" aria-label="Fechar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        </header>
        <div class="ssPane" id="csPane"></div>
      </section>
    </div>`;
    document.body.appendChild(bg);
    bg.onclick = (e) => { if (e.target === bg) bg.remove(); };
    el('csX').onclick = () => bg.remove();

    const titles = { geral: 'Perfil do servidor', canais: 'Canais', cargos: 'Cargos', membros: 'Membros', convites: 'Convites', seguranca: 'Segurança', danger: 'Zona de perigo' };
    const go = (t) => {
      bg.querySelectorAll('.ssNav [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
      const ti = el('ssTitle');
      if (ti) ti.textContent = titles[t] || 'Configurações';
      renderPane(t);
    };
    bg.querySelectorAll('.ssNav [data-tab]').forEach((b) => (b.onclick = () => go(b.dataset.tab)));

    async function save(fn) {
      try {
        await fn();
        await reloadServer();
        syncShell();
        go(currentTab);
      } catch (e) { say(e.message); }
    }
    function syncShell() {
      if (!S.srv) return;
      const b = bg.querySelector('.ssServer b');
      if (b) b.textContent = S.srv.name;
      const ic = String(S.srv.icon || '');
      const ico = bg.querySelector('.ssIco');
      if (ico) ico.innerHTML = ic.startsWith('http') || ic.startsWith('data:') ? `<img src="${esc(ic)}" alt="">` : esc(ic || (S.srv.name || '?').slice(0, 2).toUpperCase());
    }
    let currentTab = tab || 'geral';

    function renderPane(t) {
      currentTab = t;
      const pane = el('csPane');
      const s = S.srv;
      const canCh = s.me && (s.me.manageChannels || s.me.admin);
      const canRole = s.me && (s.me.manageRoles || s.me.admin);
      const isOwner = s.ownerId === (S.me && S.me.id);

      if (t === 'geral') {
        const icon = String(s.icon || '');
        const face = icon.startsWith('http') || icon.startsWith('data:')
          ? `<img src="${esc(icon)}" alt="">`
          : esc(icon || (s.name || '?').slice(0, 2).toUpperCase());
        const banner = String(s.banner || '');
        const banStyle = banner ? `background-image:url('${esc(banner)}');background-size:cover;background-position:center` : `background:linear-gradient(135deg,${esc(s.iconColor || '#2c2d32')},#2c2d32)`;
        pane.innerHTML = `
          <div class="ssPreview">
            <div class="ssBan" style="${banStyle}"><div class="ssBanShade"></div></div>
            <div class="ssPrevRow">
              <div class="ssPrevIco">${face}</div>
              <div class="grow"><b>${esc(s.name)}</b><small>${(s.members || []).length} membros · ${(s.channels || []).length} canais</small></div>
              <button class="pri" id="csInvite">Convidar pessoas</button>
            </div>
            <p class="ssPrevDesc">${esc(s.description || 'Sem descrição ainda.')}</p>
          </div>
          <div class="ssForm">
            <div class="ssField"><label for="csName">Nome do servidor</label><input id="csName" value="${esc(s.name)}" maxlength="32" placeholder="Nome do servidor"></div>
            <div class="ssField"><label for="csIcon">Ícone do servidor</label><input id="csIcon" value="${esc(s.icon)}" placeholder="Emoji ou URL da imagem"><small>Use um emoji (🎮) ou cole o link de uma imagem.</small></div>
            <div class="ssField"><label for="csDesc">Descrição</label><textarea id="csDesc" maxlength="120" rows="3" placeholder="Conte do que o servidor trata.">${esc(s.description || '')}</textarea><small>Até 120 caracteres. Aparece no convite e no perfil.</small></div>
            <div class="ssField"><label for="csBanner">Banner (URL)</label><input id="csBanner" value="${esc(banner)}" placeholder="https://…"><small>Opcional. Uma imagem larga para o topo do perfil.</small></div>
            <div class="ssRow2">
              <div class="ssField"><label for="csColor">Cor de destaque</label><input id="csColor" type="color" value="${esc(s.iconColor || '#2c2d32')}"></div>
              <div class="ssField"><label for="csGames">Jogos</label><input id="csGames" value="${esc((s.games || []).join(', '))}" placeholder="Valorant, Minecraft"><small>Separe por vírgula.</small></div>
            </div>
          </div>
          <div class="ssActions"><button class="pri" id="csSave">Salvar alterações</button></div>`;
        el('csInvite').onclick = () => openInviteModal({ kind: 'servidor', serverId: s.id });
        el('csSave').onclick = () =>
          save(() => api('/servers/' + s.id, { method: 'PATCH', body: {
            name: el('csName').value.trim(),
            icon: el('csIcon').value.trim(),
            description: el('csDesc').value.trim(),
            banner: el('csBanner').value.trim(),
            iconColor: el('csColor').value,
            games: el('csGames').value.split(',').map((x) => x.trim()).filter(Boolean)
          } }));
        return;
      }

      if (t === 'canais') {
        let h = `<h4>Categorias</h4><p class="muted" style="margin-top:-6px">Agrupe os canais como no Discord. Categorias vazias também aparecem na barra lateral.</p>`;
        (s.categories || []).forEach((name) => {
          h += `<div class="line"><div class="grow"><b>${esc(name)}</b><small>${(s.channels || []).filter((c) => (c.category || '') === name).length} canais</small></div>
            ${canCh ? `<button data-cren="${esc(name)}">Renomear</button><button class="danger" data-cdel="${esc(name)}">Apagar</button>` : ''}</div>`;
        });
        if (canCh) h += `<button id="ncCat" style="margin-top:8px">+ Criar categoria</button>`;
        h += `<h4 style="margin-top:22px">Canais</h4>`;
        if (!canCh) h += `<p class="muted">Você não tem permissão pra mexer nos canais.</p>`;
        (s.channels || []).forEach((c) => {
          h += `<div class="line"><div class="grow"><b>${c.type === 'voice' ? '🔊' : c.type === 'forum' ? '💬' : '#'} ${esc(c.name)}${c.private ? ' 🔒' : ''}</b><small>${esc(c.category || '')} · ${c.type === 'voice' ? 'voz' : c.type === 'forum' ? 'fórum' : 'texto'}</small></div>
            ${canCh ? `<button data-ren="${esc(c.id)}">Renomear</button><button data-cat="${esc(c.id)}">Categoria</button><button class="danger" data-del="${esc(c.id)}">Apagar</button>` : ''}</div>`;
        });
        if (canCh) {
          h += `<button class="pri" id="ncOpen" style="margin-top:16px">+ Criar canal</button>`;
        }
        pane.innerHTML = h;
        if (canCh) {
          el('ncOpen').onclick = () => { bg.remove(); openCreateChannel(); };
          el('ncCat').onclick = () => {
            const name = prompt('Nome da nova categoria:');
            if (!name || !name.trim()) return;
            save(() => api('/servers/' + s.id, { method: 'PATCH', body: { categories: [...(s.categories || []), name.trim().slice(0, 24)] } }));
          };
          pane.querySelectorAll('[data-cren]').forEach((b) => {
            b.onclick = () => {
              const old = b.dataset.cren;
              const name = prompt('Novo nome da categoria:', old);
              if (!name || !name.trim() || name.trim() === old) return;
              const next = name.trim().slice(0, 24);
              save(async () => {
                const cats = (s.categories || []).map((x) => (x === old ? next : x));
                await api('/servers/' + s.id, { method: 'PATCH', body: { categories: cats } });
                for (const c of (s.channels || []).filter((x) => (x.category || '') === old)) {
                  await api('/servers/' + s.id + '/channels/' + c.id, { method: 'PATCH', body: { category: next } });
                }
              });
            };
          });
          pane.querySelectorAll('[data-cdel]').forEach((b) => {
            b.onclick = () => {
              const name = b.dataset.cdel;
              const rest = (s.categories || []).filter((x) => x !== name);
              const target = rest[0] || '';
              if (!confirm('Apagar a categoria "' + name + '"?' + (target ? ' Os canais vão para "' + target + '".' : ''))) return;
              save(async () => {
                await api('/servers/' + s.id, { method: 'PATCH', body: { categories: rest } });
                for (const c of (s.channels || []).filter((x) => (x.category || '') === name)) {
                  await api('/servers/' + s.id + '/channels/' + c.id, { method: 'PATCH', body: { category: target } });
                }
              });
            };
          });
          pane.querySelectorAll('[data-cat]').forEach((b) => {
            b.onclick = () => {
              const c = s.channels.find((x) => x.id === b.dataset.cat);
              const opts = (s.categories || []).join(', ');
              const name = prompt('Categoria do canal (opções: ' + opts + '):', c.category || '');
              if (name == null) return;
              save(() => api('/servers/' + s.id + '/channels/' + c.id, { method: 'PATCH', body: { category: name.trim().slice(0, 24) } }));
            };
          });
          pane.querySelectorAll('[data-ren]').forEach((b) => {
            b.onclick = () => {
              const c = s.channels.find((x) => x.id === b.dataset.ren);
              const name = prompt('Novo nome do canal:', c.name);
              if (!name) return;
              save(() => api('/servers/' + s.id + '/channels/' + c.id, { method: 'PATCH', body: { name } }));
            };
          });
          pane.querySelectorAll('[data-del]').forEach((b) => {
            b.onclick = async () => {
              if (!confirm('Apagar esse canal? As mensagens somem.')) return;
              const delId = b.dataset.del;
              try {
                await api('/servers/' + s.id + '/channels/' + delId, { method: 'DELETE' });
                await reloadServer();
                syncShell();
                if (S.ch && S.ch.id === delId) {
                  const next = (S.srv.channels || []).find((c) => c.type !== 'voice');
                  if (next) openText(next);
                  else {
                    stopPoll();
                    S.ch = null;
                    const box = el('msgs');
                    if (box) box.innerHTML = '<div class="emptyCh big"><h3>Nenhum canal</h3><p>Crie um canal novo para conversar.</p></div>';
                    const ti = el('srvTitle');
                    if (ti) ti.textContent = 'Sem canal';
                  }
                }
                go('canais');
              } catch (e) { say(e.message); }
            };
          });
        }
        return;
      }

      if (t === 'cargos') {
        let h = `<p class="ssLead">Cargos organizam quem pode o quê. <b>Administrador</b> pode tudo; <b>Mostrar separado</b> cria um grupo na lista de membros.</p>`;
        (s.roles || []).slice().reverse().forEach((r) => {
          h += `<div class="ssRole"><span class="ssDot" style="background:${esc(r.color || '#747f8d')}"></span>
            <div class="grow"><b style="color:${esc(r.color || '#efeff1')}">${esc(r.name)}</b><small>${r.id === 'everyone' ? 'cargo padrão' : (r.admin ? 'administrador' : 'membro') + (r.hoist ? ' · mostrado separado' : '')}</small></div>
            ${canRole && r.id !== 'everyone' ? `<div class="ssRoleActs"><button data-rname="${esc(r.id)}">Nome</button><button data-rcolor="${esc(r.id)}">Cor</button><button data-rhoist="${esc(r.id)}">${r.hoist ? 'Juntar' : 'Separar'}</button><button data-rtog="${esc(r.id)}">${r.admin ? 'Tirar admin' : 'Admin'}</button><button class="danger" data-rdel="${esc(r.id)}">Apagar</button></div>` : ''}</div>`;
        });
        if (canRole) {
          h += `<div class="ssNewRole"><b>Novo cargo</b>
            <div class="ssRow2"><input id="nrName" placeholder="nome do cargo" maxlength="24">
              <input id="nrColor" placeholder="#8b6bff" maxlength="9"></div>
            <label class="chk2" style="margin-top:10px"><input type="checkbox" id="nrHoist"> Mostrar separado na lista</label>
            <label class="chk2"><input type="checkbox" id="nrAdmin"> Administrador (pode tudo)</label>
            <button class="pri" id="nrAdd" style="margin-top:10px">Criar cargo</button></div>`;
        }
        pane.innerHTML = h;
        if (canRole) {
          el('nrAdd').onclick = () =>
            save(() => api('/servers/' + s.id + '/roles', {
              method: 'POST',
              body: { name: el('nrName').value.trim(), color: el('nrColor').value.trim(), hoist: el('nrHoist').checked, admin: el('nrAdmin').checked }
            }));
          pane.querySelectorAll('[data-rname]').forEach((b) => {
            b.onclick = () => {
              const r = s.roles.find((x) => x.id === b.dataset.rname);
              const name = prompt('Nome do cargo:', r.name);
              if (!name || !name.trim()) return;
              save(() => api('/servers/' + s.id + '/roles/' + r.id, { method: 'PATCH', body: { name: name.trim() } }));
            };
          });
          pane.querySelectorAll('[data-rhoist]').forEach((b) => {
            b.onclick = () => {
              const r = s.roles.find((x) => x.id === b.dataset.rhoist);
              save(() => api('/servers/' + s.id + '/roles/' + r.id, { method: 'PATCH', body: { hoist: !r.hoist } }));
            };
          });
          pane.querySelectorAll('[data-rtog]').forEach((b) => {
            b.onclick = () => {
              const r = s.roles.find((x) => x.id === b.dataset.rtog);
              save(() => api('/servers/' + s.id + '/roles/' + r.id, { method: 'PATCH', body: { admin: !r.admin } }));
            };
          });
          pane.querySelectorAll('[data-rcolor]').forEach((b) => {
            b.onclick = () => {
              const r = s.roles.find((x) => x.id === b.dataset.rcolor);
              const color = prompt('Cor do cargo (hex):', r.color || '#8b6bff');
              if (!color) return;
              save(() => api('/servers/' + s.id + '/roles/' + r.id, { method: 'PATCH', body: { color } }));
            };
          });
          pane.querySelectorAll('[data-rdel]').forEach((b) => {
            b.onclick = () => {
              if (!confirm('Apagar esse cargo?')) return;
              save(() => api('/servers/' + s.id + '/roles/' + b.dataset.rdel, { method: 'DELETE' }));
            };
          });
        }
        return;
      }

      if (t === 'membros') {
        let h = `<h4>Membros — ${(s.members || []).length}</h4>`;
        (s.members || []).forEach((m) => {
          const isMe = S.me && m.id === S.me.id;
          h += `<div class="line" data-mem="${esc(m.id)}">
            ${avHTML(m, 34)}
            <div class="grow"><b>${esc(m.name)}</b><small>#${esc(m.tag)}${m.id === s.ownerId ? ' · dono' : ''}</small></div>
            ${canRole ? `<button data-roles="${esc(m.id)}">Cargos</button>` : ''}
            ${canRole && !isMe && m.id !== s.ownerId ? `<button class="danger" data-kick="${esc(m.id)}">Expulsar</button>` : ''}
          </div>
          <div class="rolePick hidden" id="rp_${esc(m.id)}" style="padding:6px 0 10px">
            ${(s.roles || []).filter((r) => r.id !== 'everyone').map((r) => `<button data-setrole="${esc(m.id)}|${esc(r.id)}" class="${(m.roles || []).includes(r.id) ? 'on' : ''}" style="color:${r.color || 'inherit'}">${esc(r.name)}</button>`).join('') || '<span class="muted">Nenhum cargo criado.</span>'}
          </div>`;
        });
        pane.innerHTML = h;
        pane.querySelectorAll('[data-roles]').forEach((b) => {
          b.onclick = () => {
            const p = el('rp_' + b.dataset.roles);
            if (p) p.classList.toggle('hidden');
          };
        });
        pane.querySelectorAll('[data-setrole]').forEach((b) => {
          b.onclick = () => {
            const [mid, rid] = b.dataset.setrole.split('|');
            const m = s.members.find((x) => x.id === mid);
            const cur = new Set(m.roles || []);
            if (cur.has(rid)) cur.delete(rid);
            else cur.add(rid);
            b.classList.toggle('on');
            save(() => api('/servers/' + s.id + '/members/' + mid, { method: 'PATCH', body: { roles: [...cur] } }));
          };
        });
        pane.querySelectorAll('[data-kick]').forEach((b) => {
          b.onclick = () => {
            if (!confirm('Expulsar essa pessoa do servidor?')) return;
            save(() => api('/servers/' + s.id + '/members/' + b.dataset.kick, { method: 'DELETE' }));
          };
        });
        return;
      }
      if (t === 'convites') {
        pane.innerHTML = `<div class="ssCard">
          <div class="ssCardIco">🔗</div>
          <div class="grow"><b>Convites por link</b><p>Crie um link com validade e limite de usos. Quem tiver o link entra no servidor.</p></div>
          <button class="pri" id="csInvite2">Criar link</button>
        </div>
        <div class="ssNote">Por segurança, este app não usa convite por código: só link completo. Você pode revogar um link a qualquer momento.</div>`;
        el('csInvite2').onclick = () => openInviteModal({ kind: 'servidor', serverId: s.id });
        return;
      }

      if (t === 'seguranca') {
        const cur = privacyValue();
        const row = (key, title, sub, on) => `<label class="pvRow">
          <span class="grow"><b>${title}</b><small>${sub}</small></span>
          <input type="checkbox" class="pvToggle" data-pv="${key}" ${on ? 'checked' : ''}>
        </label>`;
        pane.innerHTML = `<p class="ssLead">Escolha como as pessoas deste servidor podem falar com você. Vale só para a sua conta.</p>
          ${row('dms', 'Mensagens diretas de membros do servidor', 'Permitir que membros deste servidor te mandem DM.', cur.dms)}
          ${row('safe', 'Filtro de mensagens diretas', 'Bloquear DMs de quem não é seu amigo.', cur.safe)}
          ${row('friendReq', 'Pedidos de amizade do servidor', 'Permitir pedidos de amizade de membros daqui.', cur.friendReq)}
          ${row('analytics', 'Compartilhar dados de uso', 'Ajudar a melhorar o app com dados anônimos.', cur.analytics)}
          <div class="ssActions"><button class="pri" id="ssPrivacy">Salvar</button></div>`;
        el('ssPrivacy').onclick = () => {
          const v = {};
          pane.querySelectorAll('[data-pv]').forEach((i) => { v[i.dataset.pv] = i.checked; });
          store.set(privacyKey(), v);
          say('Privacidade salva.');
        };
        return;
      }

      if (t === 'danger') {
        pane.innerHTML = `<div class="ssDangerBox">
          <b>${isOwner ? 'Apagar este servidor' : 'Sair deste servidor'}</b>
          <p>${isOwner ? 'Isso apaga o servidor, todos os canais, cargos e mensagens. Não dá para desfazer.' : 'O servidor some da sua lista. Você pode entrar de novo com um link de convite.'}</p>
          <button class="danger" id="csDanger">${isOwner ? 'Apagar servidor' : 'Sair do servidor'}</button>
        </div>`;
        el('csDanger').onclick = async () => {
          const what = isOwner ? 'apagar o servidor' : 'sair do servidor';
          if (!confirm('Tem certeza que quer ' + what + '?')) return;
          try {
            if (isOwner) await api('/servers/' + s.id, { method: 'DELETE' });
            else await api('/servers/' + s.id + '/leave', { method: 'POST' });
            bg.remove();
            S.srv = null;
            S.ch = null;
            try { await leaveVoice(); } catch {}
            await refreshAll();
            socHome();
          } catch (e) { say(e.message); }
        };
        return;
      }
    }

    go(currentTab);
  }

  /* ------------------------------------------------------------------ */
  /* temas do app                                                       */
  /* ------------------------------------------------------------------ */
  const THEMES = [
    { id: 'glass', n: 'Vidro', d: 'translúcido' },
    { id: 'dark', n: 'Escuro', d: 'o clássico' },
    { id: 'light', n: 'Claro', d: 'vidro branco' }
  ];

  function currentTheme() {
    try {
      const t = localStorage.getItem('tc_theme') || 'glass';
      if (THEMES.some((x) => x.id === t)) return t;
      localStorage.setItem('tc_theme', 'glass');
      return 'glass';
    } catch { return 'glass'; }
  }

  function applyTheme(id) {
    const t = THEMES.some((x) => x.id === id) ? id : 'glass';
    const root = document.documentElement;
    root.classList.add('no-transitions');
    root.dataset.theme = t;
    try { localStorage.setItem('tc_theme', t); } catch {}
    document.querySelectorAll('[data-theme-pick]').forEach((b) => {
      b.classList.toggle('on', b.dataset.themePick === t);
    });
    document.querySelectorAll('[data-app-theme]').forEach((b) => {
      b.classList.toggle('on', b.dataset.appTheme === t);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('no-transitions')));
  }

  /* ------------------------------------------------------------------ */
  /* últimos jogos (meus + o que os amigos estão jogando)               */
  /* ------------------------------------------------------------------ */
  const ago = (ts) => {
    const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return 'agora';
    if (s < 3600) return Math.floor(s / 60) + ' min atrás';
    if (s < 86400) return Math.floor(s / 3600) + ' h atrás';
    return Math.floor(s / 86400) + ' d atrás';
  };

  function renderRecentGames() {
    const box = document.getElementById('recentGames');
    const wrap = document.getElementById('recentGamesBox');
    if (!box) return;
    const CG = window.CriasGames;
    if (!CG) return;

    const items = [];
    const seen = new Set();

    // amigos jogando agora (prioridade)
    (S.friends || []).forEach((f) => {
      let p = null;
      try { p = (typeof pres !== 'undefined' && pres[f.code]) || null; } catch {}
      if (!p || !p.g) return;
      const id = CG.id(p.g) || CG.norm(p.g);
      if (seen.has(id)) return;
      seen.add(id);
      items.push({ n: p.g, who: f.name, live: !!p.live, th: p.th || '', rc: p.rc || '', now: true });
    });

    // meus últimos jogos
    CG.recent().forEach((x) => {
      const id = CG.id(x.n) || CG.norm(x.n);
      if (seen.has(id)) return;
      seen.add(id);
      items.push({ n: x.n, who: 'Você', ts: x.ts, now: false });
    });

    if (!items.length) {
      wrap && wrap.classList.add('hidden');
      return;
    }
    wrap && wrap.classList.remove('hidden');

    box.innerHTML = items.map((it, i) => `
      <div class="gcard${it.th ? ' hasThumb' : ''}" data-gi="${i}" role="button" tabindex="0">
        ${it.th ? `<img class="gthumb" src="${esc(it.th)}" alt="">` : ''}
        ${it.live ? '<span class="glive"><i></i>AO VIVO</span>' : ''}
        <div class="gstage">${CG.art(it.n, 62)}</div>
        <div class="gname">${esc(CG.label(it.n))}</div>
        <div class="gwhen">${it.now ? esc(it.who) + ' · jogando agora' : esc(it.who) + ' · ' + ago(it.ts)}</div>
      </div>`).join('');

    box.querySelectorAll('[data-gi]').forEach((card) => {
      const it = items[+card.dataset.gi];
      const go = () => {
        if (it.rc) { try { joinRoom(it.rc); } catch {} }
        else if (it.now) say(it.who + ' está jogando ' + CG.label(it.n) + ', mas a sala não está aberta.');
      };
      card.onclick = go;
      card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  }

  /* ------------------------------------------------------------------ */
  /* montagem da interface                                              */
  /* ------------------------------------------------------------------ */
  function build() {
    // 1) trilho de servidores
    if (!el('guilds')) {
      const g = document.createElement('aside');
      g.id = 'guilds';
      const app = el('app');
      app.insertBefore(g, app.firstChild);
    }

    // 2) coluna de canais dentro do #nav (antes do dock de voz)
    if (!el('chanWrap')) {
      const w = document.createElement('div');
      w.id = 'chanWrap';
      const nav = el('nav');
      nav.insertBefore(w, el('vDock') || null);
    }

    ensureSrvShell();
    ensureFriendsShell();

    // 3) botões de navegação
    const home = el('nHome');
    if (home) home.onclick = () => socHome();
    const brand = el('brand');
    if (brand) brand.onclick = () => socHome();

    // fecha os menus "..." da lista de amigos ao clicar fora
    if (!window.__tcsFrMenuClick) {
      window.__tcsFrMenuClick = true;
      document.addEventListener('click', (e) => {
        if (e.target.closest('.frMenu') || e.target.closest('[data-more]')) return;
        document.querySelectorAll('.frMenu').forEach((m) => m.classList.add('hidden'));
      });
    }

    // botão "Amigos" na navegação principal
    const nav = el('nav');
    const navList = nav && nav.querySelector('nav');
    if (navList && !el('nFriends')) {
      const b = document.createElement('button');
      b.className = 'ni';
      b.id = 'nFriends';
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 20c0-2.4-.7-4-2-5"/></svg>Amigos`;
      b.onclick = () => socFriends();
      navList.appendChild(b);
    }

    // 4) "Voltar ao início" dentro de canal de voz volta pro canal de texto
    const leave = el('leaveBtn');
    if (leave) {
      leave.onclick = () => {
        if (S.mode === 'voice') return leaveVoice();
        socHome();
      };
    }

    // 5) showView original esconde as nossas seções
    if (typeof window.showView === 'function' && !window.__tcsShowView) {
      const orig = window.showView;
      window.showView = function () {
        hideSoc();
        return orig.apply(this, arguments);
      };
      window.__tcsShowView = true;
    }

    // 6) o dock de voz fica sempre visível quando você está na voz
    if (typeof window.vUi === 'function' && !window.__tcsVUi) {
      const origV = window.vUi;
      window.vUi = function () {
        const r = origV.apply(this, arguments);
        try {
          document.body.classList.toggle('tcs-voice', !!(typeof V !== 'undefined' && V.in));
        } catch {}
        return r;
      };
      window.__tcsVUi = true;
    }

    renderGuilds();
    renderChannels();

    if (!window.__tcsVoiceTimer) {
      window.__tcsVoiceTimer = setInterval(() => {
        document.querySelectorAll('.vTimer').forEach((t) => { t.textContent = voiceTimerText(); });
      }, 1000);
    }

    /* rede de segurança: mesmo que um evento do LiveKit se perca, a tela da
       call se atualiza sozinha (quem está transmitindo, mutado, entrou/saiu). */
    if (!window.__tcsVoiceSync) {
      window.__tcsVoiceSync = setInterval(() => {
        if (!window.criasSocialVoice) return;
        try {
          if (typeof refresh === 'function' && typeof lk !== 'undefined' && lk) refresh();
          else if (typeof window.criasSocial?.refreshVoice === 'function') window.criasSocial.refreshVoice();
        } catch {}
      }, 1000);
    }

    // mensagens agendadas: confere a cada 30s enquanto o app estiver aberto
    if (!window.__tcsSched) {
      window.__tcsSched = setInterval(fireScheduled, 30000);
      setTimeout(fireScheduled, 5000);
    }
  }

  /* ------------------------------------------------------------------ */
  /* início                                                             */
  /* ------------------------------------------------------------------ */
  async function boot() {
    applyTheme(currentTheme());
    document.querySelectorAll('[data-app-theme]').forEach((b) => {
      b.onclick = () => applyTheme(b.dataset.appTheme);
    });
    build();
    renderRecentGames();
    if (window.CriasGames) CriasGames.onGame(() => renderRecentGames());
    setInterval(renderRecentGames, 15000);
    const invite = inviteCodeFromUrl();
    if (!S.token) {
      // sem conta ainda: o site continua funcionando normalmente
      try { if (typeof renderUser === 'function') renderUser(); } catch {}
      try { window.criasUI && window.criasUI.enhanceDock(); } catch {}
      if (invite) openInviteLanding(invite);
      flushAppInvite();
      return;
    }
    await refreshAll();
    try { if (typeof renderUser === 'function') renderUser(); } catch {}
    try { window.criasUI && window.criasUI.enhanceDock(); } catch {}
    try { if (typeof applyAccountProfile === 'function' && S.me) applyAccountProfile(S.me); } catch {}
    renderRecentGames();
    startPoints();
    if (invite) {
      await openInviteLanding(invite);
      flushAppInvite();
      return;
    }
    const last = store.get('tc_last_srv', '');
    if (last && (S.servers || []).some((s) => s.id === last)) openServer(last);
    else socFriends('friends');
    flushAppInvite();
  }

  // lembra o último servidor aberto
  const _open = openServer;
  openServer = async function (id) {
    await _open(id);
    if (S.srv) store.set('tc_last_srv', S.srv.id);
  };

  /* link thecrias://convite/CODIGO aberto pelo Windows/macOS */
  try {
    if (window.criasDesktop && typeof window.criasDesktop.onInvite === 'function') {
      window.criasDesktop.onInvite((code) => openIncomingInvite(code));
    }
  } catch {}

  /* o link do app também é clicável dentro do app (DM, chat etc.) */
  function appInviteClick(e) {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!/^thecrias:\/\//i.test(href)) return;
    /* no navegador, deixa o Windows abrir o app pelo protocolo; dentro do
       app (novo ou antigo), abre a tela de convite aqui mesmo. */
    if (!inDesktopApp() && !inDesktopShell()) return;
    e.preventDefault();
    e.stopPropagation();
    const code = inviteCodeFromLink(href);
    if (code) openIncomingInvite(code);
  }
  document.addEventListener('click', appInviteClick, true);
  document.addEventListener('auxclick', appInviteClick, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // exposto pra depurar no console
  window.criasSocial = {
    S, api, refreshAll, openServer, socFriends, socHome, openDM,
    openInviteModal, openInviteLanding, createInvite, previewInvite, acceptInvite,
    openVoiceInvite, presenceBeat, presencePoll, refreshSpeaking,
    openCreateChannel, openServerSettings, openAuth: authModal, signOut: signOutLocal,
    leaveVoice, onVoiceDisconnected, refreshVoice, renderChannels, buyItem, pointsHeartbeat, syncPoints, applyTheme
  };
})();
