(() => {
  "use strict";
  const dados = window.NEXA_CATALOGO;
  const page = document.body.dataset.page;
  const parametros = new URLSearchParams(location.search);
  const busca = parametros.get("q") || "";
  const marcas = [...new Set(dados.produtos.map((produto) => produto.marca))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const porId = (colecao, id) => colecao.find((item) => item.id === id);
  const html = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
  const norm = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
  const image = (file) => "img/" + encodeURIComponent(file);
  const detalhe = (id) => "produto.html?id=" + encodeURIComponent(id);
  const paginaLoja = (id) => "loja.html?id=" + encodeURIComponent(id);
  const lista = (categoria) => "catalogo.html?categoria=" + encodeURIComponent(categoria);

  function recuperarSalvos() {
    try {
      const itens = JSON.parse(localStorage.getItem("nexastore-favoritos-v1") || "[]");
      return new Set(Array.isArray(itens) ? itens.filter((id) => porId(dados.produtos, id)) : []);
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
      const produto = porId(dados.produtos, botao.dataset.favorito);
      if (!produto) return;
      botao.setAttribute("aria-pressed", String(salvo));
      botao.setAttribute("aria-label", (salvo ? "Retirar dos salvos: " : "Salvar: ") + produto.nome);
      botao.querySelector("[data-coracao]").textContent = salvo ? "♥" : "♡";
      const texto = botao.querySelector("[data-texto-favorito]");
      if (texto) texto.textContent = salvo ? "Produto salvo" : "Salvar produto";
    });
  }

  function preco(produto) {
    if (produto.oferta) {
      const condicao = produto.oferta.condicao;
      return `<strong>${html(brl.format(produto.preco))}</strong>${condicao ? `<small>${html(condicao)}</small>` : ""}`;
    }
    if (produto.referencia) return '<span class="em-cotacao">Em avaliação</span>';
    if (produto.preco === null) return '<span class="em-cotacao">Em cotação</span>';
    return '<strong>' + html(brl.format(produto.preco)) + '</strong><small>Preço previsto</small>';
  }

  function linkOferta(produto) {
    const { url, loja, urlAfiliado } = produto.oferta;
    const afiliado = urlAfiliado?.startsWith("https://");
    const destino = afiliado ? urlAfiliado : url;
    const atributos = afiliado ? 'rel="sponsored noopener" referrerpolicy="strict-origin"' : 'rel="noreferrer noopener"';
    return `<a class="botao oferta-link" href="${html(destino)}" ${atributos}
      aria-label="Comprar ${html(produto.nome)} em ${html(loja)}">Comprar em ${html(loja)} <span aria-hidden="true" class="icone-externo"></span></a>
      ${afiliado ? '<small class="aviso-afiliado">Link de afiliado. A NexaStore pode receber comissão.</small>' : ""}`;
  }

  function card(produto) {
    return `<article class="card">
      <a class="card-midia${produto.oferta ? " imagem-oferta" : ""}" href="${detalhe(produto.id)}" aria-label="Ver detalhes de ${html(produto.nome)}">
        <img src="${image(produto.imagem)}" loading="lazy" width="360" height="360" alt="">
        ${produto.oferta ? '<span class="foto-ilustrativa">Imagem ilustrativa</span>' : ""}
      </a>
      <button type="button" class="coracao" data-favorito="${html(produto.id)}" aria-pressed="false">
        <span data-coracao aria-hidden="true">♡</span>
      </button>
      <div class="card-info">
        <a class="vendedor" href="catalogo.html?marca=${encodeURIComponent(produto.marca)}">${html(produto.marca)}</a>
        <h3><a href="${detalhe(produto.id)}">${html(produto.nome)}</a></h3>
        <p class="card-descricao">${html(produto.descricao)}</p>
        <p class="card-preco">${preco(produto)}</p>
        ${produto.oferta ? linkOferta(produto) : `<a class="botao detalhes-link" href="${detalhe(produto.id)}">Ver detalhes</a>`}
      </div>
    </article>`;
  }

  function grade(elemento, produtos, mensagem) {
    elemento.innerHTML = produtos.length ? produtos.map(card).join("") : `
      <div class="sem-resultados"><h2>${html(mensagem)}</h2>
      <a class="botao botao-contorno" href="catalogo.html">Ver todos os produtos</a></div>`;
    atualizarMarcadores();
  }

  function renderHome() {
    const atalhos = [
      ["moda", "Moda"],
      ["tecnologia", "Eletrônicos"],
      ["mochilas", "Mochilas"],
      ["esporte", "Esporte"],
      ["ferramentas", "Ferramentas"],
      ["cozinha", "Casa e cozinha"],
    ];
    document.querySelector("#categorias-home").innerHTML = atalhos.map(([id, nome]) =>
      `<a href="${lista(id)}">${html(nome)}</a>`).join("");
    grade(document.querySelector("#produtos-home"), dados.produtos.filter((produto) => produto.oferta).slice(0, 8),
      "Sem ofertas disponíveis");
  }

  function renderCatalogo() {
    const categoria = document.querySelector("#filtro-categoria");
    const tipo = document.querySelector("#filtro-tipo");
    const marca = document.querySelector("#filtro-marca");
    const ordem = document.querySelector("#filtro-ordem");
    const campo = document.querySelector("#busca-pagina");
    const options = (itens) => itens.map((item) => `<option value="${html(item.id)}">${html(item.nome)}</option>`).join("");
    categoria.insertAdjacentHTML("beforeend", options(dados.categorias));
    marca.insertAdjacentHTML("beforeend", marcas.map((nome) => `<option value="${html(nome)}">${html(nome)}</option>`).join(""));
    marca.value = marcas.includes(parametros.get("marca")) ? parametros.get("marca") : "";
    categoria.value = porId(dados.categorias, parametros.get("categoria"))?.id || "";
    const lojaInicial = parametros.get("loja");
    const tipoInicial = parametros.get("tipo");
    tipo.value = ["oferta", "referencia"].includes(tipoInicial) ? tipoInicial : "";
    let loja = porId(dados.lojas, lojaInicial)?.id;
    campo.value = busca;

    function atualizar() {
      const termo = norm(campo.value);
      const vistos = dados.produtos.filter((produto) => {
        const vendedor = porId(dados.lojas, produto.loja);
        const grupo = porId(dados.categorias, produto.categoria);
        const texto = norm([produto.nome, produto.marca, produto.descricao, produto.cor, produto.material, produto.oferta?.loja, vendedor?.nome, grupo.nome].join(" "));
        return (!termo || texto.includes(termo)) &&
          (!categoria.value || produto.categoria === categoria.value) &&
          (!marca.value || produto.marca === marca.value) &&
          (!loja || produto.loja === loja) &&
          (!tipo.value || Boolean(produto.oferta) === (tipo.value === "oferta"));
      });
      if (ordem.value === "menor") vistos.sort((a, b) => (a.preco ?? Infinity) - (b.preco ?? Infinity));
      if (ordem.value === "maior") vistos.sort((a, b) => (b.preco ?? -Infinity) - (a.preco ?? -Infinity));
      document.querySelector("#resultado-contagem").textContent = vistos.length + (vistos.length === 1 ? " item" : " itens");
      grade(document.querySelector("#resultado-produtos"), vistos, "Nenhum item com esses filtros");
    }

    document.querySelector("#filtros").addEventListener("submit", (e) => {
      e.preventDefault();
      atualizar();
    });
    [categoria, marca, tipo, ordem].forEach((campo) => campo.addEventListener("change", atualizar));
    campo.addEventListener("input", atualizar);
    document.querySelector("#limpar-filtros").addEventListener("click", () => {
      categoria.value = ""; marca.value = ""; tipo.value = ""; ordem.value = ""; campo.value = "";
      loja = undefined;
      atualizar();
    });
    atualizar();
  }

  function renderMarcas() {
    document.querySelector("#lista-marcas").innerHTML = marcas.map((marca) => {
      const total = dados.produtos.filter((p) => p.marca === marca).length;
      return `<a class="marca-card" href="catalogo.html?marca=${encodeURIComponent(marca)}">
        <strong>${html(marca)}</strong><span>${total} ${total === 1 ? "referência" : "referências"}</span>
      </a>`;
    }).join("");
  }

  function renderLojas() {
    document.querySelector("#lista-lojas").innerHTML = dados.lojas.map((loja) => `
      <article class="loja-card">
        <div class="loja-logo" aria-hidden="true">${html(loja.nome.slice(0, 1))}<i>.</i></div>
        <div>
          <p class="sobretitulo">${html(loja.tipo)}</p>
          <h2>${html(loja.nome)}</h2><p>${html(loja.resumo)}</p>
          <a class="texto-link" href="${paginaLoja(loja.id)}">Conhecer a loja <span aria-hidden="true">→</span></a>
        </div>
      </article>`).join("");
  }

  function renderLoja() {
    const loja = porId(dados.lojas, parametros.get("id"));
    const area = document.querySelector("#perfil-loja");
    if (!loja) {
      area.innerHTML = '<h1>Loja não encontrada</h1><a href="lojas.html">Ver as lojas</a>';
      return;
    }
    document.title = loja.nome + " | Lojas NexaStore";
    area.innerHTML = `<p class="sobretitulo">${html(loja.tipo)}</p><h1>${html(loja.nome)}</h1>
      <p>${html(loja.resumo)}</p><a class="texto-link" href="lojas.html">Ver diretório de lojas</a>`;
    grade(document.querySelector("#produtos-loja"), dados.produtos.filter((p) => p.loja === loja.id), "Seleção em preparação");
  }

  function renderProduto() {
    const produto = porId(dados.produtos, parametros.get("id"));
    const area = document.querySelector("#detalhe-produto");
    if (!produto) {
      area.innerHTML = '<h1>Produto não encontrado</h1><a href="catalogo.html">Voltar ao catálogo</a>';
      return;
    }
    const loja = porId(dados.lojas, produto.loja);
    const categoria = porId(dados.categorias, produto.categoria);
    document.title = produto.nome + " | NexaStore";
    const fototipo = produto.oferta || produto.referencia ? "Foto ilustrativa. Veja o modelo exato na loja." : "Imagem conceitual";
    const modelo = produto.referencia || produto.oferta ? "Modelo ou referência" : "Medidas";
    const vendedor = produto.oferta ? html(produto.oferta.loja) : "A confirmar";
    const comprar = produto.oferta ? linkOferta(produto) : "";
    const podeTestar = loja?.id === "nexastore" && ["trajeto-m", "horizonte-g"].includes(produto.id);
    const comprarTeste = podeTestar
      ? `<a class="botao botao-verde comprar-teste" href="https://nexastore-homologacao.onrender.com/simular-compra/?item=${encodeURIComponent(produto.id)}">Simular compra <span aria-hidden="true">→</span></a>`
      : "";
    const fonte = produto.fonte
      ? `<a class="texto-link fonte-produto" href="${html(produto.fonte)}" rel="noreferrer noopener">Abrir ficha no site de referência <span aria-hidden="true">→</span></a>`
      : "";
    area.innerHTML = `<nav class="caminho" aria-label="Localização">
      <a href="./">Início</a> <span aria-hidden="true">/</span> <a href="${lista(categoria.id)}">${html(categoria.nome)}</a>
    </nav>
    <div class="produto-layout">
      <figure class="produto-foto${produto.oferta ? " imagem-oferta" : ""}"><img src="${image(produto.imagem)}" width="360" height="360" alt=""><figcaption>${fototipo}</figcaption></figure>
      <div class="produto-copy">
        <p class="sobretitulo">${html(categoria.nome)}</p><h1>${html(produto.nome)}</h1>
        ${produto.frase ? `<p class="produto-frase">${html(produto.frase)}</p>` : ""}
        <p class="produto-preco">${preco(produto)}</p>
        <p class="produto-descricao">${html(produto.descricao)}</p>
        <dl class="especificacoes">
          <div><dt>Marca ou linha</dt><dd>${html(produto.marca)}</dd></div>
          ${produto.oferta ? `<div><dt>Comprar em</dt><dd>${vendedor}</dd></div>` : ""}
          ${produto.material ? `<div><dt>Material</dt><dd>${html(produto.material)}</dd></div>` : ""}
          <div><dt>${modelo}</dt><dd>${html(produto.medidas)}</dd></div>
          ${produto.cor ? `<div><dt>Cor</dt><dd>${html(produto.cor)}</dd></div>` : ""}
        </dl>
        ${fonte}
        ${comprar}
        ${comprarTeste}
        <button class="botao botao-contorno salvar-detalhe" type="button" data-favorito="${html(produto.id)}">
          <span data-coracao aria-hidden="true">♡</span><span data-texto-favorito>Salvar produto</span>
        </button>
        <p class="produto-nota">${produto.oferta
          ? "Preço consultado em 12/12/2026. Confirme preço, estoque, frete e condições de troca na loja."
          : "Item em avaliação para o catálogo."}</p>
      </div>
    </div>`;
    grade(document.querySelector("#relacionados"), dados.produtos.filter((p) => p.id !== produto.id && p.categoria === produto.categoria), "Explore outras categorias");
  }

  function renderSalvos() {
    grade(document.querySelector("#lista-salvos"), dados.produtos.filter((produto) => salvos.has(produto.id)),
      "Você ainda não salvou itens");
  }

  document.querySelectorAll("form[role=search] input").forEach((input) => input.value = busca);
  document.addEventListener("click", (event) => {
    const botao = event.target.closest("[data-favorito]");
    if (!botao || !porId(dados.produtos, botao.dataset.favorito)) return;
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
  const menuMarcas = document.querySelector("[href='marcas.html']")?.closest("[data-menu]")?.querySelector(".menu-cascata");
  if (menuMarcas) {
    const destaques = [...new Set(dados.produtos.filter((produto) => produto.oferta).map((produto) => produto.marca))].slice(0, 7);
    menuMarcas.insertAdjacentHTML("beforeend", destaques.map((marca) =>
      `<a href="catalogo.html?marca=${encodeURIComponent(marca)}">${html(marca)}</a>`).join(""));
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
