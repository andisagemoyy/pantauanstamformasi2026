/* Rencana SF Keberangkatan KA JAKK · GAPEKA 2026 */

/* Aturan data dibuat terpisah agar mudah diuji dan diubah. Tidak memakai server atau pustaka luar. */
globalThis.SFCore = (() => {
  const PAIRS = [
    /* GAPEKA 2026: [KA datang, KA berangkat, dinas, nama KA datang]. Dinas dari jam datang KA di JAKK:
       malam 00.00-09.00 · pagi 07.00-15.00 · siang 15.00-00.00 */
    ['53','54','malam','Brawijaya'],['25','26','malam','Muria'],['127','130','malam','Pangandaran'],['71F','64F','malam','Purwojaya'],['49','132','malam','Gajayana'],['15','16','malam','Argo Dwipangga'],['19','20','malam','Muria'],['3','2','malam','Anggrek'],['41','138','malam','Pandalungan'],['57','56','malam','Sembrani'],['125','126','malam','Batavia'],['61','60','malam','Manahan'],
    ['29','34','siang','Taksaka'],['137','42','siang','Parahyangan'],['13','14','siang','Argo Lawu'],['55','58','siang','Sembrani'],['1','4','siang','Anggrek'],['59','62','siang','Manahan'],['35','36','siang','Argo Anjasmoro'],['45','46','siang','Pandalungan 2'],['33','32','siang','Taksaka'],
    ['79F','80F','pagi','Gajayana Fakultatif'],['51','52','pagi','Brawijaya'],['17','18','pagi','Muria'],['133','50','pagi','Parahyangan'],['75F','76F','pagi','Borobudur']
  ].map(([incoming,outgoing,shift,name])=>({id:incoming+'-'+outgoing,incoming,outgoing,shift,name}));
  const normalize = value => String(value||'').toUpperCase().replace(/[\s.\-/]/g,'');
  const normalizeKA = value => String(value||'').toUpperCase().replace(/^(?:D\d+\/)?(?:KA\s*|R)/,'').replace(/^0+(?=\d)/,'').replace(/([0-9])A$/,'$1');
  const isCar = value => /^(?:K[123]\d{4,9}|M\d{4,9}|P\d{4,9}|B\d{4,9}|T\d{4,9})$/.test(normalize(value));
  const isLoco = value => /^(?:CC|BB)\d{6,10}$/.test(normalize(value));
  const isBaggage = value => /^B\d+$/.test(normalize(value));
  const uid = () => globalThis.crypto?.randomUUID?.() || 'c'+Date.now().toString(36)+Math.random().toString(36).slice(2);
  function parseVehicles(text) {
    const re=/\b(CC|BB|K|M|P|B|T)\s*(\d(?:[\d \t.-]*\d)?)(?![A-Z0-9])/gi;
    const cars=[],locos=[],invalid=[];
    for(const m of String(text).matchAll(re)){
      const code=normalize(m[1]+m[2]);
      if(isLoco(code)) locos.push(code); else if(isCar(code)) cars.push(code); else invalid.push(code);
    }
    return {cars,locos,invalid};
  }
  function parsePaste(text,fallbackPairId) {
    const source=String(text||'').trim();
    const headerRe=/\b(?:D\d+\s*\/\s*)?(?:R|KA\s*)?(\d{1,4})(F)?[A-EG-Z]?\s*[-–—:]\s*(?=[A-Z])/gi;
    const headers=[...source.matchAll(headerRe)];
    const chunks=headers.length?headers.map((m,i)=>({ka:normalizeKA(m[1]+(m[2]||'')),text:source.slice(m.index,headers[i+1]?.index??source.length)})):[{ka:null,text:source}];
    const entries=[],errors=[];
    for(const chunk of chunks){
      const pair=chunk.ka?PAIRS.find(p=>p.incoming===chunk.ka):PAIRS.find(p=>p.id===fallbackPairId);
      if(!pair){errors.push('KA '+(chunk.ka||'?')+' belum ada dalam daftar pasangan.');continue;}
      const parsed=parseVehicles(chunk.text);
      if(!parsed.cars.length){errors.push('KA '+pair.incoming+': tidak ditemukan nomor kereta yang lengkap.');continue;}
      if(parsed.invalid.length){errors.push('KA '+pair.incoming+': nomor tidak valid '+parsed.invalid.join(', ')+'. Perbaiki sumber lalu proses kembali.');continue;}
      if(parsed.locos.length>1){errors.push('KA '+pair.incoming+': ditemukan lebih dari satu lokomotif. Periksa sumber.');continue;}
      if(entries.some(e=>e.pair.id===pair.id)){errors.push('KA '+pair.incoming+' tercantum dua kali. Entri kedua dilewati.');continue;}
      entries.push({pair,raw:chunk.text.trim(),arrival:parsed.cars,arrivalLoco:parsed.locos[0]||''});
    }
    return {entries,errors};
  }
  function buildDeparture(pair,arrival){
    const ordered=arrival.slice().reverse().filter(code=>!(pair.outgoing==='138'&&isBaggage(code)));
    return ordered.map(code=>({id:uid(),code,origin:code,checked:false}));
  }
  function duplicates(codes){return [...new Set(codes.filter((code,i)=>code&&codes.indexOf(code)!==i))];}
  function issues(pair,record){
    const problems=[];
    if(!record?.departure?.length)return ['SF keberangkatan belum berisi kereta.'];
    if(record.departure.some(c=>!isCar(c.code)))problems.push('Ada nomor kereta kosong atau tidak valid.');
    const repeated=duplicates(record.departure.map(c=>normalize(c.code)));
    if(repeated.length)problems.push('Nomor kereta berulang: '+repeated.join(', ')+'.');
    const hasB=record.departure.some(c=>isBaggage(c.code));
    if(pair.outgoing==='42'&&!hasB)problems.push('KA 42 wajib membawa bagasi. Isi nomor B dan pilih posisinya.');
    if(pair.outgoing==='138'&&hasB)problems.push('Bagasi harus dilepas dari rencana KA 138.');
    if(record.departureLoco&&!isLoco(record.departureLoco))problems.push('Nomor lokomotif keberangkatan tidak valid.');
    return problems;
  }
  function difference(source,target){
    const remaining=target.slice();return source.filter(code=>{const i=remaining.indexOf(code);if(i<0)return true;remaining.splice(i,1);return false;});
  }
  function changes(record){const target=record.departure.map(c=>c.code);return {removed:difference(record.arrival,target),added:difference(target,record.arrival)};}
  return {PAIRS,normalize,normalizeKA,isCar,isLoco,isBaggage,uid,parseVehicles,parsePaste,buildDeparture,duplicates,issues,changes};
})();

