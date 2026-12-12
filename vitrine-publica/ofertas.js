// Preços consultados em 12/12/2026. O site de destino confirma preço, estoque e frete.
{
  const catalogo = window.NEXA_CATALOGO;
  catalogo.categorias.unshift(
    { id: "moda", nome: "Moda" },
    { id: "mochilas", nome: "Mochilas" },
    { id: "ferramentas", nome: "Ferramentas" },
    { id: "esporte", nome: "Esporte" },
  );
  catalogo.categorias.find(({ id }) => id === "tecnologia").nome = "Eletrônicos";
  const destinos = {
    cea: "C&A", ml: "Mercado Livre", decathlon: "Decathlon",
    tramontina: "Tramontina", kabum: "KaBuM!", kalunga: "Kalunga",
    netshoes: "Netshoes", dell: "Dell",
  };
  // Links gerados no painel do titular, por ID de produto da vitrine.
  // Inclua um link somente depois de conferir o produto e o canal de divulgação.
  const linksAfiliados = new Map();
  const ofertas = [
    ["camiseta-algodao", "moda", "C&A", "Camiseta básica de algodão", 49.99, "",
      "Manga curta e gola redonda, em preto.", "Ref. 1117163", "cea",
      "https://www.cea.com.br/camiseta-masculina-de-algodao-basica-manga-curta-preta-1117163-preto/p"],
    ["mouse-logitech-m90", "tecnologia", "Logitech", "Mouse Logitech M90", 29.31, "",
      "Mouse USB com fio e formato ambidestro.", "M90 · 1.000 DPI", "ml",
      "https://www.mercadolivre.com.br/mouse-logitech-m90-usb-com-fio-1000-dpi-3-botoes-optico-preto-plug-and-play/p/MLB6162297"],
    ["mochila-quechua-nh100", "mochilas", "Quechua", "Mochila Quechua NH100", 59.99, "",
      "Mochila de 10 L para passeios e caminhadas curtas.", "10 L · Ref. 8844353", "decathlon",
      "https://www.decathlon.com.br/mochila-de-trilha-10l-arpenaz-100-violeta-8844353-quechua/p"],
    ["kit-tramontina-8", "ferramentas", "Tramontina", "Kit de ferramentas Tramontina", 122.55, "À vista",
      "Oito peças para pequenos reparos, com caixa.", "8 peças · Ref. 43804508", "tramontina",
      "https://www.tramontina.com.br/caixa-plastica-com-ferramentas-tramontina-8-pecas/43804508.html"],
    ["teclado-logitech-k120", "tecnologia", "Logitech", "Teclado Logitech K120", 99.90, "No Pix",
      "Teclado USB com fio e layout brasileiro ABNT2.", "K120 · ABNT2", "kabum",
      "https://www.kabum.com.br/produto/511334/teclado-logitech-k120-com-fio-usb-abnt2-tecla-c-resistente"],
    ["jaqueta-quechua-raincut", "moda", "Quechua", "Jaqueta Quechua Raincut", 149.99, "",
      "Jaqueta impermeável com capuz e zíper frontal.", "Raincut 100 · Ref. 8928198", "decathlon",
      "https://www.decathlon.com.br/casaco-raincut-fullzip-h-azul-8928198-quechua/p"],
    ["cabo-ugreen-usbc", "tecnologia", "UGREEN", "Cabo USB-C UGREEN 60 W", 29.50, "",
      "Cabo de nylon de 2 m com USB-C nas duas pontas.", "USB-C · 2 m · até 60 W", "ml",
      "https://www.mercadolivre.com.br/cabo-usb-c-para-usb-c-ugreen-60w-de-carregamento-rapido-e-nylon-2-metros-preto/p/MLB60276491"],
    ["pendrive-kingston-64", "tecnologia", "Kingston", "Pen drive Kingston Exodia 64 GB", 79.00, "",
      "Memória portátil USB 3.2 para levar arquivos.", "DTXG2/64GB · USB-A", "kalunga",
      "https://www.kalunga.com.br/prod/pen-drive-64gb-usb-3-2-exodia-preto-dtxg2-64gb-kingston-bt-1-un/243529"],
    ["legging-fila-pocket", "esporte", "Fila", "Legging Fila Pocket Life", 143.99, "No Pix",
      "Legging feminina de treino com bolso lateral.", "Pocket Life · Ref. I6E-9644-424", "netshoes",
      "https://www.netshoes.com.br/p/calca-legging-fila-pocket-life-feminina-azul%2Bturquesa-I6E-9644-424"],
    ["mochila-dell-ecoloop", "mochilas", "Dell", "Mochila Dell EcoLoop", 199.00, "",
      "Mochila para notebooks de 14 a 16 polegadas.", "CP3724", "dell",
      "https://www.dell.com/pt-br/shop/cases/apd/mochila-dell-pro-3-ecoloop-16-cp3724/kxk50/-"],
    ["garrafa-termolar", "cozinha", "Termolar", "Garrafa térmica Termolar 500 ml", 120.10, "",
      "Modelo Lúmina com acionamento por pressão.", "Lúmina · 500 ml · Ref. 52999", "kalunga",
      "https://www.kalunga.com.br/prod/garrafa-termica-lumina-inox-500ml-pressao-52999-termolar-pt-1-un/351503"],
    ["camiseta-kiprun-dry", "esporte", "Kiprun", "Camiseta de corrida Kiprun", 99.99, "",
      "Modelo Run Dry 500 para treino e corrida de rua.", "Run Dry 500 · Ref. 8861546", "decathlon",
      "https://www.decathlon.com.br/camiseta-masculina-de-corrida-run-dry-500-branca-8861546-kiprun/p"],
  ];
  catalogo.produtos.unshift(...ofertas.map(
    ([id, categoria, marca, nome, preco, condicao, descricao, medidas, destino, url]) => ({
      id, categoria, marca, nome, preco, descricao, medidas, imagem: id + ".webp",
      oferta: { destino, loja: destinos[destino], url, condicao, urlAfiliado: linksAfiliados.get(id) },
    }),
  ));
}
