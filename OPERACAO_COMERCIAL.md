# NexaStore | Operação inicial da coleção Trajeto

## Catálogo comercial

| SKU NexaStore | Variante proposta | Custo de referência | Preço proposto | Contribuição estimada |
|---|---|---:|---:|---:|
| NEX-TRJ-M-CRU | Ecobag M 36 × 30 cm, estampa Trajeto | R$ 19,90 | R$ 42,90 | R$ 15,58 |
| NEX-HOR-G-CRU | Ecobag G 46 × 35 cm, estampa Horizonte | R$ 20,90 | R$ 49,90 | R$ 20,53 |

Custos de referência do catálogo Dropsimples. Valores, disponibilidade e SKU do fornecedor precisam bater com o painel da Dimona antes do cadastro definitivo. As estampas da página são propostas tipográficas próprias e as bolsas são ilustrações. Produzir o arquivo de impressão pelas especificações da variante e conferir uma amostra aprovada antes de fotografar e vender.

O cálculo considera frete de R$ 20 cobrado do comprador e integralmente repassado, taxa estimada de cartão de 4,98% sobre produto + frete e reserva provisória de 10% do produto para tributos e ocorrências. É contribuição variável antes de despesas fixas e divulgação. Confira a taxa da sua conta e determine o regime tributário antes de abrir as vendas. Em dez vendas de cada produto, a contribuição simulada é R$ 361,10. Se a loja bancar R$ 20 de frete por pedido, essa mesma combinação passa a dar cerca de R$ 19 de perda antes dos custos fixos. Ver https://www.mercadopago.com.br/ferramentas-para-vender/checkouts e https://res.cloudinary.com/dimona/image/upload/v171379763/Dropsimples/catalogo_drop.pdf .

## Homologação da Dimona

1. No painel do fornecedor, validar se a conta permite API direta para loja própria. Confirmar mensalidade ou taxa, custo das variantes M e G com uma única estampa, SKU, pedido mínimo, produção, frete e emissão fiscal. A API não substitui essa confirmação. Ver https://api.camisadimona.com.br/ .
2. Cotar uma unidade em CEPs de Cascavel, Curitiba, Salvador e São Paulo. Comparar preço total, produção + transporte, disponibilidade e política de postagem ou devolução. Tratar frete de produção e de logística separadamente quando informados.
3. Confirmar margem por variante com o gasto real, inclusive taxa de processamento do frete. Usar contribuição mínima inicial de R$ 12 por pedido sem subsídio de frete. Medir capacidade de caixa para pagar a produção antes que o Mercado Pago libere o recebível.
4. Carregar o SKU do fornecedor, referência, cor, tamanho, arte, custo e foto na tabela de importação. Saldo é disponibilidade do fornecedor, com a unidade de segurança já adotada pelo código. Validar a cotação na loja e rechecá-la antes de despachar.
5. Comprar amostra somente após aprovação do orçamento. Conferir medidas, costura, alças, cor de impressão, nota e prazo efetivo. Publicar fotos reais do produto aprovado.
6. Antes de aceitar o primeiro cliente, testar compra, expedição, consulta de rastreamento, pedido cancelado e devolução. Criar ambiente comercial com banco persistente próprio, domínio dedicado, checkout de produção e atendimento. O catálogo de pré-lançamento não captura dados ou aceita pagamento.

## Fluxo da primeira rodada

Venda confirmada pelo Mercado Pago → fila de expedição → conferir estoque e custo no fornecedor → autorizar a compra da produção → Dimona envia ao cliente → registrar código e acompanhar entrega. No piloto o envio do pedido ao fornecedor fica sujeito a revisão, para impedir compra de SKU errado ou a custo divergente. Após medir os primeiros pedidos, validar regras de envio automático com teto por pedido, tratamento de reenvios e cancelamento.

## Divulgação com orçamento inicial zero

- Testar duas peças de conteúdo após aprovação das amostras. Uma mostra o que cabe na M e outra compara a largura da G. Usar link separado por vídeo e região para comparar interesse.
- Medir visita, abertura da ficha, cotação de entrega e venda confirmada. Comparar o preço total com ofertas equivalentes e separar desistências por frete das rejeições de pagamento.
- Usar os primeiros 14 dias para medir margem por pedido, prazo de postagem, prazo de recebimento do dinheiro e chamados. Revisar oferta se houver tráfego qualificado e nenhuma venda, antes de contratar anúncios.

## Consulta autenticada de 12/12/2026

A conta Dimona está ativa. A chave foi configurada no serviço de homologação. As duas linhas da planilha oficial correspondem a `bolsaecom` (M, cru) e `bolsaecog` (G, cru). A consulta pelo SKU da planilha retornou um objeto sem saldo utilizável. A documentação do endpoint de disponibilidade pede a referência do produto e devolve a grade por IDs de cor e tamanho. O cadastro de venda aguarda esse mapeamento. Não anunciar saldo positivo sem comprovação.

| CEP público de referência | Menor frete retornado | Prazo de transporte | Total M | Total G |
|---|---:|---:|---:|---:|
| Cascavel 85810-011 | R$ 15,36 | 12 dias úteis | R$ 58,26 | R$ 65,26 |
| Salvador 40020-020 | R$ 16,50 | 12 dias úteis | R$ 59,40 | R$ 66,40 |

A Dimona também cotou J&T Express para Salvador a R$ 17,34 com 10 dias úteis de transporte. As cotações são para uma unidade, devem ser refeitas no CEP do comprador e não comprovam prazo de produção. Não usar os 12 dias como prazo total de entrega.

Com o custo de referência, a taxa de cartão de 4,98% e a reserva de 10%, o frete real cotado e repassado ao comprador dá aproximadamente R$ 15,75 a R$ 15,81 na M e R$ 20,70 a R$ 20,76 na G. O custo unitário atual com uma estampa, a disponibilidade e o prazo de produção precisam ser confirmados pela Dimona. Os preços do varejo Dimona não comprovam o custo no Dropsimples.

As artes originais em PNG transparente e 300 DPI estão em `vitrine-publica/artes/trajeto-m.png` e `vitrine-publica/artes/horizonte-g.png`. A largura proposta de impressão é 22 cm e 27 cm, respectivamente. Ambas ficam dentro da área de impressão divulgada para cada variante. A imagem comercial final depende da amostra e da conferência de posicionamento. Ver https://suporte.camisadimona.com.br/hc/pt-br/articles/14213842280084 .

### Solicitação técnica preparada para a Dimona

Olá, estou integrando a loja NexaStore em Django ao Dropsimples. As cotações do endpoint de frete já funcionam com minha chave. Quero validar as ecobags de algodão cru M e G da planilha oficial, SKUs bolsaecom e bolsaecog. Qual referência devo usar em /api/v2/sku/{referencia}/availability, com quais IDs de cor e tamanho, e como confirmo o custo vigente com uma estampa frontal, prazo de produção, condição de envio direto e emissão fiscal? Posso enviar um pedido de amostra sem habilitar pagamento automático?
