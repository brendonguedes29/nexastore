# NexaStore | Catálogo e operação com várias lojas

## O que a vitrine entrega

As páginas de início, catálogo, lojas, perfil do vendedor, produto, salvos e entrega têm endereços próprios. O catálogo aceita busca, filtro por categoria e loja, ordenação e favoritos locais. A identificação da loja em cada ficha é separada do fornecedor responsável pela produção e expedição. Para publicar outra loja na vitrine após aprovação, cadastrar o perfil em `dados-vitrine.js` e vincular os produtos ao identificador correspondente. A vitrine hoje contém apenas a loja própria e nenhum checkout público.

## Seleção comercial de lançamento

| Produto | Custo de referência com uma estampa | Sugestão para testar após cotação | Contribuição estimada |
|---|---:|---:|---:|
| Ecobag Pausa P | R$ 18,90 | R$ 39,90 | R$ 14,03 |
| Ecobag Trajeto M | R$ 19,90 | R$ 42,90 | R$ 15,58 |
| Ecobag Horizonte G | R$ 20,90 | R$ 49,90 | R$ 20,53 |
| Boné Rota com tela | R$ 33,00 | R$ 64,90 | R$ 21,18 |
| Boné Costa em sarja | R$ 33,00 | R$ 64,90 | R$ 21,18 |
| Avental Feira em brim | R$ 45,00 | R$ 84,90 | R$ 26,19 |

Base de referência na [tabela Dimona Dropsimples](https://res.cloudinary.com/dimona/image/upload/v171379763/Dropsimples/catalogo_drop.pdf), páginas 38 e 41 a 43. Disponibilidade, custo, cor e detalhes do acabamento precisam ser verificados no fornecedor. Os novos itens aparecem em cotação na vitrine. As imagens representam conceitos de estampas e não comprovam acabamento ou estoque.

Contribuição variável calculada com taxa estimada de 4,98% de cartão sobre a cobrança inteira, frete de R$ 20 cobrado e repassado integralmente, e reserva provisória de 10% do valor do item. Ainda descontar custos fixos, aquisição de clientes e ocorrências acima da reserva. Confirmar as condições comerciais antes de divulgar preço definitivo. Sem estoques físicos próprios, reservar caixa para a diferença entre o pagamento ao fornecedor e a liberação dos recebíveis.

Prioridade de validação: M, G e um boné. Comparar o valor entregue e o prazo antes de expandir o catálogo. Começar a divulgação com conteúdo orgânico das amostras aprovadas. Acompanhar acesso à ficha, cotações, pedidos pagos, cancelamentos, custo por pedido e prazo real. Decidir sobre anúncios apenas depois de medir contribuição positiva.

## Fornecedores nacionais para o próximo grupo

- [Dimona Dropsimples](https://api.camisadimona.com.br/). API autenticada e frete de uma unidade validados. A planilha identifica as variantes das ecobags. O saldo utilizável e os preços finais ainda dependem de confirmação. Serve para a coleção própria, não equivale a uma loja parceira no marketplace.
- [MP DROP](https://mpdrop.app/). Candidato para utilidades e itens fora do portfólio têxtil. Conferir regras da modalidade loja própria, integração externa, política de envio direto, embalagem e prazo. A relação comercial e a compatibilidade com Django ainda não foram validadas.
- [Dropify](https://dropify.com.br/api). Tem documentação para integração por API. Comparar preço do plano elegível com a contribuição que o novo catálogo pode gerar. Aguardar cotação e revisão do orçamento antes de contratar.

Só incluir produtos de novo fornecedor no catálogo vendável depois de confirmar preço, disponibilidade, entrega, nota, devoluções e responsável pelo suporte.

## Modelo de receita do marketplace

A loja própria fica com a margem de revenda. Em uma loja parceira, a NexaStore ganha a comissão acordada sobre a venda. Um exemplo de comissão de 12% em um pedido de R$ 60 gera R$ 7,20 de receita bruta da plataforma antes de atendimento e despesas. Simulação, sem comissão definida para parceiros. Mensalidade de software pode ser avaliada após provar que lojistas usam a plataforma.

No backend comercial, usar o cadastro existente de lojas como base para o catálogo por vendedor. Cada pedido do piloto multiloja pertence a uma loja, com preço, frete e repasse próprios. A integração de split 1:1 exige vincular o vendedor por OAuth e validar a elegibilidade. Carrinho com vários vendedores precisa de pedidos separados ou habilitação específica para 1:N. Ver [pré-requisitos oficiais](https://www.mercadopago.com.br/developers/pt/docs/split-payments/split-1-1/prerequisites).

Fluxo desejado após os testes: cliente escolhe produto e confere o vendedor → loja verifica disponibilidade e cotação de frete → pagamento confirmado → fornecedor produz ou separa o pedido → rastreio e suporte pelo vendedor. O vendedor e o fornecedor precisam definir responsabilidade por nota, atraso e devolução antes da abertura. A vitrine não transmite pedidos aos fornecedores.

## Expansão multimarcas de 20 fichas

- 6 referências da coleção NexaStore com a Dimona como opção de produção sob demanda. Duas têm consulta autenticada de frete registrada. Confirmar saldo, custo e datas antes da venda.
- 11 referências de cinco marcas encontradas em catálogos públicos: Ou, Plasútil, Coza, Ordene e ELG. Estão marcadas como referências em avaliação, sem vendedor, estoque ou preço de venda atribuído. A fonte em cada ficha comprova a identificação do modelo, não a disponibilidade para envio direto. Os candidatos a fornecer utilidades são MP DROP, DropDrop e Dropify. Consultar o SKU exato, CEP de origem, prazo e política de envio para loja própria.
- 3 referências do catálogo Drop de Casa, cujo site descreve expedição direta mediante etiqueta do lojista e contratação com CNPJ ativo. A linha comercial é identificada no catálogo, sem presumir a marca do fabricante. Antes de aderir à rede DSlite, cotar frete e retorno da mercadoria, inclusive avaria, desmontagem e coleta. Móveis têm volume e risco de devolução maiores que itens pequenos, então entram depois da validação dos acessórios.

Na primeira onda, negociar um conjunto pequeno de organizadores, recipientes ou suportes portáteis sob envio direto. Usar conjuntos do mesmo fornecedor se o frete unitário inviabilizar a margem. Na aprovação, registrar GTIN/SKU, nome do vendedor, fornecedor, custo posto, política de ruptura, disponibilidade e atualização, frete e prazo por CEP, fotos autorizadas e rastreio. Descartar produtos quando o preço entregue ficar acima de comparáveis ou a margem não cobrir atendimento e devoluções. Mantendo o frete do comprador à parte, usar a meta provisória de R$ 12 de contribuição variável por pedido como régua inicial.

### Fontes de operação

- [Drop de Casa](https://dropdecasa.com.br/) e [catálogo público](https://dropdecasa.com.br/catalogo-dropshipping-nacional).
- [DropDrop](https://dropdrop.com.br/) divulga envio ao cliente final via sua operação nacional. Confirmar acesso às referências e condições específicas da loja Django.
- [Perguntas da Dropify](https://dropify.com.br/perguntas-respostas). O fornecedor informa que os preços dependem de aprovação da loja. A API requer validação de plano e regras comerciais antes de contratação.
