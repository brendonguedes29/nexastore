(() => {
'use strict';
const workspace = document.getElementById('nexa-logistica-workspace');
const $ = id => workspace.querySelector('#'+id);
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const fmt = n => decimal.format(n / 1000);
const modelo = 'sku;sistema;fisico\r\nCAIXA-01;100;92\r\nETIQUETA-02;40;45\r\nLACRE-03;58;58\r\n';
function readRows(csv, sep, maxCols=3) {
  const rows = [];
  let row = [], value = '', state = 'field', line = 1, start = 1;
  const delimiter = () => { row.push(value.trim()); value = ''; state = 'field'; if (row.length > maxCols) throw Error('Linha ' + start + ': use só as colunas do modelo.'); };
  const newline = () => {
    delimiter();
    if (row.length > 1 || row[0] !== '') {
      if (rows.length >= 1001) throw Error('Importe no máximo 1.000 SKUs por arquivo.');
      rows.push({row, line:start});
    }
    row = [];
    start = line + 1;
  };
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '\r' || c === '\n') {
      if (c === '\r' && csv[i+1] === '\n') i++;
      if (state === 'quoted') value += '\n'; else newline();
      line++;
    } else if (state === 'quoted') {
      if (c !== '"') value += c;
      else if (csv[i+1] === '"') { value += '"'; i++; }
      else state = 'closed';
    } else if (c === sep) delimiter();
    else if (state === 'closed') {
      if (c !== ' ' && c !== '\t') throw Error('Linha ' + start + ': caractere após o fechamento de aspas.');
    } else if (c === '"') {
      if (value.trim()) throw Error('Linha ' + start + ': aspas em posição inválida.');
      value = ''; state = 'quoted';
    } else value += c;
  }
  if (state === 'quoted') throw Error('Linha ' + start + ': falta fechar as aspas.');
  if (row.length || value || state === 'closed') newline();
  return rows;
}
function parse(csv) {
  csv = csv.replace(/^\uFEFF/, '');
  const magic = csv.match(/^[ \t]*sep=([;,])[ \t]*(?:\r\n|[\r\n])/i);
  if (magic) csv = csv.slice(magic[0].length);
  const header = csv.split(/[\r\n]/).find(s => s.trim()) || '';
  const sep = magic ? magic[1] : header.includes(';') ? ';' : ',';
  const rows = readRows(csv, sep);
  const first = rows.shift();
  const cols = first ? first.row.map(v => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')) : [];
  if (cols.length !== 3 || !['sku','sistema','fisico'].every(v => cols.includes(v))) throw Error('Cabeçalho inválido. Baixe o modelo e mantenha as colunas sku, sistema e fisico.');
  if (!rows.length) throw Error('O CSV não tem dados.');
  const seen = new Map();
  return rows.map(({row,line}) => {
    const n = line + (magic ? 1 : 0);
    const fail = m => { throw Error('Linha ' + n + ': ' + m); };
    if (row.length !== 3) fail('esperadas 3 colunas. Com separador vírgula, coloque valores como "1,5" entre aspas.');
    const sku = row[cols.indexOf('sku')];
    if (!sku || sku.length > 80 || /[\u0000-\u001F\u007F-\u009F]/.test(sku)) fail('SKU vazio ou inválido (limite de 80 caracteres).');
    const key = sku.normalize('NFC').toLocaleLowerCase('pt-BR');
    if (seen.has(key)) fail('SKU repetido: ' + sku + ' (também aparece na linha ' + seen.get(key) + '). Consolide antes de importar.');
    seen.set(key, n);
    function saldo(col) {
      const val = row[cols.indexOf(col)];
      if (!/^\d{1,7}([,.]\d{1,3})?$/.test(val)) fail('saldo "' + col + '" inválido. Use números não negativos, sem separador de milhares, com até 3 casas decimais.');
      const [whole,frac=''] = val.split(/[,.]/);
      return Number(whole)*1000 + Number(frac.padEnd(3,'0'));
    }
    const sistema = saldo('sistema'), fisico = saldo('fisico');
    return {sku,sistema,fisico,d:fisico-sistema};
  });
}
function download(csv, name, type='text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type}));
  const link = document.createElement('a');
  link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function quoteText(value) {
  const safe = /^[=+\-@\s\uFEFF＝＋－＠]/u.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}
const regFields={hipotese:'ficha-hipotese',documento:'ficha-documento',causa:'ficha-causa',acao:'ficha-acao'};
const fichas=new Map();
function exportRows(rows) {
  const num = n => String(n / 1000).replace('.', ',');
  const hasNotes = rows.some(row => fichas.has(row.sku));
  const title='sku;sistema;fisico;diferenca;resultado'+(hasNotes?';hipotese;documento_evidencia;causa_confirmada;proxima_acao':'');
  return title+'\r\n'+rows.map(({sku,sistema,fisico,d}) => {
    const rec=fichas.get(sku)||{};
    const cells=[quoteText(sku),num(sistema),num(fisico),num(d),d<0?'Falta':d>0?'Sobra':'Confere'];
    if(hasNotes) cells.push(...[rec.hipotese,rec.documento,rec.causa,rec.acao].map(value=>quoteText(value||'')));
    return cells.join(';');
  }).join('\r\n')+'\r\n';
}
const msg = $('csv-msg'), result = $('csv-result'), tabela = $('csv-tabela'), file = $('csv-arquivo');
const origin=$('csv-origem'), totals=$('csv-resumo'), empty=$('csv-vazio');
const exportButton=$('csv-exportar'), clearButton=$('csv-limpar');
let last = parse(modelo), request = 0, active=null, isDemo=true;
const dialog=$('ficha-dialog'), recordForm=$('ficha-form'), work=$('ficha-causa');
if (typeof dialog.showModal !== 'function') {
  dialog.hidden=true;
}
function discardOK() {
  return !fichas.size || window.confirm('Substituir a conferência atual? As fichas desta sessão serão removidas. Se precisar delas, cancele e exporte o resultado.');
}
function openFicha(row) {
  const rec=fichas.get(row.sku)||{};
  active=row;
  $('ficha-titulo').textContent=row.sku+' · Ficha de divergência';
  $('ficha-sistema').textContent=fmt(row.sistema);
  $('ficha-fisico').textContent=fmt(row.fisico);
  $('ficha-diferenca').textContent=(row.d<0?'−':'+')+fmt(Math.abs(row.d));
  for(const [key,id] of Object.entries(regFields)) $(id).value=rec[key]||'';
  work.setCustomValidity('');
  const docs=postados.filter(doc=>doc.items.some(item=>item.k===kKey(row.sku)));
  $('ficha-movimentos').textContent=docs.length?'Lançamentos locais: '+docs.length+'. Consulte as referências no Kardex.':'';
  dialog.showModal();
}
function setupRow(th,row) {
  if(!row.d || typeof dialog.showModal !== 'function') return;
  const control=document.createElement('button');
  control.type='button'; control.className='row-action';
  control.textContent='Ficha'; control.setAttribute('aria-label','Ficha de divergência: '+row.sku);
  control.addEventListener('click',()=>openFicha(row));
  const line=document.createElement('div'); line.append(control); th.append(line);
  const rec=fichas.get(row.sku);
  if(rec) {
    const note=document.createElement('small'); note.className='row-status';
    note.textContent=rec.causa?'Causa registrada':'Em apuração'; th.append(note);
  }
}
recordForm.addEventListener('submit',event=>{
  event.preventDefault();
  if(!active)return;
  const rec=Object.fromEntries(Object.entries(regFields).map(([key,id])=>[key,$(id).value.trim()]));
  if(rec.causa&&!rec.documento){
    work.setCustomValidity('Informe o documento ou a evidência antes de registrar a causa como confirmada.');
    work.reportValidity(); return;
  }
  const sku=active.sku;
  if(Object.values(rec).some(Boolean)) fichas.set(sku,rec); else fichas.delete(sku);
  dialog.close();
  show(last,isDemo);
  report(fichas.has(sku)?'Ficha salva nesta sessão.':'Ficha limpa.');
  [...tabela.querySelectorAll('.row-action')].find(btn=>btn.getAttribute('aria-label')==='Ficha de divergência: '+sku)?.focus();
});
for(const id of ['ficha-causa','ficha-documento']) $(id).addEventListener('input',()=>work.setCustomValidity(''));
for(const id of ['ficha-fechar','ficha-cancelar']) $(id).addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{active=null;});
function report(text, bad=false) { msg.dataset.error = String(bad); msg.textContent = text; }
function toggleRows(hasRows) {
  result.hidden=!hasRows; totals.hidden=!hasRows; empty.hidden=hasRows;
  exportButton.hidden=!hasRows; clearButton.hidden=!hasRows;
}
function clear() { last=[]; tabela.replaceChildren(); origin.textContent=''; toggleRows(false); }
function show(rows, isExample=false, initial=false) {
  clear(); isDemo=isExample;
  const list = document.createDocumentFragment();
  let falta=0, sobra=0, divergentes=0;
  for (const row of rows) {
    const {sku,sistema,fisico,d}=row;
    if (d < 0) falta -= d;
    if (d > 0) sobra += d;
    if (d !== 0) divergentes++;
    const tr=document.createElement('tr'), th=document.createElement('th');
    th.scope='row'; th.className='sku'; th.textContent=sku; setupRow(th,row); tr.append(th);
    for (const [i,value] of [fmt(sistema),fmt(fisico),d<0?'−'+fmt(-d):d>0?'+'+fmt(d):'0'].entries()) {
      const td=document.createElement('td'); td.textContent=value; if (i===2) td.className='difference'+(d<0?' shortage':d>0?' surplus':''); tr.append(td);
    }
    list.append(tr);
  }
  tabela.append(list); last=rows; toggleRows(true);
  origin.textContent=isExample?'Exemplo fictício':'CSV importado';
  $('total-divergentes').textContent=divergentes+' de '+rows.length;
  $('total-faltas').textContent=fmt(falta);
  $('total-sobras').textContent=fmt(sobra);
  report(initial?'':isExample?'Exemplo exibido.':rows.length+' SKUs importados.');
  projections();
}
$('csv-modelo').addEventListener('click', () => download(modelo,'modelo-nexa-gestao.csv'));
$('csv-exemplo').addEventListener('click', () => {
  if(postados.length){report('Salve a cópia e inicie outra sessão para trocar a base que recebeu lançamentos.',true);return;}
  if(!discardOK())return;
  workMode('demo');++request;file.value='';fichas.clear();show(parse(modelo),true);
});
$('csv-exportar').addEventListener('click', () => { if(last.length) download(exportRows(last),'conciliacao-nexa-gestao.csv'); });
$('csv-limpar').addEventListener('click', () => { if(postados.length){report('Salve a cópia e inicie outra sessão para limpar a base usada nos lançamentos.',true);return;} if(!discardOK())return; ++request; file.value=''; fichas.clear(); clear(); report('Dados removidos da ferramenta.'); file.focus(); });
file.addEventListener('change', async () => {
  const f=file.files[0], ticket=++request;
  if (!f) return;
  file.value='';
  if (!/\.csv$/i.test(f.name) || f.size>262144 || !f.size) {report('Escolha um arquivo .csv não vazio de até 256 KB.', true); return;}
  report('Lendo o arquivo…');
  try {
    const bytes = await f.arrayBuffer();
    if (ticket!==request) return;
    let csv;
    try { csv = new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
    catch { csv = new TextDecoder('windows-1252').decode(bytes); }
    const rows=parse(csv);
    if(postados.length)throw Error('Esta base recebeu lançamentos. Salve a cópia e inicie outra sessão para substituí-la.');
    if(!discardOK()) { report('Importação cancelada. A conferência atual foi mantida.'); return; }
    workMode('trabalho'); fichas.clear(); show(rows);
  } catch (error) {
    if (ticket===request) report(error.message || 'Não foi possível ler o CSV.',true);
  }
});

const sistema=$('sim-sistema'), fisico=$('sim-fisico'), saida=$('sim-resultado');
$('sim-calcular').addEventListener('click', () => {
  for (const element of [sistema,fisico]) {
    if (!element.validity.valid || !Number.isInteger(element.valueAsNumber)) {
      saida.textContent='Informe números inteiros de 0 a 999.999.'; element.focus(); return;
    }
  }
  const d=fisico.valueAsNumber-sistema.valueAsNumber, abs=Math.abs(d);
  saida.textContent=d===0?'Sem diferença na contagem.':
    (d<0?'Falta de ':'Sobra de ')+decimal.format(abs)+(abs===1?' caixa.':' caixas.')+' A causa ainda precisa ser conferida.';
});
const kCols=['id','data','sku','unidade','tipo','quantidade','situacao','origem','referencia'];
const kTipos={devolucao_sem_impacto:'Devolução sem efeito',entrada:'Entrada',saida:'Saída',devolucao_entrada:'Devolução recebida',devolucao_saida:'Devolução enviada',saldo_inicial:'Saldo inicial'};
const kSituacoes={registrado:'Registrado',pendente:'Pendente',cancelado:'Cancelado'};
const kExemplo=[
  'MOV-01;2026-12-01;CAIXA-01;cx;saldo_inicial;100;registrado;Contagem de abertura;DEMO-SI',
  'MOV-02;2026-12-03;CAIXA-01;cx;entrada;12;registrado;Recebimento;NF-DEMO-001',
  'MOV-03;2026-12-05;CAIXA-01;cx;saida;20;registrado;Expedição;NF-DEMO-002',
  'MOV-04;2026-12-07;CAIXA-01;cx;devolucao_entrada;3;registrado;Devoluções;DEV-DEMO-001',
  'MOV-05;2026-12-08;CAIXA-01;cx;devolucao_saida;3;registrado;Devoluções;DEV-DEMO-002',
  'MOV-06;2026-12-09;CAIXA-01;cx;saida;5;pendente;Expedição;PED-DEMO-001',
  'MOV-07;2026-12-10;ETIQUETA-02;un;saida;4;registrado;Expedição;NF-DEMO-003'
].join('\r\n');
const kModelo=kCols.join(';')+'\r\n'+kExemplo+'\r\n';
function kDate(value) {
  const br=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const iso=br?br[3]+'-'+br[2]+'-'+br[1]:value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)||+iso.slice(0,4)<1900) return '';
  const date=new Date(iso+'T00:00:00Z');
  return Number.isFinite(+date)&&date.toISOString().slice(0,10)===iso?iso:'';
}
const kDateLabel=iso=>iso.slice(8)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4);
const kKey=text=>text.normalize('NFC').toLocaleLowerCase('pt-BR');
function kParse(csv) {
  csv=csv.replace(/^\uFEFF/,'');
  const magic=csv.match(/^[ \t]*sep=([;,])[ \t]*(?:\r\n|[\r\n])/i);
  if(magic)csv=csv.slice(magic[0].length);
  const header=csv.split(/[\r\n]/).find(line=>line.trim())||'';
  const rows=readRows(csv,magic?magic[1]:header.includes(';')?';':',',kCols.length);
  const first=rows.shift();
  const cols=first?first.row.map(t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')):[];
  if(cols.length!==kCols.length||!kCols.every(c=>cols.includes(c)))throw Error('Cabeçalho inválido. Baixe o modelo do Kardex e mantenha as nove colunas.');
  if(!rows.length)throw Error('O CSV de movimentos está vazio.');
  const ids=new Set(), unidades=new Map(), saldos=new Set();
  return rows.map(({row,line})=>{
    const fail=msg=>{throw Error('Linha '+(line+(magic?1:0))+': '+msg);};
    if(row.length!==kCols.length)fail('faltam colunas. Com separador vírgula, coloque valores como "1,5" entre aspas.');
    const val=c=>row[cols.indexOf(c)];
    const safe=(c,n)=>{const t=val(c);if(!t||t.length>n||/[\u0000-\u001f\u007f-\u009f]/.test(t))fail(c+' inválido ou vazio.');return t;};
    const id=safe('id',70), sku=safe('sku',80), unidade=kKey(safe('unidade',16)), origem=safe('origem',100), referencia=safe('referencia',120);
    const data=kDate(val('data')), tipo=kKey(val('tipo')), situacao=kKey(val('situacao')), quantidade=val('quantidade');
    const k=kKey(sku);
    if(!data)fail('use uma data válida, no formato AAAA-MM-DD ou DD/MM/AAAA.');
    if(tipo==='devolucao_sem_impacto'||!Object.hasOwn(kTipos,tipo)||!Object.hasOwn(kSituacoes,situacao))fail('tipo ou situação desconhecida. Consulte o modelo.');
    if(!/^\d{1,7}([,.]\d{1,3})?$/.test(quantidade))fail('quantidade inválida. Use número não negativo, sem separador de milhar, com até três casas decimais.');
    const [int,frac='']=quantidade.split(/[,.]/);
    const qtd=Number(int)*1000+Number(frac.padEnd(3,'0'));
    if(qtd===0&&tipo!=='saldo_inicial')fail('informe uma quantidade maior que zero.');
    if(ids.has(kKey(id)))fail('ID de movimento repetido: '+id+'. Confira para não somar em dobro.');
    ids.add(kKey(id));
    if(unidades.has(k)&&unidades.get(k)!==unidade)fail('SKU '+sku+' tem mais de uma unidade no arquivo. Padronize a unidade antes de importar.');
    unidades.set(k,unidade);
    if(tipo==='saldo_inicial'){
      const chave=JSON.stringify([k,data]);
      if(situacao==='registrado'&&saldos.has(chave))fail('há mais de um saldo inicial registrado para o mesmo SKU e dia.');
      if(situacao==='registrado')saldos.add(chave);
    }
    return {id,sku,k,unidade,origem,referencia,data,tipo,situacao,qtd,line};
  }).sort((a,b)=>a.data.localeCompare(b.data)||a.line-b.line);
}
const signedK=r=>r.tipo==='entrada'||r.tipo==='devolucao_entrada'?r.qtd:r.tipo==='saida'||r.tipo==='devolucao_saida'?-r.qtd:0;
function kReport(all,de,ate,sku) {
  const rows=all.filter(r=>(!de||r.data>=de)&&(!ate||r.data<=ate)&&(!sku||r.k===sku));
  const totals=new Map();
  for(const r of rows) {
    if(r.tipo==='saldo_inicial'||r.tipo==='devolucao_sem_impacto')continue;
    if(!totals.has(r.unidade))totals.set(r.unidade,{entrada:0,saida:0,devIn:0,devOut:0,pendente:0,cancelado:0});
    const t=totals.get(r.unidade);
    if(r.situacao!=='registrado'){t[r.situacao]++;continue;}
    if(signedK(r)>0)t.entrada+=r.qtd;else t.saida+=r.qtd;
    if(r.tipo==='devolucao_entrada')t.devIn+=r.qtd;
    if(r.tipo==='devolucao_saida')t.devOut+=r.qtd;
  }
  const start=de||(rows[0]||{}).data;
  const end=ate||(rows.at(-1)||{}).data;
  const base=sku&&start&&end?all.filter(r=>r.k===sku&&r.tipo==='saldo_inicial'&&r.situacao==='registrado'&&r.data<=start).at(-1):null;
  const rebased=base&&all.some(r=>r.k===sku&&r.tipo==='saldo_inicial'&&r.situacao==='registrado'&&r.data>start&&r.data<=end);
  const saldo=base&&!rebased?{
    abertura:base.qtd+all.filter(r=>r.k===sku&&r.situacao==='registrado'&&r.data>=base.data&&r.data<start).reduce((s,r)=>s+signedK(r),0),
    fim:base.qtd+all.filter(r=>r.k===sku&&r.situacao==='registrado'&&r.data>=base.data&&r.data<=end).reduce((s,r)=>s+signedK(r),0),
    base
  }:null;
  return {rows,totals,saldo,rebased};
}

const kDe=$('kardex-de'), kAte=$('kardex-ate'), kSku=$('kardex-sku'), kFile=$('kardex-arquivo'), kStatus=$('kardex-status');
let kData=kParse(kModelo), kTicket=0;
function kMsg(text,bad=false){kStatus.dataset.error=String(bad);kStatus.textContent=text;}
function kElt(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
function kRender() {
  const de=kDe.value, ate=kAte.value, sku=kSku.value;
  if(de&&ate&&de>ate){kMsg('A data inicial não pode vir depois da final. Mantive o relatório anterior.',true);return;}
  const {rows,totals,saldo,rebased}=kReport(merged(),de,ate,sku);
  const original=kReport(kData,de,ate,sku).saldo;
  movimentosVisiveis=rows; $('kardex-exportar').disabled=!rows.length;
  const tr=document.createDocumentFragment(), tot=document.createDocumentFragment();
  for(const [unid,t] of totals){
    const dl=document.createElement('dl');
    for(const [lbl,value,note] of [
      ['Entradas · '+unid,fmt(t.entrada),'Inclui '+fmt(t.devIn)+' de devoluções recebidas'],
      ['Saídas · '+unid,fmt(t.saida),'Inclui '+fmt(t.devOut)+' de devoluções enviadas'],
      ['Fora dos totais',t.pendente+t.cancelado,t.pendente+' pend. · '+t.cancelado+' canc.']
    ]){
      const d=document.createElement('div'), dd=kElt('dd',value);
      dd.append(kElt('small',note)); d.append(kElt('dt',lbl),dd);dl.append(d);
    }
    tot.append(dl);
  }
  for(const r of rows){
    const line=document.createElement('tr');
    const ref=kElt('td',r.referencia);
    ref.append(kElt('small',r.origem+' · '+r.id));
    if(r.original) ref.append(kElt('small','Original: '+r.original));
    if(r.motivo) ref.append(kElt('small',r.motivo));
    const evidence=r.attachments||[];
    const personal=evidence.filter(f=>f.scope==='itens');
    const general=evidence.filter(f=>f.scope==='documento');
    if(personal.length)ref.append(attachmentDisclosure(personal,false));
    if(general.length)ref.append(attachmentDisclosure(general,true));
    for(const [i,v] of [kDateLabel(r.data),r.sku,kTipos[r.tipo],fmt(r.qtd)+' '+r.unidade,kSituacoes[r.situacao]].entries()){
      const cell=kElt(i===0?'th':'td',v);
      if(i===0)cell.scope='row';
      line.append(cell);
    }
    line.append(ref);tr.append(line);
  }
  const table=$('kardex-tabela'), kTotals=$('kardex-totais');
  table.replaceChildren(tr);kTotals.replaceChildren(tot);
  kMsg(rows.length?rows.length+' registros no período.':'Nenhum registro encontrado neste recorte.');
  $('kardex-saldo').textContent=saldo?
    (original&&original.fim!==saldo.fim?'Saldo com lançamentos locais: ':'Saldo pelo arquivo: ')+fmt(saldo.abertura)+' '+saldo.base.unidade+' na abertura → '+fmt(saldo.fim)+' '+saldo.base.unidade+' no fechamento. Base informada: '+saldo.base.referencia+' ('+kDateLabel(saldo.base.data)+').'+(original&&original.fim!==saldo.fim?' Fechamento sem lançamentos locais: '+fmt(original.fim)+' '+saldo.base.unidade+'.':''):
    sku?(rebased?'Saldo não calculado: há outra base inicial no meio do período. Ajuste as datas.':'Saldo não calculado: falta base inicial registrada até o início do período.'):'Selecione um SKU para calcular o saldo quando houver base inicial informada.';
}
function kRefresh(expand=false) {
  const rows=merged(), previous=kSku.value;
  kSku.replaceChildren(kElt('option','Todos os SKUs'));kSku.firstChild.value='';
  const skus=new Map(rows.map(r=>[r.k,r.sku]));
  for(const [id,name] of [...skus].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))){const opt=kElt('option',name);opt.value=id;kSku.append(opt);}
  kSku.value=skus.has(previous)?previous:'';
  if(expand){kDe.value=rows[0]?.data||'';kAte.value=rows.at(-1)?.data||'';}
  kRender();
}
function kLoad(rows,demo) {
  kData=rows;$('kardex-origem').textContent=demo?'Exemplo fictício':'Dados de trabalho';
  kRefresh(true);
}
$('kardex-filtros').addEventListener('submit',event=>{event.preventDefault();kRender();});
$('kardex-modelo').addEventListener('click',()=>download(kModelo,'modelo-kardex-nexa.csv'));
$('kardex-exemplo').addEventListener('click',()=>{
  if(modo!=='demo'&&!discardOK())return;
  try{workMode('demo');++kTicket;kLoad(kParse(kModelo),true);}catch(err){kMsg(err.message,true);}
});
kFile.addEventListener('change',async()=>{
  const f=kFile.files[0],ticket=++kTicket;
  if(!f)return;
  kFile.value='';
  if(!/\.csv$/i.test(f.name)||!f.size||f.size>262144){kMsg('Escolha um CSV de até 256 KB.',true);return;}
  try {
    const bytes=await f.arrayBuffer();
    if(ticket!==kTicket)return;
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
    catch{text=new TextDecoder('windows-1252').decode(bytes);}
    const candidate=kParse(text);
    for(const d of postados) {
      if(d.items.some(i=>candidate.some(r=>r.k===i.k&&r.unidade!==i.unidade)))throw Error('Há unidade incompatível com documentos locais. Importe outra base.');
      if(d.efeito!=='ja_refletido'&&candidate.some(r=>r.tipo!=='saldo_inicial'&&refKey(r.referencia)===d.key))throw Error('O arquivo contém referência já lançada localmente ('+d.doc+'). Importação cancelada para evitar duplicidade.');
    }
    if(modo!=='trabalho'&&!discardOK()) return;
    workMode('trabalho'); kLoad(candidate,false);
  } catch(error){if(ticket===kTicket)kMsg(error.message||'Não foi possível ler o CSV.',true);}
});
let modo='demo', postados=[], revisao=null, movimentosVisiveis=[], backupTicket=0, reviewTicket=0;
const modoNome=()=>modo==='demo'?'Dados fictícios · sessão local':'Dados de trabalho · sessão local';
const rawQuote=v=>'"'+String(v).replace(/"/g,'""')+'"';
const numBr=n=>String(n/1000).replace('.',',');
function txt(value,len,label){
  if(typeof value!=='string'||!value.trim()||value.trim().length>len||/[\u0000-\u001f\u007f-\u009f]/.test(value))throw Error(label+' inválido ou vazio.');
  return value.trim();
}
function refKey(s){
  const normal=kKey(s).replace(/\s+/g,'');
  const digits=normal.replace(/[.\-]/g,'');
  if(/^\d{44}$/.test(digits)) return digits;
  const p=normal.split('/');
  if(p.length===3&&/^\d+$/.test(p[1])&&/^\d+$/.test(p[2]))return [p[0],p[1].replace(/^0+(?=\d)/,''),p[2].replace(/^0+(?=\d)/,'')].join('/');
  return normal;
}
const efeitoTexto={entrada:'Entrada de nota',reentrada:'Retorno físico',inversao:'Inversão, sem entrada',ja_refletido:'Já refletido, sem entrada'};
function valorQuantidade(v) {
  if(typeof v!=='string'||!/^\d{1,7}([,.]\d{1,3})?$/.test(v)) throw Error('Use quantidade positiva, sem separador de milhar, com até três decimais.');
  const [int,frac='']=v.split(/[,.]/);
  const n=Number(int)*1000+Number(frac.padEnd(3,'0'));
  if(!n) throw Error('A quantidade deve ser maior que zero.');
  return n;
}
const fileTypes={
 pdf:{mime:'application/pdf', signature:[0x25,0x50,0x44,0x46,0x2d]},
 jpg:{mime:'image/jpeg', signature:[0xff,0xd8,0xff]},
 png:{mime:'image/png', signature:[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]}
};
const LIM_ARQ=2*1024*1024, LIM_ANEXOS=6*1024*1024;
function fileName(raw){
  const name=txt(raw,100,'Nome de anexo');
  if(/[<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/.test(name)||/^\.|[ .]$/.test(name))throw Error('Nome de anexo contém caracteres não permitidos.');
  return name;
}
function kindFile(name){
  const extension=name.split('.').at(-1).toLowerCase();
  const kind=extension==='jpeg'?'jpg':extension;
  if(!Object.hasOwn(fileTypes,kind))throw Error('Anexos aceitos: PDF, JPG e PNG.');
  return kind;
}
function verifyFile(name,bytes){
  const kind=kindFile(name), {signature}=fileTypes[kind];
  if(bytes.length>LIM_ARQ||bytes.length<=signature.length||!signature.every((value,i)=>bytes[i]===value))throw Error('Anexo inválido, ilegível ou maior que 2 MB: '+name+'.');
  return kind;
}
function binary64(bytes){
  const chunk=16384;
  let data='';
  for(let i=0;i<bytes.length;i+=chunk)data+=String.fromCharCode(...bytes.subarray(i,i+chunk));
  return btoa(data);
}
function verifyAttachments(fields,prior,items,mode='required'){
  if(!Array.isArray(fields)||fields.length>2)throw Error('Anexe no máximo 2 arquivos por documento.');
  let used=prior.reduce((sum,doc)=>sum+(doc.attachments||[]).reduce((n,a)=>n+a.size,0),0);
  const names=new Set();
  return fields.map(field=>{
    if(!field||typeof field.data!=='string'||field.data.length>Math.ceil(LIM_ARQ/3)*4||!/^[-A-Za-z0-9+/]+={0,2}$/.test(field.data))throw Error('Conteúdo de anexo inválido.');
    const name=fileName(field.name), key=kKey(name);
    if(names.has(key))throw Error('Anexo repetido: '+name+'.');
    names.add(key);
    let bytes;
    try{bytes=Uint8Array.from(atob(field.data),c=>c.charCodeAt(0));}catch{throw Error('Não foi possível ler o anexo '+name+'.');}
    const kind=verifyFile(name,bytes);
    used+=bytes.length;
    if(used>LIM_ANEXOS)throw Error('Os anexos já ocupam mais de 6 MB nesta sessão. Salve uma cópia e organize os arquivos em outra sessão.');
    let scope=field.scope, skus=field.skus;
    if(scope===undefined&&mode==='legacy'){scope='documento';skus=[];}
    if(scope===undefined&&mode==='draft')return {name,kind,size:bytes.length,data:field.data};
    if(!['documento','itens'].includes(scope)||!Array.isArray(skus)||skus.length>items.length||
       (scope==='documento'&&skus.length!==0)||(scope==='itens'&&skus.length===0)||
       new Set(skus).size!==skus.length||skus.some(s=>!items.some(i=>i.k===s)))throw Error('Vínculo de SKU inválido no anexo '+name+'.');
    return {name,kind,size:bytes.length,data:field.data,scope,skus};
  });
}
async function readAttachments(files){
  if(files.length>2)throw Error('Anexe no máximo 2 arquivos por documento.');
  const out=[];
  for(const f of files){
    const name=fileName(f.name), type=kindFile(name);
    if(!f.size||f.size>LIM_ARQ)throw Error('Cada anexo deve ter até 2 MB: '+name+'.');
    if(f.type&&f.type!=='application/octet-stream'&&f.type!==fileTypes[type].mime)throw Error('O tipo do arquivo não corresponde à extensão: '+name+'.');
    const bytes=new Uint8Array(await f.arrayBuffer());
    verifyFile(name,bytes);
    out.push({name,data:binary64(bytes)});
  }
  return out;
}
function saveAttachment(attachment){
  const data=Uint8Array.from(atob(attachment.data),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
  const link=document.createElement('a');link.href=url;link.download=attachment.name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const preview=$('evidence-preview'), previewImg=$('evidence-image');
let previewURL='';
function clearPreview(){
  previewImg.removeAttribute('src');
  if(previewURL)URL.revokeObjectURL(previewURL);
  previewURL='';
}
preview.addEventListener('close',clearPreview);
$('evidence-close').addEventListener('click',()=>preview.close());
function attachmentPreview(file){
  if(file.kind==='pdf')return;
  clearPreview();
  const bytes=Uint8Array.from(atob(file.data),c=>c.charCodeAt(0));
  previewURL=URL.createObjectURL(new Blob([bytes],{type:fileTypes[file.kind].mime}));
  $('evidence-title').textContent=file.name;
  previewImg.alt='Anexo: '+file.name; previewImg.src=previewURL;
  if(!preview.open)preview.showModal();
}
function attachmentControls(container,attachment){
  if(attachment.kind!=='pdf'){
    const view=kElt('button','Ver imagem');view.type='button';view.className='btn';
    view.setAttribute('aria-label','Ver imagem '+attachment.name);
    view.addEventListener('click',()=>attachmentPreview(attachment));container.append(view);
  }
  const button=kElt('button','Baixar arquivo');button.type='button';button.className='btn';
  button.setAttribute('aria-label','Baixar '+attachment.name);
  button.addEventListener('click',()=>saveAttachment(attachment));container.append(button);
}
function attachmentDisclosure(files,general){
  const box=document.createElement('details');box.className='k-attachments';
  box.append(kElt('summary',(general?'Anexos do documento':'Anexos do item')+' ('+files.length+')'));
  for(const f of files){
    const section=document.createElement('div');section.className='k-evidence-row';
    section.append(kElt('strong',f.name));attachmentControls(section,f);box.append(section);
  }
  return box;
}
function guessAttachment(file,items){
  const base=kKey(file.name.replace(/\.[^.]+$/,''));
  return items.filter(item=>{
    if(item.k.length<3||!/[\p{L}\p{N}]/u.test(item.k))return false;
    let idx=base.indexOf(item.k);
    while(idx>=0){
      const left=base[idx-1]||'',right=base[idx+item.k.length]||'';
      if(!/[\p{L}\p{N}]/u.test(left)&&!/[\p{L}\p{N}]/u.test(right))return true;
      idx=base.indexOf(item.k,idx+1);
    }
    return false;
  });
}
function renderEvidenceReview(doc){
  const target=$('op-review-anexos');target.replaceChildren();
  $('op-review-error').textContent='';
  if(!doc.attachments.length){target.append(kElt('p','Sem anexos.'));return;}
  target.append(kElt('p','Vincule cada anexo a um ou mais SKUs ou marque Documento inteiro.'));
  for(const file of doc.attachments){
    const box=document.createElement('fieldset');box.className='evidence-scope';
    box.append(kElt('legend',file.name));
    if(file.kind!=='pdf'){
      const button=kElt('button','Ver imagem');button.type='button';button.className='btn';
      button.setAttribute('aria-label','Ver imagem '+file.name);
      button.addEventListener('click',()=>attachmentPreview(file));box.append(button);
    }
    const suggested=guessAttachment(file,doc.items);
    if(suggested.length)box.append(kElt('small','Sugestão pelo nome do arquivo: '+suggested.map(i=>i.sku).join(', ')+'. Confira antes de marcar.'));
    const list=document.createElement('div');list.className='scope-list';list.tabIndex=0;
    for(const [display,value] of [['Documento inteiro',''],...doc.items.map(i=>[i.sku,i.k])]){
      const label=document.createElement('label'), checkbox=document.createElement('input');
      checkbox.type='checkbox';checkbox.value=value;
      checkbox.addEventListener('change',()=>{
        $('op-review-error').textContent='';
        if(!checkbox.checked)return;
        for(const other of list.querySelectorAll('input')){
          if(other!==checkbox&&(!value||!other.value))other.checked=false;
        }
      });
      label.append(checkbox,document.createTextNode(display));list.append(label);
    }
    box.append(list);target.append(box);
  }
}
function evidenceFromReview(files){
  const boxes=[...$('op-review-anexos').querySelectorAll('.evidence-scope')];
  return files.map((file,i)=>{
    const selections=[...boxes[i].querySelectorAll('input:checked')];
    if(!selections.length){
      boxes[i].querySelector('input').focus();
      throw Error('Escolha o vínculo do anexo '+file.name+'.');
    }
    const documentWide=selections.some(input=>!input.value);
    return {...file,scope:documentWide?'documento':'itens',skus:documentWide?[]:selections.map(input=>input.value)};
  });
}
function normalDoc(input,stock,ledger,prior,attachmentMode='required') {
  if(!input||!['nota','devolucao'].includes(input.kind))throw Error('Tipo de documento inválido.');
  const kind=input.kind, doc=txt(input.doc,100,'Documento'), key=refKey(doc);
  const data=kDate(txt(input.data,10,'Data'));
  if(!data) throw Error('Data inválida.');
  if(kind==='nota'&&!/^\d{44}$/.test(key)&&!/^([^/]+)\/\d+\/\d+$/.test(key)) throw Error('Informe uma chave NF-e de 44 dígitos ou emitente/série/número.');
  if(prior.some(m=>m.key===key)) throw Error('Documento já lançado neste trabalho. Nenhum saldo foi alterado.');
  const efeito=kind==='nota'?'entrada':input.efeito;
  if(!Object.hasOwn(efeitoTexto,efeito)||kind==='devolucao'&&efeito==='entrada')throw Error('Escolha o efeito da devolução.');
  if(ledger.some(m=>refKey(m.referencia)===key&&m.tipo!=='saldo_inicial')&&efeito!=='ja_refletido')throw Error('Referência já aparece no Kardex importado. Nada foi lançado. Em devolução, use “Já entrou no saldo” apenas se confirmado.');
  const original=kind==='devolucao'?txt(input.original,120,'Referência original'):'', motivo=kind==='devolucao'?txt(input.motivo,250,'Motivo'):'';
  if(original&&refKey(original)===key) throw Error('O documento da devolução precisa ser diferente da referência original.');
  if(!Array.isArray(input.items)||!input.items.length||input.items.length>100) throw Error('Informe até 100 itens por documento.');
  const seen=new Set();
  const items=input.items.map(item=>{
    if(!item||typeof item!=='object') throw Error('Linha de item inválida.');
    const sku=txt(item.sku,80,'SKU'),k=kKey(sku);
    const base=stock.find(r=>kKey(r.sku)===k);
    if(!base) throw Error('SKU '+sku+' não consta na Conciliação. Importe o estoque antes de lançar.');
    if(seen.has(k))throw Error('SKU '+sku+' repetido. Consolide a quantidade em uma linha.');
    seen.add(k);
    const unidade=kKey(txt(item.unidade,16,'Unidade')),qtd=valorQuantidade(item.quantidade);
    const units=[...ledger.filter(r=>r.k===k).map(r=>r.unidade),...prior.flatMap(r=>r.items.filter(it=>it.k===k).map(it=>it.unidade))];
    if(units.some(u=>u!==unidade))throw Error('Unidade diferente da registrada para '+sku+'. Nenhuma linha foi lançada.');
    if(efeito==='reentrada'){
      const orig=refKey(original);
      const outputs=ledger.filter(r=>r.k===k&&r.tipo==='saida'&&r.situacao==='registrado'&&refKey(r.referencia)===orig);
      if(outputs.some(r=>r.data>data))throw Error('Devolução anterior à saída original do SKU '+sku+'.');
      const prev=prior.filter(d=>d.efeito==='reentrada'&&refKey(d.original)===orig).flatMap(d=>d.items.filter(i=>i.k===k)).reduce((s,i)=>s+i.qtd,0);
      if(outputs.length&&prev+qtd>outputs.reduce((s,r)=>s+r.qtd,0))throw Error('Retorno acumulado ultrapassa a saída registrada de '+sku+'.');
      if(!outputs.length&&prev)throw Error('Já existe retorno físico local de '+sku+' para essa referência. Confira a saída importada antes de registrar outro.');
    }
    return {sku:base.sku,k,unidade,qtd};
  });
  return {kind,doc,key,data,efeito,original,motivo,items,attachments:verifyAttachments(input.attachments??[],prior,items,attachmentMode)};
}
function localRows(docs=postados){
  return docs.flatMap((doc,i)=>doc.items.map((r,j)=>({...r,
    id:'LOCAL-'+(i+1)+'-'+(j+1),data:doc.data,
    tipo:doc.efeito==='entrada'?'entrada':doc.efeito==='reentrada'?'devolucao_entrada':'devolucao_sem_impacto',
    situacao:'registrado',origem:efeitoTexto[doc.efeito]+' · local',referencia:doc.doc,
    original:doc.original,motivo:doc.motivo,attachments:doc.attachments.filter(f=>f.scope==='documento'||f.skus.includes(r.k)),docKey:doc.key,local:true,line:1001+i
  })));
}
function merged(){
  return kData.concat(localRows()).sort((a,b)=>a.data.localeCompare(b.data)||a.line-b.line);
}
function uiMsg(id,text,error=false){const n=$(id);n.textContent=text;n.dataset.error=String(error);}
function projections(){
  const target=$('saldo-local'), data=localRows().filter(r=>signedK(r)!==0);
  target.replaceChildren();target.hidden=!data.length;
  if(!data.length)return;
  target.append(kElt('strong','Saldo projetado com lançamentos locais'));
  const dl=document.createElement('dl'), sums=new Map();
  for(const r of data){const prev=sums.get(r.k)||{qty:0,u:r.unidade};prev.qty+=signedK(r);sums.set(r.k,prev);}
  for(const r of last){
    const v=sums.get(kKey(r.sku));if(!v)continue;
    const div=document.createElement('div');
    div.append(kElt('dt',r.sku),kElt('dd',fmt(r.sistema)+' → '+fmt(r.sistema+v.qty)+' '+v.u));
    dl.append(div);
  }
  target.append(dl,kElt('small','A projeção usa o saldo importado como base. O saldo original e a contagem física acima não foram alterados.'));
}
function addLine(kind){
  const wrap=$(kind+'-itens');if(wrap.children.length>=100)return;
  const row=document.createElement('div');row.className='op-item';
  for(const [name,field,max] of [['SKU','sku',80],['Quantidade','quantidade',12],['Unidade','unidade',16]]){
    const label=kElt('label',name), input=document.createElement('input');
    input.name=field;input.required=true;input.maxLength=max;
    if(field==='quantidade')input.inputMode='decimal';
    label.append(input);row.append(label);
  }
  const remove=kElt('button','Remover');remove.type='button';remove.className='btn';
  remove.addEventListener('click',()=>{if(wrap.children.length>1){row.remove();$(kind+'-add').focus();}});
  row.append(remove);wrap.append(row);return row;
}
function resetForms(){
  for(const kind of ['nota','devolucao']){
    $(kind+'-form').reset();$(kind+'-itens').replaceChildren();addLine(kind);
  }
}
function readForm(kind){
  return {kind,doc:$(kind+'-doc').value,data:$(kind+'-data').value,
    original:kind==='devolucao'?$('devolucao-original').value:'',
    motivo:kind==='devolucao'?$('devolucao-motivo').value:'',
    efeito:kind==='devolucao'?$('devolucao-tipo').value:'entrada',
    items:[...$(kind+'-itens').children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.name,input.value])))
  };
}
const opDialog=$('op-dialog');
for(const kind of ['nota','devolucao']){
  $(kind+'-add').addEventListener('click',()=>addLine(kind)?.querySelector('input')?.focus());
  $(kind+'-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const ticket=++reviewTicket, button=event.submitter, source=readForm(kind);
    if(button)button.disabled=true;
    try {
      source.attachments=await readAttachments([...$(kind+'-anexos').files]);
      if(ticket!==reviewTicket)return;
      const doc=normalDoc(source,last,kData,postados,'draft');
      revisao={source,kind};
      $('op-review-doc').textContent=doc.doc+' · '+kDateLabel(doc.data)+(doc.original?' · Origem: '+doc.original:'');
      $('op-review-itens').replaceChildren(...doc.items.map(r=>kElt('li',r.sku+' · '+fmt(r.qtd)+' '+r.unidade)));
      renderEvidenceReview(doc);
      $('op-review-efeito').textContent=(doc.efeito==='entrada'||doc.efeito==='reentrada')?'O lançamento acrescenta estas quantidades ao saldo projetado. Confirme que todas as quantidades estão na mesma unidade e que os itens ainda não entraram no saldo importado nem no Kardex.':'Registro para auditoria. Não acrescenta nenhuma quantidade ao saldo.';
      uiMsg(kind+'-msg','');opDialog.showModal();
    }catch(err){if(ticket===reviewTicket)uiMsg(kind+'-msg',err.message,true);}
    finally{if(button)button.disabled=false;}
  });
}
$('op-cancelar').addEventListener('click',()=>opDialog.close());
$('op-confirmar-form').addEventListener('submit',event=>{
  event.preventDefault(); if(!revisao)return;
  const {source,kind}=revisao;
  try{
    if(postados.length>=300||postados.reduce((n,r)=>n+r.items.length,0)+source.items.length>3000)throw Error('Limite de lançamentos atingido. Salve uma cópia antes de iniciar outro trabalho.');
    const mapped=evidenceFromReview(source.attachments||[]);
    const doc=normalDoc({...source,attachments:mapped},last,kData,postados);
    postados=[...postados,doc];revisao=null;opDialog.close();
    $(kind+'-form').reset();$(kind+'-itens').replaceChildren();addLine(kind);
    kRefresh(true);projections();
    uiMsg(kind+'-msg','Documento '+doc.doc+' lançado: '+doc.items.length+' itens no Kardex'+(doc.efeito==='entrada'||doc.efeito==='reentrada'?', com atualização do saldo projetado.':', sem alterar saldo.'));
  }catch(err){$('op-review-error').textContent=err.message;}
});
function workMode(next){
  if(modo===next)return;
  if(postados.length)throw Error('Há documentos lançados nesta sessão. Salve a cópia de trabalho e inicie outra para não misturar as bases.');
  modo=next;$('modo-local').textContent=modoNome();
  fichas.clear();clear();kLoad(next==='demo'?kParse(kModelo):[],next==='demo');
  if(next==='demo')show(parse(modelo),true,true);
}
function exportKardex(){
  if(!movimentosVisiveis.length)return;
  const header=kCols.concat(['referencia_original','motivo','efeito_no_saldo','anexos_vinculados']).join(';');
  const rows=movimentosVisiveis.map(r=>[
    r.id,r.data,r.sku,r.unidade,kTipos[r.tipo],numBr(r.qtd),kSituacoes[r.situacao],r.origem,r.referencia,r.original||'',r.motivo||'',
    r.tipo==='devolucao_sem_impacto'?'Sem efeito':r.tipo==='saldo_inicial'?'Base inicial':r.situacao==='registrado'?'Contabilizado':'Fora dos totais',
    (r.attachments||[]).map(f=>f.name+' ['+(f.scope==='documento'?'documento inteiro':'SKU '+r.sku)+']').join(' | ')
  ].map(quoteText).join(';'));
  download(header+'\r\n'+rows.join('\r\n')+'\r\n','kardex-nexa.csv');
}
$('kardex-exportar').addEventListener('click',exportKardex);
function snapshot(){
  return {formato:'nexa-trabalho-v2',modo,
    estoque:'sku;sistema;fisico\r\n'+last.map(r=>[rawQuote(r.sku),numBr(r.sistema),numBr(r.fisico)].join(';')).join('\r\n'),
    movimentos:kCols.join(';')+'\r\n'+kData.map(r=>[r.id,r.data,r.sku,r.unidade,r.tipo,numBr(r.qtd),r.situacao,r.origem,r.referencia].map(rawQuote).join(';')).join('\r\n'),
    fichas:[...fichas],documentos:postados.map(r=>({kind:r.kind,doc:r.doc,data:r.data,efeito:r.efeito,original:r.original,motivo:r.motivo,attachments:r.attachments.map(f=>({name:f.name,data:f.data,scope:f.scope,skus:f.skus})),
      items:r.items.map(i=>({sku:i.sku,unidade:i.unidade,quantidade:numBr(i.qtd)}))
    }))
  };
}
function validateSnapshot(raw){
  if(!raw||!['nexa-trabalho-v1','nexa-trabalho-v2'].includes(raw.formato)||!['demo','trabalho'].includes(raw.modo)||typeof raw.estoque!=='string'||typeof raw.movimentos!=='string')throw Error('Formato de cópia não reconhecido.');
  const stock=raw.estoque==='sku;sistema;fisico\r\n'?[]:parse(raw.estoque);
  const ledger=raw.movimentos===kCols.join(';')+'\r\n'?[]:kParse(raw.movimentos);
  if(!Array.isArray(raw.documentos)||raw.documentos.length>300||!Array.isArray(raw.fichas)||raw.fichas.length>1000)throw Error('A cópia excede os limites da ferramenta.');
  const docs=[], notes=new Map();
  for(const d of raw.documentos)docs.push(normalDoc(d,stock,ledger,docs,raw.formato==='nexa-trabalho-v1'?'legacy':'required'));
  if(docs.reduce((n,r)=>n+r.items.length,0)>3000)throw Error('A cópia excede o limite de itens lançados.');
  const lengths={hipotese:400,documento:200,causa:250,acao:250};
  for(const pair of raw.fichas){
    if(!Array.isArray(pair)||pair.length!==2||!stock.some(r=>r.sku===pair[0]&&r.d)||!pair[1]||typeof pair[1]!=='object'||notes.has(pair[0]))throw Error('Ficha inválida na cópia.');
    const rec={};
    for(const [k,len] of Object.entries(lengths)){
      const v=pair[1][k]??'';if(typeof v!=='string'||v.length>len)throw Error('Campo de ficha inválido na cópia.');
      rec[k]=v.trim();
    }
    if(rec.causa&&!rec.documento)throw Error('Ficha com causa sem evidência na cópia.');
    notes.set(pair[0],rec);
  }
  return {stock,ledger,docs,notes,modo:raw.modo};
}
$('copia-exportar').addEventListener('click',()=>download(JSON.stringify(snapshot(),null,2),'nexa-copia-trabalho.json','application/json;charset=utf-8'));
$('copia-arquivo').addEventListener('change',async()=>{
  const input=$('copia-arquivo'), f=input.files[0], ticket=++backupTicket;input.value='';
  if(!f)return;
  uiMsg('copia-msg','Validando a cópia de trabalho…');
  try{
    if(!/\.json$/i.test(f.name)||!f.size||f.size>12*1024*1024)throw Error('Escolha uma cópia .json de até 12 MB.');
    const data=validateSnapshot(JSON.parse((await f.text()).replace(/^\uFEFF/,'')));
    if(ticket!==backupTicket)return;
    if((postados.length||fichas.size)&&!window.confirm('Substituir a sessão atual? Baixe uma cópia antes, se precisar dela.')){uiMsg('copia-msg','Cópia não restaurada. A sessão atual foi mantida.');return;}
    ++request;++kTicket;++reviewTicket;modo=data.modo;postados=data.docs;fichas.clear();
    for(const [key,item] of data.notes)fichas.set(key,item);
    if(data.stock.length)show(data.stock,modo==='demo',true);else clear();
    kLoad(data.ledger,modo==='demo');resetForms();projections();$('modo-local').textContent=modoNome();
    uiMsg('copia-msg','Cópia restaurada: '+postados.length+' documentos locais.');
  }catch(err){if(ticket===backupTicket)uiMsg('copia-msg',err.message,true);}
});
$('copia-limpar').addEventListener('click',()=>{
  if((postados.length||fichas.size)&&!window.confirm('Iniciar uma sessão vazia? Salve a cópia se quiser manter os lançamentos.'))return;
  ++request;++kTicket;++backupTicket;++reviewTicket;modo='trabalho';postados=[];fichas.clear();clear();kLoad([],false);resetForms();projections();
  $('modo-local').textContent=modoNome();uiMsg('copia-msg','Sessão vazia. Importe as bases de estoque e, se tiver, de movimentos.');
});
resetForms();show(last,true,true);
function selectView(){
  const pages={diagnostico:['conciliacao-view','nav-conciliacao'],nota:['nota','nav-nota'],devolucao:['devolucao','nav-devolucao'],kardex:['kardex','nav-kardex'],copia:['copia','nav-copia']};
  const name=location.hash.slice(1);
  const page=Object.hasOwn(pages,name)?name:'diagnostico';
  for(const [key,[section,link]] of Object.entries(pages)){
    $(section).hidden=key!==page;
    if(key===page)$(link).setAttribute('aria-current','page');else $(link).removeAttribute('aria-current');
  }
  if(page==='kardex')kRender();
}
kLoad(kData,true);
window.addEventListener('hashchange',selectView);
selectView();
})();
