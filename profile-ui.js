/* =====================================================================
   The Crias TV — UI estilo Discord
   ---------------------------------------------------------------------
   - cartão de perfil ao clicar no seu nome (dock)
   - editor de perfil (Editar perfil)
   - configurações (engrenagem): Voz e vídeo, transmissão, sons, avançado
   Tudo daqui pra baixo usa o que a página já tem: prof, saveProf, av(),
   V, lk, vJoin, vApplyVol, criasSocial etc.
   ===================================================================== */
(function () {
  'use strict';

  const $id = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const stGet = (k, d) => { try { return store.get(k, d); } catch { return d; } };
  const stSet = (k, v) => { try { store.set(k, v); } catch {} };
  const say = (t) => { try { toast(t); } catch {} };
  const soc = () => (window.criasSocial && window.criasSocial.S) || {};
  const LK = () => window.LivekitClient || null;

  const STATUS = [
    { id: 'online', n: 'Disponível', c: '#23a55a' },
    { id: 'idle', n: 'Ausente', c: '#f0b232' },
    { id: 'dnd', n: 'Não perturbe', c: '#f23f43' },
    { id: 'invisible', n: 'Invisível', c: '#80848e' }
  ];
  const statusOf = () => {
    const s = stGet('tc_status', 'online');
    return STATUS.some((x) => x.id === s) ? s : 'online';
  };
  const statusLabel = (id) => (STATUS.find((x) => x.id === id) || STATUS[0]).n;
  const statusColor = (id) => (STATUS.find((x) => x.id === id) || STATUS[0]).c;

  function initials(n) {
    const p = String(n || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }
  function timeAgo(ts) {
    const s = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
    if (s < 60) return 'agora';
    if (s < 3600) return Math.floor(s / 60) + ' min';
    if (s < 86400) return Math.floor(s / 3600) + ' h';
    return Math.floor(s / 86400) + ' d';
  }
  function longDate(ts) {
    try {
      return new Date(ts || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch { return ''; }
  }
  function sinceDate() {
    let v = Number(stGet('tc_since', 0)) || 0;
    if (!v) {
      v = Date.now();
      stSet('tc_since', v);
    }
    return v;
  }
  function isUrl(s) { return /^(https?:|data:)/.test(String(s || '')); }

  /* ------------------------------------------------------------------ */
  /* dados de quem está logado                                          */
  /* ------------------------------------------------------------------ */
  function meData() {
    const s = soc().me || null;
    let local = null;
    try { local = user || null; } catch {}
    let p = {};
    try { p = prof || {}; } catch {}
    const name = (s && s.name) || (local && local.name) || 'Visitante';
    const tag = (s && s.tag) || '';
    let avatar = (s && s.avatar) || '';
    if (!avatar) { try { avatar = myPhotoLocal() || ''; } catch {} }
    let frame = (s && s.frame) || '';
    if (!frame) { try { frame = myFrame() || ''; } catch {} }
    let color = (s && s.color) || '';
    if (!color) { try { color = myColor() || ''; } catch {} }
    let banner = (s && s.banner) || '';
    if (!banner) { try { banner = myBanner() || ''; } catch {} }
    let effect = (s && s.effect) || '';
    if (!effect) { try { effect = myEffect() || ''; } catch {} }
    let plate = (s && s.plate) || '';
    if (!plate) { try { plate = myPlate() || ''; } catch {} }
    let theme = (s && s.theme) || '';
    if (!theme) { try { theme = myTheme() || ''; } catch {} }
    const bio = p.bio != null && p.bio !== '' ? p.bio : ((s && s.bio) || '');
    const points = Math.max(0, Number((s && s.points) || window.CRIAS_POINTS) || 0);
    return { name, tag, avatar, frame, color, banner, effect, plate, theme, bio, points, id: (s && s.id) || '' };
  }

  function bannerStyle(banner, m) {
    if (banner && isUrl(banner)) {
      const safe = String(banner).replace(/'/g, '%27').replace(/"/g, '%22');
      return `background-image:url('${safe}');background-size:cover;background-position:center`;
    }
    if (banner) {
      try {
        const b = bannerById(banner);
        if (b && b.css) return `background:${b.css}`;
      } catch {}
    }
    const c = (m && m.color) || (typeof hue === 'function' ? hue((m && m.name) || '?') : '#8b6bff');
    return `background:linear-gradient(120deg,${c},#1b1d29)`;
  }

  function voiceInfo(m) {
    const s = soc();
    const inVoice = (() => { try { return !!V.in; } catch { return false; } })();
    let chName = '';
    let srvName = '';
    if (s && s.srv && s.voiceCh) {
      const ch = (s.srv.channels || []).find((c) => c.id === s.voiceCh);
      if (ch) chName = ch.name;
      srvName = s.srv.name || '';
    }
    if (!chName) {
      try { if (typeof code !== 'undefined' && code) chName = 'Sala ' + code; } catch {}
    }
    const people = [];
    if (inVoice) {
      people.push({ name: (m && m.name) || 'Você', avatar: (m && m.avatar) || '' });
      try {
        lk.remoteParticipants.forEach((p) => people.push({ name: p.name || p.identity, avatar: '' }));
      } catch {}
    }
    return { inVoice, chName, srvName, people };
  }

  /* ------------------------------------------------------------------ */
  /* dock: avatar/nome clicáveis                                        */
  /* ------------------------------------------------------------------ */
  let enhancing = false;
  function enhanceDock() {
    const m = $id('meBox');
    if (!m || enhancing) return;
    enhancing = true;
    try {
      const st = statusOf();
      const guest = (() => { try { return !!(window.criasSocial && window.criasSocial.S && !window.criasSocial.S.me); } catch { return false; } })();
      if (!m.classList.contains('meClick')) m.classList.add('meClick');
      if (m.getAttribute('role') !== 'button') m.setAttribute('role', 'button');
      if (m.getAttribute('tabindex') !== '0') m.setAttribute('tabindex', '0');
      const wantTitle = guest ? 'Entrar ou criar conta' : 'Abrir meu perfil';
      if (m.title !== wantTitle) m.title = wantTitle;
      m.onclick = (e) => { e.stopPropagation(); toggleMeCard(); };
      m.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMeCard(); }
      };

      const avf = m.querySelector('.avf');
      if (avf && !(avf.parentElement && avf.parentElement.classList.contains('meAv'))) {
        const wrap = document.createElement('span');
        wrap.className = 'meAv';
        avf.parentNode.insertBefore(wrap, avf);
        wrap.appendChild(avf);
        const dot = document.createElement('i');
        dot.className = 'meSt ' + st;
        wrap.appendChild(dot);
      } else {
        const dot = m.querySelector('.meSt');
        if (dot) {
          const cls = 'meSt ' + st;
          if (dot.className !== cls) dot.className = cls;
        }
      }

      const small = m.querySelector('small');
      if (small && guest) {
        if (small.textContent !== 'Criar conta ou entrar') small.textContent = 'Criar conta ou entrar';
        if (small.title !== 'Entrar ou criar conta') small.title = 'Entrar ou criar conta';
      } else if (small) {
        if (small.dataset.status !== st) small.dataset.status = st;
        if (small.title !== 'Abrir meu perfil') small.title = 'Abrir meu perfil';
        let inVoice = false;
        try { inVoice = !!V.in; } catch {}
        if (small.classList.contains('inVoice') !== inVoice) small.classList.toggle('inVoice', inVoice);
        if (!inVoice) {
          const label = statusLabel(st);
          if (small.textContent !== label) small.textContent = label;
        }
      }
    } finally {
      enhancing = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* cartão de perfil                                                   */
  /* ------------------------------------------------------------------ */
  function closeMeCard() {
    const c = $id('meCard');
    if (c) c.remove();
  }

  function toggleMeCard() {
    try {
      const s = window.criasSocial;
      if (s && s.S && !s.S.me && typeof s.openAuth === 'function') {
        closeMeCard();
        s.openAuth('login');
        return;
      }
    } catch {}
    if ($id('meCard')) { closeMeCard(); return; }
    buildMeCard();
  }

  function refreshMeCard() {
    if (!$id('meCard')) return;
    closeMeCard();
    buildMeCard();
  }

  function badgeList(m) {
    const out = [];
    const s = soc();
    if ((s.servers || []).some((x) => x.ownerId === m.id)) out.push({ i: '👑', n: 'Fundador', d: 'Dono de um servidor' });
    if (m.frame) out.push({ i: '✨', n: 'Estiloso', d: 'Usando uma moldura' });
    try { if (V.game) out.push({ i: '🎮', n: 'Gamer', d: V.game }); } catch {}
    if (m.color) out.push({ i: '🎨', n: 'Colorido', d: 'Cor de nome personalizada' });
    out.push({ i: '🪐', n: 'Crias', d: 'Membro do The Crias' });
    return out;
  }

  function buildMeCard() {
    closeMeCard();
    const m = meData();
    const st = statusOf();
    const pron = stGet('tc_pronouns', '');
    const custom = stGet('tc_status_text', '') || (m.bio || '').slice(0, 48);
    const vi = voiceInfo(m);
    const vst = stGet('tc_voice_status', '');
    const badges = badgeList(m);
    let game = '';
    try { game = V.game || ''; } catch {}

    const card = document.createElement('div');
    card.id = 'meCard';
    card.className = 'meCard';
    card.dataset.effect = m.effect || '';
    card.dataset.theme = m.theme || '';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Meu perfil');

    const people = vi.people.slice(0, 4).map((p) =>
      `<span class="meP" title="${esc(p.name)}" style="background:${typeof hue === 'function' ? hue(p.name) : '#2c2d32'}">${esc(initials(p.name))}</span>`
    ).join('');

    const plateCss = (() => { try { return plateStyle(m.plate); } catch { return ''; } })();

    card.innerHTML = `
      <div class="meEffect" aria-hidden="true"></div>
      <div class="meBanner" style="${bannerStyle(m.banner, m)}"></div>
      <div class="meTop">
        <div class="meBigAv" id="meBigAv"><i class="meBigSt ${st}"></i></div>
      </div>
      <div class="meBody">
        ${custom ? `<button class="meStatusPill" id="meStatusPill" title="Editar status personalizado">${esc(custom)}</button>` : ''}
        <div class="meName" ${plateCss ? `style="${plateCss}"` : (m.color ? `style="color:${esc(m.color)}"` : '')}>${esc(m.name)}</div>
        <div class="meHandle">
          ${m.tag ? `<span>${esc(m.name)}#${esc(m.tag)}</span>` : ''}
          ${pron ? `<span class="mePron">${esc(pron)}</span>` : ''}
          ${game ? `<span class="meGame">🎮 ${esc(game)}</span>` : ''}
        </div>
        ${badges.length ? `<div class="meBadges">${badges.map((b) => `<span class="meBadge" title="${esc(b.n)} — ${esc(b.d)}">${b.i}</span>`).join('')}</div>` : ''}

        ${vi.inVoice ? `
          <div class="meVoice">
            <div class="meVoiceHead">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12a10 10 0 0 1 14 0"/><path d="M8 15a6 6 0 0 1 8 0"/><circle cx="12" cy="18" r="1.3" fill="currentColor" stroke="none"/></svg>
              <b>Em voz</b>
              <button class="meDots" id="meVoiceDots" title="Opções da chamada">•••</button>
            </div>
            ${people ? `<div class="meVoicePeople">${people}</div>` : ''}
            <div class="meVoiceCh">${esc(vi.chName || 'Chamada de voz')}</div>
            <div class="meVoiceSrv">${vi.srvName ? 'em ' + esc(vi.srvName) : 'The Crias'}</div>
            <button class="meVoiceStatus" id="meVoiceStatus">✎ ${esc(vst || 'Definir um status do canal')}</button>
            <button class="meVoiceBtn" id="meOpenCall">Abrir chamada de voz</button>
            <div class="meVoiceMenu hidden" id="meVoiceMenu">
              <button data-vm="status">Definir status do canal</button>
              <button data-vm="leave" class="danger">Desconectar da voz</button>
            </div>
          </div>` : `
          <div class="meVoice off">
            <div class="meVoiceHead">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path d="M3 3l18 18"/></svg>
              <b>Não está em voz</b>
            </div>
            <div class="meVoiceCh">Entre num canal de voz pra falar com a galera.</div>
            <button class="meVoiceBtn" id="meJoinVoice">Entrar na voz</button>
          </div>`}

        <div class="meDivider"></div>
        <div class="meMenu">
          <button class="meItem" id="meEdit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h4L20 8l-4-4L4 16z"/></svg>
            <span>Editar perfil</span>
          </button>
          <button class="meItem" id="meStatusBtn">
            <i class="meDot" style="background:${statusColor(st)}"></i>
            <span>${statusLabel(st)}</span>
            <span class="meArr">›</span>
          </button>
          <div class="meStatusMenu hidden" id="meStatusMenu">
            ${STATUS.map((s) => `<button class="meStatusOpt" data-st="${s.id}"><i class="meDot" style="background:${s.c}"></i>${s.n}${st === s.id ? '<b>✓</b>' : ''}</button>`).join('')}
          </div>
          <button class="meItem" id="meBadges">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 22l5-3 5 3-1.5-8.5"/></svg>
            <span>Insígnias</span>
            <span class="meArr">›</span>
          </button>
          <button class="meItem" id="meOrbs">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16"/></svg>
            <span id="mePoints">${m.points} Cria-Points</span>
            <span class="meArr">›</span>
          </button>
          <button class="meItem" id="meSwitch">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>
            <span>Mudar de conta</span>
            <span class="meArr">›</span>
          </button>
        </div>
      </div>`;

    document.body.appendChild(card);

    const slot = $id('meBigAv');
    if (slot) {
      try {
        const a = av(m.name, m.avatar, 86, m.frame);
        slot.insertBefore(a, slot.firstChild);
      } catch {}
    }
    wireMeCard(card);
  }

  function wireMeCard(root) {
    const q = (s) => root.querySelector(s);
    const on = (s, fn) => { const e = q(s); if (e) e.onclick = fn; };

    on('#meEdit', () => { closeMeCard(); openEditProfile(); });
    on('#meStatusPill', () => {
      const cur = stGet('tc_status_text', '');
      const v = prompt('Status personalizado:', cur);
      if (v == null) return;
      stSet('tc_status_text', String(v).trim().slice(0, 48));
      refreshMeCard();
    });
    on('#meStatusBtn', () => {
      const menu = q('#meStatusMenu');
      if (menu) menu.classList.toggle('hidden');
    });
    root.querySelectorAll('[data-st]').forEach((b) => {
      b.onclick = () => {
        stSet('tc_status', b.dataset.st);
        try { if (window.criasPresenceBeat) window.criasPresenceBeat(); } catch {}
        enhanceDock();
        refreshMeCard();
      };
    });
    on('#meBadges', () => openBadges());
    on('#meOrbs', () => openPointsInfo());
    on('#meSwitch', () => {
      closeMeCard();
      const cs = window.criasSocial;
      if (!cs) return say('Entre na sua conta primeiro.');
      if (typeof cs.signOut === 'function') cs.signOut();
      if (typeof cs.openAuth === 'function') cs.openAuth('login');
      else say('Saia da conta e entre com outra.');
    });

    on('#meVoiceStatus', () => {
      const cur = stGet('tc_voice_status', '');
      const v = prompt('Status do canal de voz:', cur);
      if (v == null) return;
      stSet('tc_voice_status', String(v).trim().slice(0, 48));
      refreshMeCard();
    });
    on('#meVoiceDots', () => {
      const menu = q('#meVoiceMenu');
      if (menu) menu.classList.toggle('hidden');
    });
    root.querySelectorAll('[data-vm]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.vm === 'status') {
          const cur = stGet('tc_voice_status', '');
          const v = prompt('Status do canal de voz:', cur);
          if (v != null) stSet('tc_voice_status', String(v).trim().slice(0, 48));
          refreshMeCard();
        } else if (b.dataset.vm === 'leave') {
          try { vLeave(); } catch {}
          say('Você saiu da voz.');
          closeMeCard();
        }
      };
    });
    on('#meOpenCall', () => {
      closeMeCard();
      let inRoom = false;
      try { inRoom = typeof code !== 'undefined' && !!code; } catch {}
      if (inRoom) { try { showView('room'); } catch {} }
      else say('Você já está na chamada de voz.');
    });
    on('#meJoinVoice', () => {
      closeMeCard();
      let hasCall = false;
      try { hasCall = !!lk; } catch {}
      if (!hasCall) return say('Entre num canal de voz primeiro.');
      try { vJoin(); } catch {}
    });
  }

  function openBadges() {
    const m = meData();
    const list = [
      { i: '👑', n: 'Fundador', d: 'Dono de um servidor', ok: (soc().servers || []).some((x) => x.ownerId === m.id) },
      { i: '✨', n: 'Estiloso', d: 'Usando uma moldura', ok: !!m.frame },
      { i: '🎮', n: 'Gamer', d: 'Jogando alguma coisa', ok: (() => { try { return !!V.game; } catch { return false; } })() },
      { i: '🎨', n: 'Colorido', d: 'Cor de nome personalizada', ok: !!m.color },
      { i: '🪐', n: 'Crias', d: 'Membro do The Crias', ok: true },
      { i: '🎁', n: 'Evento', d: 'Participou de um evento', ok: false }
    ];
    const bg = uiModal(`
      <button class="uiX" data-x>✕</button>
      <h2>Insígnias</h2>
      <p>As insígnias aparecem no seu perfil e no cartão que os amigos veem.</p>
      <div class="uiBadgeGrid">
        ${list.map((b) => `<div class="uiBadgeCard ${b.ok ? '' : 'lock'}">
          <span class="ib">${b.i}</span><b>${b.n}</b><small>${b.ok ? b.d : 'Bloqueada'}</small>
        </div>`).join('')}
      </div>`);
    wireModalClose(bg);
  }

  /* ------------------------------------------------------------------ */
  /* modal genérico                                                     */
  /* ------------------------------------------------------------------ */
  function uiModal(html) {
    const bg = document.createElement('div');
    bg.className = 'uiModalBg';
    bg.innerHTML = `<div class="uiModal" role="dialog">${html}</div>`;
    document.body.appendChild(bg);
    bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
    return bg;
  }
  function wireModalClose(bg) {
    bg.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => bg.remove()));
  }

  /* ------------------------------------------------------------------ */
  /* editor de perfil                                                   */
  /* ------------------------------------------------------------------ */
  let epBioTimer = 0;

  function closeEditProfile() {
    const o = $id('epOverlay');
    if (o) o.remove();
    clearTimeout(epBioTimer);
  }

  function openEditProfile() {
    closeMeCard();
    if ($id('epOverlay')) return;
    const ov = document.createElement('div');
    ov.className = 'epOverlay';
    ov.id = 'epOverlay';
    ov.innerHTML = `
      <div class="epShell" role="dialog" aria-label="Editar perfil">
        <aside class="epSide">
          <div class="epSideHead"><b>Perfil principal</b></div>
          <div class="epSideScroll">
            <div class="epGroup">
              <label>Pronomes</label>
              <div class="epPlate">
                <input id="epPron" maxlength="24" placeholder="Adicionar pronomes" value="${esc(stGet('tc_pronouns', ''))}">
                <button id="epPronAdd" title="Salvar pronomes">+</button>
              </div>
            </div>
            <div class="epGroup">
              <label>Avatar e decorações</label>
              <div class="epAvRow">
                <button class="epAvBtn" id="epAvBtn" title="Trocar foto"><span id="epAvSlot"></span><i>✎</i></button>
                <button class="epAvAdd" id="epAvAdd" title="Enviar foto">+</button>
              </div>
              <input type="file" id="epFile" accept="image/*" hidden>
            </div>
            <div class="epGroup">
              <label>Cor da faixa</label>
              <div class="epBanners" id="epBanners"></div>
            </div>
            <div class="epGroup">
              <label>Efeitos de perfil e molduras</label>
              <div class="epLooks" id="epLooks"></div>
            </div>
            <div class="epGroup">
              <label>Estilo do nome exibido <span class="epNew">NOVO</span></label>
              <div class="epColors" id="epColors"></div>
              <div class="epNameBox" id="epNameBox"></div>
            </div>
            <div class="epPromo">
              <b>Eleve seu visual, somente com The Crias Pro</b>
              <p>Molduras animadas, banners exclusivos e temas.</p>
              <button id="epPro">Prévia do Pro</button>
            </div>
          </div>
        </aside>
        <section class="epMain">
          <header class="epHead">
            <div class="epHeadTitle">Prévia do perfil</div>
            <button class="epX" id="epClose" title="Fechar">✕</button>
          </header>
          <div class="epBody" id="epBody"></div>
        </section>
      </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeEditProfile(); });

    $id('epClose').onclick = closeEditProfile;
    $id('epPron').oninput = () => {
      stSet('tc_pronouns', $id('epPron').value.trim().slice(0, 24));
      epRenderPreview();
    };
    $id('epPronAdd').onclick = () => {
      stSet('tc_pronouns', $id('epPron').value.trim().slice(0, 24));
      epRenderPreview();
      say('Pronomes salvos.');
    };
    $id('epPron').onkeydown = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      $id('epPronAdd').click();
    };
    const file = $id('epFile');
    $id('epAvBtn').onclick = () => file.click();
    $id('epAvAdd').onclick = () => file.click();
    file.onchange = () => {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      try { pickPhoto(f); } catch { say('Não consegui abrir essa imagem.'); }
      setTimeout(() => { epRenderSide(); epRenderPreview(); }, 350);
    };
    $id('epPro').onclick = () => {
      uiModal(`
        <button class="uiX" data-x>✕</button>
        <h2>The Crias Pro</h2>
        <p>Molduras animadas, banners exclusivos, temas de anime/filme e efeitos de perfil. Ainda está em produção — mas as molduras e banners atuais já são seus.</p>
        <div class="setBtns"><button class="setBtn" data-x>Fechar</button></div>`);
      wireModalClose(document.querySelector('.uiModalBg:last-child'));
    };
    epRenderAll();
  }

  function epRenderAll() {
    epRenderSide();
    epRenderPreview();
  }

  function epRenderSide() {
    const m = meData();
    const avSlot = $id('epAvSlot');
    if (avSlot) {
      avSlot.innerHTML = '';
      try { avSlot.appendChild(av(m.name, m.avatar, 64, m.frame)); } catch {}
    }
    const bnWrap = $id('epBanners');
    if (bnWrap) {
      bnWrap.innerHTML = '';
      let banners = [];
      try { banners = BANNERS || []; } catch {}
      banners.forEach((bn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'epSw' + (bn.id ? '' : ' epSwNone') + (m.banner === bn.id ? ' on' : '');
        b.title = bn.n || '';
        if (bn.css) b.style.background = bn.css;
        else b.textContent = '∅';
        b.onclick = () => {
          try { prof.banner = bn.id; saveProf(); } catch {}
          epRenderAll();
        };
        bnWrap.appendChild(b);
      });
    }
    const lookWrap = $id('epLooks');
    if (lookWrap) {
      lookWrap.innerHTML = '';
      const frameName = (() => { try { const f = frameById(m.frame); return f ? f.n : 'Nenhuma'; } catch { return 'Nenhuma'; } })();
      const effectName = (() => { try { return effectById(m.effect).n; } catch { return 'Nenhum'; } })();
      const plateName = (() => { try { return plateById(m.plate).n; } catch { return 'Nenhuma'; } })();
      const themeName = (() => { try { return themeById(m.theme).n; } catch { return 'Padrão'; } })();
      const items = [
        { k: 'frame', n: 'Moldura', v: frameName, ic: '🖼️' },
        { k: 'effect', n: 'Efeito de perfil', v: effectName, ic: '✨' },
        { k: 'plate', n: 'Placa de identificação', v: plateName, ic: '🏷️' },
        { k: 'theme', n: 'Tema de perfil', v: themeName, ic: '🎨' }
      ];
      items.forEach((it) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'epLookBtn';
        b.innerHTML = `<span class="epLookIc">${it.ic}</span><span class="epLookTx"><b>${it.n}</b><small>${esc(it.v)}</small></span><span class="epLookArr">›</span>`;
        b.onclick = () => openLookPicker(it.k);
        lookWrap.appendChild(b);
      });
    }
    const coWrap = $id('epColors');
    if (coWrap) {
      coWrap.innerHTML = '';
      let colors = [];
      try { colors = NAMECOLORS || []; } catch {}
      colors.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'epColor' + (m.color === c ? ' on' : '');
        b.style.background = c || '#eef1ff';
        b.title = c || 'Padrão';
        if (!c) b.textContent = 'A';
        b.onclick = () => {
          try { prof.color = c; saveProf(); } catch {}
          epRenderAll();
        };
        coWrap.appendChild(b);
      });
    }
    const nb = $id('epNameBox');
    if (nb) {
      nb.textContent = m.name;
      nb.style.color = m.color || '#f2f3f5';
    }
  }

  /* ------------------------------------------------------------------ */
  /* seletor de molduras / efeitos / placas / temas (estilo Loja)       */
  /* ------------------------------------------------------------------ */
  let lookKind = 'frame';
  let lookTab = 'all';
  let lookStore = false;
  const STORE_TABS = [
    { id: 'frame', n: 'Molduras' },
    { id: 'banner', n: 'Banners' },
    { id: 'theme', n: 'Temas' },
    { id: 'effect', n: 'Efeitos' },
    { id: 'plate', n: 'Placas' },
    { id: 'color', n: 'Cores' }
  ];

  function lookList(kind) {
    if (kind === 'effect') return { title: 'Efeitos de perfil', sub: 'Animações que ficam atrás do seu perfil.', list: PROFILE_EFFECTS, value: (() => { try { return prof.effect || ''; } catch { return ''; } })() };
    if (kind === 'plate') return { title: 'Placas de identificação', sub: 'Um fundo para o seu nome aparecer.', list: NAMEPLATES, value: (() => { try { return prof.plate || ''; } catch { return ''; } })() };
    if (kind === 'theme') return { title: 'Temas de perfil', sub: 'Muda as cores do cartão e do seu perfil.', list: PROFILE_THEMES, value: (() => { try { return prof.theme || ''; } catch { return ''; } })() };
    if (kind === 'banner') {
      let list = [];
      try { list = BANNERS || []; } catch {}
      return { title: 'Banners', sub: 'Um fundo para o topo do seu perfil.', list, value: (() => { try { return prof.banner || ''; } catch { return ''; } })() };
    }
    if (kind === 'color') {
      let colors = [];
      try { colors = NAMECOLORS || []; } catch {}
      const names = ['Padrão', 'Branco', 'Rosa', 'Dourado', 'Verde', 'Azul', 'Lilás', 'Vermelho', 'Laranja'];
      const list = colors.map((c, i) => ({ id: c, n: names[i] || 'Cor ' + (i + 1), t: c || 'Padrão' }));
      return { title: 'Cores do nome', sub: 'Escolha a cor do seu nome no perfil.', list, value: (() => { try { return prof.color || ''; } catch { return ''; } })() };
    }
    let frames = [];
    try { frames = FRAMES || []; } catch {}
    return { title: 'Molduras', sub: 'Decore seu avatar com uma moldura animada.', list: frames, value: (() => { try { return prof.frame || ''; } catch { return ''; } })() };
  }

  function frameGroup(f) {
    const id = String((f && f.id) || '');
    if (['bronze', 'ouro', 'platina', 'ametista', 'nebulosa', 'neon', 'chamas', 'rubi', 'vortice', 'dragao'].includes(id)) return 'classic';
    if (['sakura', 'oni', 'cyber', 'crt', 'matrix', 'terminal', 'vapor', 'glitch'].includes(id)) return 'theme';
    return 'noir';
  }

  function closeLookPicker() {
    const o = $id('lookOverlay');
    if (o) o.remove();
  }

  function openLookPicker(kind) {
    lookStore = kind === 'store';
    lookKind = lookStore ? 'frame' : (kind || 'frame');
    lookTab = 'all';
    closeLookPicker();
    const ov = document.createElement('div');
    ov.className = 'lookOverlay';
    ov.id = 'lookOverlay';
    ov.innerHTML = `
      <div class="lookModal" role="dialog" aria-label="Personalizar perfil">
        <header>
          <div><h2 id="lookTitle"></h2><p id="lookSub"></p></div>
          <div class="lookHeadRight">
            <span class="lookPoints" id="lookPointsWrap" title="Cria-Points">✦ <b id="lookPoints">0</b></span>
            <button class="lookX" id="lookX" aria-label="Fechar">✕</button>
          </div>
        </header>
        <div class="lookTabs" id="lookTabs"></div>
        <div class="lookBody" id="lookBody"></div>
        <footer><span id="lookHint"></span><button class="lookDone" id="lookDone">Concluído</button></footer>
      </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeLookPicker(); });
    $id('lookX').onclick = closeLookPicker;
    $id('lookDone').onclick = closeLookPicker;
    renderLookPicker();
  }

  /* ------------------------------------------------------------------ */
  /* Cria-Points                                                        */
  /* ------------------------------------------------------------------ */
  function pointsBalance() {
    try {
      const s = soc();
      if (s && s.me && s.me.points != null) return Math.max(0, Number(s.me.points) || 0);
    } catch {}
    return Math.max(0, Number(window.CRIAS_POINTS) || 0);
  }

  function onPoints() {
    const me = $id('mePoints');
    if (me) me.textContent = pointsBalance() + ' Cria-Points';
    const lp = $id('lookPoints');
    if (lp) lp.textContent = String(pointsBalance());
  }

  function openPointsInfo() {
    closeMeCard();
    const old = $id('pointsInfo');
    if (old) old.remove();
    const bg = document.createElement('div');
    bg.className = 'lookOverlay';
    bg.id = 'pointsInfo';
    bg.innerHTML = `
      <div class="lookModal pointsModal" role="dialog" aria-label="Cria-Points">
        <header>
          <div><h2>Cria-Points</h2><p>Sua moeda dentro do The Crias.</p></div>
          <button class="lookX" id="pointsX" aria-label="Fechar">✕</button>
        </header>
        <div class="pointsBody">
          <div class="pointsBig"><b>${pointsBalance()}</b><small>Cria-Points</small></div>
          <p>Você ganha <b>1 Cria-Point por minuto online</b>. Deixe o app aberto e use os pontos na Loja para liberar molduras.</p>
          <p class="pointsHint">Ficou offline? Você não perde o saldo. Ele fica salvo na sua conta.</p>
          <div class="pointsActions">
            <button class="pri" id="pointsStore">Abrir a Loja</button>
            <button class="ghost" id="pointsClose">Fechar</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.onclick = (e) => { if (e.target === bg) close(); };
    $id('pointsX').onclick = close;
    $id('pointsClose').onclick = close;
    $id('pointsStore').onclick = () => { close(); openLookPicker('store'); };
  }

  function confirmBuy(item, price) {
    return new Promise((resolve) => {
      const bal = pointsBalance();
      const bg = document.createElement('div');
      bg.className = 'lookOverlay';
      bg.id = 'buyConfirm';
      bg.innerHTML = `
        <div class="lookModal buyModal" role="dialog" aria-label="Comprar moldura">
          <header>
            <div><h2>Comprar ${esc(item.n || 'Moldura')}</h2><p>${esc(item.t || 'Moldura de perfil')}</p></div>
            <button class="lookX" id="buyX" aria-label="Fechar">✕</button>
          </header>
          <div class="buyBody">
            <div class="buyPrice">✦ ${price}<small>Cria-Points</small></div>
            <p>Seu saldo: <b>${bal} Cria-Points</b></p>
            ${bal < price ? `<p class="buyWarn">Faltam ${price - bal} Cria-Points. Continue online para ganhar mais.</p>` : ''}
            <div class="buyActions">
              <button class="ghost" id="buyCancel">Cancelar</button>
              <button class="pri" id="buyGo"${bal < price ? ' disabled' : ''}>Comprar</button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(bg);
      const done = (v) => { bg.remove(); resolve(v); };
      bg.onclick = (e) => { if (e.target === bg) done(false); };
      $id('buyX').onclick = () => done(false);
      $id('buyCancel').onclick = () => done(false);
      $id('buyGo').onclick = () => done(true);
    });
  }

  async function buyFrame(item, price) {
    if (!(await confirmBuy(item, price))) return;
    try {
      const cs = window.criasSocial;
      if (!cs || typeof cs.buyItem !== 'function') return say('Entre na sua conta pra comprar.');
      await cs.buyItem(item.id);
      try { prof.frame = item.id; saveProf(); } catch {}
      renderLookPicker();
      try { epRenderAll(); renderProfile(); renderUser(); } catch {}
      say('Comprado! ' + (item.n || 'Moldura') + ' agora é sua.');
    } catch (e) {
      say(e && e.message ? e.message : 'Não deu pra comprar agora.');
    }
  }

  function renderLookPicker() {
    const body = $id('lookBody');
    if (!body) return;
    const info = lookList(lookKind);
    const m = meData();
    const tabs = lookStore
      ? STORE_TABS
      : (lookKind === 'frame'
        ? [{ id: 'all', n: 'Todas' }, { id: 'noir', n: 'Noir' }, { id: 'classic', n: 'Clássicas' }, { id: 'theme', n: 'Temas' }]
        : [{ id: 'all', n: 'Todos' }]);
    $id('lookTitle').textContent = lookStore ? 'Loja do The Crias' : info.title;
    $id('lookSub').textContent = lookStore ? 'Temas, molduras, banners, efeitos e placas pra deixar o seu perfil com a sua cara.' : info.sub;
    const lpw = $id('lookPointsWrap');
    if (lpw) lpw.style.display = lookStore ? '' : 'none';
    const lpv = $id('lookPoints');
    if (lpv) lpv.textContent = String(pointsBalance());
    const tabsEl = $id('lookTabs');
    tabsEl.innerHTML = tabs.map((t) => `<button type="button" class="${(lookStore ? lookKind : lookTab) === t.id ? 'on' : ''}" data-look-tab="${t.id}">${t.n}</button>`).join('');
    tabsEl.querySelectorAll('[data-look-tab]').forEach((b) => {
      b.onclick = () => {
        if (lookStore) { lookKind = b.dataset.lookTab; lookTab = 'all'; }
        else lookTab = b.dataset.lookTab;
        renderLookPicker();
      };
    });

    const list = (info.list || []).filter((x) => lookStore || lookKind !== 'frame' || lookTab === 'all' || frameGroup(x) === lookTab);
    const refresh = () => { try { epRenderAll(); renderProfile(); renderUser(); } catch {} };
    body.innerHTML = '';
    if (!list.length) {
      body.innerHTML = '<div class="lookEmpty">Nada por aqui ainda.</div>';
    }
    list.forEach((item) => {
      const on = info.value === item.id;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lookCard' + (on ? ' on' : '');
      if (lookKind === 'frame') {
        const locked = (() => { try { return item.id && !unlocked(item); } catch { return false; } })();
        if (locked) b.classList.add('lock');
        const price = (() => { try { return pointPrice(item) || 0; } catch { return 0; } })();
        const prev = document.createElement('span');
        prev.className = 'lookPrev';
        try { prev.appendChild(av(m.name, m.avatar, 56, item.id)); } catch {}
        b.appendChild(prev);
        b.insertAdjacentHTML('beforeend', `<b>${esc(item.n || 'Moldura')}</b><small>${esc(item.t || '')}</small>${locked ? `<em class="lookPrice">${price ? '✦ ' + price : '🔒'}</em>` : ''}`);
        b.onclick = () => {
          if (locked) {
            if (price > 0) { buyFrame(item, price); return; }
            try { say(item.ev ? 'Moldura de evento: libera quando o evento estiver rolando.' : 'Faltam ' + Math.ceil(item.h - hours()) + 'h de atividade pra liberar.'); } catch { say('Essa moldura ainda está bloqueada.'); }
            return;
          }
          try { prof.frame = item.id; saveProf(); } catch {}
          renderLookPicker();
          refresh();
        };
      } else if (lookKind === 'effect') {
        b.innerHTML = `<span class="lookPrev lookFx" data-effect="${esc(item.id)}"></span><b>${esc(item.n)}</b><small>${esc(item.t || '')}</small>`;
        b.onclick = () => {
          try { prof.effect = item.id; saveProf(); } catch {}
          renderLookPicker();
          refresh();
        };
      } else if (lookKind === 'plate') {
        b.innerHTML = `<span class="lookPrev lookPlate" style="${item.css ? `background:${item.css}` : ''}">${esc(m.name)}</span><b>${esc(item.n)}</b><small>${esc(item.t || '')}</small>`;
        b.onclick = () => {
          try { prof.plate = item.id; saveProf(); } catch {}
          renderLookPicker();
          refresh();
        };
      } else if (lookKind === 'banner') {
        b.innerHTML = `<span class="lookPrev lookTheme" style="${item.css ? `background:${item.css}` : 'background:#1e1f22'}">${item.id ? '' : '—'}</span><b>${esc(item.n)}</b><small>${esc(item.t || 'Banner')}</small>`;
        b.onclick = () => {
          try { prof.banner = item.id; saveProf(); } catch {}
          renderLookPicker();
          refresh();
        };
      } else if (lookKind === 'color') {
        b.innerHTML = `<span class="lookPrev lookColor" style="background:${item.id || '#eef1ff'}"></span><b>${esc(item.n)}</b><small>${esc(item.t || 'Cor do nome')}</small>`;
        b.onclick = () => {
          try { prof.color = item.id; saveProf(); } catch {}
          renderLookPicker();
          refresh();
        };
      } else {
        b.innerHTML = `<span class="lookPrev lookTheme" style="${item.css ? `background:${item.css}` : ''}"></span><b>${esc(item.n)}</b><small>${esc(item.t || '')}</small>`;
        b.onclick = () => {
          try { prof.theme = item.id; saveProf(); } catch {}
          renderLookPicker();
          refresh();
        };
      }
      body.appendChild(b);
    });
    $id('lookHint').textContent = lookStore ? list.length + ' itens · aplicado direto no seu perfil' : list.length + (list.length === 1 ? ' item' : ' itens');
  }

  function epRenderPreview() {
    const body = $id('epBody');
    if (!body) return;
    const m = meData();
    const pron = stGet('tc_pronouns', '');
    const custom = stGet('tc_status_text', '');
    const since = longDate(sinceDate());
    const note = stGet('tc_note', '');
    let game = '';
    try { game = V.game || ''; } catch {}
    const badges = badgeList(m);
    const plateCss = (() => { try { return plateStyle(m.plate); } catch { return ''; } })();

    body.innerHTML = `
      <div class="epPreview" data-effect="${esc(m.effect || '')}" data-theme="${esc(m.theme || '')}">
        <div class="epEffect" aria-hidden="true"></div>
        <div class="epBanner" style="${bannerStyle(m.banner, m)}"></div>
        <div class="epPreviewIn">
          <div class="epBigAv" id="epBigAv"></div>
          ${custom ? `<button class="meStatusPill" id="epStatusPill" title="Editar status personalizado">${esc(custom)}</button>` : ''}
          <h2 id="epName" ${plateCss ? `style="${plateCss}align-self:flex-start;"` : (m.color ? `style="color:${esc(m.color)}"` : '')}>${esc(m.name)}</h2>
          <div class="epHandle">
            ${m.tag ? `<span>${esc(m.name)}#${esc(m.tag)}</span>` : ''}
            ${pron ? `<span class="epPron">${esc(pron)}</span>` : ''}
            ${game ? `<span>🎮 ${esc(game)}</span>` : ''}
          </div>
          ${badges.length ? `<div class="epBadges">${badges.map((b) => `<span class="epBadge" title="${esc(b.n)}">${b.i}</span>`).join('')}</div>` : ''}
          <div class="epActions">
            <button id="epMsg">💬 Mensagem</button>
            <button class="epMore" id="epMore" title="Mais">•••</button>
          </div>
          <div class="epField">
            <label for="epBio">Bio</label>
            <textarea id="epBio" maxlength="150" placeholder="Conte-nos um pouco sobre você">${esc(m.bio)}</textarea>
            <small id="epBioN">${esc(m.bio.length)}/150</small>
          </div>
          <div class="epMeta"><label>Membro desde</label><b>${esc(since)}</b></div>
          <div class="epMeta"><label>Conexões</label><button class="epLink" id="epConn">+ Adicionar conexão</button></div>
          <div class="epMeta">
            <label>Nota <small>(visível apenas para você)</small></label>
            <textarea class="epNote" id="epNote" maxlength="120" placeholder="Clique para adicionar uma nota">${esc(note)}</textarea>
          </div>
        </div>
      </div>`;

    const avSlot = $id('epBigAv');
    if (avSlot) {
      try { avSlot.appendChild(av(m.name, m.avatar, 80, m.frame)); } catch {}
    }
    const bio = $id('epBio');
    if (bio) {
      bio.oninput = () => {
        const v = bio.value.slice(0, 150);
        try { prof.bio = v; } catch {}
        try { const S = soc(); if (S && S.me) S.me.bio = v; } catch {}
        const n = $id('epBioN');
        if (n) n.textContent = v.length + '/150';
        clearTimeout(epBioTimer);
        epBioTimer = setTimeout(() => { try { saveProf(); } catch {} }, 550);
      };
      bio.onblur = () => { try { saveProf(); } catch {} };
    }
    const noteEl = $id('epNote');
    if (noteEl) noteEl.oninput = () => stSet('tc_note', noteEl.value.slice(0, 120));
    const stPill = $id('epStatusPill');
    if (stPill) {
      stPill.onclick = () => {
        const v = prompt('Status personalizado:', stGet('tc_status_text', ''));
        if (v == null) return;
        stSet('tc_status_text', String(v).trim().slice(0, 48));
        epRenderPreview();
      };
    }
    const msg = $id('epMsg');
    if (msg) msg.onclick = () => say('Esse é você! O botão Mensagem serve pra falar com os amigos.');
    const more = $id('epMore');
    if (more) more.onclick = () => say('Use as opções abaixo pra editar seu perfil.');
    const conn = $id('epConn');
    if (conn) conn.onclick = () => say('Conexões com Steam, Xbox e PlayStation chegam em breve.');
  }

  /* ------------------------------------------------------------------ */
  /* configurações                                                      */
  /* ------------------------------------------------------------------ */
  const VOICE_TABS = ['voice', 'stream', 'sounds', 'soundboard', 'advanced'];
  const TITLES = {
    voice: 'Voz e vídeo',
    stream: 'Transmissão',
    sounds: 'Sons',
    soundboard: 'Painel de efeitos sonoros',
    advanced: 'Avançado',
    notifications: 'Notificações',
    shortcuts: 'Atalhos',
    account: 'Minha conta'
  };

  let setTab = 'voice';
  let micCtx = null;
  let micStream = null;
  let micOwned = false;
  let micRaf = 0;

  function micOpts() {
    const p = stGet('tc_inprofile', 'voice');
    const d = stGet('tc_dsp', {}) || {};
    const base =
      p === 'voice'
        ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true }
        : p === 'studio'
        ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, voiceIsolation: false }
        : {
            echoCancellation: !!d.echo,
            noiseSuppression: !!d.noise,
            autoGainControl: !!d.gain,
            voiceIsolation: !!d.isolation
          };
    let dev = '';
    try { dev = V.micDev || ''; } catch {}
    return Object.assign({}, base, dev ? { deviceId: dev } : {});
  }

  async function applyMicProfile() {
    try {
      if (!V.in || !lk) return;
      await lk.localParticipant.setMicrophoneEnabled(!V.muted, micOpts());
    } catch {}
  }

  function micStop() {
    if (micRaf) cancelAnimationFrame(micRaf);
    micRaf = 0;
    if (micOwned && micStream) {
      try { micStream.getTracks().forEach((t) => t.stop()); } catch {}
    }
    micStream = null;
    micOwned = false;
    if (micCtx) { try { micCtx.close(); } catch {} }
    micCtx = null;
    const btn = $id('setMicTest');
    if (btn) btn.textContent = 'Teste de microfone';
    const meter = $id('setMeter');
    if (meter) meter.querySelectorAll('i').forEach((i) => i.classList.remove('on', 'hot'));
  }

  async function micStart() {
    micStop();
    const meter = $id('setMeter');
    if (!meter) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return say('Este navegador não deixa testar o microfone.');
    }
    let track = null;
    try {
      if (V.in && lk) {
        const L = LK();
        const pub = lk.localParticipant.getTrackPublication(L.Track.Source.Microphone);
        track = pub && pub.track && pub.track.mediaStreamTrack;
      }
    } catch {}
    try {
      if (track) {
        micStream = new MediaStream([track]);
        micOwned = false;
      } else {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: micOpts(), video: false });
        micOwned = true;
      }
    } catch {
      return say('Permita o microfone pra testar. Se já negou, libere nas configurações do navegador.');
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return say('Este navegador não tem medidor de áudio.');
    try { micCtx = new AC(); } catch { return; }
    const src = micCtx.createMediaStreamSource(micStream);
    const an = micCtx.createAnalyser();
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.55;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);
    const bars = Array.from(meter.querySelectorAll('i'));
    const btn = $id('setMicTest');
    if (btn) btn.textContent = 'Parar teste';
    const micVol = Math.max(0, Math.min(200, Number(stGet('tc_micvol', 100)) || 100)) / 100;
    const sens = Math.max(0, Math.min(100, Number(stGet('tc_sens', 50)) || 50));
    const tick = () => {
      if (!micCtx) return;
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const db = 20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-7);
      let lvl = Math.max(0, Math.min(1, (db + 70) / 70));
      lvl = Math.min(1, lvl * micVol);
      if (stGet('tc_autosens', true) === false) {
        const gate = sens / 100;
        if (lvl < gate) lvl = 0;
      }
      const n = Math.round(lvl * bars.length);
      bars.forEach((b, i) => {
        b.classList.toggle('on', i < n);
        b.classList.toggle('hot', i >= Math.floor(bars.length * 0.82) && i < n);
      });
      micRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  function closeSettings() {
    micStop();
    const o = $id('setOverlay');
    if (o) o.remove();
  }

  function openSettings(tab) {
    const ep = $id('epOverlay');
    if (ep) ep.remove();
    closeMeCard();
    if ($id('setOverlay')) {
      setShow(tab || setTab);
      return;
    }
    const m = meData();
    const ov = document.createElement('div');
    ov.className = 'setOverlay';
    ov.id = 'setOverlay';
    ov.innerHTML = `
      <div class="setShell" role="dialog" aria-label="Configurações">
        <aside class="setSide">
          <div class="setMe">
            <span id="setMeAv"></span>
            <div class="setMeTx">
              <b>${esc(m.name)}${m.tag ? '#' + esc(m.tag) : ''}</b>
              <button id="setEditProfile">Editar perfil <span aria-hidden="true">✎</span></button>
            </div>
          </div>
          <label class="setSearch">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>
            <input id="setFind" placeholder="Buscar" autocomplete="off">
          </label>
          <nav class="setNav" id="setNav">
            <div class="setGrp">Experiência</div>
            <button data-tab="voice" class="on">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>
              <span>Voz e vídeo</span>
            </button>
            <div class="setSub">
              <button data-tab="voice" class="on">Voz</button>
              <button data-tab="stream">Transmissão</button>
              <button data-tab="sounds">Sons</button>
              <button data-tab="soundboard">Painel de efeitos sonoros</button>
              <button data-tab="advanced">Avançado</button>
            </div>
            <div class="setGrp">Aplicativo</div>
            <button data-tab="notifications">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
              <span>Notificações</span>
            </button>
            <button data-tab="shortcuts">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>
              <span>Atalhos</span>
            </button>
            <div class="setGrp">Conta</div>
            <button data-tab="account">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>
              <span>Minha conta</span>
            </button>
          </nav>
          <div class="setFoot"><button id="setLogout">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 21H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h6"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>
            Sair
          </button></div>
        </aside>
        <section class="setMain">
          <header class="setHead"><h2 id="setTitle">Voz e vídeo</h2><button class="setX" id="setClose" title="Fechar">✕</button></header>
          <div class="setBody" id="setBody"></div>
        </section>
      </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeSettings(); });

    const avSlot = $id('setMeAv');
    if (avSlot) {
      try { avSlot.appendChild(av(m.name, m.avatar, 38, m.frame)); } catch {}
    }
    $id('setClose').onclick = closeSettings;
    $id('setEditProfile').onclick = () => { closeSettings(); openEditProfile(); };
    $id('setLogout').onclick = () => {
      closeSettings();
      const cs = window.criasSocial;
      if (cs && typeof cs.signOut === 'function') cs.signOut();
      if (cs && typeof cs.openAuth === 'function') cs.openAuth('login');
      else say('Você saiu da conta.');
    };
    ov.querySelectorAll('#setNav [data-tab]').forEach((b) => {
      b.onclick = () => setShow(b.dataset.tab);
    });
    $id('setFind').oninput = () => {
      const q = $id('setFind').value.trim().toLowerCase();
      ov.querySelectorAll('#setNav button').forEach((b) => {
        b.style.display = !q || b.textContent.toLowerCase().includes(q) ? '' : 'none';
      });
      ov.querySelectorAll('#setNav .setGrp').forEach((g) => {
        g.style.display = !q ? '' : 'none';
      });
    };
    setShow(tab || 'voice');
  }

  function setShow(tab) {
    if (!TITLES[tab]) tab = 'voice';
    setTab = tab;
    const ov = $id('setOverlay');
    if (!ov) return;
    micStop();
    ov.querySelectorAll('#setNav [data-tab]').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
    });
    const parent = ov.querySelector('#setNav > button[data-tab="voice"]');
    if (parent) parent.classList.toggle('on', VOICE_TABS.includes(tab));
    const title = $id('setTitle');
    if (title) title.textContent = TITLES[tab];
    const body = $id('setBody');
    if (body) body.scrollTop = 0;
    setRender();
  }

  function setRender() {
    const body = $id('setBody');
    if (!body) return;
    if (setTab === 'voice') {
      body.innerHTML = setVoiceHTML();
      wireVoice();
      setFillDevices();
    } else if (setTab === 'stream') {
      body.innerHTML = setStreamHTML();
      wireStream();
    } else if (setTab === 'sounds') {
      body.innerHTML = setSoundsHTML();
      wireSounds();
    } else if (setTab === 'soundboard') {
      body.innerHTML = setSoundboardHTML();
      wireSoundboard();
    } else if (setTab === 'advanced') {
      body.innerHTML = setAdvancedHTML();
      wireAdvanced();
    } else if (setTab === 'notifications') {
      body.innerHTML = setNotificationsHTML();
      wireNotifications();
    } else if (setTab === 'shortcuts') {
      body.innerHTML = setShortcutsHTML();
      wireShortcuts();
    } else if (setTab === 'account') {
      body.innerHTML = setAccountHTML();
      wireAccount();
    }
  }

  function setVoiceHTML() {
    const p = stGet('tc_inprofile', 'voice');
    const micVol = Number(stGet('tc_micvol', 100)) || 0;
    const outVol = Number(stGet('tc_outvol', 100)) || 0;
    const auto = stGet('tc_autosens', true) !== false;
    const sens = Number(stGet('tc_sens', 50)) || 0;
    return `<div class="setInner">
      <h3 class="setH">Voz</h3>
      <div class="setCols">
        <div class="setField"><label for="setMic">Microfone</label><select class="setSelect" id="setMic"></select><div class="setDevHint hidden" id="setMicHint"></div></div>
        <div class="setField"><label for="setOut">Alto-falante</label><select class="setSelect" id="setOut"></select></div>
      </div>
      <div class="setCols">
        <div class="setField"><label for="setMicVol">Volume do microfone</label><input class="setRange" id="setMicVol" type="range" min="0" max="100" value="${micVol}"></div>
        <div class="setField"><label for="setOutVol">Volume do alto-falante</label><input class="setRange" id="setOutVol" type="range" min="0" max="100" value="${outVol}"></div>
      </div>
      <div class="setTestRow">
        <button class="setBtnPri" id="setMicTest" type="button">Teste de microfone</button>
        <div class="setMeter" id="setMeter">${'<i></i>'.repeat(26)}</div>
      </div>
      <p class="setHelp">O teste só mostra o nível do seu microfone — nada é tocado no alto-falante. Precisa de ajuda? <a href="#" id="setHelpLink">Veja o guia de solução de problemas</a>.</p>
      <hr class="setHr">
      <h3 class="setH">Perfil de entrada</h3>
      <label class="setRadio"><input type="radio" name="setInProfile" value="voice" ${p === 'voice' ? 'checked' : ''}><span><b>Isolamento de Voz</b><small>Só a sua voz: o app equaliza o ruído e o eco sozinho.</small></span></label>
      <label class="setRadio"><input type="radio" name="setInProfile" value="studio" ${p === 'studio' ? 'checked' : ''}><span><b>Estúdio</b><small>Áudio puro: microfone aberto e sem processamento.</small></span></label>
      <label class="setRadio"><input type="radio" name="setInProfile" value="custom" ${p === 'custom' ? 'checked' : ''}><span><b>Personalizado</b><small>Modo avançado: você escolhe cada opção na aba Avançado.</small></span></label>
      <div class="setRow">
        <div><b>Ajustar automaticamente a sensibilidade de entrada</b><small>Controla quanto do seu microfone é transmitido. Se o medidor estiver cheio, o app está mandando sua voz.</small></div>
        <button class="setToggle ${auto ? 'on' : ''}" id="setAutoSens" type="button" aria-label="Sensibilidade automática"></button>
      </div>
      <div id="setSensWrap" class="${auto ? 'hidden' : ''}">
        <div class="setField"><label for="setSens">Sensibilidade de entrada</label><input class="setRange" id="setSens" type="range" min="0" max="100" value="${sens}"></div>
      </div>
      <div class="setNote">Dica: se você usa caixinha, deixe o Isolamento de Voz ligado. Se usa microfone bom e quer qualidade máxima, use Estúdio.</div>
    </div>`;
  }

  let micUnlock = null;
  let micDenied = false;
  async function micPermissionState() {
    try {
      if (!navigator.permissions || !navigator.permissions.query) return 'unknown';
      const p = await navigator.permissions.query({ name: 'microphone' });
      return p.state;
    } catch { return 'unknown'; }
  }
  async function unlockMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    if (micUnlock) return micUnlock;
    micUnlock = (async () => {
      const tryOne = async (constraints) => {
        try {
          const s = await navigator.mediaDevices.getUserMedia(constraints);
          try { s.getTracks().forEach((t) => t.stop()); } catch {}
          return true;
        } catch { return false; }
      };
      if (await tryOne({ audio: true, video: false })) {
        micDenied = false;
        return true;
      }
      let list = [];
      try { list = await navigator.mediaDevices.enumerateDevices(); } catch {}
      const ids = [...new Set(list
        .filter((x) => x.kind === 'audioinput' && x.deviceId && x.deviceId !== 'default' && x.deviceId !== 'communications')
        .map((x) => x.deviceId))];
      for (const id of ids) {
        if (await tryOne({ audio: { deviceId: { exact: id } }, video: false })) {
          micDenied = false;
          return true;
        }
      }
      micDenied = true;
      return false;
    })().finally(() => { micUnlock = null; });
    return micUnlock;
  }

  async function setFillDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    let list = [];
    try { list = await navigator.mediaDevices.enumerateDevices(); } catch { return; }
    const hasMicName = () => list.some((x) => x.kind === 'audioinput' && x.label);
    let inVoice = false;
    try { inVoice = !!V.in; } catch {}
    if (!hasMicName() && !inVoice && !micDenied) {
      const perm = await micPermissionState();
      if (perm === 'denied') {
        micDenied = true;
      } else if (perm !== 'granted') {
        await unlockMic();
        try { list = await navigator.mediaDevices.enumerateDevices(); } catch {}
      }
    }
    const fill = (sel, kind, cur) => {
      if (!sel) return;
      sel.innerHTML = '';
      const all = list.filter((x) => x.kind === kind);
      const def = all.find((x) => x.deviceId === 'default' && x.label);
      const cleanLabel = (s) => String(s || '').replace(/^(Padrão|Default)\s*[-–—:]\s*/i, '');
      const d = document.createElement('option');
      d.value = '';
      d.textContent = def && def.label ? 'Padrão do Windows — ' + cleanLabel(def.label) : 'Padrão do Windows';
      sel.appendChild(d);
      const seen = new Set();
      all.forEach((x, i) => {
        if (x.deviceId === 'default' || x.deviceId === 'communications') return;
        const key = x.label ? x.label + '|' + x.groupId : '';
        if (key) {
          if (seen.has(key)) return;
          seen.add(key);
        }
        const o = document.createElement('option');
        o.value = x.deviceId;
        const base = x.label || (kind === 'audioinput' ? 'Microfone ' : 'Alto-falante ') + (i + 1);
        const kindName = kind === 'audioinput' ? 'Microfone' : 'Alto-falante';
        const hasType = /\((microfone|microphone|headset|alto-falante|speaker|headphones?|fone)\)/i.test(base);
        o.textContent = x.label && !hasType ? base + ' (' + kindName + ')' : base;
        sel.appendChild(o);
      });
      sel.value = cur || '';
      if (sel.value !== (cur || '')) sel.value = '';
    };
    fill($id('setMic'), 'audioinput', (() => { try { return V.micDev; } catch { return ''; } })());
    fill($id('setOut'), 'audiooutput', (() => { try { return V.outDev; } catch { return ''; } })());

    const hint = $id('setMicHint');
    if (hint) {
      if (hasMicName()) {
        hint.classList.add('hidden');
        hint.innerHTML = '';
      } else {
        hint.classList.remove('hidden');
        hint.innerHTML = 'Não apareceu o nome dos microfones? <button type="button" id="setMicPerm">Liberar microfone</button>';
        const b = $id('setMicPerm');
        if (b) b.onclick = async () => {
          b.disabled = true;
          b.textContent = 'Abrindo…';
          micDenied = false;
          await unlockMic(true);
          setFillDevices();
        };
      }
    }
  }

  function wireVoice() {
    const mic = $id('setMic');
    const out = $id('setOut');
    if (mic) mic.onchange = async () => {
      try { V.micDev = mic.value; vSave(); } catch {}
      try { if (V.in && lk) await lk.switchActiveDevice('audioinput', mic.value); } catch {}
    };
    if (out) out.onchange = async () => {
      try { V.outDev = out.value; vSave(); } catch {}
      try { if (V.in && lk) await lk.switchActiveDevice('audiooutput', out.value); } catch {}
      try { vApplyVol(); } catch {}
    };
    const mv = $id('setMicVol');
    if (mv) mv.oninput = () => {
      stSet('tc_micvol', Number(mv.value) || 0);
      try { V.micVol = Number(mv.value) || 0; } catch {}
    };
    const ov = $id('setOutVol');
    if (ov) ov.oninput = () => {
      stSet('tc_outvol', Number(ov.value) || 0);
      try { V.outVol = Number(ov.value) || 0; vSave(); vApplyVol(); } catch {}
    };
    const test = $id('setMicTest');
    if (test) test.onclick = () => {
      if (micRaf) micStop();
      else micStart();
    };
    document.querySelectorAll('input[name="setInProfile"]').forEach((r) => {
      r.onchange = () => {
        if (!r.checked) return;
        stSet('tc_inprofile', r.value);
        applyMicProfile();
        if (r.value === 'custom') say('Ajuste cada opção na aba Avançado.');
      };
    });
    const auto = $id('setAutoSens');
    if (auto) auto.onclick = () => {
      const on = !auto.classList.contains('on');
      auto.classList.toggle('on', on);
      stSet('tc_autosens', on);
      const w = $id('setSensWrap');
      if (w) w.classList.toggle('hidden', on);
    };
    const sens = $id('setSens');
    if (sens) sens.oninput = () => stSet('tc_sens', Number(sens.value) || 0);
    const help = $id('setHelpLink');
    if (help) help.onclick = (e) => {
      e.preventDefault();
      say('Se o microfone não pegar: libere o acesso nas configurações do Windows e recarregue o app.');
    };
  }

  function setStreamHTML() {
    let res = '1080';
    let fps = 60;
    let hint = 'motion';
    let vq = 'auto';
    try { res = $id('res') ? $id('res').value : stGet('tc_stream_res', '1080'); } catch {}
    try { fps = Number($id('fps') ? $id('fps').value : stGet('tc_stream_fps', 60)) || 60; } catch {}
    try { hint = $id('hint') ? $id('hint').value : stGet('tc_hint', 'motion'); } catch {}
    try { vq = $id('vq') ? $id('vq').value : stGet('tc_vq', 'auto'); } catch {}
    const kbps = res === '720' ? (fps >= 60 ? 4500 : fps >= 30 ? 2500 : 1500) : (fps >= 60 ? 7000 : fps >= 30 ? 4000 : 2500);
    const guard = stGet('tc_guard', true) !== false;
    return `<div class="setInner">
      <h3 class="setH">Transmissão</h3>
      <p class="setHelp">Sua tela sobe uma vez só pro servidor. Cada pessoa recebe conforme a própria internet.</p>
      <div class="setCols">
        <div class="setField"><label for="setRes">Resolução que eu transmito</label>
          <select class="setSelect" id="setRes">
            <option value="720" ${res === '720' ? 'selected' : ''}>720p — HD (1280×720)</option>
            <option value="1080" ${res !== '720' ? 'selected' : ''}>1080p — Full HD (1920×1080)</option>
          </select>
        </div>
        <div class="setField"><label for="setFps">Taxa de quadros</label>
          <select class="setSelect" id="setFps">
            <option value="15" ${fps === 15 ? 'selected' : ''}>15 fps — internet fraca</option>
            <option value="30" ${fps === 30 ? 'selected' : ''}>30 fps — leve</option>
            <option value="60" ${fps !== 15 && fps !== 30 ? 'selected' : ''}>60 fps — fluido</option>
          </select>
        </div>
      </div>
      <div class="setNote" id="setStreamNote">${res === '720' ? '720p' : '1080p'}${fps} · até ${(kbps / 1000).toFixed(1).replace('.', ',')} Mb/s${res === '1080' ? ' · reserva 720p automática pra quem tem internet fraca' : ''}.</div>
      <div class="setField"><label for="setHint">O que estou compartilhando</label>
        <select class="setSelect" id="setHint">
          <option value="motion" ${hint === 'motion' ? 'selected' : ''}>Jogo / vídeo — prioriza fluidez (60fps)</option>
          <option value="detail" ${hint === 'detail' ? 'selected' : ''}>Texto / código — prioriza nitidez</option>
        </select>
      </div>
      <div class="setField"><label for="setVq">Qualidade que eu assisto</label>
        <select class="setSelect" id="setVq">
          <option value="auto" ${vq === 'auto' ? 'selected' : ''}>Automática (recomendado)</option>
          <option value="hi" ${vq === 'hi' ? 'selected' : ''}>Sempre alta</option>
          <option value="lo" ${vq === 'lo' ? 'selected' : ''}>Economia</option>
        </select>
      </div>
      <hr class="setHr">
      <h3 class="setH">Áudio da transmissão</h3>
      <div class="setRow">
        <div><b>Tirar a voz da call do som compartilhado</b><small>O VoiceGuard remove a voz dos amigos do áudio que vai pra transmissão. Só o som do jogo/tela sobe.</small></div>
        <button class="setToggle ${guard ? 'on' : ''}" id="setGuard" type="button" aria-label="VoiceGuard"></button>
      </div>
      <div class="setRow">
        <div><b>Compartilhar áudio da janela</b><small>Na hora de compartilhar, escolha a aba <b>Janela</b> (a do jogo) e marque “Compartilhar áudio”. Não use “Tela inteira”.</small></div>
        <button class="setToggle on" disabled type="button" aria-label="Áudio da janela"></button>
      </div>
      <div class="setNote">A voz de quem está na call nunca entra na transmissão. Se o jogo estiver em tela cheia, coloque em “janela sem bordas” pra escolher a janela certa.</div>
    </div>`;
  }

  function wireStream() {
    const res = $id('setRes');
    if (res) res.onchange = () => {
      stSet('tc_stream_res', res.value);
      try { if ($id('res')) $id('res').value = res.value; } catch {}
      try { if (typeof applyStreamQuality === 'function') applyStreamQuality(); } catch {}
    };
    const fps = $id('setFps');
    if (fps) fps.onchange = () => {
      stSet('tc_stream_fps', Number(fps.value));
      try { if ($id('fps')) $id('fps').value = fps.value; } catch {}
      try { if (typeof applyStreamQuality === 'function') applyStreamQuality(); } catch {}
    };
    const h = $id('setHint');
    if (h) h.onchange = () => {
      stSet('tc_hint', h.value);
      try { if ($id('hint')) $id('hint').value = h.value; } catch {}
    };
    const vq = $id('setVq');
    if (vq) vq.onchange = () => {
      stSet('tc_vq', vq.value);
      try { if ($id('vq')) { $id('vq').value = vq.value; applyVq(); } } catch {}
    };
    const g = $id('setGuard');
    if (g) g.onclick = () => {
      const on = !g.classList.contains('on');
      g.classList.toggle('on', on);
      stSet('tc_guard', on);
    };
  }

  function setSoundsHTML() {
    const msg = stGet('tc_snd_msg', true) !== false;
    const join = stGet('tc_snd_join', true) !== false;
    const vol = Number(stGet('tc_snd_vol', 60)) || 0;
    return `<div class="setInner">
      <h3 class="setH">Sons</h3>
      <div class="setRow">
        <div><b>Sons de mensagem</b><small>Um aviso curtinho quando chega mensagem com o app em segundo plano.</small></div>
        <button class="setToggle ${msg ? 'on' : ''}" id="setSndMsg" type="button" aria-label="Sons de mensagem"></button>
      </div>
      <div class="setRow">
        <div><b>Sons de entrada e saída</b><small>Toca quando alguém entra ou sai da chamada de voz.</small></div>
        <button class="setToggle ${join ? 'on' : ''}" id="setSndJoin" type="button" aria-label="Sons de entrada e saída"></button>
      </div>
      <div class="setField" style="margin-top:16px"><label for="setSndVol">Volume dos sons</label><input class="setRange" id="setSndVol" type="range" min="0" max="100" value="${vol}"></div>
      <div class="setNote">Nada toca sem motivo: os sons só aparecem em mensagens e entradas na call. Não existe som de teste automático.</div>
    </div>`;
  }

  function wireSounds() {
    const m = $id('setSndMsg');
    if (m) m.onclick = () => {
      const on = !m.classList.contains('on');
      m.classList.toggle('on', on);
      stSet('tc_snd_msg', on);
    };
    const j = $id('setSndJoin');
    if (j) j.onclick = () => {
      const on = !j.classList.contains('on');
      j.classList.toggle('on', on);
      stSet('tc_snd_join', on);
    };
    const v = $id('setSndVol');
    if (v) v.oninput = () => stSet('tc_snd_vol', Number(v.value) || 0);
  }

  function setSoundboardHTML() {
    return `<div class="setInner">
      <h3 class="setH">Painel de efeitos sonoros</h3>
      <p class="setHelp">Mande um som pra galera da call. Só toca quando você clica — nada de som de teste.</p>
      <div class="setSfxGrid">
        <button class="setSfx" data-sfx="faah">🔊 FAAAH</button>
        <button class="setSfx" data-sfx="panel">🎛️ Abrir painel completo</button>
      </div>
      <div class="setNote">O painel completo tem busca no myinstants, volume que você ouve, volume do que você manda e botão de parar todos os sons.</div>
    </div>`;
  }

  function wireSoundboard() {
    document.querySelectorAll('[data-sfx]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.sfx === 'panel') {
          closeSettings();
          const btn = $id('sndBtn');
          if (btn) btn.click();
          return;
        }
        try {
          if (typeof sendSfx === 'function' && typeof SFX_FAV !== 'undefined' && SFX_FAV[0]) sendSfx(SFX_FAV[0]);
          else say('Entre numa sala pra mandar som.');
        } catch { say('Entre numa sala pra mandar som.'); }
      };
    });
  }

  function setAdvancedHTML() {
    const d = stGet('tc_dsp', {}) || {};
    const p = stGet('tc_inprofile', 'voice');
    let ptt = 'vad';
    let key = 'Backquote';
    try { ptt = V.mode; key = V.pttKey; } catch {}
    const guard = stGet('tc_guard', true) !== false;
    return `<div class="setInner">
      <h3 class="setH">Avançado</h3>
      <p class="setHelp">Controles finos do microfone. O perfil Personalizado usa exatamente estas opções.</p>
      <div class="setRow"><div><b>Cancelamento de eco</b><small>Tira o eco da caixinha do seu microfone.</small></div><button class="setToggle ${d.echo !== false ? 'on' : ''}" id="setDspEcho" type="button"></button></div>
      <div class="setRow"><div><b>Supressão de ruído</b><small>Diminui ventilador, teclado e chiado.</small></div><button class="setToggle ${d.noise !== false ? 'on' : ''}" id="setDspNoise" type="button"></button></div>
      <div class="setRow"><div><b>Ganho automático</b><small>Mantém sua voz num volume constante.</small></div><button class="setToggle ${d.gain !== false ? 'on' : ''}" id="setDspGain" type="button"></button></div>
      <div class="setRow"><div><b>Isolamento de voz</b><small>Foca na voz e ignora o resto do ambiente.</small></div><button class="setToggle ${d.isolation !== false ? 'on' : ''}" id="setDspIsolation" type="button"></button></div>
      <div class="setNote">${p === 'custom' ? 'Perfil atual: <b>Personalizado</b>. As mudanças valem na próxima entrada na voz.' : 'Pra usar estas opções, escolha <b>Personalizado</b> em Voz e vídeo → Perfil de entrada.'}</div>
      <hr class="setHr">
      <h3 class="setH">Como eu falo</h3>
      <div class="setRow">
        <div><b>Voz detectada</b><small>O microfone abre sozinho quando você fala.</small></div>
        <button class="setToggle ${ptt !== 'ptt' ? 'on' : ''}" id="setModeVad" type="button"></button>
      </div>
      <div class="setRow">
        <div><b>Apertar pra falar</b><small>Só transmite enquanto a tecla estiver pressionada.</small></div>
        <button class="setToggle ${ptt === 'ptt' ? 'on' : ''}" id="setModePtt" type="button"></button>
      </div>
      <div class="setField"><label for="setPttKey">Tecla do “apertar pra falar”</label>
        <select class="setSelect" id="setPttKey">
          <option value="Backquote" ${key === 'Backquote' ? 'selected' : ''}>\` (crase)</option>
          <option value="KeyV" ${key === 'KeyV' ? 'selected' : ''}>V</option>
          <option value="KeyT" ${key === 'KeyT' ? 'selected' : ''}>T</option>
          <option value="AltLeft" ${key === 'AltLeft' ? 'selected' : ''}>Alt esquerdo</option>
          <option value="ControlLeft" ${key === 'ControlLeft' ? 'selected' : ''}>Ctrl esquerdo</option>
        </select>
      </div>
      <div class="setRow">
        <div><b>VoiceGuard na transmissão</b><small>Remove a voz da call do áudio da tela compartilhada.</small></div>
        <button class="setToggle ${guard ? 'on' : ''}" id="setGuard2" type="button"></button>
      </div>
      <div class="setBtns" style="margin-top:18px"><button class="setBtn danger" id="setResetVoice">Restaurar padrões de voz</button></div>
    </div>`;
  }

  function wireAdvanced() {
    const d = Object.assign({}, stGet('tc_dsp', {}) || {});
    const bind = (id, key) => {
      const b = $id(id);
      if (!b) return;
      b.onclick = () => {
        const on = !b.classList.contains('on');
        b.classList.toggle('on', on);
        d[key] = on;
        stSet('tc_dsp', d);
        applyMicProfile();
      };
    };
    bind('setDspEcho', 'echo');
    bind('setDspNoise', 'noise');
    bind('setDspGain', 'gain');
    bind('setDspIsolation', 'isolation');
    const vad = $id('setModeVad');
    const ptt = $id('setModePtt');
    if (vad) vad.onclick = () => {
      try { V.mode = 'vad'; vSave(); } catch {}
      vad.classList.add('on');
      if (ptt) ptt.classList.remove('on');
    };
    if (ptt) ptt.onclick = () => {
      try { V.mode = 'ptt'; vSave(); } catch {}
      ptt.classList.add('on');
      if (vad) vad.classList.remove('on');
    };
    const key = $id('setPttKey');
    if (key) key.onchange = () => { try { V.pttKey = key.value; vSave(); } catch {} };
    const g = $id('setGuard2');
    if (g) g.onclick = () => {
      const on = !g.classList.contains('on');
      g.classList.toggle('on', on);
      stSet('tc_guard', on);
    };
    const reset = $id('setResetVoice');
    if (reset) reset.onclick = () => {
      if (!confirm('Restaurar as configurações de voz padrão?')) return;
      ['tc_micvol', 'tc_outvol', 'tc_inprofile', 'tc_autosens', 'tc_sens', 'tc_dsp', 'tc_micdev', 'tc_outdev'].forEach((k) => {
        try { localStorage.removeItem(k); } catch {}
      });
      try { V.micDev = ''; V.outDev = ''; V.outVol = 100; vSave(); vApplyVol(); } catch {}
      say('Configurações de voz restauradas.');
      setRender();
    };
  }

  function setNotificationsHTML() {
    const msg = stGet('tc_notif_msg', true) !== false;
    const fr = stGet('tc_notif_friend', true) !== false;
    const snd = stGet('tc_notif_sound', true) !== false;
    return `<div class="setInner">
      <h3 class="setH">Notificações</h3>
      <div class="setRow"><div><b>Mensagens</b><small>Avisa quando chega mensagem em canal ou DM.</small></div><button class="setToggle ${msg ? 'on' : ''}" id="setNotifMsg" type="button"></button></div>
      <div class="setRow"><div><b>Pedidos de amizade</b><small>Avisa quando alguém te adiciona.</small></div><button class="setToggle ${fr ? 'on' : ''}" id="setNotifFriend" type="button"></button></div>
      <div class="setRow"><div><b>Som das notificações</b><small>Usa o volume configurado na aba Sons.</small></div><button class="setToggle ${snd ? 'on' : ''}" id="setNotifSound" type="button"></button></div>
      <div class="setNote">As notificações aparecem dentro do app. Notificações do Windows chegam na versão desktop.</div>
    </div>`;
  }

  function wireNotifications() {
    const bind = (id, key) => {
      const b = $id(id);
      if (!b) return;
      b.onclick = () => {
        const on = !b.classList.contains('on');
        b.classList.toggle('on', on);
        stSet(key, on);
      };
    };
    bind('setNotifMsg', 'tc_notif_msg');
    bind('setNotifFriend', 'tc_notif_friend');
    bind('setNotifSound', 'tc_notif_sound');
  }

  function setShortcutsHTML() {
    return `<div class="setInner">
      <h3 class="setH">Atalhos</h3>
      <p class="setHelp">Funcionam com o app aberto.</p>
      <table class="setKeyTable">
        <tr><td>Mutar / desmutar</td><td><span class="setKbd">Ctrl</span> + <span class="setKbd">Shift</span> + <span class="setKbd">M</span></td></tr>
        <tr><td>Ensurdecer</td><td><span class="setKbd">Ctrl</span> + <span class="setKbd">Shift</span> + <span class="setKbd">D</span></td></tr>
        <tr><td>Compartilhar tela</td><td><span class="setKbd">Ctrl</span> + <span class="setKbd">Shift</span> + <span class="setKbd">S</span></td></tr>
        <tr><td>Abrir chat da sala</td><td><span class="setKbd">Ctrl</span> + <span class="setKbd">Shift</span> + <span class="setKbd">C</span></td></tr>
        <tr><td>Fechar menus</td><td><span class="setKbd">Esc</span></td></tr>
      </table>
      <div class="setNote">No app de PC os atalhos globais continuam funcionando mesmo com o jogo em foco.</div>
    </div>`;
  }

  function wireShortcuts() {}

  function setAccountHTML() {
    const m = meData();
    return `<div class="setInner">
      <h3 class="setH">Minha conta</h3>
      <div class="setAccount">
        <span id="setAccAv"></span>
        <div><b>${esc(m.name)}${m.tag ? '#' + esc(m.tag) : ''}</b><small>${m.id ? 'Conta The Crias' : 'Visitante'}</small></div>
      </div>
      <div class="setBtns">
        <button class="setBtn" id="setAccEdit">Editar perfil</button>
        <button class="setBtn" id="setAccSwitch">Mudar de conta</button>
        <button class="setBtn danger" id="setAccOut">Sair</button>
      </div>
      <div class="setNote">Seu perfil, servidores, amigos e mensagens ficam guardados na conta. O tema e as configurações de voz ficam neste PC.</div>
    </div>`;
  }

  function wireAccount() {
    const m = meData();
    const slot = $id('setAccAv');
    if (slot) {
      try { slot.appendChild(av(m.name, m.avatar, 58, m.frame)); } catch {}
    }
    const edit = $id('setAccEdit');
    if (edit) edit.onclick = () => { closeSettings(); openEditProfile(); };
    const sw = $id('setAccSwitch');
    if (sw) sw.onclick = () => {
      closeSettings();
      const cs = window.criasSocial;
      if (cs && typeof cs.signOut === 'function') cs.signOut();
      if (cs && typeof cs.openAuth === 'function') cs.openAuth('login');
      else say('Saia da conta e entre com outra.');
    };
    const out = $id('setAccOut');
    if (out) out.onclick = () => {
      closeSettings();
      const cs = window.criasSocial;
      if (cs && typeof cs.signOut === 'function') cs.signOut();
      if (cs && typeof cs.openAuth === 'function') cs.openAuth('login');
      else say('Você saiu da conta.');
    };
  }

  /* ------------------------------------------------------------------ */
  /* sons de notificação (só em eventos, nunca em teste)                */
  /* ------------------------------------------------------------------ */
  function playChime(kind) {
    if (kind === 'msg' && stGet('tc_snd_msg', true) === false) return;
    if (kind === 'join' && stGet('tc_snd_join', true) === false) return;
    const vol = Math.max(0, Math.min(100, Number(stGet('tc_snd_vol', 60)) || 0)) / 100;
    if (!vol) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime;
      o.type = 'sine';
      if (kind === 'msg') {
        o.frequency.setValueAtTime(880, t);
        o.frequency.exponentialRampToValueAtTime(1320, t + 0.08);
      } else {
        o.frequency.setValueAtTime(660, t);
        o.frequency.exponentialRampToValueAtTime(440, t + 0.12);
      }
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.1 * vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.3);
      setTimeout(() => { try { ctx.close(); } catch {} }, 420);
    } catch {}
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                               */
  /* ------------------------------------------------------------------ */
  function closeTop() {
    if ($id('setOverlay')) { closeSettings(); return true; }
    if ($id('epOverlay')) { closeEditProfile(); return true; }
    if ($id('meCard')) { closeMeCard(); return true; }
    const modal = document.querySelector('.uiModalBg:last-child');
    if (modal) { modal.remove(); return true; }
    return false;
  }

  function boot() {
    enhanceDock();
    window.addEventListener('crias:points', onPoints);
    const box = $id('meBox');
    if (box && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => enhanceDock());
      mo.observe(box, { childList: true, subtree: true });
    }
    document.addEventListener('click', (e) => {
      const card = $id('meCard');
      if (card && !e.target.closest('#meCard') && !e.target.closest('#meBox')) closeMeCard();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTop();
    });
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', () => {
        if ($id('setOverlay') && setTab === 'voice') setFillDevices();
      });
    }
    window.criasUI = {
      openSettings,
      openEditProfile,
      openStore: () => openLookPicker('store'),
      openBadges,
      toggleMeCard,
      closeMeCard,
      enhanceDock,
      onPoints,
      openPointsInfo,
      closeAll: closeTop
    };
    window.criasMicOpts = micOpts;
    window.criasSound = {
      msg: () => playChime('msg'),
      join: () => playChime('join')
    };
  }

  /* ------------------------------------------------------------------ */
  /* X circular em todo modal que ainda não tem um                    */
  /* ------------------------------------------------------------------ */
  function ensureModalX(bg) {
    if (!bg || !bg.classList || !bg.classList.contains('modalbg')) return;
    const card = bg.querySelector(':scope > .card.modal, :scope > .modal, :scope > .srvSettings, :scope > .uiModal, :scope > .gifModal');
    if (!card) return;
    if (card.querySelector('.epX,.uiX,.dcX,.lookX,.spX,.setX,.autoModalX,button[aria-label="Fechar" i],#gifClose,#evX,#evlX,#csX,[data-x]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'autoModalX';
    btn.setAttribute('aria-label', 'Fechar');
    btn.textContent = '✕';
    btn.onclick = () => {
      const closer = [...card.querySelectorAll('button')].find((b) => /^(cancelar|fechar|agora não|voltar)$/i.test((b.textContent || '').replace(/\s+/g, ' ').trim()));
      if (closer) closer.click();
      else bg.remove();
    };
    card.appendChild(btn);
  }
  function initAutoModalX() {
    document.querySelectorAll('.modalbg').forEach(ensureModalX);
    if (typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver((list) => {
      list.forEach((m) => m.addedNodes.forEach((n) => {
        if (!(n instanceof Element)) return;
        if (n.classList && n.classList.contains('modalbg')) ensureModalX(n);
        n.querySelectorAll && n.querySelectorAll('.modalbg').forEach(ensureModalX);
      }));
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAutoModalX);
  else initAutoModalX();
})();
