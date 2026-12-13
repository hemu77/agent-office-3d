const $ = selector => document.querySelector(selector);
const previewSite=document.body.hasAttribute('data-preview')?(await import('./preview.js')).createPreview():null;
const pane = $('#pane'), compose = $('#compose'), page = $('#page'), dialog = $('#dialog');
const providers = {codex:'Codex',claude:'Claude'};
const sections = {Frontend:'screen',Backend:'server',Research:'search',General:'agents'};
const statuses = {queued:'Queued',planning:'Planning',waiting:'Needs an answer',approval:'Needs approval',working:'Working',reviewing:'Reviewing',done:'Completed',failed:'Failed',cancelled:'Cancelled'};
const labels = {route:'Routing',plan:'Plan',question:'Question',answer:'Your answer',approval:'Approval',work:'Draft',review:'Review',result:'Result',error:'Error',cancelled:'Cancelled'};
const examples = [
  ['Frontend','Design a landing page','Draft a responsive landing page for an independent bookstore. Include copy, layout and accessibility checks.'],
  ['Backend','Plan an API','Design a REST API for a shared reading list. Include endpoints, sample requests and error responses.'],
  ['Research','Compare approaches','Compare SQL and document databases for a small online store. Summarize trade-offs and recommend one approach.']
];
const escapeMap = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc = value => String(value ?? '').replace(/[&<>"']/g,c => escapeMap[c]);
const icon = (id,cls='') => `<svg aria-hidden="true" class="ic ${cls}"><use href="#i-${id}"/></svg>`;
const avatar = id => `<span class="avatar ${esc(id)}">${icon(id==='codex'?'code':id==='claude'?'claude':'books')}</span>`;
const glyph = section => `<span class="glyph ${esc(section)}">${icon(sections[section] || 'books')}</span>`;
const dot = (text,cls='') => `<span class="status ${cls}"><span class="dot"></span>${esc(text)}</span>`;
const button = (action,body,cls='',value='') => `<button type="button" data-action="${action}" data-value="${esc(value)}" class="${cls}">${body}</button>`;
const options = (items,value) => items.map(([key,title]) => `<option value="${esc(key)}" ${key===value?'selected':''}>${esc(title)}</option>`).join('');
const empty = (heading,detail='',action='') => `<div class="empty"><h3>${esc(heading)}</h3><p class="sub">${esc(detail)}</p>${action}</div>`;
const byId = (items,id) => items.find(item => item.id===id);
const agent = id => byId(state.agents,id);
const agentName = id => agent(id)?.name || id;
const skillName = id => byId(state.skills,id)?.name || byId(state.guides||[],id)?.name || id;
const shownTime = iso => `<time datetime="${esc(iso)}" title="${esc(new Date(iso).toLocaleString())}">${esc(new Date(iso).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))}</time>`;
const paused = task => ['waiting','approval'].includes(task.status);
const finished = task => ['done','failed','cancelled'].includes(task.status);
const status = task => dot(statuses[task.status] || task.status,task.status==='failed'?'bad':paused(task)?'warn':task.status==='cancelled'?'sub':'ok');
let state = {agents:[],tasks:[],skills:[],providers:{}}, online=false, loaded=false;
let scene, selected=null, activeId=null, composing=false, chosen=[], skill='', busy=false;
let route='market', detailId='', sectionFilter='All', query='', timer, request=0, pendingKey='', fetching=false;

function notify(text) {
  const notice = $('#notice');
  notice.textContent=text;
  notice.hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>notice.hidden=true,5000);
}
function fail(error) {
  const message = error.message || 'Could not complete the request.';
  if (!dialog.open) return notify(message);
  const box = $('.dialog-error');
  box.textContent=message;
  box.hidden=false;
  box.scrollIntoView({block:'nearest'});
}
function show(title,content) {
  dialog.innerHTML=`<div class="bar"><h2 id="dialog-title">${esc(title)}</h2>
    <button type="button" class="icon" aria-label="Close dialog" data-action="close">${icon('close')}</button></div>
    <div class="dialog-body"><div class="stack">${content}</div><p class="dialog-error" role="alert" hidden></p></div>`;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('[autofocus],input:not([type=checkbox]),button')?.focus();
  dialog.scrollTop=0;
}
dialog.addEventListener('close',()=>{ selected=null; updateScene(); });
dialog.addEventListener('cancel',event=>{ if(busy) event.preventDefault(); });
function confirmDialog(title,body,label,action,value='',danger=false) {
  show(title,`${body}<div class="actions"><button type="button" data-action="close" autofocus>Back</button>${button(action,esc(label),danger?'danger':'primary',value)}</div>`);
}
async function post(path,body) {
  if(previewSite) return previewSite.post(path,body);
  const result=await fetch('/api/'+path,{method:'POST',headers:{'X-Market':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await result.json();
  if(!result.ok) throw Error(data.error || 'Request failed. Check your task list before trying again.');
  return data;
}
async function submit(control,work) {
  if(busy) return;
  busy=true;
  control.disabled=true;
  control.setAttribute('aria-busy','true');
  try {
    if(!online) throw Error('Market disconnected. Check the local server before trying again.');
    await work();
  } catch(error) {
    fail(error);
    refresh();
  } finally {
    busy=false;
    control.disabled=false;
    control.removeAttribute('aria-busy');
  }
}
async function refresh() {
  const id=++request;
  fetching=true;
  let data;
  try {
    if(previewSite) data=previewSite.state();
    else {
      const response=await fetch('/api/state',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(!response.ok) throw Error('Market unavailable');
      data=await response.json();
    }
  } catch {
    if(id!==request) return;
    if(online || !loaded) notify('Local server unavailable. Reconnecting…');
    online=false;
    connection();
    return;
  } finally { if(id===request) fetching=false; }
  if(id!==request) return;
  const first=!loaded, changed=!online || JSON.stringify(data)!==JSON.stringify(state);
  loaded=online=true;
  if(!changed) return;
  state=data;
  if(first && !composing) activeId=state.tasks.find(paused)?.id || state.tasks.find(t=>!finished(t))?.id;
  render();
}
function connection() {
  const connected=$('#connection'), offline=!online;
  const missing=Object.keys(providers).some(id=>!state.providers[id]?.ready);
  const demo=state.mode==='demo';
  const text=offline?'Disconnected':demo?'Demo mode':missing?'Check setup':'Connected';
  connected.className='plain connection '+(offline?'bad':demo||missing?'warn':'');
  connected.innerHTML=`<span class="dot"></span>${text}`;
  connected.setAttribute('aria-label','Connection status · '+text);
  connected.title=text+' · View provider details';
  compose.querySelector('button[type=submit]').disabled=offline;
}
function updateScene() {
  const task=state.tasks.find(t=>t.active) || byId(state.tasks,activeId);
  const contributor=task?.roster?.find(a=>a.id===task.active) || agent(task?.active);
  const active=contributor?.provider || null;
  scene?.update({agents:state.agents,worker:task?.active,workRoom:agent(task?.active)?.section || task?.section,taskId:task?.id,active,agentName:contributor?.name,section:task?.section,phase:task?.status || 'idle',turn:task?.events.length || 0,selected,
    available:{codex:!!state.providers.codex?.ready,claude:!!state.providers.claude?.ready}});
}
async function loadScene() {
  try {
    const {createMarket}=await import('./scene.js');
    scene=await createMarket($('#market-scene'),pickOffice);
    setClock(); expand(true); updateScene();
  } catch (error) {
    console.error('Could not load the market scene',error);
    $('#stage').classList.add('unavailable');
    $('#market-scene').innerHTML=`<div class="empty"><h2>Office unavailable</h2><p class="sub">You can still assign tasks and browse your team.</p>${button('agents','View agents')}</div>`;
  }
}
function expand(on) {
  if(!on)closeProfile();
  $('#market').classList.toggle('expanded',on);
  const toggle=$('[data-map=expand]');
  toggle.setAttribute('aria-pressed',String(on));
  toggle.title=on?'Show task panel':'Expand map';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.innerHTML=icon(on?'collapse':'expand');
  attention();
}
$('.map-controls').addEventListener('click',event=>{
  const control=event.target.closest('button')?.dataset.map;
  if(control==='expand') return expand(!$('#market').classList.contains('expanded'));
  if(control==='fit'){closeProfile();scene?.reset();$('#campus').setAttribute('aria-pressed','false')} if(control==='back')scene?.rotate(-Math.PI/4);if(control==='follow'){const b=event.target.closest('button'),flag=b.getAttribute('aria-pressed')!=='true'; b.setAttribute('aria-pressed',String(flag));scene?.follow(flag)}
  if(control==='rotate') scene?.rotate(Math.PI/4);
  if(control==='in' || control==='out') scene?.zoom(control==='in'?1.2:1/1.2);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && !dialog.open && route==='market'){closeProfile();expand(true);}if(event.key==='/' && !dialog.open && route==='market'&&!event.target.closest('input,textarea,select')){event.preventDefault();findPerson()}
});
const timeChoice=$('#light');
function setClock(){
  const d=new Date(),hour=d.getHours(),phase=hour<6?'Night':hour<12?'Day':hour<17?'Afternoon':hour<20?'Evening':'Night';
  $('#time').textContent=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  timeChoice.options[0].textContent=phase+' · Auto';
  scene?.setPhase(timeChoice.value);
}
setInterval(setClock,20000);timeChoice.addEventListener('change',setClock);
function renderLinks(){
  $('#links').innerHTML=Object.entries(providers).map(([id,name])=>button('provider',avatar(id)+name+dot('',state.providers[id]?.ready?'ok':'warn'),'plain',id)).join('')+
    button('agents',icon('agents')+state.agents.length+' people','plain');
}
function pickOffice(kind,id) {
  if(kind==='wing'){const people=state.agents.filter(a=>scene.location(a.id)===id);show(id,'<div class="list">'+people.map(agentRow).join('')+'</div>');return}
  if(kind==='agent') return agentDetail(agent(id));
  if(kind==='task')return openTask(id);
  if(kind==='hub')return go('tasks');
  const team=state.agents.filter(a=>a.section===id);closeProfile();
  show(id, '<div class="row">'+glyph(id)+'<strong class="grow">'+team.length+' people</strong>'+button('room-add',icon('plus')+'Add agent','',id)+button('room-work','New task','primary',id)+'</div>'+search('Find someone in '+id)+'<div class="list" id="office-team"></div>');
  const field=dialog.querySelector('input');
  const draw=()=>{$('#office-team').innerHTML=team.filter(a=>matchesPerson(a,field.value)).map(agentRow).join('')||empty('No matching people')};
  field.oninput=draw;draw();
}
function matchesPerson(a,q){
  return [a.name,a.role,a.provider,a.section,a.sourceName,a.parentName].join(' ').toLowerCase().replaceAll('-',' ').includes(q.trim().toLowerCase().replaceAll('-',' '));
}
function findPerson(){
  show('Find an agent',search('Name, skill or department')+'<div class="list" id="find-list"></div>');
  const field=dialog.querySelector('input');
  const draw=()=>{
    const people=state.agents.filter(a=>matchesPerson(a,field.value));
    $('#find-list').innerHTML=people.slice(0,35).map(a=>button('find-person',glyph(a.section)+'<span class="grow"><strong>'+esc(a.name)+'</strong><span class="sub">'+esc(a.section)+' · '+esc(a.role || a.parentName || providers[a.provider])+'</span></span>'+icon('arrow'),'list-item',a.id)).join('')||empty('No matching people');
  };
  field.oninput=draw;draw();field.focus();
}


function pick(id) {
  selected=id; updateScene();
  if(id==='skills') return chooseSkill();
  const p=state.providers[id];
  if(!p) return notify('Waiting for the local server.');
  const list=state.agents.filter(a=>a.provider===id);
  show(providers[id],`${providerDetail(id)}<div class="list">${groupBySection(list,a=>agentRow(a))}</div>
    <div class="actions">${button('agents','Manage agents')}${button('add-agent','Add agent','primary',id)}</div>`);
}
function providerDetail(id) {
  const p=state.providers[id];
  if(!p) return '';
  const model=p.model || 'Default model';
  const login=id==='codex'?'codex login':'claude auth login';
  return `<div class="stack">
    <div class="row">${avatar(id)}<div class="grow"><strong>${providers[id]}</strong><p class="mono">${esc(model)}</p></div>${p.ready?dot('Ready','ok'):dot('Unavailable','warn')}</div>
    <div class="sub">${esc(p.version)}${p.detail?`<p>${esc(p.detail)}</p>`:''}
    ${p.ready?'':`<p>Sign in with <code>${login}</code>. The market checks again within 30 seconds.</p>`}</div></div>`;
}
function providersPanel() {
  const content=Object.keys(providers).map(id=>{
    const p=state.providers[id];
    const count=state.agents.filter(a=>a.provider===id).length;
    const running=state.tasks.some(t=>!finished(t) && !paused(t) && agent(t.active)?.provider===id);
    const label=!p?.ready?'Offline':running?'Working':'Ready';
    return button('provider',`${avatar(id)}<span class="grow"><strong>${providers[id]}</strong><span class="meta">${count} agent${count===1?'':'s'}</span></span>${dot(label,p?.ready?'ok':'warn')}${icon('chev','chev')}`,'provider',id);
  }).join('');
  renderLinks();
  $('#providers').innerHTML=`<div class="bar"><h2>Your team</h2>${button('agents','Manage '+icon('arrow'),'plain')}</div>${content}`;
}
function renderMarket() {
  providersPanel();
  const task=byId(state.tasks,activeId), progress=$('#progress');
  progress.hidden=!task;
  compose.hidden=!!task;
  if(task) {
    const key=task.id+'|'+task.rev;
    if(progress.dataset.key!==key) {
      progress.dataset.key=key;
      progress.innerHTML=`<div class="pane-section"><div class="bar"><h2>Task activity</h2>${button('details','Full task '+icon('arrow'),'plain',task.id)}</div>${taskBody(task,true)}</div>`;
    }
  } else {
    progress.replaceChildren();
    progress.dataset.key='';
  }
  $('#attachment').textContent=skill?skillName(skill):'Add skill';
  $('#detach').hidden=!skill;
  $('#team').textContent=chosen.length===0?'Automatic':chosen.length===1?agentName(chosen[0]):chosen.length+' agents';
  const recent=state.tasks.filter(t=>t.id!==task?.id).slice(0,4);
  $('#recent').hidden=!!task && !recent.length;
  $('#recent').innerHTML=recent.length?`<div class="bar"><h2>Recent tasks</h2>${button('tasks','View all '+icon('arrow'),'plain')}</div>${recent.map(t=>button('open',`<span class="grow truncate">${esc(t.prompt)}</span>${status(t)}`,'example',t.id)).join('')}`:
    `<h2>Try an example</h2>${examples.map(([section,title],index)=>button('example',`${glyph(section)}<span class="grow">${esc(title)}</span>${icon('arrow')}`,'example',index)).join('')}`;
}
function attention() {
  const waiting=state.tasks.filter(paused),count=waiting.length;
  $('#attention').hidden=!count;
  $('#attention').textContent=count;
  $('#attention').title='Tasks awaiting your input';
  const key=waiting.map(t=>t.id+'-'+t.rev).join('|');
  if(key!==pendingKey) {
    pendingKey=key;
    $('#announcement').textContent=count?waiting.map(t=>statuses[t.status]+'. '+t.prompt.slice(0,90)).join('. '):'No tasks need input.';
  }
  const visible=route==='market' && !$('#market').classList.contains('expanded')?activeId:route==='tasks'?detailId:null;
  const next=waiting.find(t=>t.id!==visible);
  const link=$('#attention-link');
  link.hidden=!next;
  if(next) {
    link.dataset.value=next.id;
    link.innerHTML=`<strong>${esc(statuses[next.status])}</strong><span class="truncate">${esc(next.prompt)}</span>${icon('arrow')}`;
  }
}
function render() {
  connection();
  attention();
  if(route==='market') renderMarket();
  else if(route==='tasks' && detailId) {
    const task=byId(state.tasks,detailId);
    const key=task?.id+'|'+task?.rev;
    if(page.dataset.key!==key) {
      page.dataset.key=key;
      page.innerHTML=`<div class="detail"><a class="back" href="#tasks">${icon('arrow')} All tasks</a><article class="sheet">${task?taskBody(task,false):empty('Task unavailable')}</article></div>`;
    }
  } else {
    if(!$('#results')) directory();
    results();
  }
  updateScene();
}
function go(name) {
  if(dialog.open) dialog.close();
  if(location.hash==='#'+name) navigate();
  else location.hash=name;
}
function navigate() {
  if(dialog.open && !busy) dialog.close();
  const [name,id]=location.hash.slice(1).split('/');
  route=['tasks','agents','skills'].includes(name)?name:'market';
  detailId=id || '';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+route) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('#market').hidden=route!=='market';
  page.hidden=route==='market';
  page.replaceChildren();
  page.dataset.key='';
  sectionFilter='All';query='';
  if(loaded) render();
  window.scrollTo(0,0);
  if(route!=='market') closeProfile();
  if(route!=='market') page.focus({preventScroll:true});
}
function startDraft({team,section,attachment,prompt}={}) {
  composing=true;
  activeId=null;
  if(team) chosen=team;
  if(section) compose.elements.section.value=section;
  if(attachment!==undefined) skill=attachment;
  if(prompt!==undefined) $('#prompt').value=prompt;
  expand(false);
  go('market');
  requestAnimationFrame(()=>{
    if(route!=='market') navigate();
    pane.scrollTop=0;
    $('#prompt').focus({preventScroll:true});
    compose.scrollIntoView({block:'nearest'});
  });
}
function openTask(id) {
  composing=false;
  activeId=id;
  expand(false);
  go('market');
  requestAnimationFrame(()=>{
    if(route!=='market') navigate();
    pane.scrollTop=0;
    $('#progress').scrollIntoView({block:'nearest'});
  });
}
function directory() {
  const tasks=route==='tasks', agents=route==='agents';
  const title=tasks?'Tasks':agents?'Agents':'Skills';
  const filters=tasks?['All','Needs input','Running','Completed','Stopped']:['All',...Object.keys(sections)];
  page.innerHTML=`<div class="heading"><h1>${title}<span class="count" id="count"></span></h1>${agents?button('add-agent',icon('plus')+'Add agent','primary'):''}</div>
    ${tasks?'':previewSite?'<p class="sub">Public demo · Sample roles and simulated replies. Run the local office for your installed skills.</p>':state.restored?'<p class="sub">Private roster unlocked · Search by person or skill name.</p>':'<p class="sub">Skills discovered on this computer</p>'}
    <div class="toolbar"><div class="filters" role="group" aria-label="Filter ${route}">${filters.map(f=>button('filter',f,'',f)).join('')}</div>
    ${search('Search '+route)}</div><div class="list" id="results"></div>`;
  page.querySelector('input').addEventListener('input',e=>{query=e.target.value.trim().toLowerCase();results()});
}
function search(label) {
  return `<label class="search">${icon('search')}<input type="search" aria-label="${label}" placeholder="${label}"></label>`;
}
function groupBySection(items,row) {
  return Object.entries(sections).map(([section,ic])=>{
    const group=items.filter(item=>(item.section || 'General')===section);
    return group.length?`<h3 class="group">${icon(ic)}${section}<span class="count">${group.length}</span></h3>${group.map(row).join('')}`:'';
  }).join('');
}
function agentRow(a) {
  const detail=[providers[a.provider],a.imported&&!a.persona?'Manual only':'',a.role||(a.skill?skillName(a.skill):''),a.custom?'Custom':'',state.providers[a.provider]?.ready?'':'Unavailable'].filter(Boolean).join(' · ');
  return `<div class="list-item">${button('agent',`${avatar(a.provider)}<span class="grow"><strong>${esc(a.name)}</strong><span class="sub">${esc(detail)}</span></span>`,'plain open-agent',a.id)}
    <div class="actions"><button type="button" data-action="assign" data-value="${esc(a.id)}" ${state.providers[a.provider]?.ready?'':'disabled'}>Assign</button>
    ${a.custom?`<button type="button" data-action="remove" data-value="${esc(a.id)}" aria-label="Remove ${esc(a.name)}" title="Remove agent" class="icon danger">${icon('trash')}</button>`:''}</div></div>`;
}
function skillRow(s) {
  const person=state.agents.find(a=>a.persona&&!a.guide&&a.variants?.includes(s.id));
  const row=button('skill',`${avatar('skill')}<span class="grow"><strong>${esc(s.name)}</strong>
    <span class="sub">${esc((s.alias?s.alias+' · ':'')+s.providers.map(p=>providers[p]).join(' · '))}${s.providers.length>1&&!s.identical?' · Versions differ':''}</span></span>${icon('chev','chev')}`,'list-item',s.id);
  return route==='skills'&&person?'<div class="skill-person">'+row+button('agent','Visit desk','',person.id)+'</div>':row;
}
function results() {
  const list=state[route];
  const matchTask=t=>({'Needs input':paused(t),Running:!finished(t)&&!paused(t),Completed:t.status==='done',Stopped:['failed','cancelled'].includes(t.status)})[sectionFilter];
  const items=list.filter(item=>{
    if(sectionFilter!=='All' && !(route==='tasks'?matchTask(item):(item.section||'General')===sectionFilter)) return false;
    return [item.prompt,item.name,item.alias,item.role,item.sourceName,item.section,item.provider,item.providers?.join(' '),item.skill].join(' ').toLowerCase().replaceAll('-',' ').includes(query.replaceAll('-',' '));
  });
  $('#count').textContent=list.length;
  page.querySelectorAll('[data-action=filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===sectionFilter)));
  let html;
  if(route==='tasks') html=items.map(t=>button('details',`${glyph(t.section)}<span class="grow"><strong class="truncate">${esc(t.prompt)}</strong><span class="meta">${esc(t.section)} · ${t.agents.length} agent${t.agents.length===1?'':'s'}</span></span>${shownTime(t.updatedAt)}${status(t)}${icon('chev','chev')}`,'list-item',t.id)).join('');
  else html=groupBySection(items,route==='agents'?agentRow:skillRow);
  $('#results').innerHTML=html || (list.length?empty('No matches','Try another search or filter.'):route==='tasks'?empty('No tasks yet','Your team’s plans, questions and results will appear here.',button('new','New task','primary')):empty('No '+route+' found'));
}

function chooseSkill() {
  show('Choose a skill',`${search('Search skills')}<div id="skill-list" class="list"></div>
    <p class="sub">Selected skill instructions go to every agent on this task.</p>`);
  const input=dialog.querySelector('input');
  function filter() {
    const items=state.skills.filter(s=>[s.name,s.alias].join(' ').toLowerCase().includes(input.value.trim().toLowerCase()));
    $('#skill-list').innerHTML=groupBySection(items,skillRow)||empty('No matching skills');
  }
  input.addEventListener('input',filter);
  filter();
  input.focus();
}
function chooseAgents() {
  const choices=groupBySection(state.agents,a=>{
    const ready=state.providers[a.provider]?.ready;
    return `<label class="choice">${avatar(a.provider)}<span class="grow">${esc(a.name)}
      <span class="meta truncate">${providers[a.provider]}${a.imported&&!a.persona?' · Manual only':''}${ready?'':' · Unavailable'}</span></span>
      <input type="checkbox" value="${esc(a.id)}" name="team" ${chosen.includes(a.id)&&ready?'checked':''} ${ready?'':'disabled'}></label>`;
  });
  show('Choose a team',`<p class="sub">Pick up to six agents or let the router match skills across departments. Imported CLI roles require manual selection. Review the roster and shared skills before starting.</p>
    <form id="team-form" class="stack"><div class="list">${choices}</div>
      <div class="actions">${button('auto','Use automatic')}<button class="primary" type="submit">Apply team</button></div></form>`);
  const holder=document.createElement('div');holder.innerHTML=search('Filter agents or skills');const form=$('#team-form');form.prepend(holder);holder.querySelector('input').oninput=e=>{for(const r of form.querySelectorAll('label.choice')){r.hidden=!matchesPerson(agent(r.querySelector('input').value),e.target.value)}for(const h of form.querySelectorAll('h3'))h.hidden=!!e.target.value};
  $('#team-form').onsubmit=event=>{
    event.preventDefault();
    const ids=new FormData(event.target).getAll('team');
    if(ids.length>6 || !ids.length) return fail(Error('Select one to six agents, or use automatic routing.'));
    chosen=ids;
    dialog.close();
    renderMarket();
  };
}
function addAgent(provider) {
  const section=sections[sectionFilter]?sectionFilter:'Auto';
  provider=provider || Object.keys(providers).find(id=>state.providers[id].ready);
  show('Add agent',`<form id="agent-form" class="stack">
    <label class="field">Name<input name="name" required maxlength="50" autocomplete="off" placeholder="Accessibility reviewer" autofocus></label>
    <div class="split">
      <label class="field">Provider<select name="provider">${options(Object.entries(providers),provider)}</select></label>
      <label class="field">Section<select name="section">${options([['Auto','Automatic'],...Object.keys(sections).map(s=>[s,s])],section)}</select></label>
    </div>
    <label class="field">Instructions (optional)<textarea name="instructions" maxlength="1800" rows="2" placeholder="What should this agent focus on?"></textarea></label>
    <label class="field">Skill (optional)<select name="skill">${options([['','None'],...state.skills.map(s=>[s.id,s.name])],'')}</select></label>
    <label class="field">First assignment (optional)<textarea name="assignment" maxlength="8000" rows="3" placeholder="Draft a REST API for a shared reading list."></textarea></label>
    <label class="row control" id="first-approval" hidden><span>Require plan approval</span><input type="checkbox" role="switch" name="approval" checked></label>
    <p class="sub" id="first-hint"></p>
    <div class="actions">${button('close','Cancel')}<button class="primary" type="submit">Add agent</button></div>
  </form>`);
  const form=$('#agent-form');
  const explain=()=>{
    const first=!!form.elements.assignment.value.trim();
    const p=form.elements.provider.value;
    const ready=state.providers[p].ready;
    $('#first-approval').hidden=!first;
    form.querySelector('button[type=submit]').textContent=first?(ready?'Add & review task':'Add & prepare draft'):'Add agent';
    $('#first-hint').textContent=(form.elements.section.value==='Auto'?'The assignment, skill and role determine the section. ':'')+
      (first?(ready?'Your agent leads. A ready teammate from the other provider reviews when available. You confirm the team before any calls.':
        providers[p]+' is offline. Sign in before starting this draft.')+($('#prompt').value.trim()?' This replaces your current unsent draft.':''):
        'Leave the assignment blank to make this person eligible for relevant tasks.');
  };
  form.oninput=explain;
  explain();
  form.onsubmit=event=>{
    event.preventDefault();
    const body=Object.fromEntries(new FormData(event.target));
    const approval=form.elements.approval.checked;
    submit(event.submitter,async()=>{
      const {id}=await post('agents',body);
      dialog.close();
      await refresh();
      const lead=agent(id);
      if(!lead) throw Error('Profile saved. Reconnect to find it in Agents.');
      const prompt=body.assignment.trim();
      if(!prompt){
        agentDetail(lead);
        return notify('Agent added to '+lead.section+'.');
      }
      const reviewer=state.agents.find(a=>!a.imported && !a.custom && a.section===lead.section && a.provider!==lead.provider && state.providers[a.provider].ready);
      const team=reviewer?[id,reviewer.id]:[id];
      if(route!=='market') history.pushState(null,'','#market');
      startDraft({team,section:lead.section,attachment:'',prompt});
      compose.elements.approval.checked=approval;
      scene?.visit(id);
      if(!state.providers[lead.provider].ready) return notify('Agent added to '+lead.section+'. Sign in to '+providers[lead.provider]+' before reviewing the draft.');
      await reviewTask({prompt,approval,section:lead.section,agents:team,skill:''});
    });
  };
}
function closeProfile(){
  $('#inspector').hidden=true;
  $('#market').classList.remove('inspecting');
}
function agentDetail(a) {
  if(!a) return notify('This person is no longer available.');
  if(dialog.open)dialog.close();
  if(route!=='market'){go('market');navigate()}
  expand(true);
  const p=state.providers[a.provider],children=state.agents.filter(child=>child.parent===a.id);
  const parent=agent(a.parent);
  const methods=a.variants || [a.skill].filter(Boolean);
  const nearby=scene?.location(a.id)||'Head office';
  const treeRow=c=>button('agent',glyph(c.section)+'<span class="grow">'+esc(c.name)+(c.role?'<span class="meta">'+esc(c.role)+'</span>':'')+'</span><small>'+esc(c.section)+'</small>'+icon('chev'),'plain branch',c.id);
  const sign=button('profile-close',icon('close'),'icon');
  const profile=$('#inspector');
  profile.innerHTML='<div class="drawer-head"><strong>'+esc(a.section)+' · '+esc(nearby)+'</strong>'+sign+'</div>'+
    '<div class="bio stack"><div class="row">'+avatar(a.provider)+'<div class="grow"><h2>'+esc(a.name)+'</h2>'+(a.role?'<p>'+esc(a.role)+'</p>':'')+'<p class="sub">'+providers[a.provider]+' · '+esc(a.model || p.model)+'</p></div>'+dot(p.ready?'Ready':'Offline',p.ready?'ok':'warn')+'</div>'+
    (parent?'<section><h3>Reports to</h3>'+treeRow(parent)+'</section>':'')+
    '<div class="actions">'+(a.custom?button('remove','Remove','danger',a.id):'')+
    (p.ready?button('assign',icon('plus')+'Assign task','primary',a.id):button('connection','Check setup'))+
    button('visit','Follow person','',a.id)+'</div>'+
    (children.length?'<section><h3>Specialists <span class="count">'+children.length+'</span></h3><div class="branches">'+children.map(treeRow).join('')+'</div></section>':'')+
    (methods.length?'<section><h3>Installed skills</h3>'+methods.map((id,i)=>'<p class="method">'+esc(skillName(id))+(i===0?' · Assigned':' · Alternate')+'</p>'+(i?button('skill','Use this version','plain',id):'')).join('')+(a.guide?'<p class="method">'+esc(skillName(a.guide))+'</p>':'')+'</section>':'')+
    '<section><h3>Responsibilities</h3><div class="output">'+esc(a.instructions||'Contribute to the brief and pass the result to the next teammate.')+'</div></section>'+
    '<p class="sub">'+(a.imported&&!a.persona?'Manual assignment. Select this person to include them in a task.':'Eligible for automatic routing in '+esc(a.section)+'.')+'</p></div>';
  profile.hidden=false;
  profile.querySelector('[data-action=profile-close]').setAttribute('aria-label','Close profile');
  $('#market').classList.add('inspecting');
  profile.scrollTop=0;
  requestAnimationFrame(()=>{scene?.visit(a.id);profile.querySelector('button').focus({preventScroll:true})});
}


let previewBody;
compose.addEventListener('submit',event=>{
  event.preventDefault();
  const prompt=$('#prompt').value.trim();
  if(!prompt) { $('#prompt').focus(); return notify('Describe your task first.'); }
  const body={prompt,approval:compose.elements.approval.checked,section:compose.elements.section.value,agents:chosen,skill};
  submit(event.submitter,()=>reviewTask(body));
});
async function reviewTask(body){
    const {prompt}=body;
    const preview=await post('preview',body);
    const team=preview.agents.map(agent);
    if(team.some(a=>!a)) throw Error('The team changed. Please review the task again.');
    const alternatives=(preview.routing?.suggestions||[]).map(agent).filter(Boolean);
    previewBody={...body,section:preview.section,agents:preview.agents,token:preview.token};
    const evidence=team.map(a=>"<p><strong>"+esc(a.name)+"</strong> · "+esc(a.instructions || "Apply the section workflow.")+"</p>").join("");
    const rows=team.map((a,i)=>`<div class="list-item">${avatar(a.provider)}<div class="grow"><strong>${esc(a.name)}</strong>
      ${a.role?'<p class="meta">'+esc(a.role)+'</p>':''}
      <p class="meta">${providers[a.provider]} · ${esc(a.model || state.providers[a.provider].model || 'Default model')}</p>
      <p class="meta">${esc(a.section)}${preview.routing?.reasons[i]?' · '+esc(preview.routing.reasons[i]):''}</p></div>
      <span class="meta">${i===0?'Lead':i===team.length-1?'Review':'Draft'}</span></div>`).join('');
    const demo=state.mode==='demo';
    show('Review task',`<div class="message">${esc(prompt)}</div>
      <div class="row"><h3>${esc(preview.section)} team</h3> <span class="meta">${preview.calls} planned calls</span></div>
      ${preview.routing?`<p class="sub">${esc(preview.routing.method)} · ${esc(preview.routing.rooms.join(' + '))}</p>`:''}
      ${alternatives.length?`<div class="callout warn"><strong>No clear specialist match</strong><br>Keep the department lead or preview a different lead.
        <div class="actions">${alternatives.map(a=>button('try-lead',esc(a.name),'',a.id)).join('')}</div></div>`:''}
      <div class="list">${rows}</div><details class="preview"><summary>Team instructions</summary>${evidence}</details>
      ${preview.skills.length?`<p class="sub"><strong>Shared skills</strong> · ${esc(preview.skills.map(skillName).join(', '))}</p>`:''}
      <p class="sub">${body.approval?'You’ll approve the plan before work begins.':'The team will continue without plan approval.'} Questions always pause work.</p>
      <div class="callout ${demo?'warn':''}">${demo?'Demo mode simulates replies without using your accounts.':`Starting uses your signed-in ${[...new Set(team.map(a=>providers[a.provider]))].join(' and ')} account${new Set(team.map(a=>a.provider)).size>1?'s':''}. Each provider receives the brief, handoffs and any shared skills. Answers and retries may use extra calls.`}
      Text only. No tools or file access.</div>
      <div class="actions"><button type="button" data-action="close" autofocus>Edit task</button>${button('start','Start task '+icon('arrow'),'primary')}</div>`);
}
function taskBody(task,compact) {
  const roster=task.roster || task.agents.map(agent).filter(Boolean);
  const member=id=>byId(roster,id);
  const live=member(task.active);
  const events=task.events.filter(e=>e.type!=='route');
  const pending=paused(task);
  const eventRow=e=>{
    const a=member(e.agent);
    const copy=['work','review','plan','result'].includes(e.type)?`<button type="button" data-action="copy" class="icon" aria-label="Copy ${labels[e.type].toLowerCase()}" title="Copy text">${icon('copy')}</button>`:'';
    return `<div class="event ${esc(e.type)}">
      <div class="row"><div class="task-person">${a?avatar(a.provider):glyph(task.section)}
        <strong class="grow">${a?esc(a.name)+' · ':''}${esc(labels[e.type] || e.type)}</strong></div>
        <span class="meta">${shownTime(e.at)}</span>${copy}</div>
      <div class="content" tabindex="0">${esc(e.text)}</div></div>`;
  };
  const shown=pending?events.slice(-1):compact?events.slice(-2):events;
  const eventHtml=shown.map(eventRow).join('');
  const history=pending && events.length>1?`<details><summary>Earlier messages (${events.length-1})</summary>${events.slice(0,-1).map(eventRow).join('')}</details>`:'';
  const action=task.status==='approval'?button('approve','Approve plan','primary',task.id):
    task.status==='failed'?button('retry','Retry step','primary',task.id):
    task.status==='waiting'?`<form class="reply" data-id="${esc(task.id)}">
      <label class="field">Your answer<textarea name="text" required maxlength="4000" placeholder="Reply to the team…"></textarea></label>
      <p class="meta">Your answer resumes the task with an extra model call.</p>
      <button type="submit" class="primary">Send answer ${icon('return')}</button></form>`:'';
  const footer=finished(task)?button('new','New task','plain'):button('cancel','Cancel task','plain danger',task.id);
  return `<div class="${pending?'paused':''}" data-rev="${task.rev}">
    <div class="task-info" role="status">${status(task)}<span class="meta">${esc(task.section)}${live?' · '+esc(live.name):''}</span></div>
    <h2 class="task-title">${esc(task.prompt)}</h2>
    <p class="sub">${esc(roster.map(a=>a.name).join(' · '))}</p>
    ${task.skills?.length?`<p class="meta">Skills · ${esc(task.skills.map(skillName).join(', '))}</p>`:''}
    ${eventHtml}
    ${task.status==='waiting'?action:''}
    <div class="bottom">${footer}${task.status!=='waiting'?action:''}${!compact?button('open','View in office','plain',task.id):''}</div>
    ${history}${!finished(task)&&$('#prompt').value.trim()?button('new','Resume draft '+icon('arrow'),'plain resume'):''}</div>`;
}
async function taskPost(id,action,rev,text) {
  await post('tasks/'+encodeURIComponent(id)+'/'+action,{rev,text});
  if(dialog.open) dialog.close();
  await refresh();
}
document.addEventListener('submit',event=>{
  if(!event.target.matches('.reply')) return;
  event.preventDefault();
  const form=event.target, rev=Number(form.closest('[data-rev]').dataset.rev);
  submit(event.submitter,()=>taskPost(form.dataset.id,'answer',rev,form.elements.text.value.trim()));
});
document.addEventListener('click',event=>{
  const control=event.target.closest('button[data-action]');
  if(!control || busy) return;
  const {action,value}=control.dataset;
  const rev=Number(control.closest('[data-rev]')?.dataset.rev);
  switch(action) {
    case 'hide-pane': expand(true); break;
    case 'locate': findPerson();break;
    case 'room-work': startDraft({team:[],section:value});break;
    case 'profile-close':closeProfile();scene?.reset();break;
    case 'visit':closeProfile();scene?.track(value);break;
    case 'campus':{const active=control.getAttribute('aria-pressed')==='true';control.setAttribute('aria-pressed',String(!active));closeProfile();active?scene?.reset():scene?.overview();break}
    case 'find-person':agentDetail(agent(value));break;
    case 'room-add': sectionFilter=value;addAgent();break;
    case 'close': dialog.close(); break;
    case 'new': startDraft(); break;
    case 'tasks': case 'agents': go(action); break;
    case 'details': go('tasks/'+encodeURIComponent(value)); break;
    case 'open': openTask(value); break;
    case 'connection':
      show('Connection status',`${online?'':'<p class="callout warn">Disconnected from the local server. Reconnecting…</p>'}
        ${state.mode==='demo'?'<p class="callout warn">Demo mode uses simulated replies.'+(previewSite?' Sample profiles and tasks stay in this tab and reset on reload.':'')+'</p>':''}
        ${Object.keys(providers).map(providerDetail).join('')}`);
      break;
    case 'provider': pick(value); break;
    case 'pick-skill': chooseSkill(); break;
    case 'skill': startDraft({attachment:value,team:route==='skills'||!$('#inspector').hidden?[]:chosen}); break;
    case 'detach': skill=''; renderMarket(); break;
    case 'pick-agents': chooseAgents(); break;
    case 'auto': chosen=[]; dialog.close(); renderMarket(); break;
    case 'try-lead': submit(control,async()=>{
      const {prompt,approval,section,agents,skill}=previewBody;
      await reviewTask({prompt,approval,section,skill,agents:[value,...agents.slice(1)]});
    });break;
    case 'example': {
      const [section,,prompt]=examples[value];
      if($('#prompt').value.trim()) confirmDialog('Replace this draft?',`<p>Use this example in place of your draft and team selection?</p><p class="message">${esc(prompt)}</p>`,'Replace draft','replace',value,true);
      else startDraft({section,prompt,team:[]});
      break;
    }
    case 'replace': startDraft({section:examples[value][0],prompt:examples[value][2],team:[]}); break;
    case 'filter': sectionFilter=value;results();break;
    case 'agent': agentDetail(agent(value)); break;
    case 'add-agent': addAgent(value); break;
    case 'assign': closeProfile();startDraft({team:[value],section:agent(value).section}); break;
    case 'remove':
      confirmDialog('Remove agent?',`<p>Remove <strong>${esc(agentName(value))}</strong> from the local team? Past tasks stay in your history.</p>`,'Remove agent','delete',value,true);
      break;
    case 'delete': submit(control,async()=>{closeProfile();
      await post('agents/'+encodeURIComponent(value)+'/remove',{});
      chosen=chosen.filter(id=>id!==value);
      dialog.close();
      await refresh();
      notify('Agent removed.');
    }); break;
    case 'start': submit(control,async()=>{
      const {id}=await post('tasks',previewBody);
      dialog.close();
      compose.reset();chosen=[];skill='';
      await refresh();
      openTask(id);
    }); break;
    case 'approve': submit(control,()=>taskPost(value,'approve',rev)); break;
    case 'cancel': case 'retry': {
      const retry=action==='retry';
      confirmDialog(retry?'Retry this step?':'Cancel task?',
        retry?'<p>The team will resume at the failed step. Retrying may use additional account calls.</p>':'<p>This stops the remaining work. Existing replies stay in your task history.</p>',
        retry?'Retry step':'Cancel task','confirm-'+action,value,!retry);
      dialog.dataset.rev=rev;
      break;
    }
    case 'confirm-cancel': case 'confirm-retry':
      submit(control,()=>taskPost(value,action.slice(8),Number(dialog.dataset.rev)));break;
    case 'copy':
      navigator.clipboard.writeText(control.closest('.event').querySelector('.content').textContent)
        .then(()=>notify('Copied to clipboard.')).catch(()=>notify('Clipboard unavailable. Select the text to copy it.'));
      break;
  }
});
window.addEventListener('hashchange',navigate);
navigate();
refresh();
loadScene();
setInterval(()=>{ if(!fetching) refresh(); },2000);
