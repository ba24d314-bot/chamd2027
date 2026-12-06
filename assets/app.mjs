import {library,groups} from './tools.mjs';
import {plans,money,today,validDate,matrix} from './matrix.mjs';
import {sample} from './sample.mjs';
import {support} from './contact.mjs';
import {$,esc,icon,plate,chart,nodeText,modal,current,initModal,read,write,remove,notify,actionButton,feedback,errorSlot,copyText} from './ui.mjs';
import {poster,chCard} from './exports.mjs';
import {initCommerce,setProfile,storedOrders,pendingId,restore,clearCheckoutMemory} from './commerce.mjs';
import {TAROT_DECK,getZodiacByDate,getZodiacCompatibility,openTarotModal,openZodiacModal,renderZodiacCard,mountTrustSection,startLiveActivityToast} from './tarot-zodiac.mjs';

const byId=new Map(library.map(t=>[t.id,t]));
const priority=['matrix','couple','year','saving','career','week'];
const ordered=[...priority.map(k=>byId.get(k)),...library.filter(x=>!priority.includes(x.id))];
const groupName=g=>groups.find(x=>x[0]===g)?.[1]||'';
let category='all',expanded=false,active=null,last=null,previous={},notebookTab='notes';
const favs=()=>{const v=read('favorites',[]);return Array.isArray(v)?v:[];};
const notes=()=>{const v=read('notes',[]);return Array.isArray(v)?v:[];};
const norm=s=>String(s).normalize('NFKC').toLocaleLowerCase('mn').trim();
const catChips=()=>[['all','Бүгд'],...groups.map(x=>[x[0],x[1]]),['saved','Сонгомол']];
const favLabel=(t,on)=>esc(t.title+(on?' хэрэгслийг сонгомлоос хасах':' хэрэгслийг сонгомолд хадгалах'));

function renderCatalog(){
 const f=favs(),q=norm($('search').value);
 $('filters').innerHTML=catChips().map(([id,label])=>`<button type="button" class="chip" aria-pressed="${id===category}" data-filter="${id}">${esc(label)}</button>`).join('');
 const found=ordered.filter(t=>(category==='all'||(category==='saved'?f.includes(t.id):t.g===category))&&(!q||norm([t.title,t.desc,groupName(t.g)].join(' ')).includes(q)));
 const items=expanded||q?found:found.slice(0,6);
 $('result-count').textContent=found.length?'Нийт '+found.length+' · Харагдаж буй '+items.length:'0 хэрэгсэл';
 $('catalog').innerHTML=items.length?items.map(t=>`<article class="tool-card"><button type="button" class="card-open" data-tool="${t.id}" aria-label="${esc(t.title)} хэрэгслийг нээх"><span class="card-art plate-${t.icon}">${plate(t.icon)}</span><span class="card-text"><span class="meta">${esc(groupName(t.g))}</span><strong>${esc(t.title)}</strong><span class="desc">${esc(t.desc)}</span></span></button><button type="button" class="fav" aria-pressed="${f.includes(t.id)}" aria-label="${favLabel(t,f.includes(t.id))}" data-fav="${t.id}">${icon('bookmark')}</button></article>`).join(''):
 `<div class="empty">${category==='saved'?'Картын баруун дээд талын тэмдэг дээр дарж сонгомол хэрэгслээ хадгална.':'Тохирох хэрэгсэл олдсонгүй.'} <button type="button" class="text-button" data-action="reset-filter">Бүх хэрэгслийг харах</button></div>`;
 const btn=$('show-more');btn.hidden=!!q||found.length<=6;btn.textContent=expanded?'Цөөнөөр харах':'Бүх '+found.length+' хэрэгслийг харах';
}

