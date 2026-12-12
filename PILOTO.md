# NexaStore • piloto comercial

Base main 8097532. Não redirecionar o serviço de engenharia. Usar serviço, variáveis, domínio e banco PostgreSQL próprios. Antes do deploy, revisar os dois SQLite e a pasta media já presentes no histórico público, verificar exposição de dados e revogar credenciais que tenham sido expostas. O .gitignore só afeta novos arquivos. Não copiar os bancos para o ambiente comercial.

## Teste reproduzível

Com Python 3.12 e requirements.txt instalados em ambiente limpo, executar python manage.py collectstatic --noinput, python manage.py test e python manage.py makemigrations --check --dry-run. A suíte usa banco temporário e doubles HTTP. Para o deploy, usar python manage.py migrate no banco dedicado. O serviço de homologação exige SECRET_KEY aleatória, DATABASE_URL, PLATFORM_BASE_URL HTTPS exclusiva e NEXA_LOJA com o slug da loja ativa. Validar o domínio em ALLOWED_HOSTS e CSRF_TRUSTED_ORIGINS. Testar login do comprador, e-mail transacional, imagens e configuração da licença em homologação. Não aplicar HSTS a outros subdomínios sem conferir HTTPS.

## Integração

1. Confirmar que novos lojistas têm acesso direto à API Dimona e validar preço, prazo de produção, embalagem, documentação fiscal, imagem licenciada e devolução. Documentação em https://api.camisadimona.com.br/ . Configurar DIMONA_API_KEY e DIMONA_LOJA no serviço. Não guardar chaves no repositório.
2. Normalizar a cotação comercial em CSV UTF-8 com cabeçalho sku,referencia,cor,tamanho,nome,descricao,custo,arte. Usar identificadores de variante do fornecedor, custo decimal com ponto incluindo impressão, URL HTTPS da arte. Rodar python manage.py dimona SLUG --csv produtos.csv --taxas 0.12 --margem 0.25. Cria ou atualiza por SKU e desativa para revisão. Verificar imagem de venda, custo final, descrição, preço e estoque no admin. A atualização dos preços depende de nova tabela. Desativar manualmente itens removidos da tabela.
3. Rodar python manage.py dimona SLUG a cada 10 minutos em executor existente, sem sobreposição. Ainda não agendado. A vitrine filtra saldos com mais de 30 minutos e reserva uma unidade. Confirmar se SKUs diferentes compartilham a mesma variante física antes de anunciar. Testar frete em Salvador, São Paulo e Cascavel. No piloto apenas um modelo por pedido. DIMONA_CHECKOUT fica desligado até homologação.
4. Conectar conta de teste do Mercado Pago com identificador do vendedor e credenciais de teste. Cadastrar URL comercial /webhooks/mercadopago/ e MP_WEBHOOK_SECRET. Validar notificações assinadas e compra de teste por Pix e cartão, recusas, estornos, reconciliação de falta de estoque e reenvios. A aprovação usa o valor no servidor. Reembolsos e contestações ainda precisam de tratamento operacional. Ver https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications .
5. A confirmação gera uma expedição por item. O rascunho V3 em produtos/dimona.py não transmite pedidos. Conferir valores e obter autorização de despesa antes de efetuar compras. Vincular o código Dimona pelo admin para sincronizar o último evento em Meus pedidos. A coleta fiscal e o envio automático de ordens ainda dependem de homologação.
6. Revisar termos, atendimento e política de devoluções. Validar custos com uma amostra autorizada antes de anunciar. Publicar só depois de validar todos os fluxos. Para interromper vendas Dimona, desligar DIMONA_CHECKOUT e desativar os itens. Conciliar pedidos em aberto antes de qualquer reversão.

## Teste de oferta sem anúncios pagos

Referência de uma estampa em https://res.cloudinary.com/dimona/image/upload/v171379763/Dropsimples/catalogo_drop.pdf pp. 41 a 43. Preços sujeitos a confirmação. Simulação com 12% sobre a venda para taxas, tributos e reserva de devoluções, sem subsídio de frete. A contribuição abaixo ainda precisa cobrir a despesa de processamento do frete, custos fixos e aquisição. Não representa lucro líquido.

| Produto | Custo publicado | Preço de teste | Contribuição estimada |
|---|---:|---:|---:|
| Ecobag P 28 × 30 cm | R$ 18,90 | R$ 34,90 | R$ 11,81 |
| Ecobag M 36 × 30 cm | R$ 19,90 | R$ 39,90 | R$ 15,21 |
| Ecobag G 46 × 35 cm | R$ 20,90 | R$ 44,90 | R$ 18,61 |
| Boné ajustável com tela | R$ 33,00 | R$ 59,90 | R$ 19,71 |

Começar com G e M, sem grade de vestuário ou peças frágeis. Testar duas estampas autorais inspiradas em Salvador e Cascavel. Não há histórico de devoluções da loja para esses produtos. Validar uma arte por variante. Evitar fazer promessas de prazo com base apenas no transporte.

Comparar a Dimona com MP DROP (https://mpdrop.app/), que divulga envio de pedidos elegíveis, mas sem API externa confirmada para Django. A DSLite divulga mensalidade de R$ 189 no FAQ https://www.dslite.com.br/faq/ e fica fora da primeira rodada. Não há contrato ou auditoria de qualidade de nenhum deles.

### Divulgação orgânica por 14 dias após homologação

- Dias 1 a 4. Publicar dois vídeos curtos comparando a capacidade dos modelos com objetos reais e uma foto com medidas. Chamada sugerida “Qual cabe na sua rotina? Veja a diferença entre 36 e 46 cm de largura.” Identificar os links por utm_source, utm_campaign=colecao01 e utm_content por vídeo.
- Dias 5 a 9. Mostrar frente, alças e acabamento da amostra real. Responder dúvidas sobre medidas e simulação de frete. Comparar os acessos por link e a saída na cotação. Registrar manualmente visitas, cotações, pagamentos e recusas enquanto a medição não estiver integrada.
- Dias 10 a 14. Repetir o melhor vídeo com nova abertura. Se houver 100 visitas qualificadas sem venda, revisar preço total e frete antes de gastar. Se houver vendas, medir contribuição por pedido após custos reais, prazo, devoluções e dinheiro necessário entre compra do fornecedor e liberação do pagamento. Não contratar mídia até comprovar contribuição positiva e aprovar orçamento.
- Mensalidades para lojistas ficam para a etapa posterior a uma operação própria validada e à separação de credenciais, estoque, pedidos e cobrança por loja.
