/* Alertas APD — app */
(() => {
  "use strict";
  const CFG = window.APD_CONFIG;
  const TZ = "America/Argentina/Buenos_Aires";
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");

  // ---------- almacenamiento local seguro ----------
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin storage */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
  };

  // ---------- iconos ----------
  const I = {
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    bellOff: '<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    school: '<path d="M14 22v-4a2 2 0 1 0-4 0v4"/><path d="m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2"/><path d="M18 5v17"/><path d="m4 6 8-4 8 4"/><path d="M6 5v17"/><circle cx="12" cy="9" r="2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  };
  const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- fechas ----------
  const fmtCierre = new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
  const fmtHora = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
  const fmtDia = new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  const rtf = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

  function hace(iso) {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return "recién";
    if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
    if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
    return rtf.format(-Math.round(s / 86400), "day");
  }
  function cuentaRegresiva(iso) {
    if (!iso) return { txt: "Sin fecha de cierre", cls: "" };
    const d = new Date(iso), ms = d - Date.now(), h = ms / 3600000;
    if (ms <= 0) return { txt: "Cerrada", cls: "closed" };
    const hoy = dayKey.format(new Date()), dia = dayKey.format(d);
    const manana = dayKey.format(new Date(Date.now() + 86400000));
    let txt;
    if (h < 1) txt = `Cierra en ${Math.max(1, Math.round(ms / 60000))} min`;
    else if (dia === hoy) txt = `Cierra hoy ${fmtHora.format(d)}`;
    else if (dia === manana) txt = `Cierra mañana ${fmtHora.format(d)}`;
    else txt = `Cierra ${fmtCierre.format(d)}`;
    return { txt, cls: h < 6 ? "danger" : h < 24 ? "warn" : "" };
  }
  const fechaCorta = (s) => { if (!s) return ""; const d = new Date(s.length === 10 ? s + "T12:00:00Z" : s); return isNaN(d) ? s : fmtDia.format(d); };
  const esNueva = (o) => o.primera_vez && Date.now() - new Date(o.primera_vez) < 24 * 3600000;

  // ---------- estado ----------
  const S = {
    perfiles: [], perfil: null, ofertas: [], estado: null,
    filtro: "todas", distrito: "",
    get postuladas() { return new Set(store.get(`apd.postuladas.${S.perfil}`, [])); },
    get ocultas() { return new Set(store.get(`apd.ocultas.${S.perfil}`, [])); },
  };
  const toggleSet = (key, id) => {
    const k = `apd.${key}.${S.perfil}`, s = new Set(store.get(k, []));
    s.has(id) ? s.delete(id) : s.add(id);
    store.set(k, [...s]);
    return s.has(id);
  };

  // ---------- red ----------
  const getJSON = (p) => fetch(`${p}?t=${Date.now()}`, { cache: "no-store" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

  async function cargar() {
    S.perfiles = await getJSON("data/perfiles.json");
    const qp = new URLSearchParams(location.search).get("perfil");
    if (qp && S.perfiles.some((p) => p.slug === qp)) store.set("apd.perfil", qp);
    S.perfil = store.get("apd.perfil", null);
    if (!S.perfiles.some((p) => p.slug === S.perfil)) S.perfil = S.perfiles.length === 1 ? S.perfiles[0].slug : null;
    if (!S.perfil) return renderOnboarding();
    store.set("apd.perfil", S.perfil);
    const [datos, estado] = await Promise.all([
      getJSON(`data/${S.perfil}.json`).catch(() => ({ ofertas: [] })),
      getJSON("data/estado.json").catch(() => null),
    ]);
    S.ofertas = datos.ofertas || [];
    S.estado = estado;
    render();
    sincronizarSuscripcion();
    if (location.hash) enfocarHash();
  }

  // ---------- render ----------
  const perfilActual = () => S.perfiles.find((p) => p.slug === S.perfil);
  const inicial = (n) => (n || "?").trim().charAt(0).toUpperCase();

  function renderOnboarding() {
    $("#btn-perfil").hidden = true; $("#btn-notis").hidden = true;
    app.innerHTML = `
      <section class="onb">
        <span class="tag">Actos Públicos Digitales</span>
        <h1>Tus ofertas docentes, apenas se publican.</h1>
        <p class="lead">Elegí tu perfil para ver los cargos de tus incumbencias y recibir avisos al instante.</p>
        <div class="pick">
          ${S.perfiles.map((p) => `
            <button data-perfil="${esc(p.slug)}">
              <span class="avatar">${esc(inicial(p.nombre))}</span>
              <span><b>${esc(p.nombre)}</b><small>${esc(p.titulo || "")}${p.titulo ? " · " : ""}${esc(p.distritos.join(", "))}</small></span>
            </button>`).join("")}
        </div>
      </section>`;
    app.querySelectorAll("[data-perfil]").forEach((b) => b.onclick = () => elegirPerfil(b.dataset.perfil));
  }

  function elegirPerfil(slug) {
    const cambio = S.perfil && S.perfil !== slug;
    store.set("apd.perfil", slug);
    S.perfil = slug; S.filtro = "todas"; S.distrito = "";
    if (cambio) store.del("apd.subOk");
    app.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    cargar();
  }

  function filtradas() {
    const post = S.postuladas, ocu = S.ocultas;
    return S.ofertas.filter((o) => {
      if (S.distrito && o.distrito !== S.distrito) return false;
      if (S.filtro === "ocultas") return ocu.has(o.id);
      if (ocu.has(o.id)) return false;
      if (S.filtro === "nuevas") return esNueva(o);
      if (S.filtro === "pronto") return o.cierre && new Date(o.cierre) - Date.now() < 24 * 3600000;
      if (S.filtro === "postuladas") return post.has(o.id);
      return true;
    });
  }

  function render() {
    const p = perfilActual();
    const btnP = $("#btn-perfil");
    btnP.hidden = false; btnP.textContent = inicial(p.nombre);
    btnP.onclick = abrirPerfiles;
    renderBotonNotis();

    const ocu = S.ocultas, post = S.postuladas;
    const visibles = S.ofertas.filter((o) => !ocu.has(o.id));
    const nNuevas = visibles.filter(esNueva).length;
    const nPronto = visibles.filter((o) => o.cierre && new Date(o.cierre) - Date.now() < 24 * 3600000).length;
    const distritos = [...new Set(S.ofertas.map((o) => o.distrito))].sort();
    const est = S.estado;
    const hora = new Date().getHours();
    const saludo = hora < 13 ? "Buen día" : hora < 20 ? "Buenas tardes" : "Buenas noches";

    const chips = [
      ["todas", "Todas", visibles.length], ["nuevas", "Nuevas", nNuevas], ["pronto", "Por cerrar", nPronto],
      ["postuladas", "Me postulé", visibles.filter((o) => post.has(o.id)).length], ["ocultas", "Ocultas", S.ofertas.filter((o) => ocu.has(o.id)).length],
    ];
    const lista = filtradas();

    app.innerHTML = `
      <section class="hero">
        <h1>${saludo}, ${esc(p.nombre)}</h1>
        <p class="sub">${esc(p.titulo || "")}${p.titulo ? " · " : ""}${esc(p.distritos.join(", "))}</p>
        ${est ? `<div class="status ${est.ok ? "" : "err"}"><span class="led"></span>${est.ok ? `ABC revisado ${hace(est.ultima_revision)}` : `No se pudo consultar ABC ${hace(est.ultima_revision)}`}</div>` : ""}
      </section>
      ${bannerHTML()}
      <section class="stats" aria-label="Resumen">
        <div class="stat"><b>${visibles.length}</b><span>Abiertas</span></div>
        <div class="stat new"><b>${nNuevas}</b><span>Nuevas hoy</span></div>
        <div class="stat ${nPronto ? "hl" : ""}"><b>${nPronto}</b><span>Por cerrar</span></div>
      </section>
      <nav class="chips" aria-label="Filtros">
        ${chips.filter(([k, , n]) => k === "todas" || n || S.filtro === k).map(([k, t, n]) => `<button class="chip" data-f="${k}" aria-pressed="${S.filtro === k}">${t} <span class="n">${n}</span></button>`).join("")}
      </nav>
      ${distritos.length > 1 ? `<nav class="chips" aria-label="Distritos" style="padding-top:0">
        <button class="chip" data-d="" aria-pressed="${!S.distrito}">Todos los distritos</button>
        ${distritos.map((d) => `<button class="chip" data-d="${esc(d)}" aria-pressed="${S.distrito === d}">${esc(d)}</button>`).join("")}
      </nav>` : ""}
      <section class="list">
        ${lista.length ? lista.map(cardHTML).join("") : vacioHTML()}
      </section>
      <p class="foot">Datos de Actos Públicos Digitales (ABC) · se actualiza cada ${CFG.frecuenciaMin} min.<br>App no oficial.</p>`;

    app.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { S.filtro = b.dataset.f; render(); });
    app.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => { S.distrito = b.dataset.d; render(); });
    app.querySelectorAll("[data-post]").forEach((b) => b.onclick = () => {
      const on = toggleSet("postuladas", b.dataset.post);
      toast(on ? "Marcada como postulada ✓" : "Desmarcada"); render();
    });
    app.querySelectorAll("[data-ocultar]").forEach((b) => b.onclick = () => {
      const on = toggleSet("ocultas", b.dataset.ocultar);
      toast(on ? "Oferta oculta" : "Oferta visible de nuevo"); render();
    });
    bindBanner();
  }

  function cardHTML(o) {
    const post = S.postuladas.has(o.id), ocu = S.ocultas.has(o.id);
    const cd = cuentaRegresiva(o.cierre);
    const periodo = o.desde && o.hasta ? `${fechaCorta(o.desde)} al ${fechaCorta(o.hasta)}` : o.desde ? `Desde ${fechaCorta(o.desde)}` : o.hasta ? `Hasta ${fechaCorta(o.hasta)}` : "";
    const extra = [
      ["Domicilio", o.domicilio], ["Período", periodo], ["Jornada", o.jornada], ["Reemplazo", o.reemplazo],
      ["Tipo", o.tipo], ["Observ.", o.observaciones], ["Publicada", o.inicio && fmtCierre.format(new Date(o.inicio))],
    ].filter(([, v]) => v);
    return `
      <article class="card ${esNueva(o) ? "is-new" : ""} ${post ? "applied" : ""}" id="o-${esc(o.id)}">
        <div class="card-top">
          <span class="tag code">${esc(o.codigo)}</span>
          ${o.revista ? `<span class="tag muted">${esc(o.revista)}</span>` : ""}
          ${esNueva(o) ? '<span class="tag new">NUEVA</span>' : ""}
          ${post ? '<span class="tag ok">Me postulé</span>' : ""}
        </div>
        <h2>${esc(o.area)}</h2>
        <div class="meta">
          <div>${ico("school")}<span>${esc(o.distrito)}${o.escuela ? ` · Escuela ${esc(o.escuela)}` : ""}</span></div>
          ${o.curso || o.turno ? `<div>${ico("users")}<span>${[o.curso && `Curso ${esc(o.curso)}`, o.turno && `Turno ${esc(o.turno)}`].filter(Boolean).join(" · ")}</span></div>` : ""}
          ${o.domicilio ? `<div>${ico("pin")}<span>${esc(o.domicilio)}</span></div>` : ""}
        </div>
        ${o.dias.length || o.horas ? `<div class="days">
          ${o.horas ? `<span class="day"><b>${esc(o.horas)}</b>hs/mód</span>` : ""}
          ${o.dias.map((d) => `<span class="day"><b>${esc(d.dia.slice(0, 3))}</b>${esc(d.horario)}</span>`).join("")}
        </div>` : ""}
        ${extra.length ? `<details class="more"><summary>Más detalles</summary><dl>${extra.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl></details>` : ""}
        <div class="card-foot">
          <span class="countdown ${cd.cls}">${ico("clock")}${esc(cd.txt)}</span>
          <div class="actions">
            <button class="mini" data-ocultar="${esc(o.id)}" aria-label="${ocu ? "Mostrar" : "Ocultar"}" title="${ocu ? "Mostrar" : "Ocultar"}">${ico(ocu ? "eye" : "eyeOff")}</button>
            <button class="mini" data-post="${esc(o.id)}" aria-pressed="${post}" aria-label="Me postulé" title="Me postulé">${ico("check")}</button>
            <a class="btn btn-primary" href="${CFG.apdUrl}" target="_blank" rel="noopener">${ico("external")}<span>Postularme</span></a>
          </div>
        </div>
      </article>`;
  }

  function vacioHTML() {
    const msgs = {
      todas: ["Por ahora no hay ofertas", "Cuando se publique un cargo de tus incumbencias, aparece acá y te avisamos."],
      nuevas: ["Nada nuevo en las últimas 24 h", "Te avisamos apenas aparezca algo."],
      pronto: ["Nada cierra en las próximas 24 h", ""],
      postuladas: ["Todavía no marcaste ninguna", "Tocá ✓ en una oferta cuando te postules, para llevar la cuenta."],
      ocultas: ["No hay ofertas ocultas", ""],
    };
    const [t, d] = msgs[S.filtro] || msgs.todas;
    return `<div class="empty">${ico("inbox")}<h3>${t}</h3><p>${d}</p></div>`;
  }

  // ---------- notificaciones ----------
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const soportaPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let promptInstalar = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); promptInstalar = e; if (S.perfil) render(); });

  function estadoNotis() {
    if (esIOS && !instalada) return "ios-instalar";
    if (!soportaPush) return "no-soportado";
    if (Notification.permission === "denied") return "bloqueado";
    if (Notification.permission === "granted" && store.get("apd.subOk", null)?.perfil === S.perfil) return "activo";
    return "apagado";
  }

  function renderBotonNotis() {
    const b = $("#btn-notis"), st = estadoNotis();
    b.hidden = false;
    b.className = "icon-btn" + (st === "activo" ? " on" : "");
    b.innerHTML = ico(st === "activo" ? "bell" : "bellOff") + (st === "activo" ? "" : '<span class="dot"></span>');
    b.setAttribute("aria-label", st === "activo" ? "Notificaciones activadas" : "Activar notificaciones");
    b.onclick = () => st === "activo" ? abrirNotis() : st === "apagado" ? activarNotis() : abrirAyudaNotis(st);
  }

  function bannerHTML() {
    const st = estadoNotis();
    if (st === "ios-instalar") return `
      <div class="banner"><div class="b-icon">${ico("download")}</div><div>
        <h3>Instalá la app para recibir avisos</h3>
        <p>En iPhone, las notificaciones funcionan con la app agregada a la pantalla de inicio:</p>
        <ol><li>Tocá ${ico("share").replace('aria-hidden="true"', 'style="width:15px;height:15px;vertical-align:-2px"')} <b>Compartir</b> en Safari</li><li>Elegí <b>Agregar a inicio</b></li><li>Abrí <b>Alertas APD</b> desde el ícono</li></ol>
      </div></div>`;
    if (st === "apagado") return `
      <div class="banner"><div class="b-icon">${ico("bell")}</div><div>
        <h3>Activá los avisos</h3>
        <p>Te llega una notificación apenas se publique un cargo para vos.</p>
        <div class="b-actions"><button class="btn btn-accent" data-act="activar">${ico("bell")}Activar notificaciones</button>
        ${promptInstalar ? `<button class="btn btn-ghost" data-act="instalar">${ico("download")}Instalar app</button>` : ""}</div>
      </div></div>`;
    if (st === "bloqueado") return `
      <div class="banner soft"><div class="b-icon">${ico("bellOff")}</div><div>
        <h3>Las notificaciones están bloqueadas</h3>
        <p>Habilitalas en los ajustes del navegador para este sitio (ícono del candado → Notificaciones → Permitir) y recargá.</p>
      </div></div>`;
    if (st === "no-soportado") return `
      <div class="banner soft"><div class="b-icon">${ico("bellOff")}</div><div>
        <h3>Este navegador no admite avisos</h3>
        <p>Abrí la app con Chrome (Android) o Safari (iPhone, iOS 16.4 o más nuevo).</p>
      </div></div>`;
    if (promptInstalar) return `
      <div class="banner soft"><div class="b-icon">${ico("download")}</div><div>
        <h3>Instalá Alertas APD</h3><p>Tenela a mano con su propio ícono.</p>
        <div class="b-actions"><button class="btn btn-primary" data-act="instalar">Instalar</button></div>
      </div></div>`;
    const ok = store.get("apd.subOk", null);
    if (ok && Date.now() - ok.t < CFG.frecuenciaMin * 60000 * 1.5) return `
      <div class="banner soft"><div class="b-icon">${ico("check")}</div><div>
        <h3>¡Avisos activados!</h3><p>Tu celular queda conectado en la próxima revisión (hasta ${CFG.frecuenciaMin} min). Desde ahí te avisamos cada oferta nueva.</p>
      </div></div>`;
    return "";
  }
  function bindBanner() {
    app.querySelectorAll('[data-act="activar"]').forEach((b) => b.onclick = activarNotis);
    app.querySelectorAll('[data-act="instalar"]').forEach((b) => b.onclick = async () => {
      if (!promptInstalar) return;
      promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; render();
    });
  }

  function b64ToBytes(b64) {
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }
  function nombreDispositivo() {
    const ua = navigator.userAgent;
    const so = /android/i.test(ua) ? "Android" : esIOS ? "iPhone" : /windows/i.test(ua) ? "Windows" : /mac/i.test(ua) ? "Mac" : "Otro";
    const nav = /edg/i.test(ua) ? "Edge" : /chrome|crios/i.test(ua) ? "Chrome" : /firefox|fxios/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "";
    return `${so} ${nav}`.trim();
  }
  async function publicarSuscripcion(sub, accion = "alta") {
    const r = await fetch(`https://ntfy.sh/${CFG.canalSuscripciones}`, {
      method: "POST",
      body: JSON.stringify({ perfil: S.perfil, accion, sub: sub.toJSON(), disp: nombreDispositivo() }),
    });
    if (!r.ok) throw new Error("ntfy " + r.status);
  }

  async function activarNotis() {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { toast("No se activaron las notificaciones"); render(); return; }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(CFG.vapidPublic) });
      await publicarSuscripcion(sub);
      store.set("apd.subOk", { perfil: S.perfil, t: Date.now(), ep: sub.endpoint });
      reg.showNotification("¡Listo! 🎉", { body: "Así te van a llegar los avisos de ofertas nuevas.", icon: "icons/icon-192.png", badge: "icons/badge-72.png", tag: "apd-bienvenida" });
      toast("Avisos activados");
    } catch (e) {
      console.error(e);
      toast("No se pudo activar: " + (e.message || e));
    }
    render();
  }

  // Re-publica la suscripcion cada tanto (por si el servidor no la recibio o cambio)
  async function sincronizarSuscripcion() {
    if (!soportaPush || Notification.permission !== "granted") return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const ok = store.get("apd.subOk", null);
      if (!sub) { if (ok) { store.del("apd.subOk"); render(); } return; }
      if (!ok || ok.perfil !== S.perfil || Date.now() - ok.t > 3 * 86400000 || ok.ep !== sub.endpoint) {
        await publicarSuscripcion(sub);
        store.set("apd.subOk", { perfil: S.perfil, t: ok && ok.perfil === S.perfil && ok.ep === sub.endpoint ? ok.t : Date.now(), ep: sub.endpoint });
        render();
      }
    } catch (e) { console.warn(e); }
  }

  async function desactivarNotis() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await publicarSuscripcion(sub, "baja").catch(() => {}); await sub.unsubscribe(); }
    } catch (e) { console.warn(e); }
    store.del("apd.subOk");
    toast("Avisos desactivados en este dispositivo");
    render();
  }

  // ---------- hojas (dialogs) ----------
  const sheet = $("#sheet");
  function abrirSheet(html, bind) {
    sheet.innerHTML = `<div class="sheet-in">${html}</div>`;
    bind && bind(sheet);
    sheet.querySelectorAll("[data-close]").forEach((b) => b.onclick = () => sheet.close());
    sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
    sheet.showModal();
  }
  function abrirPerfiles() {
    abrirSheet(`
      <h2>Perfil</h2><p>Cada perfil ve y recibe solo las ofertas de sus incumbencias.</p>
      <div class="pick">${S.perfiles.map((p) => `
        <button data-perfil="${esc(p.slug)}" ${p.slug === S.perfil ? 'style="border-color:var(--primary)"' : ""}>
          <span class="avatar">${esc(inicial(p.nombre))}</span>
          <span><b>${esc(p.nombre)}${p.slug === S.perfil ? " ✓" : ""}</b><small>${esc(p.titulo || "")}${p.titulo ? " · " : ""}${esc(p.distritos.join(", "))}</small></span>
        </button>`).join("")}</div>
      <div class="row"><button class="btn btn-ghost" data-share>${ico("share")}Compartir app</button><button class="btn btn-primary" data-close>Listo</button></div>`,
    (el) => {
      el.querySelectorAll("[data-perfil]").forEach((b) => b.onclick = () => { sheet.close(); if (b.dataset.perfil !== S.perfil) elegirPerfil(b.dataset.perfil); });
      el.querySelector("[data-share]").onclick = compartir;
    });
  }
  function abrirNotis() {
    abrirSheet(`
      <h2>Avisos activados</h2>
      <p>Este dispositivo recibe una notificación cuando aparece una oferta nueva para <b>${esc(perfilActual().nombre)}</b>.</p>
      <div class="row">
        <button class="btn btn-ghost" data-off>${ico("bellOff")}Desactivar</button>
        <button class="btn btn-ghost" data-test>Probar</button>
        <button class="btn btn-primary" data-close>Listo</button>
      </div>`,
    (el) => {
      el.querySelector("[data-off]").onclick = () => { sheet.close(); desactivarNotis(); };
      el.querySelector("[data-test]").onclick = async () => {
        const reg = await navigator.serviceWorker.ready;
        reg.showNotification("Nueva oferta: Ejemplo de prueba", { body: "Morón · Curso 1°1 · Turno Tarde\nCierra mañana 07:30", icon: "icons/icon-192.png", badge: "icons/badge-72.png", tag: "apd-test" });
      };
    });
  }
  function abrirAyudaNotis(st) {
    const t = { "ios-instalar": "Primero instalá la app desde Safari: Compartir → Agregar a inicio. Después abrila desde el ícono y activá los avisos.",
      bloqueado: "Las notificaciones están bloqueadas para este sitio. Habilitalas en los ajustes del navegador y recargá.",
      "no-soportado": "Este navegador no admite notificaciones. Usá Chrome en Android o Safari en iPhone (iOS 16.4+)." }[st];
    abrirSheet(`<h2>Notificaciones</h2><p>${t}</p><div class="row"><button class="btn btn-primary" data-close>Entendido</button></div>`);
  }
  async function compartir() {
    const url = new URL(location.pathname, location.origin).href;
    const data = { title: "Alertas APD", text: "Ofertas de Actos Públicos Digitales según tus incumbencias", url };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(url); toast("Link copiado"); }
    } catch { /* cancelado */ }
  }

  // ---------- varios ----------
  let tt;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2600);
  }
  function enfocarHash() {
    const h = location.hash.slice(1);
    if (h === "nuevas") { S.filtro = "nuevas"; render(); return; }
    const el = document.getElementById(h);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("flash"); }
  }
  addEventListener("hashchange", enfocarHash);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.perfil) cargar().catch(() => {}); });
  navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.tipo === "abrir" && e.data.url) { location.href = e.data.url; enfocarHash(); } });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW", e));
  cargar().catch((e) => {
    console.error(e);
    app.innerHTML = `<div class="empty">${ico("inbox")}<h3>No se pudo cargar</h3><p>Revisá tu conexión y volvé a intentar.</p><p style="margin-top:14px"><button class="btn btn-primary" onclick="location.reload()">Reintentar</button></p></div>`;
  });
})();
