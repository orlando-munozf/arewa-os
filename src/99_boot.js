/* Arewá CRM · arranque */
(function () {
  const A = globalThis.A;
  if (typeof document === 'undefined') return;
  const start = () => A.boot().catch(err => {
    console.error(err);
    const app = document.getElementById('app');
    if (app) app.innerHTML = '<div style="padding:40px;font:15px/1.5 system-ui"><b>No se pudo iniciar el CRM.</b><br>' + A.esc(err && err.message) + '<br>Tus datos no se modificaron. Recarga la página.</div>';
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
