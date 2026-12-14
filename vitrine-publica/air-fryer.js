(() => {
  "use strict";
  const aprovados = window.NEXA_OFERTAS_APROVADAS || [];
  const opcoes = [...document.querySelectorAll("[data-produto]")];
  const grupo = document.getElementById("tensoes");
  const botoes = [...grupo.querySelectorAll("button")];
  const resumo = document.getElementById("resumo");
  const semOpcoes = document.getElementById("sem-opcoes");

  // A campanha só oferece itens ainda presentes no catálogo de afiliados.
  const ativos = opcoes.filter((cartao) => {
    const id = cartao.dataset.produto;
    const oferta = aprovados.find((item) => item.id === id);
    const esperado = "https://www.amazon.com.br/dp/" +
      id.slice(4).toUpperCase() + "?tag=nexastore014-20";
    if (!oferta || oferta.link_afiliado !== esperado || oferta.loja !== "Amazon" ||
        !oferta.nome.endsWith(cartao.dataset.volts + " V")) {
      cartao.hidden = true;
      return false;
    }

    const link = document.createElement("a");
    link.href = oferta.link_afiliado;
    link.target = "_blank";
    link.rel = "sponsored noopener";
    link.referrerPolicy = "strict-origin";
    link.className = "botao oferta-link";
    link.textContent = "Ver preço na Amazon";
    link.setAttribute("aria-label", "Ver preço na Amazon de " + oferta.marca + " " + oferta.nome);
    const aviso = document.createElement("small");
    aviso.className = "aviso-afiliado";
    aviso.textContent = "Publicidade · Link de afiliado";
    cartao.append(link, aviso);
    return true;
  });

  function filtrar(tensao) {
    let total = 0;
    for (const cartao of ativos) {
      cartao.hidden = Boolean(tensao && cartao.dataset.volts !== tensao);
      if (!cartao.hidden) total += 1;
    }
    for (const b of botoes) {
      b.setAttribute("aria-pressed", String(b.dataset.tensao === tensao));
    }
    resumo.textContent = total + (total === 1 ? " modelo" : " modelos") +
      (tensao ? " de " + tensao + " V" : "");
    semOpcoes.hidden = total > 0;
  }

  for (const b of botoes) {
    b.addEventListener("click", () => filtrar(b.dataset.tensao));
  }
  grupo.hidden = !ativos.length;
  filtrar("");
})();
