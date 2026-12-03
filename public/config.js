/* Configuração da sala — edite aqui textos, links e aulas. */
window.SALA_CONFIG = {
  marca: "Jogou Ganhou",
  urlCasa: "https://jogouganhou.io/",
  urlDeposito: "https://jogouganhou.io/",
  urlSaque: "https://jogouganhou.io/",
  instagram: "",          // cole o link do Instagram para o item aparecer no menu

  // Mesas: "wsKey" é o campo "key" que o WebSocket do Grupo Automa manda para esta mesa.
  // Os nomes abaixo foram obtidos diretamente do socket — não altere sem verificar.
  // Deixe wsKey em branco para usar simulação. "url" abre o jogo na jogouganhou.io.
  mesas: [
    { id: "brasileira-playtech", nome: "Roleta Brasileira Live", provedor: "Playtech Live", semente: 100,
      wsKey: "Roleta Brasileira - Playtech",
      url: "https://jogouganhou.io/games/playtech-live/roleta-brasileira-live" },
    { id: "brasileira-bet365-playtech", nome: "Roleta Brasileira Bet365", provedor: "Playtech Live", semente: 101,
      wsKey: "Roleta Brasileira bet365 - Playtech",
      url: "https://jogouganhou.io/games/playtech-live/roleta-brasileira-live" },
    { id: "bet365-dutch-playtech", nome: "Dutch Roulette Bet365", provedor: "Playtech Live", semente: 202,
      wsKey: "Bet365 Dutch Roulette - Playtech",
      url: "https://jogouganhou.io/games/playtech-live/bet365-dutch-roulette" },
    { id: "spread-bet-playtech", nome: "Spread Bet Roulette", provedor: "Playtech Live", semente: 303,
      wsKey: "Spread Bet Roulette - Playtech",
      url: "https://jogouganhou.io/games/playtech-live/spread-bet-roulette" },
    { id: "american-playtech", nome: "American Roulette", provedor: "Playtech Live", semente: 404,
      wsKey: "American Roulette - Playtech",
      url: "https://jogouganhou.io/games/playtech-live/american-roulette" }
  ],

  // Troque para false quando quiser liberar a área de aulas.
  aulasBloqueadas: true,

  // Aulas: cole em "video" o link de incorporação (YouTube/Vimeo/Panda) para liberar a aula.
  aulas: [
    { titulo: "Como usar a sala", resumo: "Onde ficam os sinais, o placar e as mesas.", duracao: "", video: "" },
    { titulo: "Entendendo o cilindro", resumo: "Vizinhos, regiões e por que eles importam na entrada.", duracao: "", video: "" },
    { titulo: "Como seguir um sinal", resumo: "Entrada confirmada, tentativas e quando parar.", duracao: "", video: "" },
    { titulo: "Gestão de banca", resumo: "Quanto colocar por entrada e quando parar no dia.", duracao: "", video: "" }
  ]
};
