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
      gameId: "ba98551e-3ebc-4e8c-8759-bb3603ea54b5",
      url: "https://jogouganhou.io/games/playtech-live/roleta-brasileira-live" },
    // Immersive Roulette: sinais já funcionam (wsKey vem do socket). Falta gameId e url do jogo na JG
    // para a mesa ao vivo abrir dentro da sala; até lá o botão leva para a casa.
    { id: "immersive-evolution", nome: "Immersive Roulette", provedor: "Evolution", semente: 200,
      wsKey: "Immersive Roulette - Evolution" }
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
