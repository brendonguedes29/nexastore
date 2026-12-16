(() => {
  "use strict";
  const secao = document.querySelector("#ofertas-painel");
  const area = secao?.querySelector("[data-ofertas-admin]");
  if (!area) return;

  const dominios = {
    Amazon: ["amazon.com.br", "www.amazon.com.br", "amzn.to"],
    Shopee: ["shopee.com.br", "www.shopee.com.br", "s.shopee.com.br"],
    "Mercado Livre": ["mercadolivre.com.br", "www.mercadolivre.com.br", "produto.mercadolivre.com.br", "meli.la"],
  };

  function permitido(bruto, canal) {
    if (typeof bruto !== "string" || !Object.hasOwn(dominios, canal)) return null;
    try {
      const url = new URL(bruto);
      return url.protocol === "https:" && !url.port && !url.username && !url.password &&
        dominios[canal].includes(url.hostname)
        ? url : null;
    } catch { return null; }
  }

  function criar(tag, classe, texto) {
    const node = document.createElement(tag);
    if (classe) node.className = classe;
    if (typeof texto === "string") node.textContent = texto;
    return node;
  }

  function montar(oferta, destino) {
    const artigo = criar("article", "card");
    if (typeof oferta.imagem === "string") {
      try {
        const imagemUrl = new URL(oferta.imagem, location.origin);
        const imagemLocal = imagemUrl.origin === location.origin &&
          imagemUrl.pathname.startsWith("/media/nexastore-afiliados/");
        const imagemCloud = imagemUrl.origin === "https://res.cloudinary.com" &&
          /^\/[a-z0-9_-]+\/image\/upload\/(?:v\d+\/)?nexastore-afiliados\/[a-f0-9-]{32,36}\.webp$/i.test(imagemUrl.pathname);
        if (!imagemUrl.username && !imagemUrl.password && (imagemLocal || imagemCloud)) {
          const img = criar("img", "arte-card");
          img.src = imagemUrl.href;
          img.alt = "";
          img.loading = "lazy";
          img.referrerPolicy = "no-referrer";
          artigo.append(img);
        }
      } catch { /* A oferta ainda é válida sem imagem. */ }
    }
    const info = criar("div", "card-info");
    const link = criar("a", "botao oferta-link", "Ver preço na loja");
    link.href = destino.href;
    link.target = "_blank";
    link.rel = "sponsored noopener";
    link.referrerPolicy = "strict-origin";
    link.setAttribute("aria-label", "Ver preço de " + oferta.titulo + " em " + oferta.canal);
    info.append(criar("span", "vendedor", oferta.canal), criar("h3", "", oferta.titulo));
    if (oferta.descricao) info.append(criar("p", "card-descricao", oferta.descricao));
    info.append(link, criar("small", "aviso-afiliado", "Publicidade · Link de afiliado"));
    artigo.append(info);
    return artigo;
  }

  fetch("/api/vitrine/ofertas/", { credentials: "omit", redirect: "error", cache: "no-store" })
    .then((resposta) => resposta.ok && resposta.headers.get("content-type")?.includes("application/json")
      ? resposta.json() : null)
    .then((dados) => {
      if (!Array.isArray(dados?.ofertas)) return;
      const ofertas = dados.ofertas.filter((o) => o && typeof o.titulo === "string" && o.titulo.trim())
        .sort((a, b) => Number(b.destaque === true) - Number(a.destaque === true));
      for (const oferta of ofertas) {
        const destino = permitido(oferta.url, oferta.canal);
        if (destino) area.append(montar(oferta, destino));
      }
      secao.hidden = !area.childElementCount;
    })
    .catch(() => { /* Sem painel publicado, o catálogo original permanece. */ });
})();
