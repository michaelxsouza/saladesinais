/* Interface da Sala de Sinais. Regras e resultados ficam em motor.js; textos e links em config.js. */
(function () {
  "use strict";
  var M = window.Motor, C = window.SALA_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var CHAVE = "sala.sessao";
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
  $("zap-campo").addEventListener("input", function () { this.value = mascaraZap(this.value); });

  $("form-login").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nome = $("nome-campo").value.replace(/\s+/g, " ").trim();
    var zap = $("zap-campo").value.replace(/\D/g, "");
    $("erro").textContent = "";
    if (nome.length < 2) { $("erro").textContent = "Digite seu nome."; $("nome-campo").focus(); return; }
    if (zap.length < 10 || zap.length > 11) { $("erro").textContent = "Digite seu WhatsApp com DDD."; $("zap-campo").focus(); return; }

    var btn = $("btn-entrar"); btn.disabled = true; btn.textContent = "Entrando…";
    fetch("/api/entrar", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ nome: nome, whatsapp: zap, site: $("site-campo").value }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) return entrar(j);
        $("erro").textContent = (j && j.mensagem) || "Não foi possível concluir o cadastro agora.";
      })
      .catch(function () {
        if (local) return entrar({ nome: nome.split(" ")[0], demo: true, token: "local", expira: Date.now() + 864e5 });
        $("erro").textContent = "Sem conexão com o servidor. Tente de novo em instantes.";
      })
      .then(function () { btn.disabled = false; btn.textContent = "Entrar na sala"; });
  });
  function entrar(s) {
    gravar(CHAVE, { nome: s.nome || "Aluno", token: s.token, expira: s.expira, demo: !!s.demo });
    abrirSala();
  }
  function sair() { apagar(CHAVE); location.hash = ""; location.reload(); }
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
      es.close();
      setTimeout(conectarSSE, 10000);
    });

    es.onerror = function () {
      es.close();
      setTimeout(conectarSSE, 15000);
    };
  }

  /* ---------- Sinais ---------- */
  var mesa = M.MESAS[0], estrategia = M.ESTRATEGIAS[0];
  var ultimoHash = null, sinalVisto = null, primeira = true;

  function ficha(n, tam) { return '<span class="num ' + M.cor(n) + (tam ? " " + tam : "") + '">' + n + "</span>"; }
  function hora(ms) {
    return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  }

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
    montarControles(); redesenhar();
    if (b.classList.contains("mesa")) location.hash = "sinais";
  });
  $("estrategia").addEventListener("change", function () {
    estrategia = M.ESTRATEGIAS.filter(function (e) { return e.id === $("estrategia").value; })[0]; redesenhar();
  });
  function redesenhar() { ultimoHash = null; primeira = true; atualizar(); }

  function bip() {
    try {
      var A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain();
      o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.25);
    } catch (e) {}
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
    $("btn-jogar").href = mesa.url || C.urlCasa || "#";
    $("btn-jogar-txt").textContent = "Jogar na " + mesa.nome;
    $("roda-sinal").innerHTML = rodaSvg({
      alvos: s ? s.alvos : null, ultimo: d.ultimos[0],
      rotulo: s ? "Cilindro com a entrada: " + (s.aposta || s.alvos).join(", ") : "Cilindro, último número " + d.ultimos[0]
    });
    if (s) {
      $("estado-txt").textContent = "Entrada confirmada";
      $("motivo").textContent = s.motivo.charAt(0).toUpperCase() + s.motivo.slice(1) + ".";
      $("fichas").innerHTML = s.aposta
        ? s.aposta.map(function (t) { return '<span class="aposta">' + esc(t) + "</span>"; }).join("")
        : s.alvos.map(function (n) { return ficha(n, "g"); }).join("");
      $("tentativa").textContent = s.tentativa + " de " + estrategia.tentativas;
      $("qtd-fichas").textContent = (s.aposta || s.alvos).length;
    } else {
      $("estado-txt").textContent = "Analisando a mesa";
      $("motivo").textContent = estrategia.descricao;
      $("fichas").innerHTML = '<span class="vazio">Os números da entrada aparecem aqui quando o sinal sair.</span>';
      $("tentativa").textContent = "–"; $("qtd-fichas").textContent = "–";
    }
    $("pano").innerHTML = panoHtml(s, d.ultimos[0]);
    $("pano-legenda").textContent = panoLegenda(s);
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
      return "<li><time>" + hora(x.hora) + '</time><span class="alvos">' + (x.aposta ? x.aposta.join(" + ") : x.alvos.join(" · ")) + saiu +
        '</span><span class="selo ' + x.status + '">' + selo + "</span></li>";
    }).join("") : '<li class="vazio">Nenhum sinal ainda hoje nesta mesa.</li>';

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
    }
    // Contagem regressiva (modo simulação)
    var d = M.analisar(mesa, estrategia, agora);
    if (!d.modoReal) {
      var falta = (r + 2) * M.PERIODO - agora;
      $("contagem").textContent = Math.ceil(falta / 1000) + "s";
      $("barra").style.width = (100 - (falta / M.PERIODO) * 100) + "%";
    } else {
      $("contagem").textContent = "AO VIVO";
      $("barra").style.width = "0%";
    }
  }

  /* ---------- Abrir ---------- */
  function abrirSala() {
    var s = ler(CHAVE);
    if (!s || !s.token || (s.expira && s.expira < Date.now())) { apagar(CHAVE); return; }
    $("login").hidden = true; $("app").hidden = false;
    var nome = s.nome || "Aluno";
    $("nome").textContent = nome; $("heroi-nome").textContent = nome; $("perfil-nome").textContent = nome;
    $("avatar").textContent = $("perfil-avatar").textContent = nome.charAt(0).toUpperCase();
    $("perfil-acesso").textContent = s.demo ? "Acesso de demonstração." : "Cadastro ativo na sala de sinais.";
    montarControles(); rotear(); atualizar();
    intervaloTick = setInterval(atualizar, 500);
    conectarSSE();
  }
  abrirSala();
})();
