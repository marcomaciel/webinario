/*
 * Rastreamento da aula. Lê a posição do vídeo a cada segundo (player sem barra de avanço:
 * posição = quanto a pessoa assistiu), envia cada marco uma vez e revela a mini página de venda
 * no segundo da oferta. Sem dependências.
 */
(function () {
  var cfg = document.getElementById("wb");
  if (!cfg) return;
  var d = cfg.dataset;
  var preview = d.preview === "1";
  var mode = d.mode;
  var offer = Number(d.offer) || 0;
  var configuredDuration = Number(d.duration) || 0;
  var marks = (d.marks || "").split(",").map(Number).filter(function (n) { return n > 0 && n <= 100; });
  var sent = {};
  var maxPct = 0;
  var sales = document.getElementById("wb-sales");
  var offerCard = document.getElementById("wb-offer");
  var sideDefault = document.getElementById("wb-side-default");
  var countdown = document.getElementById("wb-countdown");
  var revealKey = "wb-oferta-" + d.slug + "-" + d.code;

  function send(kind) {
    if (sent[kind]) return;
    sent[kind] = true;
    if (preview) { console.log("[wb] marco (pré-visualização):", kind); return; }
    var body = JSON.stringify({ slug: d.slug, code: d.code, kind: kind, p: maxPct, mode: mode });
    var blob = new Blob([body], { type: "application/json" });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/events", blob))) {
      fetch("/api/events", { method: "POST", body: body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(function () {});
    }
  }
  function ping() {
    if (preview || mode !== "aula" || !maxPct) return;
    var body = JSON.stringify({ slug: d.slug, code: d.code, kind: "ping", p: maxPct });
    navigator.sendBeacon && navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
  }

  function reveal() {
    if (sales && sales.hidden) sales.hidden = false;
    if (offerCard && offerCard.hidden) {
      offerCard.hidden = false;
      if (sideDefault) sideDefault.hidden = true;
      startCountdown();
    }
  }

  // Contador do prazo da oferta. O servidor guarda quando a pessoa chegou na oferta;
  // se ainda não sabe (chegou agora), conta a partir deste momento, como o servidor vai fazer.
  var countdownTimer = null;
  function startCountdown() {
    if (!countdown || countdownTimer) return;
    var deadline = countdown.dataset.deadline ? new Date(countdown.dataset.deadline).getTime() : Date.now() + Number(countdown.dataset.hours) * 3600000;
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function paint() {
      var left = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      if (left === 0) {
        countdown.textContent = countdown.dataset.hasNormal ? "A condição especial terminou." : "";
        countdown.className = "countdown over";
        clearInterval(countdownTimer);
        return;
      }
      var d = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
      countdown.textContent = "Condição especial termina em " + (d ? d + "d " : "") + pad(h) + ":" + pad(m) + ":" + pad(s);
    }
    paint();
    countdownTimer = setInterval(paint, 1000);
  }
  if (offerCard && !offerCard.hidden) startCountdown();
  // quem já chegou na oferta e volta à aula vê a oferta aberta. Na pré-visualização, não: começa sempre como quem entra.
  if (!preview) {
    try { if (localStorage.getItem(revealKey)) reveal(); } catch (e) {}
  }

  // Pré-visualização: botões da barra amarela alternam entre o início da aula e a hora da oferta.
  var holdUntilBelowOffer = false;
  function backToStart() {
    if (offerCard && d.offerFromStart !== "1") offerCard.hidden = true;
    if (sideDefault && offerCard && offerCard.hidden) sideDefault.hidden = false;
    if (sales && d.hideSales === "1") sales.hidden = true;
    holdUntilBelowOffer = true; // se o vídeo já passou da oferta, só reabre quando voltar a passar por ela
  }
  if (preview) {
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-wb-preview]");
      if (!b) return;
      if (b.getAttribute("data-wb-preview") === "oferta") { holdUntilBelowOffer = false; reveal(); } else backToStart();
    });
  }

  // abriu (feito no navegador para não contar robôs de pré-visualização de link do WhatsApp)
  send(mode === "replay" ? "replay-abriu" : "abriu");

  // Encontra o <video> do VTurb: API antiga (smartplayer.instances), propriedade do web component ou shadow DOM.
  function findVideo() {
    try {
      var sp = window.smartplayer && window.smartplayer.instances && window.smartplayer.instances[0];
      if (sp && sp.video && typeof sp.video.currentTime === "number") return sp.video;
    } catch (e) {}
    var el = document.querySelector("vturb-smartplayer");
    if (el) {
      if (el.video && typeof el.video.currentTime === "number") return el.video;
      var v = el.shadowRoot && el.shadowRoot.querySelector("video");
      if (v) return v;
      v = el.querySelector("video");
      if (v) return v;
    }
    return document.querySelector(".player video");
  }

  // Se o player não aparecer em 30s, avisa o servidor (vira alerta para o admin).
  setTimeout(function () {
    if (!findVideo() && !preview) {
      var body = JSON.stringify({ slug: d.slug, code: d.code, kind: "player-erro", mode: mode });
      navigator.sendBeacon && navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
    }
  }, 30000);

  var last = -1;
  function tick() {
    var v = findVideo();
    if (!v) return;
    var t = v.currentTime || 0;
    window.__wbTime = t;
    var duration = configuredDuration || (isFinite(v.duration) ? v.duration : 0);
    if (mode !== "aula") return; // no replay só registramos que abriu
    if (t > 0.5 && t !== last && !v.paused) send("play");
    last = t;
    if (duration > 0) {
      var pct = Math.min(100, Math.floor((t / duration) * 100));
      if (v.ended) pct = 100;
      if (pct > maxPct) maxPct = pct;
      for (var i = 0; i < marks.length; i++) {
        // 100% considera os últimos 2 segundos (o vídeo pode parar antes do último frame)
        var reached = marks[i] === 100 ? (v.ended || t >= duration - 2) : pct >= marks[i];
        if (reached) {
          if (marks[i] === 100) maxPct = 100;
          send("pct-" + marks[i]);
        }
      }
    }
    if (offer > 0 && t < offer) holdUntilBelowOffer = false;
    if (offer > 0 && t >= offer && !holdUntilBelowOffer) {
      reveal();
      if (!preview) {
        try { localStorage.setItem(revealKey, "1"); } catch (e) {}
      }
      send("oferta");
    }
  }
  setInterval(tick, 1000);
  setInterval(ping, 30000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") ping(); });
})();
