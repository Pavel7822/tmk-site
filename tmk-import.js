/* Локальный импорт — файлы не отправляются на сервер. Не выполняет формулы или макросы. */
(() => {
'use strict';
const by=id=>document.getElementById(id), maxFile=8*1024*1024,maxPart=15*1024*1024,maxText=200000,maxTransfer=2500;
const utf8=new TextDecoder('utf-8'), decode=a=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(a);}catch(_){return new TextDecoder('windows-1251').decode(a);}};
const xml=s=>{const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Повреждённая структура XML.');return doc;};
const tag=(el,local)=>[...el.getElementsByTagNameNS('*',local)];
function openZip(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), length=bytes.length;
 const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);let eocd=-1;
 for(let i=length-22;i>=Math.max(0,length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===length){eocd=i;break;}
 if(eocd<0)throw Error('Файл не является стандартным XLSX/DOCX.');
 const count=u16(eocd+10), offset=u32(eocd+16);if(count>3000||offset>=length||u16(eocd+4)!==0||u16(eocd+6)!==0)throw Error('Слишком сложный или многотомный архив.');
 let at=offset,entries=new Map(),uncompressed=0;
 for(let j=0;j<count;j++){
  if(at+46>length||u32(at)!==0x02014b50)throw Error('Повреждённый архив.');
  const flags=u16(at+8),method=u16(at+10),compressed=u32(at+20),size=u32(at+24),nl=u16(at+28),xl=u16(at+30),cl=u16(at+32),start=u32(at+42);
  if(at+46+nl+xl+cl>length)throw Error('Повреждённый архив.');
  const name=utf8.decode(bytes.subarray(at+46,at+46+nl));
  entries.set(name,{flags,method,compressed,size,start});at+=46+nl+xl+cl;
 }
 async function read(name){
  const en=entries.get(name);if(!en)return null;const {flags,method,compressed,size,start}=en;
  if(flags&1)throw Error('Защищённые паролем документы не поддерживаются.');
  if(size>maxPart||uncompressed+size>30*1024*1024||compressed>length)throw Error('Документ слишком велик для безопасного чтения.');
  if(start+30>length||u32(start)!==0x04034b50)throw Error('Повреждённая запись документа.');
  const pos=start+30+u16(start+26)+u16(start+28);if(pos+compressed>length)throw Error('Повреждённая запись документа.');
  const chunk=bytes.subarray(pos,pos+compressed);uncompressed+=size;
  if(method===0){if(chunk.length!==size)throw Error('Повреждённая запись документа.');return utf8.decode(chunk);}
  if(method!==8||typeof DecompressionStream==='undefined')throw Error('Браузер не поддерживает распаковку. Сохраните файл как CSV или TXT.');
  let stream;try{stream=new Blob([chunk]).stream().pipeThrough(new DecompressionStream('deflate-raw'));}catch(_){throw Error('Распаковка недоступна в этом браузере. Используйте CSV или TXT.');}
  const reader=stream.getReader(),decoder=new TextDecoder(),parts=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>size||total>maxPart){await reader.cancel();throw Error('Превышен допустимый размер распакованного документа.');}parts.push(decoder.decode(value,{stream:true}));}}finally{reader.releaseLock();}
  if(total!==size)throw Error('Неполная распаковка документа.');parts.push(decoder.decode());return parts.join('');
 }
 return {read,entries};
}
function resolvePart(target){let p=target.startsWith('/')?target.slice(1):'xl/'+target;let list=[];for(const bit of p.split('/')){if(bit==='..')list.pop();else if(bit&&bit!=='.')list.push(bit);}return list.join('/');}
async function readXlsx(bytes){
 const z=openZip(bytes), wb=await z.read('xl/workbook.xml'), rel=await z.read('xl/_rels/workbook.xml.rels');if(!wb||!rel)throw Error('Не найдена книга Excel.');
 const shared=await z.read('xl/sharedStrings.xml'),strings=shared?tag(xml(shared),'si').map(x=>tag(x,'t').map(t=>t.textContent).join('')):[];
 const relMap=new Map(tag(xml(rel),'Relationship').filter(x=>x.getAttribute('TargetMode')!=='External').map(x=>[x.getAttribute('Id'),resolvePart(x.getAttribute('Target')||'')]));
 const defs=tag(xml(wb),'sheet');if(defs.length>30)throw Error('В книге более 30 листов. Сохраните требуемую спецификацию отдельно.');
 const lines=[];let count=0,total=0;
 for(const d of defs){
  const rid=d.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||d.getAttribute('r:id'),path=relMap.get(rid);
  if(!path||!path.startsWith('xl/worksheets/'))continue;const content=await z.read(path);if(!content)continue;
  const rows=tag(xml(content),'row');if(lines.length)lines.push('');lines.push('Лист: '+(d.getAttribute('name')||''));
  for(const row of rows){const cells=[];let prev=-1;
    for(const c of tag(row,'c')){
      const letters=(c.getAttribute('r')||'').match(/^[A-Z]+/i)?.[0]||'';let idx=letters?0:prev+2;
      for(const ch of letters)idx=idx*26+ch.toUpperCase().charCodeAt(0)-64;idx--;
      if(idx>=200||idx<0)continue;
      while(cells.length<idx)cells.push('');
      const type=c.getAttribute('t'),v=tag(c,'v')[0]?.textContent??'', inline=tag(c,'is')[0];
      const txt=type==='s'?strings[Number(v)]??'':type==='inlineStr'&&inline?tag(inline,'t').map(a=>a.textContent).join(''):type==='b'?(v==='1'?'TRUE':'FALSE'):v;
      cells[idx]=String(txt).replace(/[\r\n\t]+/g,' ');prev=idx;
    }
    const line=cells.join('\t').replace(/\t+$/,'');if(line.trim()){count++;total+=line.length;if(count>10000||total>maxText)throw Error('Слишком большая спецификация для текстового импорта. Отправьте оригинал по почте.');lines.push(line);}
  }
 }
 if(!count)throw Error('Не удалось найти заполненные ячейки.');return lines.join('\n');
}
async function readDocx(bytes){
 const z=openZip(bytes),body=await z.read('word/document.xml');if(!body)throw Error('Не найден текст Word.');
 const paras=tag(xml(body),'p').map(p=>tag(p,'t').map(x=>x.textContent).join('')).filter(Boolean);return paras.join('\n');
}
async function readPdf(bytes){
 const pdfjs=await import('./tmk-pdf.js');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./tmk-pdf-worker.js',location.href).href;
 const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,disableFontFace:true,useWasm:false,stopAtErrors:false});
 try{
  const doc=await task.promise;if(doc.numPages>50)throw Error('Более 50 страниц. Сохраните нужный раздел отдельно.');
  const output=[];let size=0;
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i), content=await page.getTextContent(), lines=[];let row=[],lastY=null;
   for(const item of content.items){if(!('str' in item))continue;const y=item.transform?.[5]??null;if(lastY!==null&&y!==null&&Math.abs(y-lastY)>2&&row.length){lines.push(row.join(' '));row=[];}if(item.str)row.push(item.str);if(item.hasEOL&&row.length){lines.push(row.join(' '));row=[];}lastY=y;}
   if(row.length)lines.push(row.join(' '));const txt=lines.join('\n').trim();if(txt){size+=txt.length;output.push('Страница '+i+'\n'+txt);}if(size>maxText)throw Error('Слишком большой объём текста. Отправьте оригинал по почте.');
  }
  if(!output.length)throw Error('В PDF нет читаемого текстового слоя. Для сканов требуется распознавание; отправьте оригинал по почте.');
  return output.join('\n\n');
 }finally{await task.destroy().catch(()=>{});}
}
async function readFile(file){
 if(!file.size||file.size>maxFile)throw Error('Максимальный размер файла — 8 МБ.');
 const ext=file.name.split('.').pop().toLowerCase(),bytes=new Uint8Array(await file.arrayBuffer());let txt;
 if(['txt','csv','tsv'].includes(ext))txt=decode(bytes);
 else if(ext==='xlsx')txt=await readXlsx(bytes);
 else if(ext==='docx')txt=await readDocx(bytes);
 else if(ext==='pdf')txt=await readPdf(bytes);
 else throw Error('Поддерживаются XLSX, DOCX, PDF с текстом, CSV, TSV и TXT. Старые XLS/DOC и чертежи отправляйте по почте.');
 if(!txt?.trim())throw Error('Не удалось извлечь текст.');if(txt.length>maxText)throw Error('Слишком большой объём текста. Отправьте оригинал по почте.');
 return txt.trim();
}
function appendLead(txt){
 const message=by('message'),next=[message.value.trim(),txt.trim()].filter(Boolean).join('\n\n');
 if(next.length>maxTransfer)return false;
 message.value=next;message.dispatchEvent(new Event('input',{bubbles:true}));return true;
}
let generation=0,originalName='';
const fileInput=by('specFile'),preview=by('specPreview'),status=by('specStatus'),add=by('specAdd');
fileInput.addEventListener('change',async()=>{
 const file=fileInput.files[0],ticket=++generation;preview.value='';add.disabled=true;by('specCopy').disabled=true;originalName='';if(!file)return;
 status.textContent='Читаем '+file.name+' локально…';
 try{const txt=await readFile(file);if(ticket!==generation)return;preview.value=txt;originalName=file.name;add.disabled=false;by('specCopy').disabled=false;
 status.textContent='Извлечено '+txt.length.toLocaleString('ru-RU')+' символов. Проверьте числа, единицы и столбцы: форматирование, формулы и изображения не переносятся.'+(txt.length>maxTransfer?' Для заявки выделите нужный фрагмент (до 2500 символов вместе с текстом заявки); полный файл направьте по почте.':'');
 }catch(e){if(ticket===generation)status.textContent=e.message+' Можно отправить файл на info@tmk-ural.ru.';}
});
add.onclick=()=>{
 const selected=preview.selectionStart!==preview.selectionEnd?preview.value.slice(preview.selectionStart,preview.selectionEnd):preview.value;
 const txt='Спецификация из '+originalName+':\n'+selected.trim();
 if(!selected.trim())return;
 if(appendLead(txt)){status.textContent='Текст добавлен в заявку. Оригинальный файл не прикреплён; проверьте спецификацию перед отправкой.';by('message').focus({preventScroll:true});}
 else status.textContent='Текст заявки превысит 2500 символов. Выделите более короткий фрагмент или направьте оригинал на почту.';
};
by('specCopy').onclick=async()=>{try{await navigator.clipboard.writeText(preview.value);status.textContent='Текст скопирован.';}catch(_){preview.focus();preview.select();status.textContent='Текст выделен; скопируйте вручную.';}};
by('copyMaxNumber').onclick=async()=>{const n='+79220336951';try{await navigator.clipboard.writeText(n);by('messengerStatus').textContent='Номер скопирован. Найдите Павла по этому номеру в MAX.';}catch(_){by('messengerStatus').textContent='Номер для поиска в MAX: '+n;}};
try{
 const raw=sessionStorage.getItem('tmkLeadDraftV4');
 if(raw){const draft=JSON.parse(raw);if(typeof draft.text==='string'&&draft.text.trim()&&draft.text.length<=maxTransfer&&appendLead(draft.text)){if(typeof draft.city==='string'&&draft.city.trim()&&!by('city').value)by('city').value=draft.city.trim().slice(0,200);sessionStorage.removeItem('tmkLeadDraftV4');by('draftImported').textContent='Спецификация перенесена из конструктора. Проверьте её и заполните контакты.';}else by('draftImported').textContent='Черновик не перенесён: превышен допустимый объём текста.';}
}catch(_){/* Без доступа к хранилищу сайт продолжает обычную работу. */}
})();