function renderPlans(){
 const features={
   single:[
     'Хувийн төв аркан, мөнгө, харилцааны тайлал',
     'Төрсөн орд ба 2027 оны зурхайн зураглал',
     '2027 оны 12 сарын нарийвчилсан хуудас',
     'HTML, A4 PDF, Story ба хураангуй PNG'
   ],
   couple:[
     'Хоёр хүний матриц ба Ордны нийцэл',
     'Харилцааны давуу тал ба сүүдэр талын тайлал',
     'Хосын 3 картны Таро дэлгэмэл',
     'Хамт ярилцах гүнзгий асуулт, дасгалууд'
   ],
   bundle:[
     'Хувийн болон хосын БҮХ тайлан + Ордны зурхай',
     '2027 оны 12 сарын бүрэн Таро дэлгэмэл',
     'Өөрийн 5 асуултад Таро + Аркан хариулт',
     'VIP алтан загвартай Story & PDF татах'
   ]
 };
 const badges={single:'Эхлэл',couple:'Хосуудад',bundle:'★ Хамгийн эрэлттэй · -32%'};
 const oldPrices={single:'',couple:'',bundle:'<span class="old-price">22,000₮</span>'};
 $('plan-grid').innerHTML=Object.entries(plans).map(([k,p])=>`
   <article class="plan-card ${k==='bundle'?'dark vip-card':''}">
     <span class="plan-badge">${badges[k]||''}</span>
     <h3>${esc(p.label)}</h3>
     <div class="price">${oldPrices[k]||''}${money(p.amount)}</div>
     <ul>${features[k].map(x=>'<li>'+esc(x)+'</li>').join('')}</ul>
     <button type="button" class="button ${k==='bundle'?'primary':'outline'}" data-buy="${k}">
       ${k==='bundle'?'VIP Бүтэн багц нээх':esc(p.label)+' сонгох'}
     </button>
   </article>
 `).join('');
}

function field(f,values){
 const v=values[f.id]??'',id=esc(f.id),req=f.optional?'':'required';
 let control='';
 if(f.type==='select')control=`<select name="${id}" ${req}><option value="">Сонгох</option>${f.options.map(x=>`<option ${v===x?'selected':''} value="${esc(x)}">${esc(x)}</option>`).join('')}</select>`;
 else if(f.type==='number')control=`<input type="number" inputmode="numeric" name="${id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${esc(v)}" placeholder="${f.min||0}" ${req}>`;
 else if(f.type==='date')control=`<input type="date" name="${id}" min="0001-01-01" max="${today()}" value="${esc(v)}" ${req}>`;
 else control=`<input name="${id}" maxlength="200" value="${esc(v)}" placeholder="${esc(f.placeholder||'')}" ${req}>`;
 return `<label>${esc(f.label)}${control}</label>`;
}

function openTool(id,again=false){
 const t=byId.get(id);if(!t)return;
 const values=again&&last?.tool===id?last.values:((id==='matrix'||id==='couple'||id==='year')?previous:{});
 active=t;
 modal('tool',groupName(t.g)+' · Үнэгүй',t.title,`<p class="intro">${esc(t.desc)}</p><form class="form" id="tool-form">${t.fields.map(f=>field(f,values)).join('')}
 <button class="button primary" type="submit">${t.fields.length?'Үр дүнгээ үзэх':'Нэг карт сугалах'}</button>${errorSlot}</form><details class="details"><summary>Аргачлал</summary><p>${esc(t.method)}</p></details>`);
}

let entryMode='matrix', entryResult=null;

function setEntryMode(mode){
  entryMode=mode;
  const couple=mode==='couple';
  for(const button of document.querySelectorAll('[data-entry-mode]')){
    button.setAttribute('aria-pressed',String(button.dataset.entryMode===mode));
  }
  $('entry-partner').hidden=!couple;
  $('entry-name2').disabled=!couple;
  $('entry-dob2').disabled=!couple;
  $('entry-dob2').required=couple;
  $('entry-error').textContent='';
}

function useEntryExample(mode){
  setEntryMode(mode);
  $('entry-name').value='Анужин';
  $('entry-dob').value=sample.dob;
  if(mode==='couple'){
    $('entry-name2').value='Тэмүүлэн';
    $('entry-dob2').value=sample.second;
  }
  $('entry-submit').focus({preventScroll:true});
}

