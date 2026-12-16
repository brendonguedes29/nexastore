(() => {
  "use strict";
  const categorias = [
    { id: "tecnologia", nome: "Informática" },
    { id: "audio", nome: "Áudio" },
    { id: "celulares", nome: "Celulares e relógios" },
    { id: "cozinha", nome: "Cozinha" },
    { id: "cafe", nome: "Café" },
    { id: "beleza", nome: "Beleza" },
    { id: "organizacao", nome: "Casa e limpeza" },
    { id: "games", nome: "Jogos" },
    { id: "livros", nome: "Leitura" },
    { id: "esporte", nome: "Esporte" },
    { id: "moda", nome: "Moda" },
    { id: "mochilas", nome: "Mochilas" },
    { id: "ferramentas", nome: "Ferramentas" },
    { id: "moveis", nome: "Móveis e cama" },
    { id: "pets", nome: "Pets" },
  ];
  const produtos = window.NEXA_OFERTAS_APROVADAS || [];
  const ativas = categorias.filter((grupo) => produtos.some((produto) => produto.categoria === grupo.id));
  const lojas = [...new Set(produtos.map((produto) => produto.loja))].sort();
  const page = document.body.dataset.page;
  const parametros = new URLSearchParams(location.search);
  const busca = parametros.get("q") || "";
  const marcas = [...new Set(produtos.map((produto) => produto.marca))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const porId = (colecao, id) => colecao.find((item) => item.id === id);
  const html = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
  const norm = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
  const detalhe = (id) => "produto.html?id=" + encodeURIComponent(id);
  const lista = (categoria) => "catalogo.html?categoria=" + encodeURIComponent(categoria);
  const linkMarca = (marca) => "catalogo.html?marca=" + encodeURIComponent(marca);

  // Cada linha da arte original tem margens próprias. Os recortes são em pixels da matriz de 1254 px.
  const figuras = [
    "mouse", "teclado", "monitor", "notebook", "hub", "ssd",
    "fones", "headphone", "caixa", "celular", "tablet", "relogio",
    "cafeteira", "graos", "fritadeira", "liquidificador", "panela", "tigelas",
    "robo", "ventilador", "cadeira", "cama", "limpeza", "furadeira",
    "livros", "leitor", "controle", "blocos", "mochila", "tenis",
    "garrafa", "shampoo", "creme", "escova", "pet", "bola",
  ];
  const colunasArte = [7, 215, 423, 624, 829, 1041, 1254];
  const linhasArte = [15, 226, 454, 676, 893, 1078, 1254];
  function ilustracao(produto) {
    const posicao = figuras.indexOf(produto.ilustracao);
    if (posicao === -1) return "";
    const coluna = posicao % 6;
    const linha = Math.floor(posicao / 6);
    const x = colunasArte[coluna];
    const y = linhasArte[linha];
    const largura = colunasArte[coluna + 1] - x;
    const altura = linhasArte[linha + 1] - y;
    return `<span class="ilustracao" aria-hidden="true" style="aspect-ratio:${largura}/${altura};
      background-size:${125400 / largura}% auto;
      background-position:${100 * x / (1254 - largura)}% ${100 * y / (1254 - altura)}%"></span>`;
  }

  function recuperarSalvos() {
    try {
      const itens = JSON.parse(localStorage.getItem("nexastore-favoritos-v1") || "[]");
      return new Set(Array.isArray(itens) ? itens.filter((id) => porId(produtos, id)) : []);
    } catch {
      return new Set();
    }
  }

  const salvos = recuperarSalvos();

  function atualizarMarcadores() {
    document.querySelectorAll("[data-contagem-salvos]").forEach((elemento) => {
      elemento.textContent = salvos.size;
    });
    document.querySelectorAll("[data-favorito]").forEach((botao) => {
      const salvo = salvos.has(botao.dataset.favorito);
      const produto = porId(produtos, botao.dataset.favorito);
      if (!produto) return;
      botao.setAttribute("aria-pressed", String(salvo));
      botao.setAttribute("aria-label", (salvo ? "Retirar dos salvos: " : "Salvar: ") + produto.nome);
      botao.querySelector("[data-coracao]").textContent = salvo ? "♥" : "♡";
      const texto = botao.querySelector("[data-texto-favorito]");
      if (texto) texto.textContent = salvo ? "Produto salvo" : "Salvar produto";
    });
  }

  function linkOferta(produto) {
    const destino = produto.loja === "Amazon" ? "na Amazon" : "em " + html(produto.loja);
    return `<a class="botao oferta-link" href="${html(produto.link_afiliado)}"
      rel="sponsored noopener" referrerpolicy="strict-origin" target="_blank"
      aria-label="Ver preço de ${html(produto.nome)} ${destino}">Ver preço ${destino}
      <span aria-hidden="true" class="icone-externo"></span></a>
      <small class="aviso-afiliado">Publicidade · Link de afiliado</small>`;
  }

  function card(produto) {
    const figura = ilustracao(produto);
    return `<article class="card">
      <button type="button" class="coracao" data-favorito="${html(produto.id)}" aria-pressed="false">
        <span data-coracao aria-hidden="true">♡</span>
      </button>
      ${figura ? `<a class="arte-card" aria-hidden="true" tabindex="-1" href="${detalhe(produto.id)}">${figura}</a>` : ""}
      <div class="card-info">
        <a class="vendedor" href="${linkMarca(produto.marca)}">${html(produto.marca)}</a>
        <h3><a href="${detalhe(produto.id)}">${html(produto.nome)}</a></h3>
        <p class="card-descricao">${html(produto.descricao)}</p>
        ${linkOferta(produto)}
      </div>
    </article>`;
  }

  function grade(elemento, itens, mensagem) {
    elemento.innerHTML = itens.length ? itens.map(card).join("") :
      `<div class="sem-resultados"><h2>${html(mensagem)}</h2></div>`;
    atualizarMarcadores();
  }

  const semOfertas = "A vitrine está sendo preparada. Novas ofertas aparecerão aqui quando estiverem disponíveis.";

  function renderHome() {
    document.querySelector("#categorias-home").innerHTML = ativas.map(({ id, nome }) =>
      `<a href="${lista(id)}">${html(nome)}</a>`).join("");
    document.querySelector("#contagem-catalogo").textContent = produtos.length
      ? `Ver ${produtos.length} produtos` : "Ver catálogo";
    const selecaoIds = ["amz-b074l9l5kz", "amz-b07k11fvby", "amz-b0crtyzg5c"];
    const selecao = selecaoIds.map((id) => porId(produtos, id)).filter(Boolean);
    const areaSelecao = document.querySelector("#produtos-selecao");
    if (areaSelecao) {
      if (selecao.length) grade(areaSelecao, selecao, semOfertas);
      else areaSelecao.closest("section").hidden = true;
    }
    grade(document.querySelector("#produtos-home"), produtos.filter((produto) => !selecaoIds.includes(produto.id)).slice(0, 12), semOfertas);
  }

  function renderCatalogo() {
    const resultado = document.querySelector("#resultado-produtos");
    if (!produtos.length) {
      grade(resultado, [], semOfertas);
      return;
    }
    const formulario = document.querySelector("#filtros");
    const categoria = document.querySelector("#filtro-categoria");
    const marca = document.querySelector("#filtro-marca");
    const loja = document.querySelector("#filtro-loja");
    const campo = document.querySelector("#busca-pagina");
    const mostrarMais = document.querySelector("#mostrar-mais");
    let limite = 24;
    const opcao = (valor, nome) => `<option value="${html(valor)}">${html(nome)}</option>`;
    categoria.insertAdjacentHTML("beforeend", ativas.map(({ id, nome }) => opcao(id, nome)).join(""));
    marca.insertAdjacentHTML("beforeend", marcas.map((nome) => opcao(nome, nome)).join(""));
    loja.insertAdjacentHTML("beforeend", lojas.map((nome) => opcao(nome, nome)).join(""));
    categoria.value = porId(ativas, parametros.get("categoria"))?.id || "";
    marca.value = marcas.includes(parametros.get("marca")) ? parametros.get("marca") : "";
    loja.value = lojas.includes(parametros.get("loja")) ? parametros.get("loja") : "";
    campo.value = busca;
    formulario.hidden = false;
    loja.closest("label").hidden = lojas.length === 1;
    document.querySelector("#barra-resultados").hidden = false;

    function atualizar() {
      const termos = norm(campo.value).split(/\s+/);
      const vistos = produtos.filter((produto) => {
        const grupo = porId(categorias, produto.categoria);
        const eletronico = ["tecnologia", "audio", "celulares"].includes(grupo.id);
        const texto = norm([produto.nome, produto.marca, produto.descricao, produto.loja, grupo.nome,
          eletronico ? "eletrônicos" : ""].join(" "));
        return termos.every((termo) => texto.includes(termo)) &&
          (!categoria.value || produto.categoria === categoria.value) &&
          (!marca.value || produto.marca === marca.value) &&
          (!loja.value || produto.loja === loja.value);
      });
      document.querySelector("#resultado-contagem").textContent = vistos.length + (vistos.length === 1 ? " produto" : " produtos");
      const guia = document.querySelector("#link-guia");
      guia.hidden = !categoria.value;
      guia.href = "guias.html#" + categoria.value;
      guia.textContent = "Como escolher em " + categoria.selectedOptions[0].text;
      grade(resultado, vistos.slice(0, limite), "Nenhuma oferta encontrada");
      mostrarMais.hidden = vistos.length <= limite;
    }

    function reiniciarBusca() {
      limite = 24;
      const url = new URL(location.href);
      url.search = "";
      for (const [chave, valor] of Object.entries({ q: campo.value.trim(), categoria: categoria.value, marca: marca.value, loja: loja.value })) {
        if (valor) url.searchParams.set(chave, valor);
      }
      history.replaceState(null, "", url);
      atualizar();
    }

    formulario.addEventListener("submit", (evento) => { evento.preventDefault(); reiniciarBusca(); });
    [categoria, marca, loja].forEach((filtro) => filtro.addEventListener("change", reiniciarBusca));
    campo.addEventListener("input", reiniciarBusca);
    document.querySelector("#limpar-filtros").addEventListener("click", () => {
      formulario.reset();
      document.querySelector("#busca-topo").value = "";
      reiniciarBusca();
    });
    mostrarMais.addEventListener("click", () => { limite += 24; atualizar(); });
    atualizar();
  }

  function renderMarcas() {
    const elemento = document.querySelector("#lista-marcas");
    elemento.innerHTML = marcas.map((marca) => {
      const total = produtos.filter((p) => p.marca === marca).length;
      return `<a class="marca-card" href="${linkMarca(marca)}">
        <strong>${html(marca)}</strong><span>${total} ${total === 1 ? "produto" : "produtos"}</span>
      </a>`;
    }).join("") || `<p>${html(semOfertas)}</p>`;
  }

  function renderLojas() {
    document.querySelector("#lista-lojas").innerHTML = lojas.map((loja) =>
      `<a class="marca-card" href="catalogo.html?loja=${encodeURIComponent(loja)}">${html(loja)}</a>`
    ).join("") || `<p>${html(semOfertas)}</p>`;
  }

  function renderLoja() {
    const nome = parametros.get("id");
    document.querySelector("#perfil-loja").innerHTML = lojas.includes(nome)
      ? `<h1>${html(nome)}</h1>` : '<h1>Loja sem ofertas disponíveis</h1>';
    grade(document.querySelector("#produtos-loja"), produtos.filter((p) => p.loja === nome), semOfertas);
  }

  function renderProduto() {
    const produto = porId(produtos, parametros.get("id"));
    const area = document.querySelector("#detalhe-produto");
    if (!produto) {
      area.innerHTML = '<h1>Oferta indisponível na NexaStore</h1><a href="catalogo.html">Ver catálogo</a>';
      document.querySelector(".relacionados").hidden = true;
      return;
    }
    const categoria = porId(categorias, produto.categoria);
    const figura = ilustracao(produto);
    document.title = produto.nome + " | NexaStore";
    area.innerHTML = `<nav class="caminho" aria-label="Localização">
      <a href="./">Início</a> <span aria-hidden="true">/</span> <a href="${lista(categoria.id)}">${html(categoria.nome)}</a>
    </nav>
    <div class="${figura ? "produto-layout" : ""}">
    ${figura ? `<figure class="arte-detalhe">${figura}<figcaption>Ilustração da categoria</figcaption></figure>` : ""}
    <div class="produto-copy">
      <a class="vendedor" href="${linkMarca(produto.marca)}">${html(produto.marca)}</a>
      <h1>${html(produto.nome)}</h1>
      <p class="produto-descricao">${html(produto.descricao)}</p>
      <a class="texto-link" href="guias.html#${categoria.id}">Guia de compra · ${html(categoria.nome)}</a>
      <p class="produto-nota">Veja as fotos do modelo, o preço e o frete na loja. A compra e o pagamento acontecem lá.</p>
      ${linkOferta(produto)}
      <button class="botao botao-contorno salvar-detalhe" type="button" data-favorito="${html(produto.id)}">
        <span data-coracao aria-hidden="true">♡</span><span data-texto-favorito>Salvar produto</span>
      </button>
    </div></div>`;
    const sugestoes = produtos.filter((p) => p.id !== produto.id && p.categoria === produto.categoria);
    document.querySelector(".relacionados").hidden = !sugestoes.length;
    if (sugestoes.length) grade(document.querySelector("#relacionados"), sugestoes.slice(0, 8));
  }

  function renderSalvos() {
    grade(document.querySelector("#lista-salvos"), produtos.filter((produto) => salvos.has(produto.id)),
      "Você ainda não salvou itens");
  }

  document.querySelectorAll("form[role=search] input").forEach((input) => input.value = busca);
  document.addEventListener("click", (event) => {
    const botao = event.target.closest("[data-favorito]");
    if (!botao || !porId(produtos, botao.dataset.favorito)) return;
    const id = botao.dataset.favorito;
    if (salvos.has(id)) salvos.delete(id);
    else salvos.add(id);
    try {
      localStorage.setItem("nexastore-favoritos-v1", JSON.stringify([...salvos]));
    } catch { /* O marcador funciona na sessão mesmo com armazenamento bloqueado. */ }
    if (page === "salvos") {
      renderSalvos();
      document.querySelector("#salvos-titulo").focus();
    } else atualizarMarcadores();
  });

  const menus = [...document.querySelectorAll("[data-menu]")];
  const menuCatalogo = document.querySelector("[data-categorias]");
  if (menuCatalogo) {
    menuCatalogo.insertAdjacentHTML("beforeend", ativas.map(({ id, nome }) =>
      `<a href="${lista(id)}">${html(nome)}</a>`).join(""));
  }
  const menuMarcas = document.querySelector("[href='marcas.html']")?.closest("[data-menu]")?.querySelector(".menu-cascata");
  if (menuMarcas) {
    const destaques = [...new Set(produtos.map((produto) => produto.marca))].slice(0, 7);
    menuMarcas.insertAdjacentHTML("beforeend", destaques.map((marca) =>
      `<a href="${linkMarca(marca)}">${html(marca)}</a>`).join(""));
  }
  menus.forEach((menu) => {
    menu.addEventListener("toggle", () => {
      if (menu.open) menus.filter((outro) => outro !== menu).forEach((outro) => outro.open = false);
    });
  });
  document.addEventListener("pointerdown", (evento) => {
    menus.filter((menu) => !menu.contains(evento.target)).forEach((menu) => menu.open = false);
  });
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape") return;
    const menuAberto = menus.find((menu) => menu.open);
    if (menuAberto) {
      menuAberto.open = false;
      menuAberto.querySelector("summary").focus();
    }
  });

  const telas = { home: renderHome, catalogo: renderCatalogo, marcas: renderMarcas, lojas: renderLojas,
    loja: renderLoja, produto: renderProduto, salvos: renderSalvos };
  telas[page]?.();
  atualizarMarcadores();
})();
