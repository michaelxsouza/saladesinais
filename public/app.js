
// ---- Contador de alunos online simulado ----
(function() {
  var base = 180 + Math.floor(Math.random() * 120); // 180–300
  var el = document.getElementById('online-num');
  if (!el) return;
  el.textContent = base;
  setInterval(function() {
    var delta = Math.random() < 0.5 ? 1 : -1;
    var chance = Math.random();
    if (chance > 0.7) delta *= 2;
    base = Math.max(140, Math.min(420, base + delta));
    el.textContent = base;
  }, 7000); // varia a cada 7s
})();

/* Interface da Sala de Sinais. Regras e resultados ficam em motor.js; textos e links em config.js. */
(function () {
  "use strict";
  var M = window.Motor, C = window.SALA_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var CHAVE = "sala.sessao";
  var CHAVE_JG = "sala.jg.cookie";  // cookie de sessão da Jogou Ganhou
  var local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);

  function ler(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function apagar(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- Ícones ---------- */
  var ICO = {
    casa: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    aula: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>',
    raio: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    cartao: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
    saque: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/>',
    pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
    sair: '<path d="M10 4H5v16h5"/><path d="M15 8l4 4-4 4"/><path d="M19 12H9"/>',
    tocar: '<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
  };
  function ico(n) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[n] + "</svg>";
  }
  [].forEach.call(document.querySelectorAll("i[data-ico]"), function (el) { el.innerHTML = ico(el.dataset.ico); });

  /* ---------- Links da configuração ---------- */
  [].forEach.call(document.querySelectorAll("[data-href]"), function (el) { el.href = C[el.dataset.href] || C.urlCasa || "#"; });
  if (C.instagram) { $("link-insta").href = C.instagram; $("link-insta").hidden = false; }

  /* ---------- Cilindro em SVG ---------- */
  function ponto(r, graus) {
    var a = graus * Math.PI / 180;
    return (r * Math.sin(a)).toFixed(2) + " " + (-r * Math.cos(a)).toFixed(2);
  }
  function rodaSvg(o) {
    o = o || {};
    var passo = 360 / 37, alvos = o.alvos || null, s = "";
    M.RODA.forEach(function (n, i) {
      var a0 = (i - 0.5) * passo, a1 = (i + 0.5) * passo;
      var cls = "seg " + M.cor(n);
      var eAlvo = alvos && alvos.indexOf(n) >= 0;
      if (alvos) cls += eAlvo ? " alvo" : " apagado";
      s += '<path class="' + cls + '" d="M' + ponto(100, a0) + " A100 100 0 0 1 " + ponto(100, a1) +
        " L" + ponto(70, a1) + " A70 70 0 0 0 " + ponto(70, a0) + 'Z"/>';
      s += '<text class="n' + (alvos && !eAlvo ? " apagado" : "") + '" transform="rotate(' + (i * passo).toFixed(2) + ') translate(0 -85)">' + n + "</text>";
    });
    var miolo = '<circle class="cone" r="69"/><circle class="aro-fino" r="52"/>';
    if (o.ultimo == null) {
      miolo += '<path class="raio" d="M0 -30V30M-30 0H30"/><circle class="miolo" r="9"/>';
    } else {
      miolo += '<circle class="bola" r="4.5" cx="' + ponto(61, M.RODA.indexOf(o.ultimo) * passo).split(" ")[0] +
        '" cy="' + ponto(61, M.RODA.indexOf(o.ultimo) * passo).split(" ")[1] + '"/>' +
        '<text class="centro-r" y="-22">ÚLTIMO</text><text class="centro-n" y="2">' + o.ultimo + "</text>";
    }
    return '<svg class="roda" viewBox="-108 -108 216 216" role="img" aria-label="' + esc(o.rotulo || "Cilindro da roleta") + '">' +
      '<circle r="106" fill="#0b0d0c"/><circle class="aro" r="104"/>' + s + miolo + "</svg>";
  }
  $("roda-login").innerHTML = rodaSvg();
  $("roda-heroi").innerHTML = rodaSvg();

  /* ---------- Cadastro / entrada ---------- */
  function mascaraZap(v) {
    var d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d.length ? "(" + d : "";
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  }
  // ── Login com conta Jogou Ganhou ──────────────────────────────────────────
  $("form-login").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = ($("email-campo") ? $("email-campo").value.trim() : "");
    var senha = ($("senha-campo") ? $("senha-campo").value : "");
    $("erro").textContent = "";
    if (!email || email.indexOf("@") < 0) { $("erro").textContent = "Digite um e-mail válido."; $("email-campo") && $("email-campo").focus(); return; }
    if (!senha) { $("erro").textContent = "Digite sua senha."; $("senha-campo") && $("senha-campo").focus(); return; }

    var btn = $("btn-entrar"); btn.disabled = true; btn.textContent = "Entrando…";
    fetch("/api/jg?acao=login", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: email, senha: senha }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok && j.cookie) {
          gravar(CHAVE_JG, j.cookie);
          var nomeJG = (j.usuario && j.usuario.nome) ? j.usuario.nome : email.split("@")[0];
          return entrar({ nome: nomeJG, token: j.cookie, expira: Date.now() + 8 * 3600e3 });
        }
        $("erro").textContent = (j && j.mensagem) || "E-mail ou senha incorretos.";
      })
      .catch(function () {
        if (local) return entrar({ nome: "Aluno", demo: true, token: "local", expira: Date.now() + 864e5 });
        $("erro").textContent = "Sem conexão. Tente de novo em instantes.";
      })
      .then(function () { btn.disabled = false; btn.textContent = "Entrar na sala"; });
  });
  function entrar(s) {
    gravar(CHAVE, { nome: s.nome || "Aluno", token: s.token, expira: s.expira, demo: !!s.demo });
    abrirSala();
    // Buscar dados JG após login
    var jgTok = ler(CHAVE_JG);
    if (jgTok) { buscarUsuarioJG(jgTok); buscarCarteiraJG(jgTok); }
  }
  function sair() {
    var jgTok = ler(CHAVE_JG);
    if (jgTok) {
      // Logout na JG (fire-and-forget)
      fetch("/api/jg?acao=logout", { method: "POST", headers: { "content-type": "application/json", "x-jg-cookie": jgTok }, body: JSON.stringify({}) }).catch(function () {});
    }
    clearInterval(pingInterval);
    jgSessionId = null;
    apagar(CHAVE);
    localStorage.removeItem(CHAVE_JG);
    location.hash = "";
    location.reload();
  }
  $("sair").addEventListener("click", sair);
  $("sair2").addEventListener("click", sair);

  /* ---------- Aulas bloqueadas ---------- */
  var TRAVADAS = !!C.aulasBloqueadas;
  var MSG_TRAVA = "As aulas estão bloqueadas por enquanto. Serão liberadas em breve.";
  if (TRAVADAS) {
    document.body.classList.add("aulas-travadas");
    [].forEach.call(document.querySelectorAll('[data-rota="aulas"]'), function (el) {
      el.insertAdjacentHTML("beforeend", '<i class="trava" data-ico="cadeado">' + ico("cadeado") + "</i>");
      el.setAttribute("aria-disabled", "true");
    });
    document.addEventListener("click", function (ev) {
      var l = ev.target.closest('a[href="#aulas"]'); if (!l) return;
      ev.preventDefault(); avisar(MSG_TRAVA);
    });
  }

  /* ---------- Navegação ---------- */
  var ROTAS = ["inicio", "aulas", "sinais", "perfil"];
  function rotear() {
    var r = location.hash.replace("#", "");
    if (ROTAS.indexOf(r) < 0) r = "inicio";
    if (r === "aulas" && TRAVADAS) { r = "inicio"; history.replaceState(null, "", "#inicio"); }
    ROTAS.forEach(function (x) { $("tela-" + x).hidden = x !== r; });
    [].forEach.call(document.querySelectorAll("[data-rota]"), function (a) {
      if (a.dataset.rota === r) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", rotear);

  /* ---------- Aulas ---------- */
  function aulasHtml(lista) {
    return lista.map(function (a, i) {
      var pronta = !!a.video && !TRAVADAS;
      return '<button class="aula" type="button" data-aula="' + i + '">' +
        '<div class="aula-capa"><span class="ordem">' + (i + 1 < 10 ? "0" : "") + (i + 1) + "</span>" +
        (pronta ? "" : '<span class="selo neutro">' + (TRAVADAS ? "Bloqueada" : "Em breve") + "</span>") +
        '<span class="tocar' + (pronta ? "" : " breve") + '">' + ico(pronta ? "tocar" : TRAVADAS ? "cadeado" : "relogio") + "</span></div>" +
        '<div class="aula-corpo"><strong>' + esc(a.titulo) + "</strong><p>" + esc(a.resumo) + "</p></div></button>";
    }).join("");
  }
  var AULAS = C.aulas || [];
  $("aulas-inicio").innerHTML = aulasHtml(AULAS.slice(0, 4));
  $("aulas-todas").innerHTML = aulasHtml(AULAS);
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-aula]"); if (!b) return;
    var a = AULAS[+b.dataset.aula];
    if (TRAVADAS) return avisar(MSG_TRAVA);
    if (!a.video || !/^https:\/\//.test(a.video)) return avisar("Esta aula ainda não foi publicada.");
    $("modal-titulo").textContent = a.titulo;
    var f = document.createElement("iframe");
    f.src = a.video; f.allow = "autoplay; fullscreen; picture-in-picture"; f.allowFullscreen = true; f.title = a.titulo;
    $("modal-video").innerHTML = ""; $("modal-video").appendChild(f);
    $("modal").hidden = false;
  });
  function fecharModal() { $("modal").hidden = true; $("modal-video").innerHTML = ""; }
  $("modal-fechar").addEventListener("click", fecharModal);
  $("modal").addEventListener("click", function (ev) { if (ev.target === $("modal")) fecharModal(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") fecharModal(); });

  var tAviso;
  function avisar(t) {
    $("aviso").textContent = t; $("aviso").hidden = false;
    clearTimeout(tAviso); tAviso = setTimeout(function () { $("aviso").hidden = true; }, 2600);
  }

  /* ---------- SSE — dados reais do WebSocket via backend ---------- */
  var intervaloTick;    // referência do setInterval de simulação
  var ultimoFim = Date.now();    // timestamp do último evento "fim" do SSE (inicia agora para countdown imediato)
  var INTERVALO_SSE = 5000; // 5 s entre ciclos (o servidor divide a resposta entre os alunos)

  function conectarSSE() {
    if (!window.EventSource) return;  // browser antigo: fica simulando
    var es = new EventSource("/api/sinais");

    es.onmessage = function (ev) {
      try {
        var d = JSON.parse(ev.data);
        // { key: "...", results: [26, 7, 32, ...] }
        if (!d || !d.key || !Array.isArray(d.results)) return;
        M.atualizarHistorico(d.key, d.results);
        atualizar();
      } catch (e) {}
    };

    // O backend fecha o stream após mandar tudo; reabre após 10 s para novas rodadas
    es.addEventListener("fim", function () {
      ultimoFim = Date.now();
      es.close();
      setTimeout(conectarSSE, document.hidden ? 20000 : INTERVALO_SSE); // aba em segundo plano consulta menos
    });

    // O servidor recusou a sessão (cookie ausente/expirado): volta para o login.
    es.addEventListener("sessao", function () {
      es.close();
      var s = ler(CHAVE);
      if (s && s.demo) return;
      apagar(CHAVE);
      localStorage.removeItem(CHAVE_JG);
      location.hash = "";
      location.reload();
    });

    es.onerror = function () {
      es.close();
      setTimeout(conectarSSE, 15000);
    };
  }

  /* ---------- Sinais ---------- */
  var mesa = M.MESAS[0], estrategia = M.ESTRATEGIAS[0];
  var ultimoHash = null, sinalVisto = null, primeira = true;
  var abertos = {}, tGreen; // sinais que estavam em jogo (para avisar o GREEN quando fecharem)

  function ficha(n, tam) { return '<span class="num ' + M.cor(n) + (tam ? " " + tam : "") + '">' + n + "</span>"; }
  function hora(ms) {
    if (!ms) return "--:--"; // resultado anterior à abertura da sala: hora desconhecida
    return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  }

  /* ---------- Mesa ao vivo — iframe com sessão JG ---------- */
  var jgSessionId = null;        // ID da sessão de jogo atual
  var mesaDoIframe = null;       // id da mesa a que o iframe aberto pertence
  var pingInterval = null;       // setInterval do ping (a cada 4 min)

  function abrirIframe(url, sessionId) {
    var wrap = $("mav-iframe-wrap");
    var iframe = $("mav-iframe");
    var banner = $("btn-abrir-mesa");
    var fecharBtn = $("btn-fechar-iframe");
    var loginJg = $("mav-login-jg");
    var rodape = document.querySelector(".sc-mesa-rodape");
    if (!wrap || !iframe) return;
    iframe.src = url;
    wrap.hidden = false;
    banner.hidden = true;
    if (loginJg) loginJg.hidden = true;
    if (rodape) rodape.hidden = true;
    if (fecharBtn) fecharBtn.hidden = false;
    // Mobile: botão fechar na sala-topo + classe para ocultar Números/AO VIVO
    var fecharMobile = $("btn-fechar-mobile");
    if (fecharMobile) fecharMobile.hidden = false;
    var salaTopo = document.querySelector(".sala-topo");
    if (salaTopo) salaTopo.classList.add("iframe-aberto");
    jgSessionId = sessionId;
    mesaDoIframe = mesa ? mesa.id : null;
    // Ping a cada 4 min (antes do limite de 5 min do servidor)
    clearInterval(pingInterval);
    pingInterval = setInterval(function () {
      var jgTok = ler(CHAVE_JG);
      if (!jgTok || !jgSessionId) { clearInterval(pingInterval); return; }
      fetch("/api/jg?acao=ping", {
        method: "POST",
        headers: { "content-type": "application/json", "x-jg-cookie": jgTok },
        body: JSON.stringify({ sessionId: jgSessionId })
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          // Se sessão encerrada pelo servidor, recarrega nova sessão automaticamente
          if (j && j.sessaoEncerrada) {
            clearInterval(pingInterval);
            jgSessionId = null;
            abrirSessaoJogo();
          }
        })
        .catch(function () {});
    }, 4 * 60 * 1000);
  }

  function fecharIframe() {
    var wrap = $("mav-iframe-wrap");
    var iframe = $("mav-iframe");
    var banner = $("btn-abrir-mesa");
    var fecharBtn = $("btn-fechar-iframe");
    var rodape = document.querySelector(".sc-mesa-rodape");
    clearInterval(pingInterval);
    jgSessionId = null;
    if (iframe) iframe.src = "";
    if (wrap) wrap.hidden = true;
    if (banner) banner.hidden = false;
    if (rodape) rodape.hidden = false;
    if (fecharBtn) fecharBtn.hidden = true;
    // Mobile: esconde botão fechar e restaura sala-topo
    var fecharMobile = $("btn-fechar-mobile");
    if (fecharMobile) fecharMobile.hidden = true;
    var salaTopo = document.querySelector(".sala-topo");
    if (salaTopo) salaTopo.classList.remove("iframe-aberto");
  }

  function abrirSessaoJogo() {
    var jgTok = ler(CHAVE_JG);
    if (!jgTok || !mesa || !mesa.gameId) return; // sem gameId não dá para abrir a sessão (evita abrir a mesa errada)
    var banner = $("btn-abrir-mesa");
    var btnTxt = $("mav-btn-txt");
    var loginJg = $("mav-login-jg");
    var rodape = document.querySelector(".sc-mesa-rodape");
    // Esconde imediatamente o banner e o rodapé enquanto carrega
    if (banner) banner.hidden = true;
    if (loginJg) loginJg.hidden = true;
    if (rodape) rodape.hidden = true;
    if (btnTxt) btnTxt.textContent = "Abrindo mesa…";
    fetch("/api/jg?acao=jogar", {
      method: "POST",
      headers: { "content-type": "application/json", "x-jg-cookie": jgTok },
      body: JSON.stringify({ gameId: mesa.gameId, device: /Mobi/i.test(navigator.userAgent) ? "mobile" : "desktop" })
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (banner) banner.removeAttribute("aria-busy");
        if (j && j.ok && j.url) {
          abrirIframe(j.url, j.sessionId);
        } else if (j && j.mensagem) {
          // Erro: mostra banner de volta
          if (banner) banner.hidden = false;
          if (rodape) rodape.hidden = false;
          if (btnTxt) btnTxt.textContent = "Abrir mesa ↗";
          avisar(j.mensagem);
          // 401 = sessão JG expirou, precisa logar de novo
          if (j.mensagem && j.mensagem.indexOf("expirada") >= 0) {
            apagar(CHAVE_JG);
          }
        } else {
          if (banner) banner.hidden = false;
          if (rodape) rodape.hidden = false;
          if (btnTxt) btnTxt.textContent = "Abrir mesa ↗";
        }
      })
      .catch(function () {
        // Fallback: mostra banner de volta e abre URL direta
        if (banner) banner.hidden = false;
        if (rodape) rodape.hidden = false;
        if (btnTxt) btnTxt.textContent = "Abrir mesa ↗";
        window.open(mesa.url || C.urlCasa || "https://jogouganhou.io", "_blank", "noopener");
      });
  }

  function atualizarIframeMesa() {
    var linkBtn = $("btn-abrir-mesa");
    var nomeEl = $("mesa-ao-vivo-nome");
    var labelEl = $("mesa-ao-vivo-label");
    var loginJg = $("mav-login-jg");
    if (!mesa) return;
    // Atualiza textos do banner
    if (nomeEl) nomeEl.textContent = mesa.nome;
    if (labelEl) labelEl.textContent = "Abrir " + mesa.nome;
    // Link fallback (caso JS falhe ou usuário não esteja logado na JG)
    var url = mesa.url || C.urlCasa || "https://jogouganhou.io";
    if (linkBtn) linkBtn.href = url;
    // Se tiver sessão JG ativa, abre o iframe automaticamente
    var jgTok = ler(CHAVE_JG);
    if (jgTok && (!jgSessionId || mesaDoIframe !== mesa.id)) {
      if (loginJg) loginJg.hidden = true;
      fecharIframe();
      if (linkBtn) linkBtn.hidden = false;
      abrirSessaoJogo(); // sem gameId não faz nada: fica o banner com o link da casa
    } else if (!jgTok) {
      // Sem token JG: esconde banner e mostra form de login inline
      if (linkBtn) linkBtn.hidden = true;
      if (loginJg) loginJg.hidden = false;
    }
  }

  // Login JG inline (dentro da sala, sem redirecionar)
  var formJgInline = $("form-jg-inline");
  if (formJgInline) {
    formJgInline.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = $("jg-email-inline") ? $("jg-email-inline").value.trim() : "";
      var senha = $("jg-senha-inline") ? $("jg-senha-inline").value : "";
      var erroEl = $("jg-erro-inline");
      var btn = $("jg-btn-inline");
      if (!email || !senha) return;
      if (btn) { btn.disabled = true; btn.textContent = "Entrando…"; }
      if (erroEl) erroEl.textContent = "";
      fetch("/api/jg?acao=login", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email, senha: senha }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (btn) { btn.disabled = false; btn.textContent = "Entrar e abrir mesa"; }
          if (j && j.ok && j.cookie) {
            gravar(CHAVE_JG, j.cookie);
            var loginJg = $("mav-login-jg");
            var linkBtn = $("btn-abrir-mesa");
            if (loginJg) loginJg.hidden = true;
            if (linkBtn) linkBtn.hidden = false;
            abrirSessaoJogo();
          } else {
            if (erroEl) erroEl.textContent = (j && j.mensagem) || "E-mail ou senha incorretos.";
          }
        })
        .catch(function () {
          if (btn) { btn.disabled = false; btn.textContent = "Entrar e abrir mesa"; }
          if (erroEl) erroEl.textContent = "Sem conexão. Tente de novo.";
        });
    });
  }

  // Clique no banner abre sessão (em vez de seguir o href)
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("#btn-abrir-mesa"); if (!b) return;
    var jgTok = ler(CHAVE_JG);
    if (!jgTok || !mesa.gameId) return; // sem sessão JG ou sem gameId, o link padrão abre a mesa na casa
    ev.preventDefault();
    abrirSessaoJogo();
  });

  // Fechar iframe (botão do sc-mesa-topo no desktop e botão mobile na sala-topo)
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("#btn-fechar-iframe, #btn-fechar-mobile"); if (!b) return;
    fecharIframe();
  });

  function montarControles() {
    $("abas").innerHTML = M.MESAS.map(function (m) {
      return '<button class="aba" role="tab" type="button" data-mesa="' + m.id + '" aria-selected="' + (m === mesa) + '">' + esc(m.nome) + "</button>";
    }).join("");
    $("estrategia").innerHTML = M.ESTRATEGIAS.map(function (e) {
      return '<option value="' + e.id + '"' + (e === estrategia ? " selected" : "") + ">" + esc(e.nome) + "</option>";
    }).join("");
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-mesa]"); if (!b) return;
    mesa = M.MESAS.filter(function (m) { return m.id === b.dataset.mesa; })[0];
    montarControles(); redesenhar(); atualizarIframeMesa();
    if (b.classList.contains("mesa")) location.hash = "sinais";
  });
  $("estrategia").addEventListener("change", function () {
    estrategia = M.ESTRATEGIAS.filter(function (e) { return e.id === $("estrategia").value; })[0]; redesenhar();
  });

  /* -- Dropdown estratégia customizado -- */
  (function () {
    var btn = $("estr-btn"), list = $("estr-list"), label = $("estr-label"), sel = $("estrategia");
    if (!btn || !list) return;

    function sincronizarList() {
      var opts = sel.querySelectorAll("option");
      if (!opts.length) return;
      list.innerHTML = "";
      opts.forEach(function (op) {
        var li = document.createElement("li");
        li.textContent = op.textContent;
        li.setAttribute("role","option");
        li.setAttribute("data-val", op.value);
        li.setAttribute("aria-selected", op.selected ? "true" : "false");
        if (op.selected && label) label.textContent = op.textContent;
        li.addEventListener("click", function () {
          sel.value = op.value;
          sel.dispatchEvent(new Event("change"));
          list.querySelectorAll("li").forEach(function(x){ x.setAttribute("aria-selected","false"); });
          li.setAttribute("aria-selected","true");
          if (label) label.textContent = op.textContent;
          fechar();
        });
        list.appendChild(li);
      });
    }

    function abrir() {
      sincronizarList();
      list.hidden = false;
      btn.setAttribute("aria-expanded","true");
    }
    function fechar() {
      list.hidden = true;
      btn.setAttribute("aria-expanded","false");
    }

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      list.hidden ? abrir() : fechar();
    });
    document.addEventListener("click", function () { fechar(); });
    list.addEventListener("click", function (e) { e.stopPropagation(); });

    // sincroniza ao popular o select pelo motor (MutationObserver)
    new MutationObserver(function () { sincronizarList(); })
      .observe(sel, { childList: true });
  })();
  /* -- fim dropdown customizado -- */
  function redesenhar() { ultimoHash = null; primeira = true; abertos = {}; atualizar(); }

  function bip() {
    try {
      var A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain();
      o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.25);
    } catch (e) {}
  }

  function bipGreen() {
    try {
      var A = window.AudioContext || window.webkitAudioContext, a = new A(), g = a.createGain();
      g.gain.value = 0.08; g.connect(a.destination);
      [880, 1320].forEach(function (f, i) {
        var o = a.createOscillator(); o.frequency.value = f; o.connect(g);
        o.start(a.currentTime + i * 0.14); o.stop(a.currentTime + i * 0.14 + 0.16);
      });
    } catch (e) {}
  }

  // Aviso grande de GREEN com o número que saiu
  function mostrarGreen(x) {
    var el = $("green-aviso"); if (!el) return;
    el.innerHTML = ficha(x.numero, "g") +
      '<div><b>GREEN!</b><small>' + (x.estr ? esc(x.estr) + " · " : "") + "saiu o " + x.numero +
      " na " + x.tentativa + "ª tentativa</small></div>";
    el.hidden = false; el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    clearTimeout(tGreen); tGreen = setTimeout(function () { el.hidden = true; }, 8000);
    if ($("som").checked) bipGreen();
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  }

  function avisarResultados(sinais) {
    sinais.forEach(function (x) {
      if (x.status === "ativo") { abertos[x.id] = true; return; }
      if (!abertos[x.id]) return;
      delete abertos[x.id];
      if (x.status === "green") mostrarGreen(x);
    });
  }

  /* Pano (mesa de apostas). */
  function panoHtml(s, ultimo) {
    var fichas = s ? s.fichasEm : [], cobertos = s ? s.alvos : [], html = "";
    function cel(id, texto, classes, estilo, coberto) {
      var tem = fichas.indexOf(id) >= 0;
      return '<div class="cel ' + classes + (tem ? " ficha" : "") + (s && !tem && !coberto ? " fora" : "") +
        (coberto && !tem ? " coberto" : "") + '" style="' + estilo + '">' + texto + (tem ? '<i class="marca"></i>' : "") + "</div>";
    }
    html += cel("n0", "0", "verde" + (ultimo === 0 ? " ultimo" : ""), "grid-column:1;grid-row:1/4", cobertos.indexOf(0) >= 0);
    for (var linha = 0; linha < 3; linha++) {
      for (var col = 1; col <= 12; col++) {
        var n = col * 3 - linha;
        html += cel("n" + n, n, M.cor(n) + (ultimo === n ? " ultimo" : ""), "grid-column:" + (col + 1) + ";grid-row:" + (linha + 1), cobertos.indexOf(n) >= 0);
      }
      html += cel("c" + (3 - linha), "2:1", "grupo", "grid-column:14;grid-row:" + (linha + 1), false);
    }
    for (var d2 = 1; d2 <= 3; d2++)
      html += cel("d" + d2, d2 + "ª dúzia", "grupo", "grid-column:" + ((d2 - 1) * 4 + 2) + "/span 4;grid-row:4", false);
    return html;
  }
  function panoLegenda(s) {
    if (!s) return "Quando sair um sinal, as fichas aparecem aqui nos lugares certos.";
    if (!s.aposta) return "Coloque 1 ficha em cada número marcado: " + s.alvos.join(", ") + ".";
    return "Coloque 1 ficha em cada casa marcada: " + s.aposta.join(", ") + ". Números cobertos: " +
      s.alvos.slice().sort(function (x, y) { return x - y; }).join(", ") + ".";
  }

  function desenharInicio(todas) {
    $("mesas-grade").innerHTML = todas.map(function (x) {
      var d = x.dados, vivo = !!d.ativo;
      var tagReal = d.modoReal ? '<span class="selo verde" title="Dados ao vivo">AO VIVO</span>' : "";
      return '<button class="mesa' + (vivo ? " viva" : "") + '" type="button" data-mesa="' + x.mesa.id + '">' +
        '<div class="mesa-topo"><strong>' + esc(x.mesa.nome) + (x.mesa.provedor ? "<small>" + esc(x.mesa.provedor) + "</small>" : "") + '</strong>' +
        '<span class="selo ' + (vivo ? "green" : "neutro") + '">' + (vivo ? "Sinal ativo" : "Analisando") + "</span>" + tagReal + "</div>" +
        '<div class="mesa-nums">' + d.ultimos.slice(0, 7).map(function (n) { return ficha(n, "p"); }).join("") + "</div>" +
        '<div class="mesa-pe"><span>Hoje: <b>' + d.placar.greens + "</b> green · <b>" + d.placar.reds + "</b> red</span><span>" +
        (d.placar.taxa === null ? "" : d.placar.taxa + "%") + "</span></div></button>";
    }).join("");
    $("menu-ponto").hidden = !todas.some(function (x) { return x.dados.ativo; });
  }

  function desenharSinais(d) {
    var s = d.ativo;
    $("sinal").classList.toggle("vivo", !!s);
    $("sinal-mesa").textContent = mesa.nome + (mesa.provedor ? " · " + mesa.provedor : "");
    // Botão Jogar: se tiver token JG e gameId, abre via API; senão usa URL direta
    var jgTok = ler(CHAVE_JG);
    if (jgTok && mesa.gameId) {
      $("btn-jogar").removeAttribute("href");
      $("btn-jogar").onclick = function (ev) {
        ev.preventDefault();
        var btn = $("btn-jogar");
        btn.setAttribute("aria-busy", "true");
        btn.style.opacity = "0.6";
        fetch("/api/jg?acao=jogar", {
          method: "POST",
          headers: { "content-type": "application/json", "x-jg-cookie": jgTok },
          body: JSON.stringify({ gameId: mesa.gameId })
        })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            btn.removeAttribute("aria-busy");
            btn.style.opacity = "";
            if (j && j.ok && j.url) {
              window.open(j.url, "_blank", "noopener");
            } else {
              window.open(mesa.url || C.urlCasa || "https://jogouganhou.io", "_blank", "noopener");
            }
          })
          .catch(function () {
            btn.removeAttribute("aria-busy");
            btn.style.opacity = "";
            window.open(mesa.url || C.urlCasa || "https://jogouganhou.io", "_blank", "noopener");
          });
      };
    } else {
      $("btn-jogar").onclick = null;
      $("btn-jogar").href = mesa.url || C.urlCasa || "#";
    }
    var btnJogarTxt = $("btn-jogar-txt"); if (btnJogarTxt) btnJogarTxt.textContent = "Jogar na " + mesa.nome;
    var rodaEl = $("roda-sinal");
    if (rodaEl) rodaEl.innerHTML = rodaSvg({
      alvos: s ? s.alvos : null, ultimo: d.ultimos[0],
      rotulo: s ? "Cilindro com a entrada: " + (s.aposta || s.alvos).join(", ") : "Cilindro, último número " + d.ultimos[0]
    });
    if (s) {
      // --- Novo layout: mostrar bloco entrada, ocultar analisando ---
      var scBadge = $("sc-badge-estado");
      if (scBadge) { scBadge.textContent = "● ENTRADA"; scBadge.className = "sc-badge-estado entrada"; }
      var scAnalisando = $("sc-analisando");
      if (scAnalisando) scAnalisando.style.display = "none";
      var scExtra = $("sc-extra");
      if (scExtra) scExtra.style.display = "flex";
      var scBarra = $("sc-barra-wrap");
      if (scBarra) scBarra.style.display = "block";
      var scDados = $("sc-dados");
      if (scDados) scDados.style.display = "grid";
      // proteção
      var prot = (s.protecao || (typeof estrategia !== 'undefined' && estrategia.protecao) || '');
      var protTxt = $("sc-protecao-txt");
      if (protTxt) protTxt.textContent = prot ? 'Proteção: ' + prot : '';
      // caixa APOSTAR EM
      var caixaEl = document.getElementById('caixa-apostar');
      var caixaNums = document.getElementById('caixa-apostar-nums');
      if (caixaEl && caixaNums) {
        var numeros = s.aposta || s.alvos || [];
        caixaNums.textContent = numeros.join(', ');
        caixaEl.style.display = 'block';
      }
      var fichasEl = $("fichas");
      if (fichasEl) {
        fichasEl.style.display = 'flex';
        fichasEl.innerHTML = s.aposta
          ? s.aposta.map(function (t) { return '<span class="aposta">' + esc(t) + "</span>"; }).join("")
          : s.alvos.map(function (n) { return ficha(n, "g"); }).join("");
      }
      $("tentativa").textContent = s.tentativa + " de " + (s.tentativas || estrategia.tentativas);
      $("qtd-fichas").textContent = (s.aposta || s.alvos).length;
    } else {
      // --- Novo layout: mostrar analisando, ocultar entrada ---
      var scBadge2 = $("sc-badge-estado");
      if (scBadge2) { scBadge2.textContent = "⟳ ANALISANDO"; scBadge2.className = "sc-badge-estado"; }
      var scAnalisando2 = $("sc-analisando");
      if (scAnalisando2) scAnalisando2.style.display = "block";
      var scExtra2 = $("sc-extra");
      if (scExtra2) scExtra2.style.display = "none";
      var scBarra2 = $("sc-barra-wrap");
      if (scBarra2) scBarra2.style.display = "none";
      var scDados2 = $("sc-dados");
      if (scDados2) scDados2.style.display = "none";
      var caixaEl2 = document.getElementById('caixa-apostar');
      if (caixaEl2) caixaEl2.style.display = 'none';
      var fichasEl2 = $("fichas");
      if (fichasEl2) fichasEl2.style.display = 'none';
      $("motivo").textContent = estrategia.descricao;
      $("tentativa").textContent = "–"; $("qtd-fichas").textContent = "–";
    }
    var panoEl = $("pano"); if (panoEl) panoEl.innerHTML = panoHtml(s, d.ultimos[0]);
    var panoLeg = $("pano-legenda"); if (panoLeg) panoLeg.textContent = panoLegenda(s);
    $("ultimos").innerHTML = d.ultimos.map(function (n) { return ficha(n); }).join("");
    $("p-green").textContent = d.placar.greens;
    $("p-red").textContent = d.placar.reds;
    $("p-taxa").textContent = d.placar.taxa === null ? "–" : d.placar.taxa + "%";

    // Fonte de dados
    var el = $("fonte-dados");
    if (el) {
      el.textContent = d.modoReal ? "• Dados ao vivo" : "• Simulação";
      el.className = d.modoReal ? "fonte-viva" : "fonte-sim";
    }

    var lista = d.sinais.slice(0, 40);
    $("hist").innerHTML = lista.length ? lista.map(function (x) {
      var selo = x.status === "green" ? "Green " + x.tentativa + "ª" : x.status === "red" ? "Red" : "Em jogo";
      var saiu = x.status === "ativo" ? "" : " → <b>" + x.numero + "</b>";
      return '<li><time class="hist-hora">' + hora(x.hora) + '</time><span class="hist-nums alvos">' + (estrategia.composta && x.estr ? "<b>" + esc(x.estr) + "</b> · " : "") + (x.aposta ? x.aposta.join(" + ") : x.alvos.join(" · ")) + saiu +
        '</span><span class="hist-selo selo ' + x.status + '">' + selo + "</span></li>";
    }).join("") : '<li class="vazio">Nenhum sinal ainda hoje nesta mesa.</li>';

    avisarResultados(d.sinais);
    var id = s ? s.id : null;
    if (!primeira && id && id !== sinalVisto) {
      if ($("som").checked) bip();
      if (navigator.vibrate) navigator.vibrate(200);
    }
    sinalVisto = id; primeira = false;
  }

  function atualizar() {
    var agora = Date.now(), r = M.rodadaAtual(agora);
    // Hash rápido: evita re-render se nada mudou
    var hist0 = mesa.wsKey ? (M.histReal[mesa.wsKey] || [])[0] : undefined;
    var hashKey = r + "|" + hist0;
    if (hashKey !== ultimoHash) {
      ultimoHash = hashKey;
      var todas = M.MESAS.map(function (m) { return { mesa: m, dados: M.analisar(m, estrategia, agora) }; });
      desenharInicio(todas);
      desenharSinais(todas.filter(function (x) { return x.mesa === mesa; })[0].dados);
      // Bloco monitoramento
      var scRoletas = $("sc-roletas-cnt");
      if (scRoletas) scRoletas.textContent = M.MESAS.length;
      var scEmAnalise = $("sc-em-analise");
      if (scEmAnalise) scEmAnalise.textContent = todas.filter(function (x) { return x.dados.ativo; }).length;
    }
    // Contagem regressiva
    var d = M.analisar(mesa, estrategia, agora);
    if (!d.modoReal) {
      var falta = (r + 2) * M.PERIODO - agora;
      $("contagem").textContent = Math.ceil(falta / 1000) + "s";
      $("barra").style.width = (100 - (falta / M.PERIODO) * 100) + "%";
    } else if (ultimoFim > 0) {
      // Modo real: mostra countdown até o próximo ciclo SSE
      var decorrido = agora - ultimoFim;
      var faltaSSE = INTERVALO_SSE - decorrido;
      if (faltaSSE > 0) {
        $("contagem").textContent = Math.ceil(faltaSSE / 1000) + "s";
        $("barra").style.width = ((faltaSSE / INTERVALO_SSE) * 100) + "%";
      } else {
        $("contagem").textContent = "⟳";
        $("barra").style.width = "100%";
      }
    } else {
      $("contagem").textContent = "AO VIVO";
      $("barra").style.width = "0%";
    }
  }

  /* ---------- Abrir ---------- */
  function buscarUsuarioJG(tok) {
    fetch("/api/jg?acao=me", { headers: { "x-jg-cookie": tok } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) return;
        var u = j.usuario || {};
        if ($("perfil-nome")) $("perfil-nome").textContent = u.name || u.nome || $("perfil-nome").textContent;
        if ($("perfil-email")) $("perfil-email").textContent = u.email || "";
        if ($("perfil-avatar") && (u.avatar || u.photo)) $("perfil-avatar").src = u.avatar || u.photo;
      })
      .catch(function () {});
  }

  function buscarCarteiraJG(tok) {
    fetch("/api/jg?acao=carteira", { headers: { "x-jg-cookie": tok } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) return;
        var c = j.carteira || {};
        var saldo = parseFloat(c.balance ?? c.saldo ?? 0);
        var bonus = parseFloat(c.bonus ?? c.bonus_balance ?? 0);
        var moeda = c.currency || c.moeda || "BRL";
        var fmt = function (v) { return "R$ " + v.toFixed(2).replace(".", ","); };
        // Sidebar saldo
        if ($("saldo-valor")) $("saldo-valor").textContent = fmt(saldo);
        if ($("saldo-linha")) $("saldo-linha").hidden = false;
        // Painel carteira no perfil
        if ($("cw-saldo")) $("cw-saldo").textContent = fmt(saldo);
        if ($("cw-bonus")) $("cw-bonus").textContent = fmt(bonus);
        if ($("cw-moeda")) $("cw-moeda").textContent = moeda;
        if ($("painel-carteira")) $("painel-carteira").hidden = false;
        // Links de depósito
        var urlDep = c.deposit_url || c.url_deposito || "https://jogouganhou.io/depositar";
        [$("btn-depositar"), $("btn-depositar2")].forEach(function (el) {
          if (!el) return;
          el.href = urlDep;
        });
      })
      .catch(function () {});
  }

  function abrirSala() {
    var s = ler(CHAVE);
    if (!s || !s.token || (s.expira && s.expira < Date.now())) { apagar(CHAVE); return; }
    $("login").hidden = true; $("app").hidden = false;
    var nome = s.nome || "Aluno";
    $("nome").textContent = nome; $("heroi-nome").textContent = nome; $("perfil-nome").textContent = nome;
    $("avatar").textContent = $("perfil-avatar").textContent = nome.charAt(0).toUpperCase();
    $("perfil-acesso").textContent = s.demo ? "Acesso de demonstração." : "Cadastro ativo na sala de sinais.";
    montarControles(); rotear(); atualizar(); atualizarIframeMesa();
    intervaloTick = setInterval(atualizar, 500);
    conectarSSE();
    // Restaurar dados JG se tiver token salvo
    var jgTok = ler(CHAVE_JG);
    if (jgTok) { buscarUsuarioJG(jgTok); buscarCarteiraJG(jgTok); }
  }
  abrirSala();
})();