function runTool(form){
  const fromEntry=form.id==='entry-form';
  const tool=fromEntry?byId.get(entryMode):active;
  if(!tool)return;
  function invalid(message){
    if(!fromEntry){feedback(message);return;}
    const slot=$('entry-error');slot.className='error-slot warn';slot.textContent=message;
  }
  const values={},data=new FormData(form);
  for(const f of tool.fields){
    const s=String(data.get(f.id)??'').trim();
    if(!s&&!f.optional){invalid('«'+f.label+'» талбарыг бөглөнө үү.');return;}
    if(f.type==='date'&&!validDate(s)){invalid('Төрсөн огноогоо шалгана уу.');return;}
    if(f.type==='select'&&!f.options.includes(s)){invalid('Сонголтоо шалгана уу.');return;}
    if(f.type==='number'){
      const n=Number(s);
      if(!Number.isFinite(n)||n<f.min||n>f.max||(f.step===1&&!Number.isInteger(n))){
        invalid('«'+f.label+'» талбарт зөв тоо оруулна уу.');return;
      }
      values[f.id]=n;
    }else values[f.id]=s;
  }
  if(values.dob){
    const name=String(data.get('name')??(previous.dob===values.dob?previous.name:'')??'').trim().slice(0,64);
    const name2=values.dob2?String(data.get('name2')??(previous.dob2===values.dob2?previous.name2:'')??'').trim().slice(0,64):'';
    Object.assign(values,{name,name2});
    previous={name,dob:values.dob,name2,dob2:values.dob2||''};
    setProfile(previous);
  }
  active=tool;
  last={tool:tool.id,values,result:tool.run(values)};
  if(fromEntry)entryResult=last;
  showResult(fromEntry);
}

function priorOrder(dob){
 if(!validDate(dob))return '';
 try{
  const id=(localStorage.getItem('chamd2027_paid_'+dob)||'').toUpperCase();
  return /^CH27-(?:[A-F0-9]{8}|[A-F0-9]{32}|[A-F0-9]{8}-(?:[A-F0-9]{4}-){3}[A-F0-9]{12})$/.test(id)?id:'';
 }catch{return '';}
}

function showResult(fromEntry=false){
  const {tool,result:r,values}=last,t=byId.get(tool);
  const isProfile=tool==='matrix'||tool==='couple';
  const z1=values.dob?getZodiacByDate(values.dob):null;
  const z2=values.dob2?getZodiacByDate(values.dob2):null;
  const zodiacBox=z1?(tool==='couple'&&z2
    ?`<div class="callout"><strong>Ордны нийцэл: ${esc(z1.name)} + ${esc(z2.name)} (${getZodiacCompatibility(z1,z2).score}%)</strong><p>${esc(getZodiacCompatibility(z1,z2).text)}</p></div>`
    :`<div class="callout"><strong>${esc(z1.name)} орд · ${esc(z1.element)} махбод · Ивээл чулуу: ${esc(z1.stone)}</strong><p>${esc(z1.desc)}</p></div>`
  ):'';
  const list=r.lines?.length?`<details class="details"><summary>${tool==='matrix'?'Тооцоог харах':'Дэлгэрэнгүй харах'}</summary><ul class="lines">${r.lines.map(l=>'<li>'+esc(l)+'</li>').join('')}</ul></details>`:'';
  let diagrams=r.chart?`<div class="chart-zone">${chart(r.chart,true)}<p class="caption" data-chart-caption aria-live="polite">${esc(nodeText(r.chart,'E'))}</p></div>`:'';
  if(fromEntry&&tool==='couple'){
    const profiles=[[values.dob,values.name||'Таны матриц'],[values.dob2,values.name2||'Хосын матриц']];
    diagrams='<div class="chart-zone pair-diagrams">'+profiles.map(([date,label])=>
      `<figure>${chart(matrix(date))}<figcaption>${esc(label)}</figcaption></figure>`).join('')+'</div>';
  }
  const prior=isProfile?priorOrder(values.dob):'';
  const recovery=prior?'<div class="callout"><strong>Өмнөх захиалга олдлоо</strong><p>Энэ төхөөрөмж дээр хадгалсан дугаараар төлсөн тайлангаа сэргээж болно.</p>'+actionButton('Өмнөх захиалгаа шалгах','previous-order')+'</div>':'';
  const plan=tool==='couple'?'couple':'single';
  const extra=isProfile?`<div class="callout"><strong>${tool==='couple'?'Хамтын дэлгэрэнгүй тайлан + Таро':'2027 оны дэлгэрэнгүй тайлан + Ордны зурхай'}</strong><p class="subtle">${esc(plans[plan].content)}</p><button class="text-button" data-buy="${plan}">Багцаа үзэх · ${money(plans[plan].amount)}</button></div>`:'';
  const readout=`<div class="readout"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><p class="question">${esc(r.next)}</p></div>`;
  const edit=fromEntry?actionButton('Огноогоо өөрчлөх','edit-entry'):actionButton(t.fields.length?'Хариугаа өөрчлөх':'Дахин сугалах','again');
  const buttons=`<div class="buttons">${actionButton('Дэвтэрт хадгалах','save-note','primary')}${r.chart?actionButton('Story PNG','free-story'):actionButton('Хуваалцах','share-result')}${actionButton('Таро сугалах','open-tarot')}${edit}</div>`;
  if(!fromEntry){
    modal('result',t.title+' · Үнэгүй','Таны хуудас',readout+zodiacBox+diagrams+list+buttons+recovery+extra);
    return;
  }
  const section=$('entry-result');
  const title=tool==='couple'?(values.name&&values.name2?values.name+' ба '+values.name2:'Та хоёрын матриц'):(values.name?values.name+' · Хувийн матриц':'Таны хувийн матриц');
  const meta=tool==='couple'?`${z1.name} & ${z2.name} · Хосын нийцэл`:`${z1.name} орд · Төв аркан ${r.chart.E}`;
  section.innerHTML=`<header class="entry-result-head"><p class="kicker">${esc(meta)}</p><h2 tabindex="-1" id="entry-result-title">${esc(title)}</h2></header>
  <div class="result-grid">${diagrams}<div>${readout}${zodiacBox}${list}${buttons}</div></div>${recovery}${extra}`;
  section.hidden=false;
  $('entry-result-title').focus({preventScroll:true});
  section.scrollIntoView({block:'start'});
}

