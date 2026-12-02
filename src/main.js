import './style.css';

const STORE = 'daily-fuel-v1';
const BASE_NUTRIENTS = [
  { id: 'calories', name: 'Calories', unit: 'kcal', required: true },
  { id: 'protein', name: 'Protein', unit: 'g', required: true },
  { id: 'carbs', name: 'Carbohydrates', unit: 'g' },
  { id: 'fat', name: 'Fat', unit: 'g' },
  { id: 'fibre', name: 'Fibre', unit: 'g' }
];
const todayKey = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
};
const uid = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random());
const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const fmt = n => Number(n || 0).toLocaleString(undefined,{maximumFractionDigits:1});
const blank = () => ({foods:[], nutrients:BASE_NUTRIENTS.map(x=>({...x})), days:{}, active:{date:todayKey(),entries:[]}});
function load() {
  try {
    const x = JSON.parse(localStorage.getItem(STORE));
    return x && Array.isArray(x.foods) && x.days && x.active ? {...blank(),...x} : blank();
  } catch { return blank(); }
}
let state = load();
let tab = 'today';
let modal = null;
let selectedDay = null;
let search = '';
let toastTimer;
function save() { localStorage.setItem(STORE,JSON.stringify(state)); }
function ensureToday() {
  const key=todayKey();
  if(state.active.date!==key) {
    if(state.active.entries.length) state.days[state.active.date] = snapshot(state.active);
    state.active={date:key,entries:[]}; save();
  }
}
function snapshot(active) {
  const totals = totalsFor(active.entries);
  return {date:active.date,entries:active.entries.map(e=>({...e})),totals,savedAt:new Date().toISOString()};
}
function totalsFor(entries) {
  const out={};
  for(const n of state.nutrients) out[n.id]=0;
  for(const e of entries) {
    const food=state.foods.find(f=>f.id===e.foodId);
    if(!food) continue;
    for(const n of state.nutrients) out[n.id]=(out[n.id]||0)+num(food.values?.[n.id])*num(e.qty);
  }
  return out;
}
function iconFor(name) {
  const s=name.toLowerCase();
  if(/egg/.test(s)) return '🥚';
  if(/rice/.test(s)) return '🍚';
  if(/chana|pea|bean|soya|soy/.test(s)) return '🫘';
  if(/milk|curd|yog|paneer/.test(s)) return '🥛';
  if(/chicken|mutton|fish|meat/.test(s)) return '🍗';
  if(/peanut|almond|nut/.test(s)) return '🥜';
  if(/protein|creatine|gain/.test(s)) return '🥤';
  if(/banana|fruit/.test(s)) return '🍌';
  return '🍽️';
}
function dateLabel(key,opts={weekday:'short',month:'short',day:'numeric'}) {
  const [y,m,d]=key.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString(undefined,opts);
}
function showToast(message) {
  const el=document.querySelector('#toast');
  if(!el) return;
  el.textContent=message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2100);
}
function render() {
  ensureToday();
  const app=document.querySelector('#app');
  const totals=totalsFor(state.active.entries);
  const protein=totals.protein||0, calories=totals.calories||0;
  app.innerHTML=`
    <header class="topbar">
      <div class="brand"><div class="brand-mark">df</div><div><div class="brand-name">daily fuel</div><div class="brand-sub">YOUR PERSONAL NUTRITION LOG</div></div></div>
      <button class="icon-btn" data-action="settings" aria-label="Settings">⋯</button>
    </header>
    <main>
      ${tab==='today'?todayView(totals,protein,calories):tab==='library'?libraryView():historyView()}
    </main>
    <nav class="bottom-nav">
      <button class="nav-item ${tab==='today'?'active':''}" data-tab="today"><span>◷</span><small>Today</small></button>
      <button class="nav-item ${tab==='library'?'active':''}" data-tab="library"><span>▦</span><small>Library</small></button>
      <button class="nav-item ${tab==='history'?'active':''}" data-tab="history"><span>▥</span><small>History</small></button>
    </nav>
    <div id="toast" class="toast" role="status"></div>
    ${modal?modalView():''}
  `;
  bind();
}
function todayView(t,p,c) {
  const target=state.settings?.proteinTarget||100;
  const pct=Math.min(100,Math.round(p/target*100));
  const entries=state.active.entries;
  const grouped=[];
  for(const e of entries) {
    const f=state.foods.find(x=>x.id===e.foodId);
    if(!f) continue;
    let row=grouped.find(x=>x.foodId===e.foodId);
    if(!row) {row={foodId:e.foodId,name:f.name,qty:0,values:f.values};grouped.push(row);}
    row.qty+=num(e.qty);
  }
  return `
    <section class="page-head"><div><p class="eyebrow">${dateLabel(todayKey(),{weekday:'long',month:'long',day:'numeric'})}</p><h1>Today's intake<span class="period">.</span></h1><p class="muted">A little progress, one meal at a time.</p></div><div class="date-chip">TODAY</div></section>
    <section class="summary-card">
      <div class="summary-top"><div><span class="label-light">PROTEIN CONSUMED</span><div class="protein-number">${fmt(p)}<span>g</span></div></div><div class="ring" style="--progress:${pct*3.6}deg"><div class="ring-inner"><strong>${pct}%</strong><small>of goal</small></div></div></div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="summary-bottom"><span>${fmt(Math.max(0,target-p))} g to your ${target} g goal</span><span>${fmt(c)} kcal</span></div>
    </section>
    <section class="section-block">
      <div class="section-title"><div><h2>Quick add</h2><p class="muted">Tap a food to log one serving</p></div><button class="text-action" data-action="go-library">Manage library ↗</button></div>
      ${state.foods.length?'<div class="food-grid">'+state.foods.slice(0,8).map(foodTile).join('')+'</div>':emptyState('Your library is empty','Add the foods and supplements you use most often.','Add your first item','add-food')}
    </section>
    <section class="section-block log-section">
      <div class="section-title"><div><h2>Today's log</h2><p class="muted">${entries.length} serving entries</p></div>${entries.length?'<button class="text-action" data-action="reset">Reset day</button>':''}</div>
      ${grouped.length?'<div class="log-list">'+grouped.map(g=>`
        <div class="log-row"><div class="food-emoji">${iconFor(g.name)}</div><div class="log-info"><strong>${esc(g.name)}</strong><small>${fmt(g.qty)} × serving</small></div><div class="log-numbers"><strong>${fmt(num(g.values.protein)*g.qty)} g</strong><small>${fmt(num(g.values.calories)*g.qty)} kcal</small></div><button class="qty-btn" data-action="adjust" data-id="${g.foodId}" aria-label="Adjust ${esc(g.name)}">±</button></div>`).join('')+'</div>':emptyState('Nothing logged yet','Your quick-add foods will appear here when you tap them.')}
    </section>
    <section class="nutrient-section"><div class="section-title"><div><h2>Nutrient totals</h2><p class="muted">Everything logged today</p></div></div><div class="nutrient-grid">${state.nutrients.map(n=>`<div class="nutrient-tile"><span>${esc(n.name)}</span><strong>${fmt(t[n.id]||0)}<small> ${esc(n.unit)}</small></strong></div>`).join('')}</div></section>
    <button class="finish-btn" data-action="finish" ${entries.length?'':'disabled'}><span>Finish day</span><span>Save daily record ↗</span></button>
  `;
}
function foodTile(f) {
  const qty=state.active.entries.filter(e=>e.foodId===f.id).reduce((a,e)=>a+num(e.qty),0);
  return `<button class="food-tile ${qty?'has-qty':''}" data-action="add" data-id="${f.id}"><span class="tile-emoji">${iconFor(f.name)}</span><span class="tile-copy"><strong>${esc(f.name)}</strong><small>${fmt(f.values.protein||0)}g protein · ${fmt(f.values.calories||0)} kcal</small></span><span class="add-circle">${qty?fmt(qty):'+'}</span></button>`;
}
function libraryView() {
  const foods=state.foods.filter(f=>f.name.toLowerCase().includes(search.toLowerCase()));
  return `
    <section class="page-head"><div><p class="eyebrow">YOUR PERSONAL DATABASE</p><h1>Food library<span class="period">.</span></h1><p class="muted">Your regular foods, ready in one tap.</p></div></section>
    <div class="library-actions"><button class="primary-btn" data-action="add-food">＋ Add item</button><button class="secondary-btn" data-action="add-nutrient">＋ Add nutrient</button></div>
    <label class="search-box"><span>⌕</span><input id="food-search" placeholder="Search your foods..." value="${esc(search)}"></label>
    <div class="library-list">${foods.length?foods.map(f=>`<div class="library-row"><div class="food-emoji large">${iconFor(f.name)}</div><div class="log-info"><strong>${esc(f.name)}</strong><small>1 ${esc(f.servingUnit)} · ${fmt(f.values.protein||0)}g protein · ${fmt(f.values.calories||0)} kcal</small></div><button class="mini-icon" data-action="edit-food" data-id="${f.id}">✎</button><button class="mini-icon danger" data-action="delete-food" data-id="${f.id}">×</button></div>`).join(''):'<div class="empty-card"><div class="empty-icon">⌕</div><strong>No foods found</strong><p>Try another search or add a new item.</p></div>'}</div>
    <div class="hint-card"><span>✳</span><p><strong>Keep it personal.</strong> Add the foods you actually eat, with the serving size and nutrition values from your own labels or measurements.</p></div>
  `;
}
function historyView() {
  const dates=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');});
  const records=dates.map(d=>state.days[d]||(state.active.date===d&&state.active.entries.length?snapshot(state.active):null));
  const max=Math.max(100,...records.map(r=>r?.totals?.protein||0));
  const avg=records.filter(Boolean).length?records.reduce((a,r)=>a+(r?.totals?.protein||0),0)/records.filter(Boolean).length:0;
  const current=selectedDay?state.days[selectedDay]||(state.active.date===selectedDay?snapshot(state.active):null):null;
  return `
    <section class="page-head"><div><p class="eyebrow">YOUR CONSISTENCY, AT A GLANCE</p><h1>History<span class="period">.</span></h1><p class="muted">Small steps add up over time.</p></div></section>
    <section class="history-card"><div class="section-title"><div><h2>Protein this week</h2><p class="muted">Last 7 days · grams</p></div><span class="trend-icon">↗</span></div><div class="chart">${dates.map((d,i)=>{const val=records[i]?.totals?.protein||0;return `<button class="chart-col ${selectedDay===d?'selected':''}" data-action="select-day" data-day="${d}"><div class="bar-wrap"><div class="bar-value">${val?fmt(val):''}</div><div class="bar" style="height:${val?Math.max(5,val/max*100):3}%"></div></div><small>${dateLabel(d,{weekday:'short'})}</small></button>`;}).join('')}</div><div class="avg-row"><div><span class="muted">Daily average</span><strong>${fmt(avg)} <small>g protein</small></strong></div><div><span class="muted">Days recorded</span><strong>${records.filter(Boolean).length} <small>/ 7</small></strong></div></div></section>
    <section class="section-block"><div class="section-title"><div><h2>Daily records</h2><p class="muted">Select a day to inspect what you ate.</p></div></div><div class="record-list">${records.map((r,i)=>`<button class="record-row ${selectedDay===dates[i]?'chosen':''}" data-action="select-day" data-day="${dates[i]}"><div class="record-date"><strong>${dateLabel(dates[i],{weekday:'short'})}</strong><small>${dateLabel(dates[i],{month:'short',day:'numeric'})}</small></div><div class="record-value"><strong>${r?fmt(r.totals.protein||0)+' g':'—'}</strong><small>${r?fmt(r.totals.calories||0)+' kcal':'Not logged'}</small></div><span class="chevron">›</span></button>`).join('')}</div></section>
    ${current?'<section class="history-card selected-record"><div class="section-title"><div><h2>'+dateLabel(selectedDay,{weekday:'long',month:'long',day:'numeric'})+'</h2><p class="muted">Saved food entries</p></div><button class="mini-icon" data-action="clear-selection">×</button></div>'+(current.entries.length?current.entries.map(e=>{const f=state.foods.find(x=>x.id===e.foodId);return f?'<div class="record-food"><span>'+iconFor(f.name)+' '+esc(f.name)+'</span><strong>'+fmt(e.qty)+' ×</strong></div>':''}).join(''):'<p class="muted">No entries saved for this day.</p>')+'<div class="record-total">Protein <strong>'+fmt(current.totals.protein||0)+' g</strong></div></section>':''}
  `;
}
function emptyState(title,desc,action,kind) {
  return `<div class="empty-card"><div class="empty-icon">＋</div><strong>${title}</strong><p>${desc}</p>${action?'<button class="text-action" data-action="'+kind+'">'+action+' ↗</button>':''}</div>`;
}
function modalView() {
  if(modal.type==='food') {
    const f=modal.food||{name:'',servingAmount:'1',servingUnit:'serving',values:{}};
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-label="Food details"><div class="modal-handle"></div><div class="modal-head"><div><p class="eyebrow">${modal.food?'EDIT FOOD':'NEW LIBRARY ITEM'}</p><h2>${modal.food?'Edit food':'Add a food'}</h2></div><button class="mini-icon" data-action="close-modal">×</button></div><form id="food-form"><label class="field-label">Food name<input name="name" required maxlength="50" placeholder="e.g. Boiled egg" value="${esc(f.name)}"></label><div class="field-pair"><label class="field-label">Serving amount<input name="servingAmount" type="number" min="0.01" step="any" required value="${esc(f.servingAmount)}"></label><label class="field-label">Serving unit<input name="servingUnit" required maxlength="20" placeholder="piece, g, scoop..." value="${esc(f.servingUnit)}"></label></div><div class="field-label nutrient-label">NUTRITION PER SERVING</div><div class="form-nutrients">${state.nutrients.map(n=>`<label class="field-label">${esc(n.name)} <small>${esc(n.unit)}</small><input name="nutrient-${n.id}" type="number" min="0" step="any" placeholder="0" value="${f.values[n.id]??''}" ${n.required?'required':''}></label>`).join('')}</div><div class="modal-actions"><button type="button" class="secondary-btn" data-action="close-modal">Cancel</button><button type="submit" class="primary-btn">Save item</button></div></form></section></div>`;
  }
  if(modal.type==='nutrient') return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true"><div class="modal-handle"></div><div class="modal-head"><div><p class="eyebrow">CUSTOMISE YOUR TRACKER</p><h2>Add a nutrient</h2></div><button class="mini-icon" data-action="close-modal">×</button></div><form id="nutrient-form"><label class="field-label">Nutrient name<input name="name" required maxlength="30" placeholder="e.g. Sodium"></label><label class="field-label">Unit<input name="unit" required maxlength="10" placeholder="mg, g, IU..."></label><div class="modal-actions"><button type="button" class="secondary-btn" data-action="close-modal">Cancel</button><button type="submit" class="primary-btn">Add nutrient</button></div></form></section></div>`;
  }
  if(modal.type==='adjust') return `<div class="modal-backdrop" data-action="close-modal"><section class="modal compact" role="dialog" aria-modal="true"><div class="modal-handle"></div><div class="modal-head"><div><p class="eyebrow">DAILY QUANTITY</p><h2>Adjust serving count</h2></div><button class="mini-icon" data-action="close-modal">×</button></div><form id="adjust-form"><label class="field-label">Number of servings<input name="qty" type="number" min="0" step="any" value="${modal.qty}" required></label><div class="modal-actions"><button type="button" class="secondary-btn" data-action="close-modal">Cancel</button><button type="submit" class="primary-btn">Update</button></div></form></section></div>`;
  if(modal.type==='settings') return `<div class="modal-backdrop" data-action="close-modal"><section class="modal compact" role="dialog" aria-modal="true"><div class="modal-handle"></div><div class="modal-head"><div><p class="eyebrow">YOUR DAILY TARGET</p><h2>Settings</h2></div><button class="mini-icon" data-action="close-modal">×</button></div><form id="settings-form"><label class="field-label">Protein goal (g)<input name="proteinTarget" type="number" min="1" max="500" value="${state.settings?.proteinTarget||100}" required></label><p class="muted small">Your food library and daily history are stored on this device.</p><div class="modal-actions"><button type="button" class="secondary-btn" data-action="close-modal">Close</button><button type="submit" class="primary-btn">Save target</button></div></form></section></div>`;
  return '';
}
function bind() {
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;render();}));
  document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',e=>{
    const a=b.dataset.action,id=b.dataset.id;
    if(a==='add'){const f=state.foods.find(x=>x.id===id);if(f){state.active.entries.push({id:uid(),foodId:id,qty:1});save();render();}}
    if(a==='go-library'){tab='library';render();}
    if(a==='add-food'){modal={type:'food'};render();}
    if(a==='edit-food'){modal={type:'food',food:state.foods.find(x=>x.id===id)};render();}
    if(a==='delete-food'){if(confirm('Delete this food from your library? Past saved totals will remain unchanged.')){state.foods=state.foods.filter(x=>x.id!==id);save();render();}}
    if(a==='add-nutrient'){modal={type:'nutrient'};render();}
    if(a==='adjust'){const q=state.active.entries.filter(x=>x.foodId===id).reduce((n,x)=>n+num(x.qty),0);modal={type:'adjust',foodId:id,qty:q};render();}
    if(a==='reset'){if(confirm('Clear today’s unsaved food entries? Saved days will not be affected.')){state.active.entries=[];save();render();}}
    if(a==='finish'){if(!state.active.entries.length)return;if(!confirm('Save today’s totals and start a fresh day?'))return;const prior=state.days[state.active.date];const combined=[...(prior?.entries||[]),...state.active.entries];state.days[state.active.date]=snapshot({date:state.active.date,entries:combined});state.active={date:state.active.date,entries:[]};save();showToast('Day saved to your history');render();}
    if(a==='settings'){modal={type:'settings'};render();}
    if(a==='close-modal'){if(e.target===b||b.classList.contains('mini-icon')||b.classList.contains('secondary-btn')){modal=null;render();}}
    if(a==='select-day'){selectedDay=b.dataset.day;render();}
    if(a==='clear-selection'){selectedDay=null;render();}
  }));
  const searchEl=document.querySelector('#food-search');
  if(searchEl) searchEl.addEventListener('input',e=>{const pos=e.target.selectionStart;search=e.target.value;const list=document.querySelector('.library-list');const foods=state.foods.filter(f=>f.name.toLowerCase().includes(search.toLowerCase()));list.innerHTML=foods.length?foods.map(f=>`<div class="library-row"><div class="food-emoji large">${iconFor(f.name)}</div><div class="log-info"><strong>${esc(f.name)}</strong><small>1 ${esc(f.servingUnit)} · ${fmt(f.values.protein||0)}g protein · ${fmt(f.values.calories||0)} kcal</small></div><button class="mini-icon" data-action="edit-food" data-id="${f.id}">✎</button><button class="mini-icon danger" data-action="delete-food" data-id="${f.id}">×</button></div>`).join(''):'<div class="empty-card"><strong>No foods found</strong></div>';bindActionsOnly();e.target.focus();e.target.setSelectionRange(pos,pos);});
  const foodForm=document.querySelector('#food-form');
  if(foodForm) foodForm.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(foodForm);const values={};for(const n of state.nutrients)values[n.id]=num(fd.get('nutrient-'+n.id));const old=modal.food;const food={id:old?.id||uid(),name:fd.get('name').trim(),servingAmount:num(fd.get('servingAmount')),servingUnit:fd.get('servingUnit').trim(),values};if(old)state.foods=state.foods.map(x=>x.id===old.id?food:x);else state.foods.push(food);save();modal=null;render();showToast(old?'Food updated':'Added to your library');});
  const nutrientForm=document.querySelector('#nutrient-form');
  if(nutrientForm) nutrientForm.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(nutrientForm);const name=fd.get('name').trim();if(state.nutrients.some(n=>n.name.toLowerCase()===name.toLowerCase())){showToast('That nutrient already exists');return;}const id='custom_'+uid().replaceAll('-','').slice(0,8);state.nutrients.push({id,name,unit:fd.get('unit').trim()});state.foods.forEach(f=>f.values[id]=0);save();modal=null;render();showToast('Nutrient added to your tracker');});
  const adjustForm=document.querySelector('#adjust-form');
  if(adjustForm) adjustForm.addEventListener('submit',e=>{e.preventDefault();const qty=num(new FormData(adjustForm).get('qty'));state.active.entries=state.active.entries.filter(x=>x.foodId!==modal.foodId);if(qty>0)state.active.entries.push({id:uid(),foodId:modal.foodId,qty});save();modal=null;render();});
  const settingsForm=document.querySelector('#settings-form');
  if(settingsForm) settingsForm.addEventListener('submit',e=>{e.preventDefault();state.settings={...(state.settings||{}),proteinTarget:num(new FormData(settingsForm).get('proteinTarget'))};save();modal=null;render();});
}
function bindActionsOnly() {
  document.querySelectorAll('.library-list [data-action]').forEach(b=>b.addEventListener('click',()=>{const a=b.dataset.action,id=b.dataset.id;if(a==='edit-food'){modal={type:'food',food:state.foods.find(x=>x.id===id)};render();}if(a==='delete-food'&&confirm('Delete this food from your library?')){state.foods=state.foods.filter(x=>x.id!==id);save();render();}}));
}
render();
