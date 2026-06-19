// ── ESTADO ───────────────────────────────────────────────────
const db = {
  clientes:     JSON.parse(localStorage.getItem('go_c')  || '[]'),
  orcamentos:   JSON.parse(localStorage.getItem('go_o')  || '[]'),
  obras:        JSON.parse(localStorage.getItem('go_ob') || '[]'),
  empregados:   JSON.parse(localStorage.getItem('go_e')  || '[]'),
  materiais:    JSON.parse(localStorage.getItem('go_m')  || '[]'),
  fornecedores: JSON.parse(localStorage.getItem('go_f')  || '[]'),
  faturas:      JSON.parse(localStorage.getItem('go_fa') || '[]'),
};
const chaves = {clientes:'go_c',orcamentos:'go_o',obras:'go_ob',empregados:'go_e',materiais:'go_m',fornecedores:'go_f',faturas:'go_fa'};
const salvar = e => localStorage.setItem(chaves[e], JSON.stringify(db[e]));
const nextId  = e => db[e].length ? Math.max(...db[e].map(x=>x.id))+1 : 1;
const pad     = (n,l=4) => String(n).padStart(l,'0');
const ano     = () => new Date().getFullYear();
const eur     = n => n!=null ? new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(n) : '—';

let pagina = 'dashboard';
let edit   = null; // {entidade, id}

//===NAVEGAÇÃO===
document.querySelectorAll('.nav-item').forEach(el=>{
  el.addEventListener('click', ()=>{ if(el.dataset.page) ir(el.dataset.page); });
});