function notebook(tab=notebookTab){
 notebookTab=tab;const items=notes(),fs=favs(),orders=storedOrders();
 const tabs=[['notes','Тэмдэглэл',items.length],['favs','Сонгомол',fs.length],['orders','Захиалга',orders.length]];
 let c='';
 if(tab==='notes')c=items.length?items.map(n=>`<article class="note-card"><span class="meta">${esc(n.date)} · ${esc(byId.get(n.tool)?.title||'Тэмдэглэл')}</span><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p><p>${esc(n.next)}</p>${n.lines?.length?`<ul class="lines">${n.lines.map(l=>'<li>'+esc(l)+'</li>').join('')}</ul>`:''}<form class="form note-reply" data-note-id="${esc(n.id)}"><label>Миний хариулт<textarea name="reply" rows="2" maxlength="1000" placeholder="Энэ асуултын талаар юу бодсоноо бичээрэй.">${esc(n.reply||'')}</textarea></label><button type="submit" class="text-button">Хариултаа хадгалах</button></form><button type="button" class="text-button" data-remove-note="${esc(n.id)}">Устгах</button></article>`).join(''):'<p class="empty">Хэрэгслийн үр дүн дээр «Дэвтэрт хадгалах» товчийг дараарай. Энд таны хадгалсан хуудас харагдана.</p>';
 if(tab==='favs')c=fs.length?fs.map(id=>byId.get(id)).filter(Boolean).map(t=>`<div class="note-card menu-pill"><button type="button" class="text-button" data-tool="${t.id}">${esc(t.title)}</button><button type="button" class="text-button" data-fav="${t.id}">Хасах</button></div>`).join(''):'<p class="empty">Судлах сан дахь хавчуургын тэмдгээр сонгомол хэрэгслээ хадгална.</p>';
 if(tab==='orders')c=(pendingId()?`<p class="callout"><button class="text-button" data-action="pending">Одоогийн нэхэмжлэлийг нээх</button></p>`:'')+(orders.length?orders.map(o=>`<article class="note-card"><span class="meta">${o.status==='paid'?'Баталгаажсан':'Нэхэмжлэл үүссэн'}</span><h3>${esc(plans[o.plan]?.label||'Тайлан')}</h3><p class="order-code">${esc(o.id)}</p><button class="text-button" data-restore-id="${esc(o.id)}">Төлөв шалгаж тайлан нээх</button></article>`).join(''):'<p class="empty">Энэ хөтөчид хадгалсан захиалга алга. Өмнөх захиалгын дугаараар өөр төхөөрөмжөөс сэргээж болно.</p>')+`<div class="buttons">${actionButton('Захиалгын дугаараар сэргээх','restore','primary')}</div>`;
 modal('notebook','Энэ хөтөчид хадгалсан','Миний дэвтэр',`<div class="tabs">${tabs.map(([key,s,n])=>`<button type="button" class="chip" data-notebook-tab="${key}" aria-pressed="${tab===key}">${esc(s)} · ${n}</button>`).join('')}</div>${c}`);
}

