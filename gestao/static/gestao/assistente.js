(() => {
  "use strict";
  const $ = (id) => document.getElementById("nexa-" + id);
  const cenario = $("cenario"), tarefa = $("tarefa"), idioma = $("idioma");
  const aceite = $("consente"), gerar = $("gerar"), regras = $("regras"), limpar = $("limpar");
  const estado = $("disponivel"), status = $("status"), resultado = $("resultado"), progresso = $("progresso");
  const api = globalThis.LanguageModel;
  const possuiApi = globalThis.isSecureContext === true && typeof api?.availability === "function" &&
    typeof api?.create === "function";

  const cenarios = {
    estoque: {
      pt: "Divergência hipotética entre estoque físico e sistema",
      en: "Hypothetical difference between physical inventory and the recorded balance",
      hipoteses: [
        "Corte de horário diferente: compare o horário da contagem com o do extrato e refaça o saldo no mesmo instante.",
        "Movimento pendente ou duplicado: concilie a sequência de entradas e saídas com documentos e registros independentes.",
        "Unidade ou posição incorreta: reconte por SKU e local, confira embalagem, conversão e transferências.",
      ],
      acao: "Conciliar uma amostra de itens com a contagem física e o extrato no mesmo horário.",
      ferramentas: "Use uma folha de verificação por item e horário antes dos 5 Porquês. Se várias discrepâncias ocorrerem, use Pareto de frequência ou impacto, sem misturar os dois critérios."
    },
    atraso: {
      pt: "Atraso hipotético recorrente na expedição",
      en: "Hypothetical recurring delay in outbound dispatch",
      hipoteses: [
        "Fila de separação: compare tempos de liberação e de fim da separação em cargas pontuais e atrasadas.",
        "Espera para faturar ou conferir: separe o tempo de atraso por etapa e verifique onde a fila começou.",
        "Falta de sincronização com a doca: compare horário programado, chegada e início real de carregamento.",
      ],
      acao: "Medir três etapas da expedição para separar tempo de execução de tempo em espera.",
      ferramentas: "Monte um fluxograma curto e cole horários reais de início/fim em cada etapa. Faça Pareto dos atrasos por etapa e aplique 5 Porquês só onde já houver evidência."
    },
    qualidade: {
      pt: "Não conformidade hipotética em um processo",
      en: "Hypothetical process nonconformity",
      hipoteses: [
        "Método diferente do padrão: observe a operação e compare cada passo com a instrução vigente.",
        "Equipamento ou medição variável: verifique calibração, condições de uso e repetibilidade da medição.",
        "Mudança de lote ou condição de processo: compare amostras afetadas e não afetadas com a mesma configuração.",
      ],
      acao: "Descrever o desvio observado e confrontar uma amostra com o padrão vigente.",
      ferramentas: "Descreva o desvio e o requisito antes do Ishikawa. Use as categorias apenas para levantar possibilidades; teste as mais plausíveis com evidências independentes."
    },
    reincidencia: {
      pt: "Reincidência hipotética após uma ação corretiva",
      en: "Hypothetical recurrence after a corrective action",
      hipoteses: [
        "Ação trata um sintoma: compare o efeito sobre a etapa causal com o efeito sobre o indicador.",
        "Ação não cobriu todos os cenários: verifique onde ela foi adotada e em que condições a falha voltou.",
        "Verificação foi curta ou incomparável: confronte linha de base, amostra, intervalo e regra de contagem.",
      ],
      acao: "Reabrir a verificação de eficácia e comparar ocorrências antes e depois da ação.",
      ferramentas: "Revise o 5W2H e compare a eficácia com a mesma métrica e janela. Use FMEA se precisar priorizar riscos futuros; a pontuação não comprova causa."
    },
  };
  const tarefas = {
    hipoteses: {pt: "Hipóteses e evidências", en: "Hypotheses and evidence"},
    "5w2h": {pt: "Plano de ação 5W2H", en: "5W2H action plan"},
    ferramentas: {pt: "Ferramentas e como usar", en: "Tools and how to use them"},
  };

  function exemplos() {
    const caso = Object.hasOwn(cenarios, cenario.value) ? cenarios[cenario.value] : null;
    const exercicio = Object.hasOwn(tarefas, tarefa.value) ? tarefas[tarefa.value] : null;
    return caso && exercicio ? {caso, exercicio} : null;
  }

  function roteiro() {
    const selecao = exemplos();
    if (!selecao) return null;
    const {caso, exercicio} = selecao;
    let passos;
    if (tarefa.value === "hipoteses") passos = caso.hipoteses.map((h, i) => (i + 1) + ". " + h);
    else if (tarefa.value === "5w2h") passos = [
      "O quê: " + caso.acao,
      "Por quê: separar a descrição do problema das hipóteses e definir como confirmar ou descartar cada uma.",
      "Onde: delimitar uma etapa e uma amostra verificável antes de ampliar.",
      "Quando: definir prazo e data da revisão com o responsável; não inventar datas.",
      "Quem: nomear na operação quem executa e quem confirma as evidências.",
      "Como: registrar a linha de base, testar em pequena escala e comparar com a mesma métrica.",
      "Quanto: estimar esforço e custo após conferir recursos disponíveis; deixar em aberto até validar.",
    ];
    else passos = [
      caso.ferramentas,
      "Registre fato, hipótese e teste em campos distintos. 5 Porquês e Ishikawa ajudam a organizar hipóteses; 5W2H registra responsáveis e verificação, não comprova a causa.",
      "Somente encerre após revisar evidência, resultado do teste e eficácia com o responsável.",
    ];
    return caso.pt + "\n" + exercicio.pt + "\n\n" + passos.join("\n\n");
  }

  function opcoesModelo() {
    const lang = idioma.value === "en" ? "en" : "pt";
    return {
      lang,
      opcoes: {
        expectedInputs: [{type: "text", languages: [lang]}],
        expectedOutputs: [{type: "text", languages: [lang]}],
      },
    };
  }

  let disponibilidade = "", verificacao = 0;
  let geracao = 0, ocupada = false, sessao = null, cancelador = null;
  const disponiveis = new Set(["available", "downloadable", "downloading"]);

  function botoes() {
    aceite.disabled = ocupada || !disponiveis.has(disponibilidade);
    gerar.disabled = aceite.disabled || !aceite.checked;
    regras.disabled = ocupada;
    idioma.disabled = ocupada;
  }

  async function verificarDisponibilidade() {
    const tentativa = ++verificacao;
    aceite.checked = false;
    disponibilidade = "";
    botoes();
    if (!possuiApi) {
      estado.textContent = "IA local indisponível neste navegador. Você pode usar o roteiro por regras sem IA.";
      return;
    }
    estado.textContent = "Verificando idioma e dispositivo, sem iniciar download.";
    try {
      const resposta = await api.availability(opcoesModelo().opcoes);
      if (tentativa !== verificacao) return;
      if (!disponiveis.has(resposta)) throw new Error();
      disponibilidade = resposta;
      estado.textContent = resposta === "available" ? "Modelo local disponível no idioma selecionado." :
        resposta === "downloading" ? "O navegador indica um download em andamento. Só vou usá-lo se você autorizar." :
          "Seu navegador pode baixar o modelo após sua autorização. O download pode ocupar vários GB.";
    } catch {
      if (tentativa !== verificacao) return;
      estado.textContent = "IA local indisponível para este idioma ou dispositivo. Use o roteiro sem IA ou tente inglês em um computador compatível.";
    }
    botoes();
  }

  function destruir(objeto) {
    try { objeto?.destroy(); } catch { /* O navegador pode ter encerrado a sessão. */ }
  }

  function limparResultado(mensagem) {
    resultado.textContent = "";
    resultado.hidden = true;
    resultado.removeAttribute("aria-busy");
    status.textContent = mensagem;
  }

  function cancelar(mensagem) {
    geracao++;
    cancelador?.abort();
    destruir(sessao);
    sessao = cancelador = null;
    ocupada = false;
    aceite.checked = false;
    progresso.hidden = true;
    progresso.removeAttribute("value");
    limparResultado(mensagem);
    botoes();
  }

  function exibir(modo, texto) {
    resultado.textContent = texto;
    resultado.hidden = false;
    resultado.removeAttribute("aria-busy");
    status.textContent = modo;
  }

  function instrucao(caso, exercicio, lang) {
    return lang === "en"
      ? "Reply in English with at most 6 short bullets for a hypothetical learning exercise, not an actual business case. Scenario: " +
        caso.en + ". Task: " + exercicio.en + ". Explain what evidence would support or refute each idea. " +
        "Do not invent data, facts, deadlines, people or causes. Ask for human verification before any action."
      : "Responda em português do Brasil com até 6 tópicos curtos para um exercício fictício, não um caso real. Situação: " +
        caso.pt + ". Tarefa: " + exercicio.pt + ". Diga que evidência confirmaria ou descartaria cada hipótese. " +
        "Não invente dados, fatos, prazos, pessoas ou causas. Peça revisão humana antes de qualquer ação.";
  }

  async function usarIA() {
    const selecao = exemplos();
    if (!selecao || !possuiApi || !disponiveis.has(disponibilidade) || !aceite.checked || ocupada) return;
    const tentativa = ++geracao;
    const {lang, opcoes} = opcoesModelo();
    const abortar = new AbortController();
    cancelador = abortar;
    ocupada = true;
    aceite.checked = false; // Cada tentativa exige a sua própria escolha.
    botoes();
    limparResultado("Preparando a IA no dispositivo.");
    resultado.setAttribute("aria-busy", "true");
    let atual = null;
    try {
      // Sem await anterior: create() recebe a ativação do clique diretamente.
      atual = await api.create({
        ...opcoes, signal: abortar.signal,
        monitor(m) {
          m.addEventListener("downloadprogress", (evento) => {
            if (tentativa !== geracao) return;
            progresso.hidden = false;
            if (Number.isFinite(evento.loaded)) progresso.value = Math.min(1, Math.max(0, evento.loaded));
            status.textContent = "O navegador está baixando o modelo local.";
          });
        },
      });
      if (tentativa !== geracao) { destruir(atual); return; }
      sessao = atual;
      progresso.hidden = true;
      status.textContent = "Gerando uma sugestão no navegador.";
      const texto = await atual.prompt(instrucao(selecao.caso, selecao.exercicio, lang), {signal: abortar.signal});
      if (tentativa !== geracao) return;
      if (typeof texto !== "string" || !texto.trim()) throw new Error();
      exibir("Sugestão da IA local · " + (lang === "en" ? "inglês" : "português"), texto.trim().slice(0, 3600));
    } catch {
      if (tentativa !== geracao) return;
      limparResultado("A IA do navegador não conseguiu responder. Nada foi enviado a outro serviço. Use “Ver roteiro sem IA”.");
    } finally {
      if (tentativa === geracao) {
        destruir(atual);
        sessao = cancelador = null;
        resetarOcupada();
      }
    }
  }

  function resetarOcupada() {
    ocupada = false;
    progresso.hidden = true;
    progresso.removeAttribute("value");
    botoes();
  }

  cenario.addEventListener("change", () => cancelar("Exemplo alterado. Escolha como continuar."));
  tarefa.addEventListener("change", () => cancelar("Orientação alterada. Escolha como continuar."));
  idioma.addEventListener("change", verificarDisponibilidade);
  aceite.addEventListener("change", botoes);
  gerar.addEventListener("click", usarIA);
  regras.addEventListener("click", () => {
    const texto = roteiro();
    if (texto) {
      aceite.checked = false;
      botoes();
      exibir("Roteiro por regras · sem IA", texto);
    }
  });
  limpar.addEventListener("click", () => cancelar("Orientação apagada desta tela."));
  globalThis.addEventListener("pagehide", () => cancelar("Nenhuma orientação gerada."));
  globalThis.addEventListener("pageshow", (evento) => {
    if (evento.persisted) verificarDisponibilidade();
  });
  verificarDisponibilidade();
})();