/* Penyimpanan lokal: IndexedDB untuk riwayat panjang; localStorage untuk migrasi/fallback. */
globalThis.SFLocalStore = (() => {
 const KEY='rencana-sf-jakk-2026-v1',clone=x=>JSON.parse(JSON.stringify(x));
 function create(env={}){
  const indexed=Object.hasOwn(env,'indexedDB')?env.indexedDB:globalThis.indexedDB,local=Object.hasOwn(env,'localStorage')?env.localStorage:globalThis.localStorage;
  let db=null,cache={version:1,records:{},archives:[]};
  function legacy(){try{const v=JSON.parse(local?.getItem(KEY)||'null');return v?.version===1&&v.records&&!Array.isArray(v.records)?{version:1,records:v.records,archives:Array.isArray(v.archives)?v.archives:[]}:clone(cache);}catch{return clone(cache);}}
  function flush(){if(!local)throw new Error('Penyimpanan tidak tersedia');local.setItem(KEY,JSON.stringify(cache));}
  function open(){return new Promise((resolve,reject)=>{const request=indexed.open('rencana-sf-jakk-2026',1);request.onupgradeneeded=()=>{const database=request.result;if(!database.objectStoreNames.contains('working'))database.createObjectStore('working',{keyPath:'key'});if(!database.objectStoreNames.contains('prints')){const prints=database.createObjectStore('prints',{keyPath:'id'});prints.createIndex('date','date',{unique:false});}};request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};request.onerror=()=>reject(request.error||new Error('Penyimpanan gagal dibuka'));request.onblocked=()=>reject(new Error('Penyimpanan sedang digunakan'));});}
  function read(name){return new Promise((resolve,reject)=>{const tx=db.transaction(name,'readonly'),request=tx.objectStore(name).getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);tx.onabort=()=>reject(tx.error||new Error('Pembacaan dibatalkan'));});}
  function write(records=[],prints=[]){return new Promise((resolve,reject)=>{const names=[];if(records.length)names.push('working');if(prints.length)names.push('prints');if(!names.length){resolve();return;}const tx=db.transaction(names,'readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Penyimpanan gagal'));tx.onabort=()=>reject(tx.error||new Error('Penyimpanan dibatalkan'));try{for(const [key,record] of records)tx.objectStore('working').put({key,record:clone(record)});for(const snapshot of prints)tx.objectStore('prints').put(clone(snapshot));}catch(error){tx.abort();reject(error);}});}
  async function init(){const old=legacy();if(!indexed){cache=old;return clone(cache);}try{db=await open();const [work,prints]=await Promise.all([read('working'),read('prints')]);const knownWorking=new Set(work.map(row=>row.key));cache={version:1,records:Object.fromEntries(work.filter(row=>!row.deleted&&row.record).map(row=>[row.key,row.record])),archives:prints};const addedRecords=[],addedPrints=[];for(const [key,record] of Object.entries(old.records))if(!knownWorking.has(key)){cache.records[key]=record;addedRecords.push([key,record]);}const known=new Set(cache.archives.map(a=>a.id));for(const snapshot of old.archives)if(snapshot?.id&&!known.has(snapshot.id)){known.add(snapshot.id);cache.archives.push(snapshot);addedPrints.push(snapshot);}await write(addedRecords,addedPrints);return clone(cache);}catch{db?.close();db=null;cache=old;return clone(cache);}}
  async function putWorking(key,record){const copy=clone(record);if(db){await write([[key,copy]],[]);cache.records[key]=copy;}else{cache.records[key]=copy;flush();}}
  async function putPrint(snapshot){const copy=clone(snapshot);if(db){await write([],[copy]);cache.archives.push(copy);}else{cache.archives.push(copy);try{flush();}catch(error){cache.archives.pop();throw error;}}}
  async function merge(data){const records=Object.entries(data.records).map(([key,r])=>[key,clone(r)]),known=new Set(cache.archives.map(a=>a.id)),prints=data.archives.filter(a=>!known.has(a.id)).map(clone);if(db)await write(records,prints);for(const [key,record] of records)cache.records[key]=record;cache.archives.push(...prints);if(!db)flush();return clone(cache);}
  async function deleteWorking(keys){if(db)await new Promise((resolve,reject)=>{const tx=db.transaction('working','readwrite');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('Penghapusan gagal'));tx.onabort=()=>reject(tx.error||new Error('Penghapusan dibatalkan'));try{for(const key of keys)tx.objectStore('working').put({key,deleted:true});}catch(error){tx.abort();reject(error);}});for(const key of keys)delete cache.records[key];if(!db)flush();}
  return {init,putWorking,putPrint,merge,deleteWorking,mode:()=>db?'indexeddb':'localstorage'};
 }
 return {create};
})();