function saveNote(){
 if(!last)return;const n=notes(),r=last.result;
 const lines=Array.isArray(r.lines)?r.lines:[];if(n.some(x=>x.tool===last.tool&&x.title===r.title&&x.text===r.text&&x.next===r.next&&JSON.stringify(x.lines||[])===JSON.stringify(lines))){notify('Энэ хуудас дэвтэрт хадгалагдсан байна.');return;}
 if(n.length>=100){notify('Дэвтэр 100 хуудастай болсон. Шинэ хуудас нэмэхийн өмнө хуучнаас хасна уу.');return;}
 const id=globalThis.crypto?.randomUUID?.()||String(Date.now());write('notes',[{id,tool:last.tool,title:r.title,text:r.text,next:r.next,lines,date:today()},...n]);notify('Миний дэвтэрт хадгаллаа.');
}

const publishedSample=()=>/^https?:$/.test(location.protocol)&&!document.documentElement.hasAttribute('data-offline-preview');
async function shareSample(){
 if(!publishedSample())return;
 const url=new URL(location.pathname,location.origin);url.hash='sample-read';
 const payload={title:'CHAMD2027 · Жишээ тайлан',text:'Зохиомол жишээн дээр төв аркан, нэг сарын хуудас, хосын тайллыг уншаарай.',url:url.href};
 if(navigator.share){try{await navigator.share(payload);return;}catch(e){if(e.name==='AbortError')return;}}
 await copyText(url.href);
}

function openSample(idx=0){
 const names=['Төв аркан','Сарын хуудас','Хамтын сэдэв'];
 modal('sample','Зохиомол жишээ · Анужин','Тайлангаас сөхөхөд',`<p class="intro">${idx===2?'Хоёр жишээ огноо · 1999.08.14 ба 1997.03.22':'Жишээ огноо · 1999.08.14'}. Худалдан авах тайлангийн тооцоо, загвараар бэлдсэн хэсгээс уншаарай.</p><div class="tabs">${names.map((n,i)=>`<button type="button" class="chip" aria-pressed="${i===idx}" data-sample-tab="${i}">${esc(n)}</button>`).join('')}</div>${idx===0?'<div class="chart-zone">'+chart(sample.chart)+'</div>':''}${chCard(sample.tabs[idx])}<div class="buttons"><button class="button primary" type="button" data-tool="${idx===2?'couple':'matrix'}">Өөрийн матрицыг үзэх</button>${publishedSample()?actionButton('Жишээний холбоос хуваалцах','share-sample'):''}</div>`);
}

function privacy(confirm=false){
 modal('privacy','Өгөгдөл ба хадгалалт','Мэдээллээ удирдах',`<article class="note-card"><h3>Үнэгүй хэрэгсэл</h3><p>Асуулгын хариу, тооцоо хөтөч дээр боловсруулагдана. Хадгалсан үр дүн болон сонгомол хэрэгслүүд энэ төхөөрөмжийн дэвтэрт үлдэнэ.</p></article>
 <article class="note-card"><h3>QPay захиалга</h3><p>Захиалга хийхэд сайт багц, дүн, дугаар, дуудах нэр, төрсөн огноог хадгална. Wire-д төлбөрийн дүн, багц, дугаар очно. Хүлээгдэж буй захиалгын бичлэг 24 цаг, баталгаажсан захиалгын бичлэг баталгаажуулснаас хойш 30 хоног хадгалагдана.</p><p>Захиалгын дугаар, багц энэ хөтөчид үлдэнэ. Дуусаагүй захиалгын огноо, QR энэ табын сессэд хадгагдана. Багцын асуултуудаа HTML эсвэл PDF болгон татаж авч болно.</p></article>
 <article class="note-card"><h3>Энэ төхөөрөмжийн дэвтэр</h3><p>Цэвэрлэхэд тэмдэглэл, сонгомол хэрэгсэл, захиалгын дотоод жагсаалт, сессийн асуулт ба нэхэмжлэл арилна. Дараа нь сэргээх захиалгын дугаараа эхлээд хуулж аваарай.</p>${confirm?'<div class="buttons">'+actionButton('Төхөөрөмжөөс цэвэрлэх','clear-confirm','primary')+actionButton('Болих','privacy')+'</div>':'<button class="text-button" data-action="clear-ask">Дэвтрээ цэвэрлэх</button>'}</article>`);
}

