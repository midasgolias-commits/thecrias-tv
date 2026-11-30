/* =====================================================================
   THE CRIAS TV — MOLDURAS DE PERFIL (arte própria)
   ---------------------------------------------------------------------
   Não é borda colorida: cada moldura é uma composição em SVG com
   camadas e movimento, desenhada em volta do avatar.

   Uso:  CriasFrames.svg("sakura")  -> string SVG
   ===================================================================== */
(function () {
  'use strict';

  const ART = {
    /* primavera anime: arco de torii + pétalas girando */
    sakura: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <g class="tf-spin-slow" style="transform-origin:50px 50px">
        <circle cx="50" cy="50" r="42" fill="none" stroke="#ff9ec7" stroke-width="2" stroke-dasharray="2 8" opacity=".85"/>
        <path d="M50 3c3.4 4 3.4 7.4 0 11-3.4-3.6-3.4-7 0-11z" fill="#ffd1e6"/>
        <path d="M89 70c5-1 7 1.6 6.6 6.2-5 .6-7.6-1.6-6.6-6.2z" fill="#ff9ec7"/>
        <path d="M13 66c-4.6-2-7-1-8 3.4 4.4 2.4 7.6 1.2 8-3.4z" fill="#ffd1e6"/>
      </g>
      <g class="tf-sway" style="transform-origin:50px 12px">
        <path d="M24 14h52" stroke="#ff7fb0" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M20 9h60" stroke="#ffd1e6" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
        <path d="M31 15v9M69 15v9" stroke="#ff7fb0" stroke-width="2.8" stroke-linecap="round"/>
      </g>
      <path d="M50 92c-2.4-2.6-2.4-5 0-7.4 2.4 2.4 2.4 4.8 0 7.4z" fill="#ff9ec7" opacity=".8"/>
    </svg>`,

    /* oni: chifres + argola vermelha + brasas */
    oni: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ff3b30" stroke-width="2.6" opacity=".9"/>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#7a0b12" stroke-width="1.4" opacity=".8"/>
      <path d="M25 22c-2-8 1-13 7-16-1 6 1 10 4 13z" fill="#ffb03a"/>
      <path d="M75 22c2-8-1-13-7-16 1 6-1 10-4 13z" fill="#ffb03a"/>
      <g class="tf-pulse" fill="#ff3b30">
        <path d="M36 58c3-4 8-4 11 0-3 3-8 3-11 0z"/>
        <path d="M53 58c3-4 8-4 11 0-3 3-8 3-11 0z"/>
      </g>
      <g class="tf-ember" fill="#ffb03a">
        <circle cx="14" cy="72" r="1.6"/><circle cx="86" cy="62" r="1.4"/><circle cx="78" cy="86" r="1.2"/>
      </g>
    </svg>`,

    /* cyber: hexágono neon + cantos de HUD */
    cyber: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 5 88 27v46L50 95 12 73V27Z" fill="none" stroke="#00e5ff" stroke-width="2" opacity=".75"/>
      <path class="tf-dash" d="M50 12 81 30v40L50 88 19 70V30Z" fill="none" stroke="#ff2fd0" stroke-width="2" stroke-dasharray="10 8"/>
      <g stroke="#00e5ff" stroke-width="2.6" stroke-linecap="round" opacity=".95">
        <path d="M12 34v-8h8M88 34v-8h-8M12 66v8h8M88 66v8h-8"/>
      </g>
      <circle class="tf-pulse" cx="50" cy="50" r="2.4" fill="#00e5ff"/>
    </svg>`,

    /* CRT/pixel: moldura quadrada com scanline e RGB split */
    crt: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="9" y="9" width="82" height="82" rx="10" fill="none" stroke="#ff2fd0" stroke-width="2.4" stroke-dasharray="6 6" class="tf-march"/>
      <rect x="15" y="15" width="70" height="70" rx="7" fill="none" stroke="#00e5ff" stroke-width="1.4" opacity=".7"/>
      <g class="tf-scan" stroke="#ffffff" stroke-width="1.2" opacity=".35">
        <path d="M14 32h72M14 48h72M14 64h72"/>
      </g>
      <g fill="#ffe23c">
        <rect x="9" y="9" width="4" height="4"/><rect x="87" y="87" width="4" height="4"/>
      </g>
    </svg>`,

    /* matrix: argola de glifos + chuva */
    matrix: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#00ff6a" stroke-width="1.6" opacity=".55"/>
      <g class="tf-spin-slow" style="transform-origin:50px 50px" fill="#00ff6a">
        <rect x="49" y="6" width="2" height="5"/><rect x="70" y="11" width="2" height="5" transform="rotate(22 71 13)"/>
        <rect x="87" y="30" width="2" height="5"/><rect x="91" y="48" width="2" height="5" transform="rotate(90 92 50)"/>
        <rect x="84" y="72" width="2" height="5"/><rect x="66" y="86" width="2" height="5" transform="rotate(45 67 88)"/>
        <rect x="32" y="88" width="2" height="5"/><rect x="11" y="74" width="2" height="5" transform="rotate(22 12 76)"/>
        <rect x="6" y="44" width="2" height="5"/><rect x="16" y="18" width="2" height="5" transform="rotate(60 17 20)"/>
      </g>
      <g class="tf-fall" fill="#7dffb0" opacity=".8">
        <rect x="22" y="8" width="2" height="7"/><rect x="78" y="20" width="2" height="7"/><rect x="60" y="84" width="2" height="7"/>
      </g>
    </svg>`,

    /* terminal: cantos [ ] + cursor piscando */
    terminal: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <g stroke="#ffb000" stroke-width="3" stroke-linecap="round" fill="none">
        <path d="M20 10H10v14M80 10h10v14M10 76v14h14M90 76v14H76"/>
      </g>
      <path d="M10 44h6M10 52h10M10 60h5" stroke="#ffd166" stroke-width="2" stroke-linecap="round" opacity=".65"/>
      <rect class="tf-blink" x="76" y="76" width="9" height="3" fill="#ffb000"/>
      <circle cx="50" cy="50" r="40" fill="none" stroke="#3a2f12" stroke-width="1.2" opacity=".8"/>
    </svg>`,

    /* vapor: sol retrô + grade */
    vapor: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <g class="tf-rise">
        <path d="M28 30a22 22 0 0 1 44 0z" fill="#ff4fd8" opacity=".9"/>
        <g stroke="#12002b" stroke-width="2.2" opacity=".85">
          <path d="M31 24h38M33 29h34"/>
        </g>
      </g>
      <circle cx="50" cy="50" r="41" fill="none" stroke="#00d9ff" stroke-width="2" opacity=".8"/>
      <g stroke="#00d9ff" stroke-width="1.2" opacity=".55">
        <path d="M13 62h74M9 70h82M15 78h70M21 86h58"/>
      </g>
      <g class="tf-twinkle" fill="#ffe45e">
        <circle cx="18" cy="24" r="1.6"/><circle cx="84" cy="36" r="1.4"/><circle cx="70" cy="14" r="1.2"/>
      </g>
    </svg>`,

    /* glitch: anéis RGB deslocados */
    glitch: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <g class="tf-glitch-a">
        <circle cx="50" cy="50" r="41" fill="none" stroke="#00e5ff" stroke-width="2.4" stroke-dasharray="18 6"/>
      </g>
      <g class="tf-glitch-b">
        <circle cx="50" cy="50" r="41" fill="none" stroke="#ff2fd0" stroke-width="2.4" stroke-dasharray="10 14"/>
      </g>
      <circle cx="50" cy="50" r="41" fill="none" stroke="#fff" stroke-width="1" opacity=".35"/>
      <g fill="#fff" opacity=".8">
        <rect x="44" y="6" width="12" height="2"/><rect x="44" y="92" width="12" height="2"/>
      </g>
    </svg>`,

    /* =================================================================
       COLEÇÃO NOIR — inspirada na Loja de decorações do Discord
       ================================================================= */

    /* orelhas de gato noir */
    noirCat: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#8b6bff" stroke-width="2.2"/>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#c9b8ff" stroke-width=".9" opacity=".55"/>
      <g class="tf-sway" style="transform-origin:50px 18px">
        <path d="M27 22 22 6l14 9z" fill="#241b3a" stroke="#c9b8ff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M73 22 78 6 64 15z" fill="#241b3a" stroke="#c9b8ff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M28 19 26 11l6 4z" fill="#ff9ec7"/>
        <path d="M72 19 74 11l-6 4z" fill="#ff9ec7"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="17" cy="38" r="1.3"/><circle cx="84" cy="56" r="1.1"/><circle cx="70" cy="87" r="1"/>
      </g>
      <g stroke="#c9b8ff" stroke-width="1.3" stroke-linecap="round" opacity=".8">
        <path d="M12 56l8 2M12 62l8-1M88 44l-8 2M88 50l-8-1"/>
      </g>
    </svg>`,

    /* valsa das borboletas noir */
    noirButterfly: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="none" stroke="#c9b8ff" stroke-width="1.6" stroke-dasharray="3 7" opacity=".8"/>
      <g class="tf-spin-slow" style="transform-origin:50px 50px">
        <g transform="translate(19 28) rotate(-18)">
          <path d="M0 0C-6-8-12-3-9 4-4 9 0 4 0 0z" fill="#c9b8ff"/>
          <path d="M0 0C6-8 12-3 9 4 4 9 0 4 0 0z" fill="#8b6bff"/>
          <path d="M0 0v8" stroke="#efeff1" stroke-width="1.1"/>
        </g>
        <g transform="translate(80 46) rotate(24) scale(.8)">
          <path d="M0 0C-6-8-12-3-9 4-4 9 0 4 0 0z" fill="#ff9ec7"/>
          <path d="M0 0C6-8 12-3 9 4 4 9 0 4 0 0z" fill="#c9b8ff"/>
          <path d="M0 0v8" stroke="#efeff1" stroke-width="1.1"/>
        </g>
        <g transform="translate(54 86) rotate(-8) scale(.65)">
          <path d="M0 0C-6-8-12-3-9 4-4 9 0 4 0 0z" fill="#7cd4ff"/>
          <path d="M0 0C6-8 12-3 9 4 4 9 0 4 0 0z" fill="#8b6bff"/>
          <path d="M0 0v8" stroke="#efeff1" stroke-width="1.1"/>
        </g>
      </g>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="16" cy="62" r="1.2"/><circle cx="86" cy="24" r="1"/><circle cx="38" cy="12" r="1.1"/>
      </g>
    </svg>`,

    /* maid coelhinho */
    maidBunny: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ffd1e6" stroke-width="2"/>
      <g class="tf-sway" style="transform-origin:50px 24px">
        <ellipse cx="36" cy="17" rx="7" ry="17" fill="#f7eef4" stroke="#ff9ec7" stroke-width="1.8" transform="rotate(-12 36 17)"/>
        <ellipse cx="64" cy="17" rx="7" ry="17" fill="#f7eef4" stroke="#ff9ec7" stroke-width="1.8" transform="rotate(12 64 17)"/>
        <ellipse cx="36" cy="19" rx="3" ry="11" fill="#ffc2dd" transform="rotate(-12 36 19)"/>
        <ellipse cx="64" cy="19" rx="3" ry="11" fill="#ffc2dd" transform="rotate(12 64 19)"/>
        <path d="M30 33c8-6 32-6 40 0" fill="none" stroke="#efeff1" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g fill="#efeff1">
        <circle cx="27" cy="34" r="2"/><circle cx="35" cy="30" r="2"/><circle cx="43" cy="28" r="2"/>
        <circle cx="57" cy="28" r="2"/><circle cx="65" cy="30" r="2"/><circle cx="73" cy="34" r="2"/>
      </g>
      <path class="tf-pulse" d="M50 84c-3-4-8-5-8-9 0-3 4-4 6-1 1-2 2-3 4-3s3 1 4 3c2-3 6-2 6 1 0 4-5 5-8 9z" fill="#ff9ec7" opacity=".9"/>
    </svg>`,

    /* raposa da aurora noir */
    auroraFox: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#7cd4ff" stroke-width="2"/>
      <g class="tf-sway" style="transform-origin:50px 20px">
        <path d="M26 25 20 8l16 9z" fill="#1b2a3a" stroke="#7cd4ff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M74 25 80 8 64 17z" fill="#1b2a3a" stroke="#7cd4ff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M27 22 24 13l7 5z" fill="#ffb03a"/>
        <path d="M73 22 76 13l-7 5z" fill="#ffb03a"/>
      </g>
      <g fill="none" stroke-linecap="round" opacity=".9">
        <path class="tf-dash" d="M14 40c12-12 24 8 36-4s24 8 36-4" stroke="#3d9e60" stroke-width="3"/>
        <path class="tf-dash" d="M16 49c11-10 22 6 34-4s23 7 34-3" stroke="#7cd4ff" stroke-width="2.4"/>
        <path d="M18 57c10-8 20 5 32-3s22 6 32-3" stroke="#c9b8ff" stroke-width="2" opacity=".75"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="15" cy="68" r="1.2"/><circle cx="85" cy="72" r="1"/><circle cx="62" cy="88" r="1.1"/>
      </g>
    </svg>`,

    /* coroa de cristal noir */
    crystalCrown: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#7cd4ff" stroke-width="1.8"/>
      <g class="tf-rise">
        <path d="M28 27 34 10l8 12 8-17 8 17 8-12 6 17z" fill="#1a2233" stroke="#7cd4ff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M42 22l4-9 4 9-4 6z" fill="#c9f3ff" opacity=".9"/>
        <path d="M30 25l3-7 3 5-3 4z" fill="#8b6bff"/>
        <path d="M67 25l-3-7-3 5 3 4z" fill="#8b6bff"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="19" cy="42" r="1.4"/><circle cx="81" cy="38" r="1.2"/><circle cx="74" cy="82" r="1.1"/><circle cx="26" cy="78" r="1"/>
      </g>
      <g stroke="#7cd4ff" stroke-width="1.2" opacity=".55">
        <path d="M12 50h6M82 50h6M50 12v5"/>
      </g>
    </svg>`,

    /* asas estilhaçadas noir */
    shatteredWings: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#c9b8ff" stroke-width="1.6" opacity=".8"/>
      <g fill="#2a2340" stroke="#c9b8ff" stroke-width="1.6" stroke-linejoin="round">
        <path d="M30 30C16 26 8 34 10 46c8-2 12 2 14 8 6-4 8-10 6-24z"/>
        <path d="M70 30c14-4 22 4 20 16-8-2-12 2-14 8-6-4-8-10-6-24z"/>
      </g>
      <g class="tf-fall" fill="#c9b8ff">
        <path d="M24 62l3 7-4-2z"/><path d="M72 68l3 7-4-2z"/><path d="M60 20l3 6-4-1z"/>
      </g>
      <g stroke="#efeff1" stroke-width="1.2" stroke-linecap="round" opacity=".65">
        <path d="M20 22l4 6M80 22l-4 6"/>
      </g>
      <circle class="tf-pulse" cx="50" cy="50" r="2" fill="#efeff1"/>
    </svg>`,

    /* espírito da kitsune noir */
    kitsune: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ff9ec7" stroke-width="2"/>
      <g class="tf-sway" style="transform-origin:50px 18px">
        <path d="M27 23 22 7l15 8z" fill="#2a1a2a" stroke="#ff9ec7" stroke-width="2" stroke-linejoin="round"/>
        <path d="M73 23 78 7 63 15z" fill="#2a1a2a" stroke="#ff9ec7" stroke-width="2" stroke-linejoin="round"/>
      </g>
      <g class="tf-ember" fill="#ff9ec7">
        <path d="M14 72c-4-8 2-13 7-17 1 6 6 8 4 14-2 5-7 6-11 3z"/>
        <path d="M86 72c4-8-2-13-7-17-1 6-6 8-4 14 2 5 7 6 11 3z"/>
      </g>
      <g fill="#ffd1e6">
        <circle cx="20" cy="42" r="1.3"/><circle cx="82" cy="36" r="1.1"/><circle cx="64" cy="86" r="1"/>
      </g>
      <path class="tf-pulse" d="M50 84l-3-4 3-3 3 3z" fill="#efeff1"/>
    </svg>`,

    /* lobo espiritual noir */
    spiritWolf: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#7cd4ff" stroke-width="1.7" opacity=".85"/>
      <g class="tf-pulse">
        <path d="M73 13a15 15 0 1 0 10 26 12 12 0 0 1-10-26z" fill="#c9f3ff" opacity=".9"/>
      </g>
      <path d="M14 84c2-9 8-14 15-14 5 0 8 3 9 7l-4-1-3 5-4-3-3 4-3-3-3 5z" fill="#c9b8ff" opacity=".9"/>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="22" cy="26" r="1.3"/><circle cx="82" cy="52" r="1"/><circle cx="62" cy="18" r="1.1"/><circle cx="34" cy="66" r=".9"/>
      </g>
      <g stroke="#7cd4ff" stroke-width="1.1" opacity=".55" stroke-linecap="round">
        <path d="M12 46h5M83 32h5M50 8v4"/>
      </g>
    </svg>`,

    /* pétalas de rosa mística */
    mysticRose: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#da3e44" stroke-width="1.7" opacity=".9"/>
      <g transform="translate(20 20)">
        <circle cx="0" cy="0" r="8" fill="#8f1d2c"/>
        <path d="M0-8c5 0 8 4 8 8-3-3-6-4-8-4s-5 1-8 4c0-4 3-8 8-8z" fill="#da3e44"/>
        <path d="M-6 2c2-3 5-4 6-4s4 1 6 4c-3 2-9 2-12 0z" fill="#ff8a95"/>
      </g>
      <g transform="translate(80 76) scale(.8)">
        <circle cx="0" cy="0" r="8" fill="#6b1220"/>
        <path d="M0-8c5 0 8 4 8 8-3-3-6-4-8-4s-5 1-8 4c0-4 3-8 8-8z" fill="#ff6b7d"/>
      </g>
      <g class="tf-fall" fill="#ff8a95">
        <path d="M62 18c3-2 5 1 4 4-3 1-5-1-4-4z"/>
        <path d="M34 64c3-2 5 1 4 4-3 1-5-1-4-4z"/>
        <path d="M74 46c2-1 4 1 3 3-2 1-4-1-3-3z"/>
      </g>
      <path d="M28 82c8-6 12-14 10-22M72 18c-8 6-12 14-10 22" fill="none" stroke="#3d9e60" stroke-width="2" stroke-linecap="round"/>
      <g fill="#3d9e60"><path d="M34 72l5 1-3 4z"/><path d="M66 28l-5-1 3-4z"/></g>
    </svg>`,

    /* lua negra */
    blackMoon: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="none" stroke="#8b6bff" stroke-width="2"/>
      <circle cx="50" cy="50" r="45" fill="none" stroke="#c9b8ff" stroke-width=".8" stroke-dasharray="1 6" opacity=".7"/>
      <g class="tf-pulse">
        <circle cx="76" cy="22" r="13" fill="#0b0912" stroke="#c9b8ff" stroke-width="1.6"/>
        <path d="M70 15a10 10 0 0 0 10 16 12 12 0 0 1-10-16z" fill="#c9b8ff" opacity=".55"/>
      </g>
      <g class="tf<｜begin▁of▁sentence｜>index tf-twinkle" fill="#efeff1">
        <circle cx="18" cy="34" r="1.2"/><circle cx="30" cy="14" r=".9"/><circle cx="84" cy="58" r="1.1"/><circle cx="66" cy="86" r="1"/>
      </g>
      <g stroke="#8b6bff" stroke-width="1.1" opacity=".5" stroke-linecap="round">
        <path d="M13 62h6M81 38h6M50 92v4"/>
      </g>
    </svg>`,

    /* anjo caído */
    fallenAngel: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ffd166" stroke-width="1.8"/>
      <g class="tf-sway" style="transform-origin:50px 12px">
        <ellipse cx="50" cy="12" rx="17" ry="4.5" fill="none" stroke="#ffe9a8" stroke-width="2.4"/>
        <ellipse cx="50" cy="12" rx="17" ry="4.5" fill="none" stroke="#ffd166" stroke-width=".8" opacity=".8"/>
      </g>
      <path d="M28 36C16 30 8 38 12 52c6-3 10 1 12 7 5-4 7-12 4-23z" fill="#2a2438" stroke="#ffe9a8" stroke-width="1.6"/>
      <g class="tf-fall" fill="#ffe9a8">
        <path d="M24 68c2 4 1 7-2 9-1-4 0-7 2-9z"/>
        <path d="M72 62c2 4 1 7-2 9-1-4 0-7 2-9z"/>
        <path d="M66 24c2 4 1 7-2 9-1-4 0-7 2-9z"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1"><circle cx="80" cy="34" r="1.1"/><circle cx="20" cy="28" r="1"/></g>
    </svg>`,

    /* marés estelares noir */
    starryTides: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="none" stroke="#7cd4ff" stroke-width="1.7"/>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="20" cy="24" r="1.3"/><circle cx="80" cy="20" r="1"/><circle cx="86" cy="54" r="1.2"/><circle cx="64" cy="12" r=".9"/><circle cx="14" cy="58" r="1"/>
      </g>
      <g fill="none" stroke-linecap="round">
        <path class="tf-dash" d="M10 74c10-8 18 6 28-2s18 6 28-2 16 5 24-2" stroke="#7cd4ff" stroke-width="2.6"/>
        <path d="M12 82c9-7 16 5 25-2s16 5 25-2 14 4 22-2" stroke="#8b6bff" stroke-width="2"/>
        <path d="M18 89c7-5 13 4 20-1s13 4 20-1 12 3 18-1" stroke="#c9b8ff" stroke-width="1.5" opacity=".7"/>
      </g>
      <g class="tf-pulse" fill="#c9f3ff"><circle cx="50" cy="20" r="2"/></g>
    </svg>`,

    /* mariposa noir */
    moth: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#c9b8ff" stroke-width="1.6" opacity=".85"/>
      <g class="tf-sway" style="transform-origin:50px 50px">
        <path d="M50 44C38 22 18 20 14 34c-3 11 13 17 30 16z" fill="#2a2340" stroke="#c9b8ff" stroke-width="1.6"/>
        <path d="M50 44c12-22 32-24 36-10 3 11-13 17-30 16z" fill="#2a2340" stroke="#c9b8ff" stroke-width="1.6"/>
        <path d="M50 56c-8 12-20 14-22 6-1-6 10-9 20-8z" fill="#1e1a30" stroke="#8b6bff" stroke-width="1.4"/>
        <path d="M50 56c8 12 20 14 22 6 1-6-10-9-20-8z" fill="#1e1a30" stroke="#8b6bff" stroke-width="1.4"/>
        <path d="M50 40v24M46 36c-4-6-8-8-12-8M54 36c4-6 8-8 12-8" fill="none" stroke="#efeff1" stroke-width="1.4" stroke-linecap="round"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1"><circle cx="20" cy="70" r="1.1"/><circle cx="82" cy="26" r="1"/><circle cx="70" cy="80" r="1.2"/></g>
    </svg>`,

    /* damas-da-noite noir */
    nightjar: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#c9b8ff" stroke-width="1.5" opacity=".8"/>
      <g fill="#f3eaff">
        <g transform="translate(20 24)"><circle r="2.2"/><circle cx="0" cy="-7" r="4"/><circle cx="6.6" cy="-2" r="4"/><circle cx="4" cy="6" r="4"/><circle cx="-4" cy="6" r="4"/><circle cx="-6.6" cy="-2" r="4"/></g>
        <g transform="translate(80 32) scale(.8)"><circle r="2.2"/><circle cx="0" cy="-7" r="4"/><circle cx="6.6" cy="-2" r="4"/><circle cx="4" cy="6" r="4"/><circle cx="-4" cy="6" r="4"/><circle cx="-6.6" cy="-2" r="4"/></g>
        <g transform="translate(72 82) scale(.65)"><circle r="2.2"/><circle cx="0" cy="-7" r="4"/><circle cx="6.6" cy="-2" r="4"/><circle cx="4" cy="6" r="4"/><circle cx="-4" cy="6" r="4"/><circle cx="-6.6" cy="-2" r="4"/></g>
      </g>
      <g class="tf-fall" fill="#c9b8ff"><circle cx="34" cy="18" r="1.2"/><circle cx="62" cy="66" r="1"/><circle cx="26" cy="70" r=".9"/></g>
      <path d="M28 84c8-10 14-16 22-16s14 6 22 16" fill="none" stroke="#3d9e60" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
    </svg>`,

    /* carta celeste noir */
    celestialCard: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 4 88 24v52L50 96 12 76V24z" fill="none" stroke="#c9b8ff" stroke-width="1.6" opacity=".85"/>
      <path d="M50 9 83 27v46L50 91 17 73V27z" fill="none" stroke="#8b6bff" stroke-width=".8" stroke-dasharray="2 5"/>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="50" cy="15" r="1.6"/><circle cx="28" cy="30" r="1"/><circle cx="72" cy="34" r="1.2"/><circle cx="24" cy="66" r="1"/><circle cx="76" cy="70" r="1.1"/>
      </g>
      <g stroke="#c9b8ff" stroke-width=".8" opacity=".55">
        <path d="M50 15 28 30 24 66M50 15l22 19 4 36M28 30l44 40M72 34 24 66"/>
      </g>
      <g class="tf-sway" style="transform-origin:50px 8px">
        <circle cx="50" cy="7" r="4" fill="none" stroke="#ffd166" stroke-width="1.6"/>
        <path d="M50 1v-3M50 13v3M44 7h-3M56 7h3" stroke="#ffd166" stroke-width="1.4" stroke-linecap="round"/>
      </g>
    </svg>`,

    /* dragão noir */
    noirDragon: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#da3e44" stroke-width="1.7" opacity=".9"/>
      <g fill="#2a1420" stroke="#ff8a95" stroke-width="1.8" stroke-linejoin="round">
        <path d="M26 26 18 8l16 9z"/><path d="M74 26 82 8 66 17z"/>
        <path d="M30 32C16 36 10 48 14 60c6-8 12-6 16 0 4-8 4-18 0-28z"/>
        <path d="M70 32c14 4 20 16 16 28-6-8-12-6-16 0-4-8-4-18 0-28z"/>
      </g>
      <g class="tf-ember" fill="#ffb03a">
        <circle cx="20" cy="70" r="1.4"/><circle cx="82" cy="66" r="1.2"/><circle cx="66" cy="88" r="1"/>
      </g>
      <path d="M38 84c8 6 16 6 24 0" fill="none" stroke="#da3e44" stroke-width="2" stroke-linecap="round"/>
      <g fill="#ff8a95"><path d="M36 20l2 5-3-1z"/><path d="M64 20l-2 5 3-1z"/></g>
    </svg>`,

    /* pale reverie */
    paleReverie: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="none" stroke="#e8e3f5" stroke-width="1.4" opacity=".85"/>
      <g fill="none" stroke="#e8e3f5" stroke-width="1.2" opacity=".8">
        <path d="M50 7c4 4 4 8 0 12-4-4-4-8 0-12zM50 81c4 4 4 8 0 12-4-4-4-8 0-12z"/>
        <path d="M7 50c4-4 8-4 12 0-4 4-8 4-12 0zM81 50c4-4 8-4 12 0-4 4-8 4-12 0z"/>
      </g>
      <g fill="#e8e3f5">
        <circle cx="50" cy="4" r="2"/><circle cx="50" cy="96" r="2"/><circle cx="4" cy="50" r="2"/><circle cx="96" cy="50" r="2"/>
      </g>
      <g class="tf-pulse" fill="none" stroke="#b9a7d6" stroke-width="1.4">
        <path d="M22 24c5 0 7 3 6 7-4 0-7-2-6-7z"/>
        <path d="M78 24c-5 0-7 3-6 7 4 0 7-2 6-7z"/>
      </g>
      <g class="tf-twinkle" fill="#f7f3ff"><circle cx="26" cy="70" r="1"/><circle cx="74" cy="72" r="1.1"/><circle cx="62" cy="14" r=".9"/></g>
    </svg>`,

    /* filigrana de rosas */
    roseFiligree: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#d8b56a" stroke-width="1.6"/>
      <g fill="none" stroke="#f0d79a" stroke-width="1.4" stroke-linecap="round">
        <path d="M50 9c6 6 6 12 0 18s-6 12 0 18M50 91c-6-6-6-12 0-18s6-12 0-18"/>
        <path d="M9 50c6-6 12-6 18 0s12 6 18 0M91 50c-6 6-12 6-18 0s-12-6-18 0"/>
        <path d="M21 21c8 2 11 8 9 15M79 21c-8 2-11 8-9 15M21 79c8-2 11-8 9-15M79 79c-8-2-11-8-9-15"/>
      </g>
      <g fill="#f0d79a">
        <circle cx="50" cy="9" r="2"/><circle cx="50" cy="91" r="2"/><circle cx="9" cy="50" r="2"/><circle cx="91" cy="50" r="2"/>
      </g>
      <g class="tf-twinkle" fill="#fff4d6"><circle cx="30" cy="30" r="1.2"/><circle cx="70" cy="70" r="1"/><circle cx="72" cy="28" r="1.1"/><circle cx="28" cy="72" r=".9"/></g>
    </svg>`,

    /* lobo da lua */
    moonWolf: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#c9b8ff" stroke-width="1.6"/>
      <g class="tf-pulse">
        <circle cx="74" cy="24" r="14" fill="#f3eaff"/>
        <circle cx="74" cy="24" r="14" fill="none" stroke="#c9b8ff" stroke-width="1.2"/>
        <path d="M68 22c2-4 4-5 6-5s4 1 6 5c-2 3-4 4-6 4s-4-1-6-4z" fill="#241b3a"/>
        <path d="M69 18l2-4 2 3M79 18l-2-4-2 3" fill="#241b3a"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1"><circle cx="18" cy="32" r="1.2"/><circle cx="30" cy="14" r=".9"/><circle cx="14" cy="60" r="1"/><circle cx="84" cy="62" r="1.1"/></g>
      <path d="M16 84c6-8 12-12 20-12 6 0 10 3 14 12" fill="none" stroke="#8b6bff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
    </svg>`,

    /* rosa sussurrante */
    whisperRose: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ff6b7d" stroke-width="1.5" opacity=".85"/>
      <g transform="translate(74 76)">
        <circle r="11" fill="#6b1220"/>
        <path d="M0-11c7 0 11 5 11 11-4-4-7-5-11-5s-7 1-11 5c0-6 4-11 11-11z" fill="#da3e44"/>
        <path d="M-8 3c3-4 6-5 8-5s5 1 8 5c-4 3-12 3-16 0z" fill="#ff8a95"/>
      </g>
      <path d="M74 65c-4-12-2-24 4-34M70 70c-12-4-20-12-24-22" fill="none" stroke="#3d9e60" stroke-width="2" stroke-linecap="round"/>
      <g fill="#3d9e60"><path d="M76 44l6 1-4 5z"/><path d="M60 56l-1 6-5-4z"/></g>
      <g class="tf-fall" fill="#ff8a95">
        <path d="M28 20c3-2 5 1 4 4-3 1-5-1-4-4z"/>
        <path d="M46 42c3-2 5 1 4 4-3 1-5-1-4-4z"/>
        <path d="M34 64c2-1 4 1 3 3-2 1-4-1-3-3z"/>
      </g>
    </svg>`,

    /* uivo da meia-noite */
    midnightHowl: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#7cd4ff" stroke-width="1.5" opacity=".8"/>
      <circle cx="72" cy="22" r="10" fill="#f3eaff" opacity=".95"/>
      <path d="M18 82c4-10 10-16 18-18l-2-6 5 3 3-7 4 7 5-3-2 7c7 3 12 8 15 17-8-3-15-4-23-4s-15 1-23 4z" fill="#241b3a" stroke="#c9b8ff" stroke-width="1.4" stroke-linejoin="round"/>
      <g class="tf-pulse" fill="none" stroke="#7cd4ff" stroke-width="1.4" stroke-linecap="round">
        <path d="M34 50c-3-5-3-10 0-15M28 54c-5-7-5-15 0-22"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1"><circle cx="20" cy="26" r="1.2"/><circle cx="38" cy="14" r=".9"/><circle cx="84" cy="52" r="1"/></g>
    </svg>`,

    /* coelhinho do mal */
    hellKitty: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#da3e44" stroke-width="2"/>
      <g class="tf-sway" style="transform-origin:50px 20px">
        <path d="M34 24 28 6l14 10z" fill="#2a1420" stroke="#ff8a95" stroke-width="1.8"/>
        <path d="M66 24 72 6 58 16z" fill="#2a1420" stroke="#ff8a95" stroke-width="1.8"/>
        <path d="M27 22 22 13l8 4zM73 22l5-9-8 4z" fill="#da3e44"/>
      </g>
      <g class="tf-pulse" fill="#ff8a95">
        <path d="M50 82c-4-5-10-6-10-11 0-4 5-5 7-1 1-3 2-4 3-4s2 1 3 4c2-4 7-3 7 1 0 5-6 6-10 11z"/>
      </g>
      <g fill="#efeff1"><circle cx="24" cy="40" r="1.2"/><circle cx="78" cy="46" r="1"/><circle cx="66" cy="88" r="1.1"/></g>
      <path d="M32 34c4 3 8 4 12 3M68 34c-4 3-8 4-12 3" fill="none" stroke="#ff8a95" stroke-width="1.4" stroke-linecap="round"/>
    </svg>`,

    /* mordidinha de amor */
    loveBite: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ff6b7d" stroke-width="1.8"/>
      <g class="tf-pulse" fill="#ff6b7d">
        <path d="M50 20c-6-7-16-2-13 7 2 6 9 9 13 13 4-4 11-7 13-13 3-9-7-14-13-7z"/>
      </g>
      <g fill="#efeff1">
        <circle cx="28" cy="60" r="2"/><circle cx="34" cy="64" r="2"/><circle cx="28" cy="68" r="2"/>
        <circle cx="72" cy="60" r="2"/><circle cx="66" cy="64" r="2"/><circle cx="72" cy="68" r="2"/>
      </g>
      <g class="tf-twinkle" fill="#ffb3bd"><circle cx="20" cy="30" r="1.1"/><circle cx="82" cy="32" r="1"/><circle cx="64" cy="88" r="1"/></g>
    </svg>`,

    /* de olho em você */
    eyeSpy: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#7cd4ff" stroke-width="1.5" opacity=".8"/>
      <g class="tf-spin-slow" style="transform-origin:50px 50px">
        <g fill="#1e1a30" stroke="#7cd4ff" stroke-width="1.2">
          <path d="M12 34c6-6 12-6 18 0-6 6-12 6-18 0z"/><circle cx="21" cy="34" r="2.6" fill="#efeff1"/>
          <path d="M70 34c6-6 12-6 18 0-6 6-12 6-18 0z"/><circle cx="79" cy="34" r="2.6" fill="#efeff1"/>
          <path d="M12 68c6-6 12-6 18 0-6 6-12 6-18 0z"/><circle cx="21" cy="68" r="2.6" fill="#efeff1"/>
          <path d="M70 68c6-6 12-6 18 0-6 6-12 6-18 0z"/><circle cx="79" cy="68" r="2.6" fill="#efeff1"/>
        </g>
      </g>
      <g class="tf-pulse" fill="none" stroke="#c9b8ff" stroke-width="1.4">
        <path d="M38 8h24M38 92h24M8 38v24M92 38v24"/>
      </g>
    </svg>`,

    /* estrela deslumbrante noir */
    starDazzle: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#ffd166" stroke-width="1.5" opacity=".85"/>
      <g class="tf-spin" style="transform-origin:50px 50px" fill="#ffe9a8">
        <path d="M50 6l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/>
        <path d="M50 68l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" opacity=".8"/>
        <path d="M6 50l7 2 2 7 2-7 7-2-7-2-2-7-2 7z" opacity=".7"/>
        <path d="M76 50l7 2 2 7 2-7 7-2-7-2-2-7-2 7z" opacity=".7"/>
      </g>
      <g class="tf-twinkle" fill="#efeff1"><circle cx="22" cy="24" r="1.2"/><circle cx="78" cy="26" r="1"/><circle cx="66" cy="84" r="1.1"/><circle cx="30" cy="80" r=".9"/></g>
    </svg>`,

    /* ocultação total noir */
    totalEclipse: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="#8b6bff" stroke-width="2"/>
      <g class="tf-pulse">
        <circle cx="50" cy="50" r="45" fill="none" stroke="#c9b8ff" stroke-width="2.4" stroke-dasharray="1 5" opacity=".85"/>
        <circle cx="50" cy="50" r="48" fill="none" stroke="#8b6bff" stroke-width="1" opacity=".45"/>
      </g>
      <circle cx="78" cy="22" r="12" fill="#0b0912" stroke="#c9b8ff" stroke-width="1.4"/>
      <path d="M72 15a10 10 0 0 0 10 16 12 12 0 0 1-10-16z" fill="#c9b8ff" opacity=".5"/>
      <g class="tf-twinkle" fill="#efeff1">
        <circle cx="18" cy="30" r="1.1"/><circle cx="32" cy="12" r=".9"/><circle cx="86" cy="58" r="1"/><circle cx="16" cy="66" r=".8"/>
      </g>
    </svg>`
  };

  function svg(id) {
    return ART[id] || '';
  }

  window.CriasFrames = { ART, svg, ids: Object.keys(ART) };
})();
