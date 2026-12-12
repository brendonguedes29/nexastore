/* Lojas exibidas com autorização. O fornecedor é separado do vendedor. */
window.NEXA_CATALOGO = {
  categorias: [
    { id: "ecobags", nome: "Ecobags", imagem: "trajeto-m.webp", frase: "Para levar o dia." },
    { id: "bones", nome: "Bonés", imagem: "rota.webp", frase: "Para sair de casa." },
    { id: "cozinha", nome: "Cozinha", imagem: "guia-cozinha.webp", frase: "Organize e prepare." },
    { id: "organizacao", nome: "Organização", imagem: "guia-organizacao.webp", frase: "Tudo no seu lugar." },
    { id: "tecnologia", nome: "Mesa e tecnologia", imagem: "guia-tech.webp", frase: "Mais espaço para trabalhar." },
    { id: "moveis", nome: "Móveis compactos", imagem: "guia-moveis.webp", frase: "Melhor uso do espaço." },
  ],
  lojas: [
    { id: "nexastore", nome: "NexaStore", tipo: "Loja própria",
      resumo: "Peças do dia a dia em algodão cru, sarja e brim. Conheça a seleção de lançamento." },
  ],
  produtos: [
    { id: "trajeto-m", categoria: "ecobags", loja: "nexastore", marca: "NexaStore", nome: "Ecobag Trajeto M", preco: 42.90,
      imagem: "trajeto-m.webp", cor: "Cru com verde", medidas: "36 × 30 cm",
      material: "Algodão cru", frase: "A companhia do café à feira.",
      descricao: "Formato médio para a garrafa, um livro e os pequenos itens da rotina." },
    { id: "horizonte-g", categoria: "ecobags", loja: "nexastore", marca: "NexaStore", nome: "Ecobag Horizonte G", preco: 49.90,
      imagem: "horizonte-g.webp", cor: "Cru com terracota", medidas: "46 × 35 cm",
      material: "Algodão cru", frase: "Mais espaço para o que vier.",
      descricao: "Dez centímetros a mais de largura que a Trajeto M para as compras e os dias de levar um pouco mais." },
    { id: "rota", categoria: "bones", loja: "nexastore", marca: "NexaStore", nome: "Boné Rota", preco: null,
      imagem: "rota.webp", cor: "Preto", medidas: "Tamanho único ajustável",
      material: "Frente em sarja e parte traseira em tela", frase: "Leveza para os dias lá fora.",
      descricao: "Aba curva, ajuste traseiro e tela na parte de trás. A proposta é um boné fácil de combinar para o dia a dia." },
    { id: "pausa-p", categoria: "ecobags", loja: "nexastore", marca: "NexaStore", nome: "Ecobag Pausa P", preco: null,
      imagem: "pausa-p.webp", cor: "Cru com verde", medidas: "28 × 30 cm",
      material: "Algodão cru", frase: "Só o que você precisa levar.",
      descricao: "O menor tamanho da seleção, pensado para saídas rápidas e itens compactos." },
    { id: "costa", categoria: "bones", loja: "nexastore", marca: "NexaStore", nome: "Boné Costa", preco: null,
      imagem: "costa.webp", cor: "Azul-marinho", medidas: "Tamanho único ajustável",
      material: "Sarja de algodão", frase: "O clássico em azul-marinho.",
      descricao: "Modelo de tecido inteiro com aba curva e ajuste atrás, em uma cor que combina com peças claras e escuras." },
    { id: "feira", categoria: "cozinha", loja: "nexastore", marca: "NexaStore", nome: "Avental Feira", preco: null,
      imagem: "feira.webp", cor: "Cru", medidas: "Tamanho único",
      material: "Brim", frase: "Para cozinhar à vontade.",
      descricao: "Avental de brim com estampa frontal. O acabamento e as medidas serão confirmados na amostra." },
  ],
};

