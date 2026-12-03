/* Configuração da sala — edite aqui textos, links e aulas. */
window.SALA_CONFIG = {
  marca: "Jogou Ganhou",
  urlCasa: "https://jogouganhou.io/",
  urlDeposito: "https://jogouganhou.io/",
  urlSaque: "https://jogouganhou.io/",
  instagram: "",          // cole o link do Instagram para o item aparecer no menu

  // Mesas: "wsKey" é o campo "key" que o WebSocket do Grupo Automa manda para esta mesa.
  // Deixe wsKey em branco para usar simulação. "url" abre o jogo na jogouganhou.io.
  mesas: [
    { id: "brasileira-pragmatic", nome: "Roleta Brasileira", provedor: "Pragmatic Play Live", semente: 101,
      wsKey: "Brazilian Roulette 1 – Pragmatic",
      url: "https://jogouganhou.io/games/pragmatic-live/brazilian-roulette" },
    { id: "immersive-pragmatic", nome: "Immersive Roulette", provedor: "Pragmatic Play Live", semente: 202,
      wsKey: "Immersive Roulette – Pragmatic",
      url: "https://jogouganhou.io/games/pragmatic-live/immersive-roulette-deluxe" },
    { id: "brasileira-playtech", nome: "Roleta Brasileira Live", provedor: "Playtech Live", semente: 303,
      wsKey: "Brazilian Roulette – Playtech",
      url: "https://jogouganhou.io/games/playtech-live/roleta-brasileira-live" },
    { id: "aovivo-evolution", nome: "Roleta Ao Vivo", provedor: "Evolution", semente: 404,
      wsKey: "Roulette Live – Evolution",
      url: "https://jogouganhou.io/games/evolution/roleta-ao-vivo" }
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
