const controles = document.querySelector(".size-controls");
const medidaAtual = document.querySelector("#medida-atual");

if (controles && medidaAtual) {
  const botoes = [...controles.querySelectorAll("[data-size]")];
  const diagramas = [...document.querySelectorAll("[data-diagram]")];
  const medidas = {
    M: "Trajeto M · 36 cm de largura × 30 cm de altura",
    G: "Horizonte G · 46 cm de largura × 35 cm de altura",
  };

  function destacar(tamanho) {
    botoes.forEach((botao) => {
      botao.setAttribute("aria-pressed", String(botao.dataset.size === tamanho));
    });
    diagramas.forEach((diagrama) => {
      diagrama.classList.toggle("active", diagrama.dataset.diagram === tamanho);
    });
    medidaAtual.textContent = medidas[tamanho];
  }

  botoes.forEach((botao) => {
    botao.addEventListener("click", () => destacar(botao.dataset.size));
  });
  controles.hidden = false;
  medidaAtual.hidden = false;
  destacar("M");
}
