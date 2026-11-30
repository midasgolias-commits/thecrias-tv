/* Configuração pública do site.
 * Troque WORKER_API pela URL do Worker depois do `wrangler deploy`.
 * Em localhost a API continua sendo a do dev/server.mjs (/api).
 */
(function () {
  var WORKER_API = 'https://thecrias-api.thecrias.workers.dev';
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var isFile = location.protocol === 'file:';

  window.CRIAS_API_BASE = (isLocal && !isFile) ? '' : WORKER_API;

  var dir = location.pathname.replace(/[^/]*$/, '');
  window.CRIAS_PUBLIC_ORIGIN = isFile
    ? 'https://thecrias.pages.dev'
    : (location.origin + dir).replace(/\/$/, '');
})();
