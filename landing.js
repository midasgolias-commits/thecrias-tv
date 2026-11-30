/* =====================================================================
   THE CRIAS — LANDING
   Entrada do site: contas, download e apresentação do app.
   Só aparece para quem ainda não entrou e não veio por um convite/sala.
   ===================================================================== */
(function () {
  'use strict';

  var DOWNLOAD_X64 = 'https://thecrias-api.thecrias.workers.dev/download/TheCriasTV-1.0.0-x64.exe';
  var DOWNLOAD_PORTABLE = 'https://thecrias-api.thecrias.workers.dev/download/TheCriasTV-1.0.0-portable.exe';
  var THEMES = ['glass', 'dark', 'light'];

  var root = null;
  var mobileNav = null;
  var observer = null;

  function soc() {
    try { return window.criasSocial || null; } catch (e) { return null; }
  }
  function storedToken() {
    try { return localStorage.getItem('tc_api_token') || ''; } catch (e) { return ''; }
  }
  function hasAccount() {
    var s = soc();
    if (s && s.S && s.S.token) return true;
    return !!storedToken();
  }
  function currentTheme() {
    try {
      var t = localStorage.getItem('tc_theme') || 'glass';
      return THEMES.indexOf(t) >= 0 ? t : 'glass';
    } catch (e) { return 'glass'; }
  }
  function param(name) {
    try { return new URLSearchParams(location.search).get(name) || ''; } catch (e) { return ''; }
  }
  function isInviteView() {
    if (/\/convite\//i.test(location.pathname)) return true;
    if (param('convite') || param('invite') || param('sala')) return true;
    return false;
  }
  function isOAuthReturn() {
    return /(^|[#&])(access_token|error_description|error)=/.test(location.hash || '');
  }
  function skipped() {
    try { return sessionStorage.getItem('tc_landing_skip') === '1'; } catch (e) { return false; }
  }
  function skipSession(on) {
    try {
      if (on) sessionStorage.setItem('tc_landing_skip', '1');
      else sessionStorage.removeItem('tc_landing_skip');
    } catch (e) {}
  }
  function reduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* ------------------------------------------------------------------ */
  /* marcação                                                           */
  /* ------------------------------------------------------------------ */
  function icon(name) {
    var paths = {
      chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-4-.9L3 21l1.7-4.3a8.2 8.2 0 0 1-1.2-4.2 8.4 8.4 0 0 1 8.5-8.4 8.4 8.4 0 0 1 9 7.4z"/><path d="M8 11h8M8 14h5"/>',
      mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3M8 21h8"/>',
      users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 3-5.6 6.5-5.6s6.5 2 6.5 5.6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 20c0-2.4-.7-4-2-5"/>',
      coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.4l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z"/>',
      palette: '<path d="M12 3a9 9 0 1 0 0 18h1.6a2 2 0 0 0 1.4-3.4 2 2 0 0 1 1.4-3.4H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="9.5" cy="7.2" r="1"/><circle cx="14" cy="7" r="1"/>',
      monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
      arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>',
      play: '<path d="M8 5.5v13l11-6.5z"/>',
      check: '<path d="M4 12.5l5 5L20 6.5"/>',
      spark: '<path d="M12 2l2.2 6.3L21 10.5l-6.8 2.2L12 19l-2.2-6.3L3 10.5l6.8-2.2z"/>',
      shield: '<path d="M12 3l7 3v5.5c0 4.4-2.9 7.9-7 9.5-4.1-1.6-7-5.1-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
      windows: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.spark) + '</svg>';
  }

  function feature(iconName, title, text, items) {
    return '<article class="clFeature clTilt clReveal">' +
      '<div class="clFeatureIcon">' + icon(iconName) + '</div>' +
      '<h3>' + title + '</h3>' +
      '<p>' + text + '</p>' +
      '<ul class="clFeatureList">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>' +
      '</article>';
  }

  function themeCard(id, label, hint) {
    return '<button type="button" class="clThemeCard ' + id + '" data-cl-theme="' + id + '" aria-label="Usar o tema ' + label + '">' +
      '<span class="clTCShell">' +
        '<span class="clTCBar"><i></i><i></i><i></i></span>' +
        '<span class="clTCBody">' +
          '<span class="clTCRow"><span class="clTCAv"></span><span class="clTCLines"><i></i><i></i></span></span>' +
          '<span class="clTCBlock"></span>' +
          '<span class="clTCMini"><span></span><span></span><span></span></span>' +
          '<span class="clTCRow"><span class="clTCAv" style="background:linear-gradient(135deg,#22d3ee,#0f9d58)"></span><span class="clTCLines"><i></i><i></i></span></span>' +
        '</span>' +
      '</span>' +
      '<span class="clTCLabel"><b>' + label + '</b><small>' + hint + '</small></span>' +
      '<span class="clTCUse">Usar este tema ' + icon('arrow') + '</span>' +
      '</button>';
  }

  function html() {
    return '' +
    '<div class="clNoise" aria-hidden="true"></div>' +
    '<div class="clAurora a" aria-hidden="true"></div>' +
    '<div class="clAurora b" aria-hidden="true"></div>' +
    '<div class="clAurora c" aria-hidden="true"></div>' +

    '<header class="clHeader">' +
      '<div class="clHeaderIn">' +
        '<a class="clBrand" href="#clTop" data-cl-top aria-label="The Crias, ir para o início">' +
          '<span class="clMark"><svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="clGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9c2ff"/><stop offset=".55" stop-color="#7c5cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" fill="url(#clGrad)"/></svg></span>' +
          '<b>THE CRIAS</b>' +
        '</a>' +
        '<nav class="clNav" aria-label="Navegação da apresentação">' +
          '<a href="#clFeatures">Recursos</a>' +
          '<a href="#clPersonalize">Personalização</a>' +
          '<a href="#clDownload">Download</a>' +
          '<a href="baixar.html">Instaladores</a>' +
        '</nav>' +
        '<div class="clHeadActions">' +
          '<div class="clTheme" role="group" aria-label="Tema do site">' +
            '<button type="button" data-cl-theme="glass">Vidro</button>' +
            '<button type="button" data-cl-theme="dark">Escuro</button>' +
            '<button type="button" data-cl-theme="light">Claro</button>' +
          '</div>' +
          '<button type="button" class="clBtn clGhost" data-cl-auth="login">Entrar</button>' +
          '<button type="button" class="clBtn clPrimary" data-cl-auth="register">Criar conta</button>' +
          '<button type="button" class="clMenuBtn" id="clMenuBtn" aria-label="Abrir menu" aria-expanded="false" aria-controls="clMobileNav"><span></span></button>' +
        '</div>' +
      '</div>' +
      '<div class="clMobileNav" id="clMobileNav">' +
        '<a href="#clFeatures">Recursos</a>' +
        '<a href="#clPersonalize">Personalização</a>' +
        '<a href="#clDownload">Download</a>' +
        '<a href="baixar.html">Instaladores</a>' +
        '<button type="button" data-cl-skip>Abrir o app no navegador</button>' +
        '<div class="clMobileTheme" role="group" aria-label="Tema do site">' +
          '<button type="button" data-cl-theme="glass">Vidro</button>' +
          '<button type="button" data-cl-theme="dark">Escuro</button>' +
          '<button type="button" data-cl-theme="light">Claro</button>' +
        '</div>' +
        '<div class="clMobileActions">' +
          '<button type="button" class="clBtn clGhost" data-cl-auth="login">Entrar</button>' +
          '<button type="button" class="clBtn clPrimary" data-cl-auth="register">Criar conta</button>' +
        '</div>' +
      '</div>' +
    '</header>' +

    '<main class="clMain" id="clTop">' +
      '<section class="clHero" aria-labelledby="clHeroTitle">' +
        '<div class="clHeroCopy">' +
          '<span class="clBadge clReveal"><i></i>Feito para a sua comunidade</span>' +
          '<h1 id="clHeroTitle" class="clReveal" style="--d:60ms"><span class="clLine">O ponto de encontro</span><em>da sua turma.</em></h1>' +
          '<p class="clHeroSub clReveal" style="--d:120ms">Chat, voz, tela e recompensas no mesmo lugar. Crie o seu servidor, chame os amigos e faça <b>a conversa acontecer</b> — no navegador ou no PC.</p>' +
          '<div class="clCtas clReveal" style="--d:180ms">' +
            '<button type="button" class="clBtn clPrimary clBig" data-cl-auth="register">Criar minha conta ' + icon('arrow') + '</button>' +
            '<a class="clBtn clGhost clBig" href="' + DOWNLOAD_X64 + '" download>Baixar para PC ' + icon('download') + '</a>' +
          '</div>' +
          '<p class="clHeroNote clReveal" style="--d:240ms"><b>Grátis</b> no navegador e no Windows. Já tem conta? <button type="button" class="clTextBtn" data-cl-auth="login">Entrar</button>.</p>' +
          '<div class="clProof clReveal" style="--d:300ms">' +
            '<div class="clAvatars" aria-hidden="true"><span>L</span><span>K</span><span>M</span><span>G</span><span>+</span></div>' +
            '<p><b>Um lugar para todo mundo</b>Conversas, calls e comunidades do seu jeito.</p>' +
          '</div>' +
        '</div>' +

        '<div class="clStageWrap">' +
          '<div class="clStage clReveal" data-cl-stage style="--d:180ms" aria-label="Prévia do app The Crias">' +
            '<div class="clHalo" aria-hidden="true"></div>' +
            '<div class="clPulse" aria-hidden="true"><i></i><i></i><i></i></div>' +
            '<div class="clWindowShell">' +
              '<div class="clWindow">' +
                '<div class="clWinTop"><span class="dots"><i></i><i></i><i></i></span><span class="clWinTitle">The Crias — Sala Teste</span><span class="clWinTag">AO VIVO</span></div>' +
                '<div class="clWinBody">' +
                  '<div class="clRail">' +
                    '<span class="clSrv on">C</span>' +
                    '<span class="clSrv sm">LA</span>' +
                    '<span class="clSrv sm">GM</span>' +
                    '<span class="clSrv sm">+4</span>' +
                    '<span class="clSrvAdd">+</span>' +
                    '<span class="clRailMe">C</span>' +
                  '</div>' +
                  '<div class="clSide">' +
                    '<div class="clSideHead">Sala Teste <span>⌄</span></div>' +
                    '<div class="clSideScroll">' +
                      '<div class="clCat">Textos</div>' +
                      '<div class="clChan on"># geral</div>' +
                      '<div class="clChan"># memes</div>' +
                      '<div class="clChan"># clips</div>' +
                      '<div class="clCat">Voz</div>' +
                      '<div class="clChan">Sala principal <span class="clLiveDot"></span></div>' +
                      '<div class="clVoiceBox">' +
                        '<div class="clVBars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
                        '<b>Voz conectada</b><small>3 pessoas na sala</small>' +
                        '<div class="clVoiceAvs"><span>C</span><span>L</span><span>+2</span></div>' +
                      '</div>' +
                    '</div>' +
                    '<div class="clSideMe"><span class="clMiniAv">C</span><span><b>Você</b><small>Disponível</small></span></div>' +
                  '</div>' +
                  '<div class="clChat">' +
                    '<div class="clChatHead"><span># geral</span><span class="clChatTools">Buscar · Fixados · Membros</span></div>' +
                    '<div class="clMsgs">' +
                      '<div class="clMsg"><span class="clMAv a">L</span><div><b>Lia <small>19:42</small></b><p>Alguém pra ranked hoje?</p></div></div>' +
                      '<div class="clMsg"><span class="clMAv b">K</span><div><b>Kauã <small>19:43</small></b><p>Bora! Já chamei todo mundo na call.</p></div></div>' +
                      '<div class="clMsg"><span class="clMAv c">M</span><div><b>Mari <small>19:43</small></b><p class="clReaction">Entrei 🎧 <span>+3</span></p></div></div>' +
                      '<div class="clNowPlaying"><span class="clWaveMini" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><div><b>Compartilhando tela</b><small>Valorant · 1080p</small></div><span class="clLivePill">AO VIVO</span></div>' +
                    '</div>' +
                    '<div class="clComposer"><span>+</span><span class="clInput">Conversar em #geral</span><span>☺</span></div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="clFloat clF1" aria-hidden="true">' +
              '<div class="clFloatTop"><span class="clMAv b">K</span><div><b>Pedido de amizade</b><small>Kauã#2041</small></div></div>' +
              '<div class="clFloatBtns"><span>Aceitar</span><span>Depois</span></div>' +
            '</div>' +
            '<div class="clFloat clF2" aria-hidden="true"><span class="clPulseDot"></span><div><b>Lia entrou na voz</b><small>Sala principal</small></div><span class="clEq"><i></i><i></i><i></i><i></i></span></div>' +
            '<div class="clFloat clF3" aria-hidden="true"><span class="clCoin">✦</span><div><b>+25 Cria-Points</b><small>por estar por aqui</small></div></div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<div class="clStrip clReveal">' +
        '<div class="clStripIn">' +
          '<div class="clStripItem"><span class="clStripIcon">' + icon('chat') + '</span><span><b>Chat em tempo real</b><small>Canais, DMs, enquetes</small></span></div>' +
          '<div class="clStripItem"><span class="clStripIcon">' + icon('mic') + '</span><span><b>Voz e tela</b><small>Calls leves e nítidas</small></span></div>' +
          '<div class="clStripItem"><span class="clStripIcon">' + icon('users') + '</span><span><b>Comunidades</b><small>Servidores e cargos</small></span></div>' +
          '<div class="clStripItem"><span class="clStripIcon">' + icon('coin') + '</span><span><b>Cria-Points</b><small>Temas e recompensas</small></span></div>' +
        '</div>' +
      '</div>' +

      '<section class="clSection" id="clFeatures" aria-labelledby="clFeaturesTitle">' +
        '<div class="clSectionHead clReveal">' +
          '<span class="clEyebrow">Tudo no mesmo lugar</span>' +
          '<h2 id="clFeaturesTitle">Feito para conversar.<br><em>Feito para ficar.</em></h2>' +
          '<p class="clSectionSub">Do primeiro “oi” até a call que vira madrugada. O The Crias tem as ferramentas que a sua comunidade já usa — sem complicação e sem cobrar por isso.</p>' +
        '</div>' +
        '<div class="clGrid">' +
          feature('chat', 'Conversas que fluem', 'Canais de texto, mensagens diretas, anexos, enquetes e busca. Tudo rápido, com o visual que você já conhece.', ['Canais e categorias', 'DMs com histórico', 'Busca e mensagens fixadas']) +
          feature('mic', 'Voz e tela sem atrito', 'Entre na call com um clique, ligue a câmera, compartilhe a tela e ajuste o microfone sem sair da conversa.', ['Áudio de baixa latência', 'Compartilhamento de tela', 'Status de voz e sons']) +
          feature('users', 'Comunidades do seu jeito', 'Crie servidores, organize cargos e convide a galera com links seguros. Cada espaço tem a sua própria personalidade.', ['Servidores e convites', 'Cargos e permissões', 'Eventos e membros']) +
          feature('coin', 'Cria-Points de verdade', 'Fique online, converse e jogue: cada minuto vira ponto. Use para desbloquear temas, molduras e itens do seu perfil.', ['Ganhe por tempo online', 'Loja de visuais', 'Itens exclusivos']) +
          feature('palette', 'Um perfil com a sua cara', 'Escolha entre Vidro, Escuro e Claro, combine molduras, banners, cores e efeitos. Seu perfil não precisa ser igual ao de ninguém.', ['Temas do app', 'Molduras e banners', 'Efeitos e placas']) +
          feature('monitor', 'No navegador ou no PC', 'Comece sem instalar nada. Quando quiser mais, baixe o app para Windows e continue exatamente de onde parou.', ['Acesso imediato', 'App para Windows', 'Mesma conta em todo lugar']) +
        '</div>' +
      '</section>' +

      '<section class="clSection clPersonal" id="clPersonalize" aria-labelledby="clPersonalizeTitle">' +
        '<div class="clSectionHead clReveal">' +
          '<span class="clEyebrow">Seu espaço, do seu jeito</span>' +
          '<h2 id="clPersonalizeTitle">Três temas.<br><em>Infinitas combinações.</em></h2>' +
          '<p class="clSectionSub">Troque a aparência do app em um clique e veja a diferença na hora. O tema escolhido fica salvo neste computador.</p>' +
          '<ul class="clPersonalList">' +
            '<li><i>✓</i><span><b>Vidro</b>Transparência, brilho e um toque de aurora.</span></li>' +
            '<li><i>✓</i><span><b>Escuro</b>Confortável para maratonar de noite.</span></li>' +
            '<li><i>✓</i><span><b>Claro</b>Limpo, leve e fácil de ler de dia.</span></li>' +
          '</ul>' +
          '<div class="clCtas"><button type="button" class="clBtn clPrimary" data-cl-auth="register">Criar conta e personalizar ' + icon('arrow') + '</button></div>' +
        '</div>' +
        '<div class="clDeckWrap clReveal" style="--d:120ms">' +
          '<div class="clDeckGlow" aria-hidden="true"></div>' +
          '<div class="clDeck" aria-label="Prévia dos temas">' +
            themeCard('glass', 'Vidro', 'translúcido') +
            themeCard('dark', 'Escuro', 'clássico') +
            themeCard('light', 'Claro', 'limpo') +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="clSection clDownload" id="clDownload" aria-labelledby="clDlTitle">' +
        '<div class="clDlPanel clReveal">' +
          '<div class="clDlInner">' +
            '<div>' +
              '<span class="clEyebrow">Disponível para Windows</span>' +
              '<h2 id="clDlTitle">Leve a conversa<br><em>com você.</em></h2>' +
              '<p class="clDlSub">Baixe o app do The Crias e abra direto no PC. Instalador ou versão portátil: você escolhe. A conta, os amigos e as mensagens são as mesmas do navegador.</p>' +
              '<div class="clDlActions">' +
                '<a class="clBtn clPrimary clBig" href="' + DOWNLOAD_X64 + '" download>Baixar instalador x64 ' + icon('download') + '</a>' +
                '<a class="clBtn clGhost clBig" href="' + DOWNLOAD_PORTABLE + '" download>Versão portátil</a>' +
              '</div>' +
              '<div class="clDlMeta"><span>Windows 10/11</span><span>64 bits</span><span>Grátis</span></div>' +
              '<p class="clDlNote">O instalador ainda não tem assinatura digital paga. Se o Windows mostrar um aviso, clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>. O app é o mesmo que você usa aqui.</p>' +
            '</div>' +
            '<div class="clDlCard">' +
              '<div class="clDlOs"><span class="clDlOsIcon">' + icon('windows') + '</span><span><b>The Crias para Windows</b><small>Versão 1.0.0 · x64</small></span></div>' +
              '<div class="clDlInfo">' +
                '<div><span>Instalador</span><b>122 MB</b></div>' +
                '<div><span>Portátil</span><b>111 MB</b></div>' +
                '<div><span>Conta</span><b>A mesma do site</b></div>' +
                '<div><span>Atualizações</span><b>Automáticas</b></div>' +
              '</div>' +
              '<a class="clBtn clPrimary" href="' + DOWNLOAD_X64 + '" download>Baixar agora ' + icon('download') + '</a>' +
              '<a class="clMiniLink" href="baixar.html">Ver instruções e outras versões</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="clFinal">' +
        '<h2 class="clReveal">A sua turma já tem um lugar.<br><em>Só falta você.</em></h2>' +
        '<p class="clReveal" style="--d:80ms">Crie sua conta em menos de um minuto. É grátis, não pede cartão e funciona no navegador e no PC.</p>' +
        '<div class="clCtas clReveal" style="--d:140ms">' +
          '<button type="button" class="clBtn clPrimary clBig" data-cl-auth="register">Criar minha conta ' + icon('arrow') + '</button>' +
          '<button type="button" class="clBtn clGhost clBig" data-cl-skip>Abrir no navegador</button>' +
        '</div>' +
      '</section>' +
    '</main>' +

    '<footer class="clFooter">' +
      '<div class="clFooterIn">' +
        '<div class="clFooterBrand">' +
          '<a class="clBrand" href="#clTop"><span class="clMark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" fill="currentColor"/></svg></span><b>THE CRIAS</b></a>' +
          '<p>Um lugar para conversar, jogar e criar junto. Feito para a comunidade, de comunidade para comunidade.</p>' +
        '</div>' +
        '<div class="clFooterNav">' +
          '<div class="clFooterCol"><b>Descobrir</b><a href="#clFeatures">Recursos</a><a href="#clPersonalize">Personalização</a><a href="#clDownload">Download</a></div>' +
          '<div class="clFooterCol"><b>Conta</b><button type="button" class="clTextBtn" data-cl-auth="register">Criar conta</button><button type="button" class="clTextBtn" data-cl-auth="login">Entrar</button><button type="button" class="clTextBtn" data-cl-skip>Abrir o app</button></div>' +
          '<div class="clFooterCol"><b>Projeto</b><a href="baixar.html">Instaladores</a><a href="#clDownload">Baixar para PC</a><a href="#clTop">Voltar ao topo</a></div>' +
        '</div>' +
      '</div>' +
      '<div class="clFooterBottom"><span>© <b id="clYear">2026</b> The Crias. Feito com carinho para a comunidade.</span><span>Windows 10/11 · Navegador · Uma conta para tudo</span></div>' +
    '</footer>';
  }

  /* ------------------------------------------------------------------ */
  /* abrir / fechar                                                     */
  /* ------------------------------------------------------------------ */
  function unlockApp() {
    try {
      var app = document.getElementById('app');
      if (app) {
        app.inert = false;
        app.removeAttribute('aria-hidden');
      }
      var sw = document.getElementById('appearanceSwitch');
      if (sw) sw.inert = false;
    } catch (e) {}
    try { document.documentElement.classList.remove('cl-landing-open'); } catch (e) {}
  }

  function lockApp() {
    try {
      var app = document.getElementById('app');
      if (app) {
        app.inert = true;
        app.setAttribute('aria-hidden', 'true');
      }
      var sw = document.getElementById('appearanceSwitch');
      if (sw) sw.inert = true;
    } catch (e) {}
    try { document.documentElement.classList.add('cl-landing-open'); } catch (e) {}
  }

  function markTheme() {
    if (!root) return;
    var t = currentTheme();
    root.querySelectorAll('[data-cl-theme]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-cl-theme') === t);
    });
  }

  function applyTheme(id) {
    if (THEMES.indexOf(id) < 0) return;
    var s = soc();
    if (s && typeof s.applyTheme === 'function') {
      try { s.applyTheme(id); } catch (e) {}
    } else {
      try { document.documentElement.dataset.theme = id; } catch (e) {}
      try { localStorage.setItem('tc_theme', id); } catch (e) {}
    }
    markTheme();
  }

  function closeMobile() {
    if (!mobileNav) return;
    mobileNav.classList.remove('open');
    var btn = document.getElementById('clMenuBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function openAuth(mode) {
    closeMobile();
    var s = soc();
    if (s && typeof s.openAuth === 'function') {
      try { s.openAuth(mode === 'register' ? 'register' : 'login'); return; } catch (e) {}
    }
    location.href = 'baixar.html';
  }

  function hideLanding(reason) {
    if (!root) return;
    closeMobile();
    root.classList.add('clClosed');
    unlockApp();
    skipSession(true);
    try { root.dispatchEvent(new CustomEvent('crias:landing-hidden', { detail: { reason: reason || '' } })); } catch (e) {}
  }

  function clearNickPrompt() {
    try { var np = document.getElementById('nickPrompt'); if (np) np.remove(); } catch (e) {}
  }

  function showLanding(force) {
    if (!root) buildLanding();
    if (!root) return;
    if (!force && (hasAccount() || isInviteView() || isOAuthReturn())) return;
    if (force) skipSession(false);
    clearNickPrompt();
    root.classList.remove('clClosed');
    root.scrollTop = 0;
    markTheme();
    lockApp();
    try { setTimeout(function () { root.querySelector('.clHeroCopy h1')?.focus?.({ preventScroll: true }); }, 60); } catch (e) {}
    if (observer) {
      root.querySelectorAll('.clReveal').forEach(function (el) { observer.observe(el); });
    }
  }

  function buildLanding() {
    if (root) return;
    root = document.createElement('div');
    root.id = 'criasLanding';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'The Crias — apresentação');
    root.innerHTML = html();
    document.body.appendChild(root);
    clearNickPrompt();
    mobileNav = document.getElementById('clMobileNav');

    var year = document.getElementById('clYear');
    if (year) year.textContent = String(new Date().getFullYear());
    markTheme();
    lockApp();

    /* botões de conta */
    root.querySelectorAll('[data-cl-auth]').forEach(function (b) {
      b.addEventListener('click', function () { openAuth(b.getAttribute('data-cl-auth')); });
    });
    /* abrir o app */
    root.querySelectorAll('[data-cl-skip]').forEach(function (b) {
      b.addEventListener('click', function () { hideLanding('skip'); });
    });
    /* temas */
    root.querySelectorAll('[data-cl-theme]').forEach(function (b) {
      b.addEventListener('click', function () { applyTheme(b.getAttribute('data-cl-theme')); });
    });

    /* menu mobile */
    var menuBtn = document.getElementById('clMenuBtn');
    if (menuBtn) {
      menuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = !mobileNav.classList.contains('open');
        mobileNav.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    if (mobileNav) {
      mobileNav.querySelectorAll('a, [data-cl-auth], [data-cl-skip], [data-cl-theme]').forEach(function (el) {
        el.addEventListener('click', function () { if (el.tagName === 'A') closeMobile(); });
      });
    }
    document.addEventListener('click', function (e) {
      if (!mobileNav || !mobileNav.classList.contains('open')) return;
      if (e.target.closest('#clMobileNav') || e.target.closest('#clMenuBtn')) return;
      closeMobile();
    });

    /* topo e scroll */
    root.querySelectorAll('[data-cl-top]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        root.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
      });
    });
    var onScroll = function () {
      root.classList.toggle('clScrolled', root.scrollTop > 12);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* revelar ao rolar */
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            observer.unobserve(en.target);
          }
        });
      }, { root: root, threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
      root.querySelectorAll('.clReveal').forEach(function (el) { observer.observe(el); });
    } else {
      root.querySelectorAll('.clReveal').forEach(function (el) { el.classList.add('in'); });
    }

    /* parallax da cena */
    var stage = root.querySelector('[data-cl-stage]');
    var hero = root.querySelector('.clHero');
    if (stage && hero && !reduced()) {
      var raf = 0;
      var mx = 0, my = 0;
      var paint = function () {
        raf = 0;
        stage.style.setProperty('--mx', mx.toFixed(3));
        stage.style.setProperty('--my', my.toFixed(3));
      };
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
        if (!raf) raf = requestAnimationFrame(paint);
      });
      hero.addEventListener('pointerleave', function () {
        mx = 0; my = 0;
        if (!raf) raf = requestAnimationFrame(paint);
      });
    }

    /* inclinação dos cards */
    if (!reduced()) {
      root.querySelectorAll('.clTilt').forEach(function (card) {
        card.addEventListener('pointermove', function (e) {
          var r = card.getBoundingClientRect();
          card.style.setProperty('--tx', (((e.clientX - r.left) / r.width - .5) * 5).toFixed(2));
          card.style.setProperty('--ty', (((e.clientY - r.top) / r.height - .5) * 5).toFixed(2));
        });
        card.addEventListener('pointerleave', function () {
          card.style.setProperty('--tx', '0');
          card.style.setProperty('--ty', '0');
        });
      });
    }

    /* autenticação e saída */
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMobile();
    });
  }

  function focusHero() {
    try {
      if (!matchMedia('(pointer: fine)').matches) return;
      var h1 = root && root.querySelector('#clHeroTitle');
      if (h1) {
        h1.setAttribute('tabindex', '-1');
        setTimeout(function () { try { h1.focus({ preventScroll: true }); } catch (e) {} }, 260);
      }
    } catch (e) {}
  }

  function boot() {
    if (location.pathname.indexOf('baixar.html') >= 0) return;
    if (param('app') === '1') skipSession(true);

    /* estes eventos valem mesmo quando a landing ainda não foi montada:
       quem entra pelo app precisa poder voltar pra ela ao sair da conta. */
    window.addEventListener('crias:auth', function () { hideLanding('auth'); });
    window.addEventListener('crias:logout', function () { showLanding(true); });
    window.__criasShowLanding = function () { showLanding(true); };
    window.__criasHideLanding = hideLanding;

    if (hasAccount() || isInviteView() || isOAuthReturn() || skipped()) return;

    buildLanding();
    focusHero();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