async function shareResult(){
 if(!last)return;const r=last.result,text=byId.get(last.tool).title+'\n'+r.title+'\n'+r.text+'\n'+r.next;
 if(navigator.share){try{await navigator.share({title:'CHAMD2027',text});}catch(e){if(e.name!=='AbortError')await copyText(text);}}else await copyText(text);
}
 if(navigator.share){try{await navigator.share({title:'CHAMD2027',text});}catch(e){if(e.name!=='AbortError')await copyText(text);}}else await copyText(text);
}

function selectNode(key,el){
  const entry=el.closest('#entry-result')?entryResult:last;
  const m=entry?.result.chart;
  const box=el.closest('.chart-zone');
  if(!m||!box||!Object.hasOwn(m,key))return;
  box.querySelectorAll('.picked').forEach(n=>n.classList.remove('picked'));
  el.classList.add('picked');
  box.querySelector('[data-chart-caption]').textContent=nodeText(m,key);
}

document.addEventListener('click',e=>{
 if(e.target.closest('a[href="#sample-read"]')&&location.hash==='#sample-read'){e.preventDefault();openSample();return;}
 const node=e.target.closest('[data-node]');if(node){selectNode(node.dataset.node,node);return;}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.entryMode){setEntryMode(b.dataset.entryMode);return;}
 if(b.dataset.entryExample){useEntryExample(b.dataset.entryExample);return;}
 if(b.closest('#entry-result')&&entryResult){
   last=entryResult;active=byId.get(entryResult.tool);setProfile(entryResult.values);
 }
 if(b.dataset.tool){openTool(b.dataset.tool);return;}
 if(b.dataset.filter){category=b.dataset.filter;expanded=false;renderCatalog();document.querySelector('[data-filter="'+category+'"]')?.focus({preventScroll:true});return;}
 if(b.dataset.fav){const f=favs(),id=b.dataset.fav;write('favorites',f.includes(id)?f.filter(x=>x!==id):[...f,id]);renderCatalog();if(current().screen==='notebook'&&$('panel').open)notebook('favs');else{document.querySelector('[data-fav="'+id+'"]')?.focus({preventScroll:true});notify(f.includes(id)?'Сонгомлоос хаслаа.':'Сонгомолд хадгаллаа.');}return;}
 if(b.dataset.notebookTab){notebook(b.dataset.notebookTab);return;}
 if(b.dataset.removeNote){write('notes',notes().filter(n=>n.id!==b.dataset.removeNote));notebook('notes');return;}
 if(b.hasAttribute('data-sample-tab')){openSample(Number(b.dataset.sampleTab));return;}
 if(b.hasAttribute('data-draw-tarot')){
   const card=TAROT_DECK[Math.floor(Math.random()*TAROT_DECK.length)];
   $('tarot-spread').innerHTML=`<div class="tarot-revealed"><span class="kicker">Аркан ${esc(card.num)}</span><h3>${esc(card.name)}</h3><p>${esc(card.msg)}</p><p class="question">Зөвлөгөө: ${esc(card.advice)}</p></div>`;
   $('tarot-reading').innerHTML=`<div class="callout"><strong>2027 оны 12 сарын бүрэн Таро дэлгэмэл хэрэгтэй юу?</strong><p class="subtle">VIP Бүтэн багцад таны төрсөн огноо, орд болон 12 сарын Таро зураглал багтсан.</p><button type="button" class="text-button" data-buy="bundle">VIP Бүтэн багц үзэх →</button></div>`;
   return;
 }
 switch(b.dataset.action){
 case 'open-tarot':openTarotModal();break;
 case 'open-zodiac':openZodiacModal(previous.dob||'');break;
 case 'reset-filter':category='all';$('search').value='';expanded=false;renderCatalog();break;
 case 'notebook':notebook();break;case 'sample':openSample();break;case 'share-sample':shareSample();break;case 'save-note':saveNote();break;
 case 'previous-order':{const v=last?.values,id=v&&priorOrder(v.dob);if(id)restore(id,v);break;}
 case 'edit-entry':$('entry-form').closest('.entry-card').scrollIntoView({block:'center'});$('entry-dob').focus({preventScroll:true});break;
 case 'again':if(last){const t=byId.get(last.tool);if(t.fields.length)openTool(t.id,true);else{last.result=t.run({});showResult();}}break;
 case 'free-story':if(last?.result.chart){const m=last.result.chart;poster({center:m.E,year:m.yearCode,chart:m});}break;
 case 'share-result':shareResult();break;case 'privacy':privacy();break;case 'clear-ask':privacy(true);break;
 case 'clear-confirm':for(const k of ['notes','favorites','orders'])remove(k);for(const k of ['pending','questions'])remove(k,'tab');
  try{for(const key of Object.keys(localStorage))if(/^chamd2027_paid_\d{4}-\d{2}-\d{2}$/.test(key))localStorage.removeItem(key);}catch{}
  previous={};active=null;last=null;entryResult=null;$('entry-form').reset();setEntryMode('matrix');
  $('entry-result').hidden=true;$('entry-result').replaceChildren();clearCheckoutMemory();renderCatalog();privacy();notify('Төхөөрөмжийн дэвтэр цэвэрлэгдлээ.');break;
 }
});