(async () => {
 'use strict';
 const C=globalThis.SFCore,store=globalThis.SFLocalStore.create(),get=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const logo='<img src="logo-kai.png" alt="Logo KAI">';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const today=['year','month','day'].map(type=>parts.find(p=>p.type===type).value).join('-');get('workDate').value=today;
 let state={version:1,records:{},archives:[]},dinas=null,pending=Promise.resolve(),carContext=null,toastTimer,printPrepared=false,viewedArchive=null;
 const date=()=>get('workDate').value||today,key=p=>date()+'|'+p.id,pairById=id=>C.PAIRS.find(p=>p.id===id),currentPairs=()=>C.PAIRS.filter(p=>p.shift===dinas);
 const formatDate=value=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00'));
 function addDay(value){const [year,month,day]=value.split('-').map(Number);return new Date(Date.UTC(year,month-1,day+1)).toISOString().slice(0,10);}
 const departureDate=(value=date(),shift=dinas)=>shift==='malam'?addDay(value):value;
 const scheduleLabel=(value,shift,departure=value)=>'DINAS '+shift.toUpperCase()+' · '+(departure!==value?'Dinas: '+formatDate(value)+' · Berangkat: '+formatDate(departure):formatDate(value));
 const formatTime=value=>new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
 function toast(text){clearTimeout(toastTimer);get('toast').textContent=text;get('toast').classList.add('show');toastTimer=setTimeout(()=>get('toast').classList.remove('show'),4500);}
 function showDialog(id){const d=get(id);if(d.open)return;if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');}
 function closeDialog(id){const d=get(id);if(typeof d.close==='function')d.close();else d.removeAttribute('open');}
 function normalizeRecord(p,record){
  const r=clone(record||{pairId:p.id,date:date(),raw:'',arrival:[],arrivalLoco:'',departureLoco:'',departure:[],notes:'',changes:[]});
  if(typeof r.manualText==='string'){const tokens=r.manualText.split(/[\n,;]+/).map(C.normalize).filter(Boolean);r.departureLoco=tokens.find(C.isLoco)||'';r.departure=tokens.filter(code=>!C.isLoco(code)).map(code=>({id:C.uid(),code,origin:code,checked:false}));delete r.manualText;}
  r.arrival=Array.isArray(r.arrival)?r.arrival:[];r.departure=Array.isArray(r.departure)?r.departure.map(c=>typeof c==='string'?{id:C.uid(),code:c,origin:c,checked:false}:{...c,id:c.id||C.uid()}):[];r.changes=Array.isArray(r.changes)?r.changes:[];
  if(p.outgoing==='42')r.departure=[...r.departure.filter(c=>!C.isBaggage(c.code)),...r.departure.filter(c=>C.isBaggage(c.code))];
  return r;
 }
 function working(p){return state.records[key(p)]||normalizeRecord(p);}
 function persist(p,r){r.pairId=p.id;r.date=date();r.updatedAt=new Date().toISOString();r=normalizeRecord(p,r);state.records[key(p)]=r;const savedKey=key(p),snapshot=clone(r);pending=pending.then(()=>store.putWorking(savedKey,snapshot)).then(()=>{get('saveStatus').textContent='Tersimpan otomatis di perangkat ini.';}).catch(()=>{get('saveStatus').textContent='Perubahan belum tersimpan. Unduh cadangan.';toast('Penyimpanan gagal. Unduh cadangan dari menu Rekap cetak.');});return r;}
 function warning(p,r){
  const cars=(r?.departure||[]).map(c=>c.code);if(!cars.length)return p.outgoing==='42'?'Bagasi belum diisi':'';
  const messages=[];if(cars.some(code=>!C.isCar(code)))messages.push('Periksa nomor');if(C.duplicates(cars).length)messages.push('Nomor berulang');if(p.outgoing==='42'&&!cars.some(C.isBaggage))messages.push('Bagasi belum diisi');if(p.outgoing==='138'&&cars.some(C.isBaggage))messages.push('Bagasi harus dilepas');return messages.join(' · ');
 }
 function printContent(p,r){const lines=[r?.departureLoco,...(r?.departure||[]).map(c=>c.code)].filter(Boolean);return lines.map(line=>'<span class="sf-line">'+esc(line)+'</span>').join('')+(p.outgoing==='42'&&!lines.some(C.isBaggage)?'<div class="bag-print-empty">B (BAGASI)<br>________________</div>':'');}
 function labelContent(p,r){return '<div class="ka-number">KA '+p.outgoing+'</div><div class="ka-origin">EX KA '+p.incoming+'</div>'+(p.name?'<div class="source-name">EX '+esc(p.name.toUpperCase())+'</div>':'')+'<div class="source-loco">'+(r?.arrivalLoco?'EX LOK<br>'+esc(r.arrivalLoco):'')+'</div><div class="ka-warning">'+esc(warning(p,r))+'</div>';}
 function bubble(p,car,bag=false){return '<button class="car-bubble '+(bag?'bag ':'')+(!C.isCar(car.code)?'invalid':'')+'" data-car="'+esc(car.id)+'" data-pair="'+p.id+'" title="Klik untuk ganti / lepas" aria-label="Kereta '+esc(car.code)+'; ganti atau lepas">'+esc(car.code)+'</button>';}
 function box(p,r,readOnly=false){
  const cars=r?.departure||[],bags=p.outgoing==='42'?cars.filter(c=>C.isBaggage(c.code)):[],normal=p.outgoing==='42'?cars.filter(c=>!C.isBaggage(c.code)):cars;
  const screen=readOnly?'':'<div class="sf-screen"><textarea class="paste-field" data-paste="'+p.id+'" aria-label="Paste SF kedatangan KA '+p.incoming+'" placeholder="Paste SF KA '+p.incoming+' di sini" rows="2" spellcheck="false"></textarea>'+(r?.departureLoco?'<button class="car-bubble loco" data-loco="'+p.id+'">'+esc(r.departureLoco)+'</button>':'')+'<div class="bubble-list">'+normal.map(car=>bubble(p,car)).join('')+'</div>'+(!normal.length?'<div class="empty-sf">Nomor kereta akan muncul di sini.</div>':'')+'<button class="add-car" data-add="'+p.id+'">+ Tambah kereta</button>'+((cars.length||r?.departureLoco)?'<div class="sf-card-actions"><button data-copy-sf="'+p.id+'">Salin SF</button><button class="clear-sf" data-clear-sf="'+p.id+'">Hapus SF</button></div>':'')+(p.outgoing==='42'?'<div class="bag-slot"><div class="bag-title">BAGASI KA 42 · PALING BELAKANG</div>'+(bags.length?bags.map(car=>bubble(p,car,true)).join(''):'<button class="empty-bag" data-bag-empty="'+p.id+'">+ Isi nomor bagasi B</button>')+'</div>':'')+'</div>';
  return '<article class="ka-box" data-box="'+p.id+'"><div class="ka-label">'+labelContent(p,r)+'</div><div class="sf-cell">'+screen+'<div class="sf-print">'+printContent(p,r)+'</div></div></article>';
 }
 function renderSheet(){if(!dinas)return;get('paper').dataset.printShift=dinas;get('paper').dataset.printCount=currentPairs().length;get('activeDinas').textContent='DINAS '+dinas.toUpperCase();get('sheetSubtitle').textContent=scheduleLabel(date(),dinas,departureDate());get('departureDateHint').textContent='Keberangkatan: '+formatDate(departureDate());get('departureDateHint').classList.toggle('hidden',dinas!=='malam');get('sheetGrid').innerHTML=currentPairs().map(p=>box(p,state.records[key(p)])).join('');}
 function enter(value){dinas=value;document.body.classList.remove('welcome-active');get('welcomeView').classList.add('hidden');get('workView').classList.remove('hidden');renderSheet();window.scrollTo({top:0,behavior:'auto'});}
 function pasteSF(text,fallbackId){
  const parsed=C.parsePaste(text,fallbackId),errors=parsed.errors.slice();let count=0;
  for(const entry of parsed.entries){if(entry.pair.shift!==dinas){errors.push('KA '+entry.pair.incoming+' ada di dinas '+entry.pair.shift+'.');continue;}const p=entry.pair,old=working(p),departure=C.buildDeparture(p,entry.arrival);if(p.outgoing==='42'&&!departure.some(c=>C.isBaggage(c.code)))departure.push(...old.departure.filter(c=>C.isBaggage(c.code)));persist(p,{pairId:p.id,date:date(),raw:entry.raw,arrival:entry.arrival,arrivalLoco:entry.arrivalLoco,departureLoco:'',departure,notes:'',changes:[]});count++;}
  if(count)renderSheet();toast(errors.length?errors.join(' '):count?count+' SF dibalik. Klik bubble untuk ganti / lepas.':'Tidak ditemukan nomor kereta yang lengkap.');
 }
 function logChange(r,type,details){r.changes.push({type,...details,at:new Date().toISOString()});}
 function openEditor(){const ctx=carContext,p=pairById(ctx.pairId),r=working(p),car=r.departure.find(c=>c.id===ctx.carId);get('carMenu').classList.add('hidden');get('carEditor').classList.remove('hidden');get('carError').textContent='';get('carCode').value=ctx.kind==='loco'?r.departureLoco||'':car?.code||'';get('carCode').placeholder=ctx.kind==='bag'?'Contoh: B00901':ctx.kind==='loco'?'Contoh: CC2061325':'Contoh: K101611';get('editorHint').textContent=ctx.kind==='bag'?'Nomor bagasi harus diawali B. Letaknya paling belakang.':ctx.kind==='add'?'Kereta baru ditambahkan paling belakang. Posisi bisa diubah lewat bubble.':'Isi nomor yang sebenarnya lalu tekan Simpan.';const available=ctx.kind==='bag'?(state.records[date()+'|31-138']?.arrival||[]).filter(C.isBaggage):[];get('bagCandidates').innerHTML=available.length?'Bagasi tercatat dari KA 31:<br>'+[...new Set(available)].map(code=>'<button class="btn" type="button" data-bag-candidate="'+esc(code)+'">'+esc(code)+'</button>').join(''):'';get('carCode').focus();get('carCode').select();}
 function openCar(pairId,carId,kind='car'){const p=pairById(pairId),r=working(p),car=r.departure.find(c=>c.id===carId);if(kind==='car'&&!car)return;carContext={pairId,carId,kind};get('carTitle').textContent=kind==='bag'?'Bagasi KA 42':kind==='add'?'Tambah kereta':kind==='loco'?r.departureLoco:car.code;get('carSubtitle').textContent='KA '+p.outgoing+(car?' · Posisi '+(r.departure.indexOf(car)+1):'');get('carError').textContent='';get('carMenu').classList.remove('hidden');get('carEditor').classList.add('hidden');const index=r.departure.indexOf(car),normalCount=p.outgoing==='42'?r.departure.filter(c=>!C.isBaggage(c.code)).length:r.departure.length,locked=kind==='loco'||(p.outgoing==='42'&&car&&C.isBaggage(car.code));get('moveUpBtn').disabled=locked||index<=0;get('moveDownBtn').disabled=locked||index>=normalCount-1;showDialog('carDialog');if(kind==='bag'||kind==='add')openEditor();}
 function archiveSnapshot(source=null){
  if(source)return {...clone(source),id:C.uid(),createdAt:new Date().toISOString(),sourceId:source.id,event:'reprint_requested'};
  return {version:1,id:C.uid(),date:date(),departureDate:departureDate(),shift:dinas,createdAt:new Date().toISOString(),event:'print_requested',pairs:currentPairs().map(p=>{const r=working(p);return {id:p.id,incoming:p.incoming,outgoing:p.outgoing,name:p.name,arrival:r.arrival.slice(),arrivalLoco:r.arrivalLoco||'',departureLoco:r.departureLoco||'',cars:r.departure.map(c=>c.code),notes:r.notes||'',changes:clone(r.changes),warning:warning(p,r)};})};
 }
 async function saveArchive(source=null){await pending;const snapshot=archiveSnapshot(source);await store.putPrint(snapshot);state.archives.push(clone(snapshot));return snapshot;}
 function archivedRecord(item){return {arrival:item.arrival||[],arrivalLoco:item.arrivalLoco||'',departureLoco:item.departureLoco||'',departure:(item.cars||[]).map((code,i)=>({id:'arch-'+i,code})),notes:item.notes||''};}
 function archivePrintMarkup(a){return '<section class="paper" data-print-shift="'+esc(a.shift)+'" data-print-count="'+a.pairs.length+'"><header class="sheet-header"><div><h1>RENCANA SF KEBERANGKATAN KA JAKK</h1><p class="sheet-subtitle">'+esc(scheduleLabel(a.date,a.shift,a.departureDate||a.date))+'</p></div><div class="sheet-logo">'+logo+'</div></header><div class="sheet-grid">'+a.pairs.map(item=>box(pairById(item.id)||item,archivedRecord(item),true)).join('')+'</div><footer class="sheet-footer">Urutan dari depan ke belakang rangkaian.</footer></section>';}
 async function requestPrint(source=null){get('printBtn').disabled=true;try{const snapshot=await saveArchive(source);printPrepared=true;if(source){get('archivePrintView').innerHTML=archivePrintMarkup(snapshot);document.body.classList.add('print-archive');closeDialog('archiveDialog');}else document.body.classList.remove('print-archive');toast('Salinan SF tersimpan di Rekap cetak.');window.print();}catch{get('saveStatus').textContent='Rekap belum tersimpan.';toast('Rekap gagal tersimpan. Unduh cadangan dari menu Rekap cetak dan coba lagi.');}finally{get('printBtn').disabled=false;}}
 function showArchives(){viewedArchive=null;get('archiveDate').value=date();get('archiveShift').value='';get('archiveListView').classList.remove('hidden');get('archiveDetail').classList.add('hidden');renderArchives();showDialog('archiveDialog');}
 function renderArchives(){const filterDate=get('archiveDate').value,filterShift=get('archiveShift').value,rows=state.archives.filter(a=>(!filterDate||a.date===filterDate||a.departureDate===filterDate)&&(!filterShift||a.shift===filterShift)).slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt));get('archiveInfo').textContent=rows.length+' rekap'+(filterDate?' untuk '+formatDate(filterDate):' dari semua tanggal');get('archiveList').innerHTML=rows.map(a=>{const filled=a.pairs.filter(p=>p.cars.length).length,total=a.pairs.reduce((sum,p)=>sum+p.cars.length,0);return '<article class="archive-item"><div><h3>'+esc(formatDate(a.date))+' · DINAS '+a.shift.toUpperCase()+'</h3>'+(a.departureDate&&a.departureDate!==a.date?'<p>Keberangkatan: '+esc(formatDate(a.departureDate))+'</p>':'')+'<p>'+filled+'/'+a.pairs.length+' KA terisi · '+total+' kereta</p><p>Disimpan '+esc(formatTime(a.createdAt))+(a.sourceId?' · Cetak ulang':'')+'</p></div><div class="archive-item-actions"><button class="btn" data-view-archive="'+esc(a.id)+'">Lihat</button><button class="btn" data-reprint="'+esc(a.id)+'">Cetak ulang</button></div></article>';}).join('')||'<p class="archive-empty">Belum ada rekap untuk tanggal ini. Tekan Cetak A4 untuk menyimpan salinan SF.</p>';}
 function showArchiveDetail(id){const a=state.archives.find(a=>a.id===id);if(!a)return;viewedArchive=id;get('archiveListView').classList.add('hidden');get('archiveDetail').classList.remove('hidden');get('archiveDetail').innerHTML='<div class="archive-detail-head"><div><h3>'+esc(scheduleLabel(a.date,a.shift,a.departureDate||a.date))+'</h3><p class="archive-info">Disimpan '+esc(formatTime(a.createdAt))+'</p></div><button class="btn" id="backArchiveList">← Kembali</button></div><div class="archive-detail-grid">'+a.pairs.map(item=>'<article class="archive-ka"><h3>KA '+esc(item.outgoing)+'</h3><p>EX KA '+esc(item.incoming)+'</p><div class="archive-codes">'+(item.departureLoco?'<span class="archive-code">'+esc(item.departureLoco)+'</span>':'')+(item.cars.length?item.cars.map(code=>'<span class="archive-code">'+esc(code)+'</span>').join(''):'<span class="archive-info">SF belum diisi</span>')+'</div>'+(item.warning?'<div class="archive-warning">'+esc(item.warning)+'</div>':'')+'</article>').join('')+'</div>';
 }
 function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function copyBlock(p,r){return 'KA '+p.outgoing+' (EX KA '+p.incoming+')\n'+(r.departureLoco?'Lok: '+r.departureLoco+'\n':'')+r.departure.map((car,index)=>(index+1)+'. '+car.code).join('\n')+(p.outgoing==='42'&&!r.departure.some(car=>C.isBaggage(car.code))?'\nBagasi B: belum diisi':'');}
 async function copyText(text){let copied=false;try{if(globalThis.navigator?.clipboard?.writeText&&window.isSecureContext){await navigator.clipboard.writeText(text);copied=true;}}catch{}if(!copied){const field=document.createElement('textarea');field.value=text;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.focus();field.select();try{copied=document.execCommand('copy');}catch{}field.remove();}toast(copied?'SF bernomor urut berhasil disalin.':'Salin otomatis tidak tersedia pada browser ini.');}
 function copySF(ids){const blocks=ids.map(id=>{const p=pairById(id),r=working(p);return r.departure.length||r.departureLoco?copyBlock(p,r):'';}).filter(Boolean);if(!blocks.length){toast('Belum ada SF yang bisa disalin.');return;}return copyText('RENCANA SF KEBERANGKATAN KA JAKK\nDINAS '+dinas.toUpperCase()+'\nTanggal dinas: '+formatDate(date())+'\nKeberangkatan: '+formatDate(departureDate())+'\n\n'+blocks.join('\n\n'));}
 async function clearSF(ids){const keys=ids.map(id=>key(pairById(id))).filter(k=>Object.hasOwn(state.records,k));if(!keys.length){toast('Rangkaian sudah kosong.');return;}const label=ids.length===1?'SF KA '+pairById(ids[0]).outgoing:'semua SF DINAS '+dinas.toUpperCase();if(!confirm('Hapus '+label+' tanggal '+formatDate(date())+'? Rekap cetak tetap tersimpan.'))return;get('clearAllBtn').disabled=true;try{await pending;await store.deleteWorking(keys);for(const k of keys)delete state.records[k];renderSheet();toast(keys.length+' rangkaian dihapus.');}catch{toast('Penghapusan gagal. Coba lagi.');}finally{get('clearAllBtn').disabled=false;}}
 function validateBackup(data){if(data?.version!==1||!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw new Error('Format cadangan tidak sesuai.');const cleaned={version:1,records:{},archives:[]};for(const [k,r] of Object.entries(data.records)){const p=pairById(r?.pairId);if(!p||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||k!==r.date+'|'+p.id||!Array.isArray(r.departure)||!Array.isArray(r.arrival)||r.departure.length>100||!r.arrival.every(code=>typeof code==='string')||!r.departure.every(car=>car&&typeof car.code==='string'&&car.code.length<50))throw new Error('Ada rencana yang tidak valid.');cleaned.records[k]=normalizeRecord(p,r);}if(data.archives!==undefined&&!Array.isArray(data.archives))throw new Error('Daftar rekap tidak valid.');const seen=new Set();for(const a of data.archives||[]){if(!a||typeof a.id!=='string'||seen.has(a.id)||(a.departureDate!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(a.departureDate))||!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||!['malam','siang','pagi'].includes(a.shift)||Number.isNaN(Date.parse(a.createdAt))||!Array.isArray(a.pairs)||a.pairs.length>C.PAIRS.length||!a.pairs.every(item=>pairById(item.id)?.shift===a.shift&&Array.isArray(item.cars)&&item.cars.length<=100&&item.cars.every(code=>typeof code==='string'&&code.length<50)))throw new Error('Ada rekap yang tidak valid.');seen.add(a.id);cleaned.archives.push(clone(a));}return cleaned;}
 try{state=await store.init();state.archives=Array.isArray(state.archives)?state.archives:[];for(const [k,r] of Object.entries(state.records)){const p=pairById(r?.pairId);if(p&&Array.isArray(r.departure))state.records[k]=normalizeRecord(p,r);else delete state.records[k];}get('readyStatus').textContent='Nomor kereta menjadi bubble. Klik bubble untuk ganti / lepas.';}catch{get('readyStatus').textContent='Data lama tidak dapat dibaca. Data baru masih dapat diisi.';toast('Data tersimpan tidak dapat dibaca.');}
 document.querySelectorAll('[data-dinas]').forEach(button=>{button.disabled=false;button.addEventListener('click',()=>enter(button.dataset.dinas));});
 document.querySelectorAll('[data-open-archive]').forEach(button=>{button.disabled=false;button.addEventListener('click',showArchives);});
 document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>closeDialog(button.dataset.close)));
 get('changeDinas').addEventListener('click',()=>{document.body.classList.add('welcome-active');get('workView').classList.add('hidden');get('welcomeView').classList.remove('hidden');window.scrollTo({top:0,behavior:'auto'});});
 get('workDate').addEventListener('change',()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(get('workDate').value))get('workDate').value=today;renderSheet();});
 get('sheetGrid').addEventListener('paste',event=>{const field=event.target.closest('[data-paste]');if(!field)return;const text=event.clipboardData?.getData('text/plain')||event.clipboardData?.getData('text');if(typeof text==='string'){event.preventDefault();pasteSF(text,field.dataset.paste);}else setTimeout(()=>pasteSF(field.value,field.dataset.paste),0);});
 get('sheetGrid').addEventListener('keydown',event=>{const field=event.target.closest('[data-paste]');if(field&&event.key==='Enter'&&!event.shiftKey){event.preventDefault();pasteSF(field.value,field.dataset.paste);}});
 get('sheetGrid').addEventListener('click',event=>{const clear=event.target.closest('[data-clear-sf]'),copy=event.target.closest('[data-copy-sf]');if(clear){clearSF([clear.dataset.clearSf]);return;}if(copy){copySF([copy.dataset.copySf]);return;}const car=event.target.closest('[data-car]'),bag=event.target.closest('[data-bag-empty]'),add=event.target.closest('[data-add]'),loco=event.target.closest('[data-loco]');if(car)openCar(car.dataset.pair,car.dataset.car);else if(bag)openCar(bag.dataset.bagEmpty,null,'bag');else if(add)openCar(add.dataset.add,null,'add');else if(loco)openCar(loco.dataset.loco,null,'loco');});
 get('replaceBtn').addEventListener('click',openEditor);
 get('removeBtn').addEventListener('click',()=>{const p=pairById(carContext.pairId),r=working(p);if(carContext.kind==='loco'){logChange(r,'lepas_lok',{code:r.departureLoco});r.departureLoco='';}else{const c=r.departure.find(c=>c.id===carContext.carId);if(!c)return;logChange(r,'lepas',{code:c.code});r.departure=r.departure.filter(c=>c.id!==carContext.carId);}persist(p,r);closeDialog('carDialog');renderSheet();});
 for(const [id,direction] of [['moveUpBtn',-1],['moveDownBtn',1]])get(id).addEventListener('click',()=>{const p=pairById(carContext.pairId),r=working(p),i=r.departure.findIndex(c=>c.id===carContext.carId),target=i+direction,limit=p.outgoing==='42'?r.departure.filter(c=>!C.isBaggage(c.code)).length:r.departure.length;if(i<0||target<0||target>=limit||p.outgoing==='42'&&C.isBaggage(r.departure[i].code))return;[r.departure[i],r.departure[target]]=[r.departure[target],r.departure[i]];logChange(r,'posisi',{code:r.departure[target].code,from:i+1,to:target+1});persist(p,r);closeDialog('carDialog');renderSheet();});
 get('carEditor').addEventListener('submit',event=>{event.preventDefault();if(!carContext)return;const p=pairById(carContext.pairId),r=working(p),code=C.normalize(get('carCode').value),car=r.departure.find(c=>c.id===carContext.carId),bagOnly=carContext.kind==='bag'||p.outgoing==='42'&&car&&C.isBaggage(car.code),loco=carContext.kind==='loco'||carContext.kind==='add'&&C.isLoco(code);let error='';if(loco&&!C.isLoco(code)||!loco&&!C.isCar(code))error='Isi nomor yang lengkap dan valid.';else if(bagOnly&&!C.isBaggage(code))error='Nomor bagasi harus diawali B.';else if(p.outgoing==='138'&&C.isBaggage(code))error='Bagasi tidak dimasukkan ke SF KA 138.';else if(!loco&&r.departure.some(c=>c.id!==car?.id&&c.code===code))error='Nomor '+code+' sudah ada dalam rangkaian.';else if(loco&&carContext.kind==='add'&&r.departureLoco)error='Lokomotif sudah ada. Klik bubble lokomotif untuk mengganti.';if(error){get('carError').textContent=error;return;}if(loco){logChange(r,'ganti_lok',{from:r.departureLoco,to:code});r.departureLoco=code;}else if(car){logChange(r,'ganti',{from:car.code,to:code});car.code=code;car.checked=false;}else{r.departure.push({id:C.uid(),code,origin:'',checked:false});logChange(r,'tambah',{code});}persist(p,r);closeDialog('carDialog');renderSheet();});
 get('bagCandidates').addEventListener('click',event=>{const button=event.target.closest('[data-bag-candidate]');if(button)get('carCode').value=button.dataset.bagCandidate;});
 get('copyAllBtn').addEventListener('click',()=>copySF(currentPairs().map(p=>p.id)));get('clearAllBtn').addEventListener('click',()=>clearSF(currentPairs().map(p=>p.id)));
 get('printBtn').addEventListener('click',()=>requestPrint());
 window.addEventListener('beforeprint',()=>{if(!dinas||printPrepared)return;printPrepared=true;saveArchive().catch(()=>{get('saveStatus').textContent='Rekap belum tersimpan.';toast('Rekap gagal tersimpan.');});});
 window.addEventListener('afterprint',()=>{printPrepared=false;document.body.classList.remove('print-archive');});
 get('archiveDate').addEventListener('change',renderArchives);get('archiveShift').addEventListener('change',renderArchives);get('allArchiveDates').addEventListener('click',()=>{get('archiveDate').value='';renderArchives();});
 get('archiveDialog').addEventListener('click',event=>{const view=event.target.closest('[data-view-archive]'),reprint=event.target.closest('[data-reprint]'),back=event.target.closest('#backArchiveList');if(view)showArchiveDetail(view.dataset.viewArchive);else if(reprint){const a=state.archives.find(a=>a.id===reprint.dataset.reprint);if(a)requestPrint(a);}else if(back){get('archiveListView').classList.remove('hidden');get('archiveDetail').classList.add('hidden');renderArchives();}});
 get('backupBtn').addEventListener('click',async()=>{await pending;download('cadangan-sf-jakk-'+today+'.json',JSON.stringify({...clone(state),exportedAt:new Date().toISOString()},null,2),'application/json');toast('Cadangan rencana dan semua rekap diunduh.');});
 get('restoreBtn').addEventListener('click',()=>get('restoreFile').click());get('restoreFile').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>100*1024*1024)throw new Error('File cadangan terlalu besar.');const clean=validateBackup(JSON.parse(await file.text()));if(!confirm('Pulihkan cadangan? Rencana dengan tanggal dan KA yang sama akan diperbarui. Rekap baru akan ditambahkan.'))return;await pending;state=await store.merge(clean);renderSheet();renderArchives();toast('Cadangan rencana dan rekap dipulihkan.');}catch(error){toast('Gagal memulihkan: '+error.message);}finally{event.target.value='';}});
})();