// Referências de produtos. Nenhum vendedor terceiro foi vinculado a estes itens.
{
  const referencias = [
    ["ou-clear-fresh-5l", "organizacao", "Ou", "Organizador Clear Fresh com cesto 5 L", "5 L",
      "Com cesto interno para organizar alimentos na geladeira.", "https://vendamais.ou.com.br/products/organizador-de-geladeira-com-cesto-ou-5l-linha-clear-fresh"],
    ["ou-clear-fresh-22", "cozinha", "Ou", "Organizador Clear Fresh com tampa 2,2 L", "2,2 L",
      "Recipiente com tampa da linha de organização para geladeira.", "https://vendamais.ou.com.br/collections/organizadores-de-geladeira/products/organizador-de-geladeira-com-tampa-ou-2-2l-linha-clear-fresh"],
    ["ou-gaveta", "organizacao", "Ou", "Organizador de gaveta com divisórias", "Consultar variante",
      "Para separar talheres e acessórios pequenos na gaveta.", "https://www.ou.com.br/collections/organizadores-de-gaveta/"],
    ["plasutil-trava-3l", "cozinha", "Plasútil", "Porta-mantimentos Trava Mais 3 L", "3 L",
      "Pote retangular hermético para guardar alimentos secos.", "https://www.plasutil.com.br/produtos/produto/009928-porta-mantimentos-hermetico-retangular-trava-mais-3-l"],
    ["plasutil-dispenser", "cozinha", "Plasútil", "Dispenser Trava Mais 3 L", "3 L",
      "Recipiente da linha Trava Mais com saída para direcionar e dosar.", "https://www.plasutil.com.br/produtos/produto/018068-dispenser-trava-mais-direcionar-dosar-3l"],
    ["coza-one", "organizacao", "Coza", "Cesta organizadora One pequena", "Tamanho pequeno",
      "Cesta da linha One para reunir itens menores.", "https://www.coza.com.br/organizacao/compre-por-linha/one"],
    ["coza-ventosas", "organizacao", "Coza", "Cesta One com ventosas", "Consultar variante",
      "Cesta da linha One com fixação por ventosas.", "https://www.coza.com.br/organizacao-?categoria=155"],
    ["ordene-c80-2", "organizacao", "Ordene", "Caixa organizadora C80/2", "OR67500",
      "Caixa organizadora com uma divisória, da linha C80.", "https://www.kalunga.com.br/prod/caixa-organizadora-com-uma-divisoria-c80-2-or67500-ordene-pt-1-un/785091"],
    ["ordene-c60", "organizacao", "Ordene", "Caixa organizadora C60", "OR67200",
      "Caixa organizadora com cinco divisórias para peças pequenas.", "https://www.kalunga.com.br/prod/caixa-organizadora-com-cinco-divisorias-c60-or67200-ordene-pt-1-un/785085"],
    ["elg-ntb8520b", "tecnologia", "ELG", "Suporte portátil para notebook", "NTB8520B",
      "Suporte portátil para usar o notebook em uma mesa.", "https://elg.com.br/download/suporte-portatil-para-notebooks-ntb8520b/"],
    ["elg-sm087", "tecnologia", "ELG", "Organizador de mesa com gaveta", "SM087",
      "Apoio para monitor ou notebook com gaveta de organização.", "https://elg.com.br/produto/suporte-organizador-de-mesa-com-gaveta-para-monitor-e-notebook-sm087/"],
    ["minerva-branco", "moveis", "Drop de Casa", "Cabeceira suspensa Minerva branco", "Consultar dimensões",
      "Mesa de cabeceira suspensa do catálogo Drop de Casa.", "https://dropdecasa.com.br/mesa-cabeceira-suspensa-minerva-branco-b23e"],
    ["minerva-nature", "moveis", "Drop de Casa", "Cabeceira suspensa Minerva preto e nature", "DDCSAL811",
      "Variante em preto e nature da mesa de cabeceira Minerva.", "https://dropdecasa.com.br/mesa-cabeceira-suspensa-minerva-preto-nature"],
    ["sapateira-plenitude", "moveis", "Drop de Casa", "Banco sapateira Plenitude", "DDCOFT319331",
      "Banco de madeira com assento almofadado e espaço para calçados.", "https://dropdecasa.com.br/banco-sapateira-plenitude-madeira-almofadado-corino-marrom"],
  ];
  window.NEXA_CATALOGO.produtos.push(...referencias.map(
    ([id, categoria, marca, nome, medidas, descricao, fonte]) => {
      const grupo = window.NEXA_CATALOGO.categorias.find((item) => item.id === categoria);
      return { id, categoria, marca, nome, medidas, descricao, fonte, imagem: grupo.imagem,
        loja: null, preco: null, referencia: true };
    },
  ));
}