document.addEventListener('keydown',e=>{const n=e.target.closest('[data-node]');if(n&&['Enter',' '].includes(e.key)){e.preventDefault();selectNode(n.dataset.node,n);}});

document.addEventListener('submit',e=>{
 const form=e.target;
 if(form.id==='zodiac-quick-form'){
   e.preventDefault();
   const zdob=String(new FormData(form).get('zdob')||'');
   if(validDate(zdob)){$('zodiac-result-box').innerHTML=renderZodiacCard(getZodiacByDate(zdob));}
   return;
 }
 if(form.id==='tool-form'||form.id==='entry-form'){e.preventDefault();runTool(form);return;}
 if(form.dataset.noteId){e.preventDefault();const reply=String(new FormData(form).get('reply')||'').trim().slice(0,1000);
  write('notes',notes().map(n=>n.id===form.dataset.noteId?{...n,reply}:n));notify('Таны хариултыг дэвтэрт хадгаллаа.');
 }
});

$('search').addEventListener('input',()=>{expanded=false;renderCatalog();});
$('show-more').addEventListener('click',()=>{expanded=!expanded;renderCatalog();if(!expanded)$('catalog-title').scrollIntoView({block:'start'});});
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
if(support.label && /^(https:\/\/|mailto:)/i.test(support.href))$('official-support').innerHTML=`<p class="callout"><a href="${esc(support.href)}" rel="noopener noreferrer">${esc(support.label)}</a></p>`;
$('sample-diagram').innerHTML=chart(sample.chart);
$('entry-dob').max=$('entry-dob2').max=today();

// Inject quick Tarot & Zodiac buttons into sample-row if available
const sampleRow=document.querySelector('.sample-row');
if(sampleRow && !sampleRow.querySelector('[data-action="open-tarot"]')){
  sampleRow.insertAdjacentHTML('beforeend',`
    <button type="button" data-action="open-tarot">✦ Таро сугалах</button>
    <button type="button" data-action="open-zodiac">♈ Орд шалгах</button>
  `);
}

initModal();initCommerce();renderPlans();renderCatalog();mountTrustSection();startLiveActivityToast();
function linkedSample(){if(location.hash==='#sample-read')openSample();}
window.addEventListener('hashchange',linkedSample);linkedSample();
