/* Motor da Sala de Sinais
 * - FONTE: resultados reais via /api/sinais (SSE). Cada mesa tem uma "wsKey"
 *   que é o campo "key" que vem do WebSocket do Grupo Automa.
 *   Enquanto os dados não chegam, entra em modo simulação como fallback.
 * - ESTRATÉGIAS: cada uma tem um `gatilho(historico)` que devolve a entrada ou null.
 *   `alvos` = números cobertos; `fichasEm` = onde pôr cada ficha no pano (n17 = número 17,
 *   d1 = 1ª dúzia, c2 = 2ª coluna); `aposta` = como mostrar (ex.: "1ª dúzia").
 */
(function (g) {
  "use strict";

  var RODA = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  var VERMELHOS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  var PERIODO = 30000;            // fallback simulado a cada 30 s
  var FUSO_MS = 3 * 3600 * 1000;  // Brasília (UTC-3)

  // Histórico real por wsKey — preenchido pelo app.js via /api/sinais
  var histReal = {};  // { wsKey: [n0, n1, n2, ...] } — índice 0 = mais recente

  var MESAS = (g.SALA_CONFIG && g.SALA_CONFIG.mesas && g.SALA_CONFIG.mesas.length) ? g.SALA_CONFIG.mesas : [
    { id: "demo-a", nome: "Mesa Demo A", semente: 101 },
    { id: "demo-b", nome: "Mesa Demo B", semente: 202 },
    { id: "demo-c", nome: "Mesa Demo C", semente: 303 }
  ];

  function cor(n) {
    if (n === 0) return "verde";
    return VERMELHOS.indexOf(n) >= 0 ? "vermelho" : "preto";
  }

  function hash(a) {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  // Simulação (fallback quando não há dados reais)
  function numeroDaRodada(mesa, rodada) {
    return Math.floor((hash((hash(mesa.semente) + rodada) | 0) / 4294967296) * 37);
  }

  function distanciaNaRoda(a, b) {
    var d = Math.abs(RODA.indexOf(a) - RODA.indexOf(b));
    return Math.min(d, 37 - d);
  }

  function vizinhos(n, k) {
    var i = RODA.indexOf(n), saida = [];
    for (var j = -k; j <= k; j++) saida.push(RODA[(i + j + 37) % 37]);
    return saida;
  }

  function duzia(n) { return n === 0 ? 0 : Math.ceil(n / 12); }
  function coluna(n) { return n === 0 ? 0 : ((n - 1) % 3) + 1; }
  function numerosOnde(teste) { var r = []; for (var n = 0; n <= 36; n++) if (teste(n)) r.push(n); return r; }

  function duasDeTres(h, grupo, nome, letra) {
    if (h.length < 3) return null;
    var g = grupo(h[h.length - 1]);
    if (g === 0 || grupo(h[h.length - 2]) !== g || grupo(h[h.length - 3]) !== g) return null;
    var outras = [1, 2, 3].filter(function (x) { return x !== g; });
    return {
      alvos: numerosOnde(function (n) { return n === 0 || outras.indexOf(grupo(n)) >= 0; }),
      aposta: outras.map(function (x) { return x + "ª " + nome; }).concat(["Zero"]),
      fichasEm: outras.map(function (x) { return letra + x; }).concat(["n0"]),
      motivo: "a " + g + "ª " + nome + " saiu 3 vezes seguidas"
    };
  }

  var ESTRATEGIAS = [
    {
      id: "numeros",
      nome: "Números",
      descricao: "5 números: o último que saiu e 2 vizinhos de cada lado no cilindro.",
      tentativas: 3,
      gatilho: function (h) {
        if (h.length < 2) return null;
        var a = h[h.length - 1], b = h[h.length - 2];
        if (a === b || distanciaNaRoda(a, b) > 3) return null;
        return {
          alvos: vizinhos(a, 2),
          motivo: b + " e " + a + " caíram na mesma região do cilindro"
        };
      }
    },
    {
      id: "terminais",
      nome: "Terminais",
      descricao: "Números do mesmo final, com o zero de proteção.",
      tentativas: 3,
      gatilho: function (h) {
        if (h.length < 2) return null;
        var a = h[h.length - 1], b = h[h.length - 2];
        if (a === b || a % 10 !== b % 10) return null;
        var alvos = [0];
        for (var n = 1; n <= 36; n++) if (n % 10 === a % 10) alvos.push(n);
        return { alvos: alvos, motivo: "dois finais " + (a % 10) + " seguidos (" + b + " e " + a + ")" };
      }
    },
    {
      id: "duzias",
      nome: "Dúzias",
      descricao: "Duas dúzias com o zero de proteção.",
      tentativas: 2,
      gatilho: function (h) { return duasDeTres(h, duzia, "dúzia", "d"); }
    },
    {
      id: "colunas",
      nome: "Colunas",
      descricao: "Duas colunas com o zero de proteção.",
      tentativas: 2,
      gatilho: function (h) { return duasDeTres(h, coluna, "coluna", "c"); }
    }
  ];

  function rodadaAtual(agora) { return Math.floor(agora / PERIODO) - 1; }
  function primeiraRodadaDoDia(agora) {
    var dia = Math.floor((agora - FUSO_MS) / 86400000);
    return Math.ceil((dia * 86400000 + FUSO_MS) / PERIODO);
  }

  // Recebe histórico como array onde índice 0 = mais recente (vem do socket assim)
  // e devolve tudo que a tela precisa.
  function analisarComHistorico(mesa, estrategia, historicoReal) {
    // historicoReal: [n_mais_recente, ..., n_mais_antigo]
    // precisamos em ordem cronológica para o gatilho
    var hist = historicoReal.slice().reverse(); // cronológico: antigo → recente
    var sinais = [], aberto = null, greens = 0, reds = 0;

    for (var i = 0; i < hist.length; i++) {
      var n = hist[i];
      if (aberto) {
        var tentativa = i - aberto.idx;
        if (aberto.alvos.indexOf(n) >= 0) {
          aberto.status = "green"; aberto.numero = n; aberto.tentativa = tentativa; greens++; aberto = null;
        } else if (tentativa >= estrategia.tentativas) {
          aberto.status = "red"; aberto.numero = n; aberto.tentativa = tentativa; reds++; aberto = null;
        }
      }
      if (!aberto) {
        var g2 = estrategia.gatilho(hist.slice(0, i + 1));
        if (g2) {
          aberto = {
            id: mesa.id + ":" + estrategia.id + ":" + i, idx: i,
            hora: Date.now(), alvos: g2.alvos, aposta: g2.aposta || null,
            fichasEm: g2.fichasEm || g2.alvos.map(function (x) { return "n" + x; }),
            motivo: g2.motivo, status: "ativo"
          };
          sinais.push(aberto);
        }
      }
    }
    if (aberto) aberto.tentativa = hist.length - aberto.idx;

    var fechados = greens + reds;
    return {
      modoReal: true,
      ultimos: historicoReal.slice(0, 15),
      sinais: sinais.slice().reverse(),
      ativo: aberto,
      placar: { greens: greens, reds: reds, taxa: fechados ? Math.round((greens / fechados) * 100) : null },
      proximoResultadoEm: null  // sem clock fixo no modo real
    };
  }

  // Entrada unificada: usa real se tiver, simulação se não tiver.
  function analisar(mesa, estrategia, agora) {
    var chave = mesa.wsKey;
    if (chave && histReal[chave] && histReal[chave].length >= 3) {
      return analisarComHistorico(mesa, estrategia, histReal[chave]);
    }
    // fallback simulado
    var rFim = rodadaAtual(agora), rIni = primeiraRodadaDoDia(agora);
    var hist = [], sinais = [], aberto = null, greens = 0, reds = 0;
    for (var r = rIni; r <= rFim; r++) {
      var n = numeroDaRodada(mesa, r);
      hist.push(n);
      if (hist.length > 30) hist.shift();
      if (aberto) {
        var tentativa = r - aberto.rodada;
        if (aberto.alvos.indexOf(n) >= 0) {
          aberto.status = "green"; aberto.numero = n; aberto.tentativa = tentativa; greens++; aberto = null;
        } else if (tentativa >= estrategia.tentativas) {
          aberto.status = "red"; aberto.numero = n; aberto.tentativa = tentativa; reds++; aberto = null;
        }
      }
      if (!aberto) {
        var g2 = estrategia.gatilho(hist);
        if (g2) {
          aberto = {
            id: mesa.id + ":" + estrategia.id + ":" + r, rodada: r,
            hora: (r + 1) * PERIODO, alvos: g2.alvos, aposta: g2.aposta || null,
            fichasEm: g2.fichasEm || g2.alvos.map(function (x) { return "n" + x; }),
            motivo: g2.motivo, status: "ativo"
          };
          sinais.push(aberto);
        }
      }
    }
    if (aberto) aberto.tentativa = rFim - aberto.rodada + 1;
    var fechados = greens + reds;
    return {
      modoReal: false,
      ultimos: hist.slice(-15).reverse(),
      sinais: sinais.slice().reverse(),
      ativo: aberto,
      placar: { greens: greens, reds: reds, taxa: fechados ? Math.round((greens / fechados) * 100) : null },
      proximoResultadoEm: (rFim + 2) * PERIODO - agora,
      rodada: rFim
    };
  }

  // Chamado pelo app.js quando chega dado novo do SSE
  function atualizarHistorico(wsKey, results) {
    histReal[wsKey] = results.map(Number);
  }

  g.Motor = {
    MESAS: MESAS, ESTRATEGIAS: ESTRATEGIAS, PERIODO: PERIODO, RODA: RODA,
    cor: cor, vizinhos: vizinhos, distanciaNaRoda: distanciaNaRoda,
    numeroDaRodada: numeroDaRodada, rodadaAtual: rodadaAtual,
    analisar: analisar, atualizarHistorico: atualizarHistorico,
    histReal: histReal
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