function ir(p){
  pagina = p;
  document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active', el.dataset.page===p));
  document.querySelectorAll('.page').forEach(el=>el.classList.toggle('active', el.id==='page-'+p));
  const nomes = {dashboard:'Dashboard',clientes:'Clientes',orcamentos:'Orçamentos',obras:'Obras',
    empregados:'Empregados',materiais:'Materiais & Stock',fornecedores:'Fornecedores',faturas:'Faturas'};
  document.getElementById('page-title').textContent = nomes[p]||p;
  render(p); badges();
  if(window.innerWidth<768) document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar(){
  const sb=document.getElementById('sidebar'), mn=document.getElementById('main');
  if(window.innerWidth<768) sb.classList.toggle('open');
  else { sb.classList.toggle('hidden'); mn.classList.toggle('full'); }
}

function render(p){
  const fn = {dashboard:rDash,clientes:rClientes,orcamentos:rOrcamentos,obras:rObras,
    empregados:rEmpregados,materiais:rMateriais,fornecedores:rFornecedores,faturas:rFaturas};
  if(fn[p]) fn[p]();
}

//===BADGES===
function badges(){
  document.getElementById('nb-clientes').textContent   = db.clientes.filter(c=>c.ativo).length;
  document.getElementById('nb-orcamentos').textContent = db.orcamentos.filter(o=>o.estado==='Pendente').length;
  document.getElementById('nb-obras').textContent      = db.obras.filter(o=>o.estado==='Em Curso').length;
  document.getElementById('nb-stock').textContent      = db.materiais.filter(m=>m.ativo&&m.stock_atual<=m.stock_minimo).length;
  document.getElementById('nb-faturas').textContent    = db.faturas.filter(f=>f.estado==='Em Atraso').length;
}

//===TAG / BADGE===
function tag(t){
  const cls = {
    'Pendente':'tag-pendente','Aprovado':'tag-aprovado','Recusado':'tag-recusado','Expirado':'tag-expirado',
    'Em Curso':'tag-em-curso','Suspensa':'tag-suspensa','Concluida':'tag-aprovado','Cancelada':'tag-recusado',
    'Paga':'tag-paga','Por Pagar':'tag-por-pagar','Em Atraso':'tag-em-atraso','Parcialmente Paga':'tag-suspensa',
    'Ativo':'tag-ativo','Inativo':'tag-inativo','OK':'tag-ok','Alerta':'tag-alerta'
  };
  return `<span class="tag ${cls[t]||''}">${t}</span>`;
}

function acoes(ent, id, extra=''){
  return `<div class="acts">
    <button class="btn-ic" title="Editar" onclick="editar('${ent}',${id})">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
    </button>${extra}
    <button class="btn-ic del" title="Eliminar" onclick="eliminar('${ent}',${id})">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/></svg>
    </button>
  </div>`;
}

function prog(pct){
  const c = pct>=100?'over':'';
  return `<div class="prog"><div class="pb"><div class="pf ${c}" style="width:${Math.min(pct,100)}%"></div></div><span class="pp">${pct}%</span></div>`;
}

//===DASHBOARD===
function rDash(){
  document.getElementById('s-obras').textContent = db.obras.filter(o=>o.estado==='Em Curso').length;
  document.getElementById('s-orc').textContent   = db.orcamentos.filter(o=>o.estado==='Pendente').length;
  document.getElementById('s-cli').textContent   = db.clientes.filter(c=>c.ativo).length;
  document.getElementById('s-fat').textContent   = db.faturas.filter(f=>f.estado==='Em Atraso').length;

  const obras = [...db.obras].reverse().slice(0,5);
  document.getElementById('dash-obras').innerHTML = obras.length ? obras.map(o=>{
    const cli = db.clientes.find(c=>c.id===o.cliente_id);
    const pct = Math.min(Math.round((o.horas_reais||0)/Math.max(o.horas_previstas||1,1)*100),100);
    return `<tr><td><code>${o.numero}</code></td><td>${cli?cli.nome:'—'}</td><td>${tag(o.estado)}</td><td>${prog(pct)}</td></tr>`;
  }).join('') : '<tr><td colspan="4" class="empty">Sem obras</td></tr>';

  const alertas = db.materiais.filter(m=>m.ativo&&m.stock_atual<=m.stock_minimo);
  document.getElementById('dash-alertas').innerHTML = alertas.length ? alertas.map(m=>
    `<div class="al-item"><div><div style="font-weight:500">${m.descricao}</div><div style="font-size:11px;color:var(--t3)">${m.codigo}</div></div><div class="al-num">${m.stock_atual}/${m.stock_minimo} ${m.unidade}</div></div>`
  ).join('') : '<div class="empty" style="padding:24px;text-align:center;color:var(--t3)">Sem alertas</div>';
}

//===CLIENTES===
function rClientes(){
  const q = (document.getElementById('q-clientes')?.value||'').toLowerCase();
  const mostrarI = document.getElementById('inativos')?.checked;
  let lista = db.clientes.filter(c=>{
    if(!mostrarI&&!c.ativo) return false;
    return !q || c.nome.toLowerCase().includes(q)||c.nif.includes(q)||(c.numero||'').toLowerCase().includes(q);
  });
  document.getElementById('tb-clientes').innerHTML = lista.length ? lista.map(c=>`<tr>
    <td><code>${c.numero||'—'}</code></td>
    <td style="font-weight:500">${c.nome}</td>
    <td>${c.nif}</td><td>${c.telefone}</td>
    <td style="color:var(--t2)">${c.email}</td>
    <td>${tag(c.ativo?'Ativo':'Inativo')}</td>
    <td>${acoes('clientes',c.id, c.ativo?`<button class="btn-ic" title="Inativar" onclick="inativar(${c.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg></button>`:'')}</td>
  </tr>`).join('') : '<tr><td colspan="7" class="empty">Sem clientes encontrados</td></tr>';
}

function inativar(id){
  const c=db.clientes.find(x=>x.id===id);
  if(c){c.ativo=false;salvar('clientes');rClientes();badges();toast('Cliente inativado');}
}

//===ORÇAMENTOS===
function rOrcamentos(){
  const q=document.getElementById('q-orcamentos')?.value.toLowerCase()||'';
  const est=document.getElementById('f-orc')?.value||'';
  let lista=db.orcamentos.filter(o=>{
    if(est&&o.estado!==est) return false;
    const cli=db.clientes.find(c=>c.id===o.cliente_id);
    return !q||o.codigo.toLowerCase().includes(q)||(cli&&cli.nome.toLowerCase().includes(q));
  });
  document.getElementById('tb-orcamentos').innerHTML = lista.length ? lista.map(o=>{
    const cli=db.clientes.find(c=>c.id===o.cliente_id);
    return `<tr>
      <td><code>${o.codigo}</code></td>
      <td style="font-weight:500">${cli?cli.nome:'—'}</td>
      <td style="font-family:monospace">${eur(o.custo_previsto)}</td>
      <td style="color:var(--t2)">${o.validade||'—'}</td>
      <td>${tag(o.estado)}</td>
      <td><span style="font-size:12px;color:var(--t2)">v${o.versao||1}</span></td>
      <td>${acoes('orcamentos',o.id, o.estado==='Pendente'?`<button class="btn-ic ok" title="Aprovar" onclick="aprovar(${o.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></button>`:'')}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="7" class="empty">Sem orçamentos encontrados</td></tr>';
}
function aprovar(id){
  const o=db.orcamentos.find(x=>x.id===id);
  if(o){o.estado='Aprovado';salvar('orcamentos');rOrcamentos();toast('Orçamento aprovado','ok');}
}

//===OBRAS===
function rObras(){
  const q=document.getElementById('q-obras')?.value.toLowerCase()||'';
  const est=document.getElementById('f-obra')?.value||'';
  let lista=db.obras.filter(o=>{
    if(est&&o.estado!==est) return false;
    const cli=db.clientes.find(c=>c.id===o.cliente_id);
    return !q||o.numero.toLowerCase().includes(q)||(cli&&cli.nome.toLowerCase().includes(q));
  });
  document.getElementById('tb-obras').innerHTML = lista.length ? lista.map(o=>{
    const cli=db.clientes.find(c=>c.id===o.cliente_id);
    const emp=db.empregados.find(e=>e.id===o.encarregado_id);
    const pct=Math.min(Math.round((o.horas_reais||0)/Math.max(o.horas_previstas||1,1)*100),100);
    return `<tr>
      <td><code>${o.numero}</code></td>
      <td style="font-weight:500">${cli?cli.nome:'—'}</td>
      <td style="color:var(--t2)">${emp?emp.nome:'—'}</td>
      <td style="color:var(--t2)">${o.data_inicio||'—'}</td>
      <td>${tag(o.estado)}</td>
      <td>${prog(pct)}</td>
      <td>${acoes('obras',o.id)}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="7" class="empty">Sem obras encontradas</td></tr>';
}

//===EMPREGADOS===
function rEmpregados(){
  const q=document.getElementById('q-empregados')?.value.toLowerCase()||'';
  const lista=db.empregados.filter(e=>!q||e.nome.toLowerCase().includes(q)||(e.cargo||'').toLowerCase().includes(q));
  document.getElementById('tb-empregados').innerHTML = lista.length ? lista.map(e=>`<tr>
    <td style="font-weight:500">${e.nome}</td>
    <td style="color:var(--t2)">${e.cargo||'—'}</td>
    <td style="font-family:monospace">${eur(e.custo_hora)}/h</td>
    <td>${tag(e.ativo?'Ativo':'Inativo')}</td>
    <td>${acoes('empregados',e.id)}</td>
  </tr>`).join('') : '<tr><td colspan="5" class="empty">Sem empregados encontrados</td></tr>';
}

//===MATERIAIS===
function rMateriais(){
  const q=document.getElementById('q-materiais')?.value.toLowerCase()||'';
  const so=document.getElementById('so-alertas')?.checked;
  const lista=db.materiais.filter(m=>{
    if(!m.ativo) return false;
    if(so&&m.stock_atual>m.stock_minimo) return false;
    return !q||m.descricao.toLowerCase().includes(q)||m.codigo.toLowerCase().includes(q);
  });
  document.getElementById('tb-materiais').innerHTML = lista.length ? lista.map(m=>{
    const al=m.stock_atual<=m.stock_minimo;
    return `<tr>
      <td><code>${m.codigo}</code></td>
      <td style="font-weight:500">${m.descricao}</td>
      <td style="color:var(--t2)">${m.unidade}</td>
      <td style="${al?'color:#dc2626;font-weight:600':''}font-family:monospace">${m.stock_atual}</td>
      <td style="color:var(--t3);font-family:monospace">${m.stock_minimo}</td>
      <td>${tag(al?'Alerta':'OK')}</td>
      <td>${acoes('materiais',m.id)}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="7" class="empty">Sem materiais encontrados</td></tr>';
}

//===FORNECEDORES===
function rFornecedores(){
  const q=document.getElementById('q-fornecedores')?.value.toLowerCase()||'';
  const lista=db.fornecedores.filter(f=>!q||f.nome.toLowerCase().includes(q)||(f.nif||'').includes(q));
  document.getElementById('tb-fornecedores').innerHTML = lista.length ? lista.map(f=>`<tr>
    <td style="font-weight:500">${f.nome}</td>
    <td>${f.nif||'—'}</td><td>${f.contacto||'—'}</td>
    <td style="color:var(--t2)">${f.email||'—'}</td>
    <td>${tag(f.ativo?'Ativo':'Inativo')}</td>
    <td>${acoes('fornecedores',f.id)}</td>
  </tr>`).join('') : '<tr><td colspan="6" class="empty">Sem fornecedores encontrados</td></tr>';
}

//===FATURAS===
function rFaturas(){
  const q=document.getElementById('q-faturas')?.value.toLowerCase()||'';
  const est=document.getElementById('f-fat')?.value||'';
  const lista=db.faturas.filter(f=>{
    if(est&&f.estado!==est) return false;
    const obra=db.obras.find(o=>o.id===f.obra_id);
    return !q||f.numero.toLowerCase().includes(q)||(obra&&obra.numero.toLowerCase().includes(q));
  });
  document.getElementById('tb-faturas').innerHTML = lista.length ? lista.map(f=>{
    const obra=db.obras.find(o=>o.id===f.obra_id);
    const cli=db.clientes.find(c=>c.id===f.cliente_id);
    return `<tr>
      <td><code>${f.numero}</code></td>
      <td style="color:var(--t2)">${obra?obra.numero:'—'}</td>
      <td style="font-weight:500">${cli?cli.nome:'—'}</td>
      <td style="font-family:monospace">${eur(f.valor_total)}</td>
      <td style="color:var(--t2)">${f.data_vencimento||'—'}</td>
      <td>${tag(f.estado)}</td>
      <td>${acoes('faturas',f.id)}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="7" class="empty">Sem faturas encontradas</td></tr>';
}

//===FORMULÁRIOS===
const FORMS = {
  clientes:{t:'Novo Cliente',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Nome *</label><input class="inp" id="f-nome" placeholder="João Silva Lda."></div>
    <div class="fg"><label class="lbl">NIF *</label><input class="inp" id="f-nif" placeholder="123456789" maxlength="9"></div></div>
    <div class="fg full"><label class="lbl">Morada *</label><input class="inp" id="f-morada" placeholder="Rua das Flores 10, Lisboa"></div>
    <div class="row"><div class="fg"><label class="lbl">Telefone *</label><input class="inp" id="f-telefone" placeholder="912 345 678"></div>
    <div class="fg"><label class="lbl">Email *</label><input class="inp" id="f-email" type="email" placeholder="email@exemplo.com"></div></div>`},

  orcamentos:{t:'Novo Orçamento',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Cliente *</label>
    <select class="fsel" id="f-cliente_id"><option value="">Selecionar...</option>${db.clientes.filter(c=>c.ativo).map(c=>`<option value="${c.id}">${c.nome}</option>`).join('')}</select></div>
    <div class="fg"><label class="lbl">Validade</label><input class="inp" id="f-validade" type="date"></div></div>
    <div class="fg full"><label class="lbl">Descrição Técnica</label><textarea class="fta" id="f-descricao" placeholder="Descrição dos trabalhos..."></textarea></div>
    <div class="row"><div class="fg"><label class="lbl">Horas Previstas</label><input class="inp" id="f-horas" type="number" placeholder="40" min="0"></div>
    <div class="fg"><label class="lbl">Custo Previsto (€)</label><input class="inp" id="f-custo" type="number" placeholder="5000" min="0" step="0.01"></div></div>
    <div class="fg"><label class="lbl">Estado</label><select class="fsel" id="f-estado"><option>Pendente</option><option>Aprovado</option><option>Recusado</option><option>Expirado</option></select></div>`},

  obras:{t:'Abrir Obra',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Cliente *</label>
    <select class="fsel" id="f-cliente_id"><option value="">Selecionar...</option>${db.clientes.filter(c=>c.ativo).map(c=>`<option value="${c.id}">${c.nome}</option>`).join('')}</select></div>
    <div class="fg"><label class="lbl">Encarregado</label>
    <select class="fsel" id="f-enc"><option value="">—</option>${db.empregados.filter(e=>e.ativo).map(e=>`<option value="${e.id}">${e.nome}</option>`).join('')}</select></div></div>
    <div class="row"><div class="fg"><label class="lbl">Data Início</label><input class="inp" id="f-di" type="date"></div>
    <div class="fg"><label class="lbl">Data Fim Prevista</label><input class="inp" id="f-df" type="date"></div></div>
    <div class="row"><div class="fg"><label class="lbl">Horas Previstas</label><input class="inp" id="f-horas_previstas" type="number" placeholder="100" min="0"></div>
    <div class="fg"><label class="lbl">Estado</label><select class="fsel" id="f-estado"><option>Em Curso</option><option>Suspensa</option><option>Concluida</option><option>Cancelada</option></select></div></div>`},

  empregados:{t:'Novo Empregado',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Nome *</label><input class="inp" id="f-nome" placeholder="Maria Santos"></div>
    <div class="fg"><label class="lbl">Cargo</label><input class="inp" id="f-cargo" placeholder="Pedreiro, Encarregado..."></div></div>
    <div class="row"><div class="fg"><label class="lbl">Custo/Hora (€) *</label><input class="inp" id="f-custo_hora" type="number" placeholder="12.50" min="0" step="0.01"></div>
    <div class="fg"><label class="lbl">Estado</label><select class="fsel" id="f-ativo"><option value="1">Ativo</option><option value="0">Inativo</option></select></div></div>`},

  materiais:{t:'Novo Material',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Código *</label><input class="inp" id="f-codigo" placeholder="MAT-001"></div>
    <div class="fg"><label class="lbl">Unidade *</label><select class="fsel" id="f-unidade"><option>un</option><option>kg</option><option>m2</option><option>m3</option><option>lt</option><option>m</option></select></div></div>
    <div class="fg full"><label class="lbl">Descrição *</label><input class="inp" id="f-descricao" placeholder="Cimento Portland 50kg"></div>
    <div class="row"><div class="fg"><label class="lbl">Stock Atual</label><input class="inp" id="f-stock_atual" type="number" placeholder="0" min="0" step="0.001"></div>
    <div class="fg"><label class="lbl">Stock Mínimo</label><input class="inp" id="f-stock_minimo" type="number" placeholder="0" min="0" step="0.001"></div></div>`},

  fornecedores:{t:'Novo Fornecedor',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Nome *</label><input class="inp" id="f-nome" placeholder="Cimentos Lisboa Lda."></div>
    <div class="fg"><label class="lbl">NIF</label><input class="inp" id="f-nif" placeholder="987654321"></div></div>
    <div class="row"><div class="fg"><label class="lbl">Contacto</label><input class="inp" id="f-contacto" placeholder="210 000 000"></div>
    <div class="fg"><label class="lbl">Email</label><input class="inp" id="f-email" type="email" placeholder="fornecedor@email.com"></div></div>`},

  faturas:{t:'Emitir Fatura',html:()=>`
    <div class="row"><div class="fg"><label class="lbl">Obra (concluída) *</label>
    <select class="fsel" id="f-obra_id" onchange="autoCliFatura()"><option value="">Selecionar...</option>${db.obras.filter(o=>o.estado==='Concluida').map(o=>`<option value="${o.id}">${o.numero}</option>`).join('')}</select></div>
    <div class="fg"><label class="lbl">Cliente</label><input class="inp" id="f-cli-nome" readonly placeholder="Auto"></div></div>
    <div class="row"><div class="fg"><label class="lbl">Valor (€) *</label><input class="inp" id="f-valor_total" type="number" placeholder="0.00" min="0" step="0.01"></div>
    <div class="fg"><label class="lbl">Vencimento *</label><input class="inp" id="f-data_vencimento" type="date"></div></div>
    <div class="fg"><label class="lbl">Estado</label><select class="fsel" id="f-estado"><option>Por Pagar</option><option>Paga</option><option>Parcialmente Paga</option><option>Em Atraso</option></select></div>`}
};

function autoCliFatura(){
  const o=db.obras.find(x=>x.id===parseInt(document.getElementById('f-obra_id').value));
  const el=document.getElementById('f-cli-nome');
  if(o&&el){const c=db.clientes.find(x=>x.id===o.cliente_id);if(c)el.value=c.nome;}
}

//===ABRIR MODAL===
function abrirModal(ent, id=null){
  if(!ent) ent = pagina==='dashboard'?'clientes':pagina;
  const cfg=FORMS[ent]; if(!cfg) return;
  edit = id!=null ? {entidade:ent,id} : null;
  document.getElementById('modal-titulo').textContent = id!=null ? 'Editar' : cfg.t;
  document.getElementById('modal-body').innerHTML = cfg.html();
  document.getElementById('btn-guardar').dataset.ent = ent;
  document.getElementById('overlay').classList.add('open');
  if(id!=null) preencherForm(ent,id);
}

function preencherForm(ent,id){
  const item=db[ent].find(x=>x.id===id); if(!item) return;
  const mp={
    clientes:['nome','nif','morada','telefone','email'],
    orcamentos:['cliente_id','validade','descricao','horas','custo','estado'],
    obras:['cliente_id','enc','di','df','horas_previstas','estado'],
    empregados:['nome','cargo','custo_hora'],
    materiais:['codigo','unidade','descricao','stock_atual','stock_minimo'],
    fornecedores:['nome','nif','contacto','email'],
    faturas:['obra_id','valor_total','data_vencimento','estado']
  };
  // map field ids to item keys
  const km={
    clientes:{nome:'nome',nif:'nif',morada:'morada',telefone:'telefone',email:'email'},
    orcamentos:{cliente_id:'cliente_id',validade:'validade',descricao:'descricao',horas:'horas',custo:'custo_previsto',estado:'estado'},
    obras:{cliente_id:'cliente_id',enc:'encarregado_id',di:'data_inicio',df:'data_fim',horas_previstas:'horas_previstas',estado:'estado'},
    empregados:{nome:'nome',cargo:'cargo',custo_hora:'custo_hora'},
    materiais:{codigo:'codigo',unidade:'unidade',descricao:'descricao',stock_atual:'stock_atual',stock_minimo:'stock_minimo'},
    fornecedores:{nome:'nome',nif:'nif',contacto:'contacto',email:'email'},
    faturas:{obra_id:'obra_id',valor_total:'valor_total',data_vencimento:'data_vencimento',estado:'estado'}
  };
  const m=km[ent]||{};
  Object.entries(m).forEach(([fid,key])=>{
    const el=document.getElementById('f-'+fid);
    if(el&&item[key]!=null) el.value=item[key];
  });
  if(ent==='empregados'){const s=document.getElementById('f-ativo');if(s)s.value=item.ativo?'1':'0';}
}

function fecharModal(e){
  if(e&&e.target!==document.getElementById('overlay')) return;
  document.getElementById('overlay').classList.remove('open');
  edit=null;
}

//===GUARDAR===
function guardar(){
  const ent=document.getElementById('btn-guardar').dataset.ent;
  const g=id=>{ const el=document.getElementById(id); return el?el.value.trim():''; };
  const gn=id=>parseFloat(g(id))||0;
  const gi=id=>parseInt(g(id))||0;
  let item={};

  if(ent==='clientes'){
    if(!g('f-nome')||!g('f-nif')) return toast('Nome e NIF obrigatórios','err');
    item={nome:g('f-nome'),nif:g('f-nif'),morada:g('f-morada'),telefone:g('f-telefone'),email:g('f-email'),ativo:true};
    if(!edit) item.numero=`CLI-${pad(db.clientes.length+1)}`;
  } else if(ent==='orcamentos'){
    if(!gi('f-cliente_id')) return toast('Seleciona um cliente','err');
    item={cliente_id:gi('f-cliente_id'),validade:g('f-validade'),descricao:g('f-descricao'),horas:gn('f-horas'),custo_previsto:gn('f-custo'),estado:g('f-estado')||'Pendente',versao:1};
    if(!edit) item.codigo=`ORC-${ano()}-${pad(db.orcamentos.length+1)}`;
  } else if(ent==='obras'){
    if(!gi('f-cliente_id')) return toast('Seleciona um cliente','err');
    item={cliente_id:gi('f-cliente_id'),encarregado_id:gi('f-enc')||null,data_inicio:g('f-di'),data_fim:g('f-df'),horas_previstas:gn('f-horas_previstas'),horas_reais:0,estado:g('f-estado')||'Em Curso'};
    if(!edit) item.numero=`OBR-${ano()}-${pad(db.obras.length+1)}`;
  } else if(ent==='empregados'){
    if(!g('f-nome')) return toast('Nome obrigatório','err');
    item={nome:g('f-nome'),cargo:g('f-cargo'),custo_hora:gn('f-custo_hora'),ativo:g('f-ativo')!=='0'};
  } else if(ent==='materiais'){
    if(!g('f-codigo')||!g('f-descricao')) return toast('Código e descrição obrigatórios','err');
    if(db.materiais.find(m=>m.codigo===g('f-codigo')&&(!edit||m.id!==edit.id))) return toast('Código já existe','err');
    item={codigo:g('f-codigo'),descricao:g('f-descricao'),unidade:g('f-unidade'),stock_atual:gn('f-stock_atual'),stock_minimo:gn('f-stock_minimo'),ativo:true};
  } else if(ent==='fornecedores'){
    if(!g('f-nome')) return toast('Nome obrigatório','err');
    item={nome:g('f-nome'),nif:g('f-nif'),contacto:g('f-contacto'),email:g('f-email'),ativo:true};
  } else if(ent==='faturas'){
    if(!gi('f-obra_id')||!gn('f-valor_total')) return toast('Obra e valor obrigatórios','err');
    const obra=db.obras.find(o=>o.id===gi('f-obra_id'));
    item={obra_id:gi('f-obra_id'),cliente_id:obra?obra.cliente_id:0,valor_total:gn('f-valor_total'),data_vencimento:g('f-data_vencimento'),estado:g('f-estado')||'Por Pagar'};
    if(!edit) item.numero=`FAT-${ano()}-${pad(db.faturas.length+1)}`;
  }

  if(edit){
    const i=db[ent].findIndex(x=>x.id===edit.id);
    if(i>=0) db[ent][i]={...db[ent][i],...item};
    toast('Atualizado','ok');
  } else {
    item.id=nextId(ent);
    db[ent].push(item);
    toast('Criado','ok');
  }
  salvar(ent);
  fecharModal();
  render(ent);
  badges();
}

function editar(ent,id){ abrirModal(ent,id); }

function eliminar(ent,id){
  if(!confirm('Eliminar este registo?')) return;
  db[ent]=db[ent].filter(x=>x.id!==id);
  salvar(ent); render(ent); badges(); toast('Eliminado');
}

//===TOAST===
function toast(msg,tipo=''){
  const t=document.getElementById('toast');
  t.textContent=msg; t.className='toast show '+tipo;
  setTimeout(()=>{t.className='toast';},2800);
}

//===INIT===
ir('dashboard');
