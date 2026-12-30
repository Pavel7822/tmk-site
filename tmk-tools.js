(() => {
'use strict';
const by=id=>document.getElementById(id), q=(selector,root=document)=>[...root.querySelectorAll(selector)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=3)=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:d});
const money=n=>fmt(n,2)+' ₽', num=id=>by(id).value.trim()===''?NaN:Number(by(id).value), val=id=>by(id).value.trim();
const positive=(...values)=>values.every(x=>Number.isFinite(x)&&x>0&&x<=1e12), nonnegative=(...values)=>values.every(x=>Number.isFinite(x)&&x>=0&&x<=1e12);
const integer=n=>positive(n)&&Number.isInteger(n), pi=Math.PI;
const show=(id,yes)=>by(id).hidden=!yes;
let tool='mass', resultText='', refType='grade', page=1, refPageSize=12;
function setResult(label,main,details,note,txt){
 by('resultLabel').textContent=label;by('resultMain').textContent=main;
 by('resultDetails').innerHTML=details.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('');
 by('resultNotice').textContent=note||'';resultText=txt||'';by('resultAdd').disabled=!resultText;by('resultCopy').disabled=!resultText;
}
function bad(msg='Проверьте положительные размеры и количество.'){setResult('Результат расчёта','—',[],msg,'');}
function mass(){
 const type=val('mShape'), a=num('mA'), b=num('mB'), t=num('mT'), L=num('mL'), count=num('mQ'), rho=num('mRho'), linear=num('mLinear');
 const desc={pipe:'Труба круглая',profile:'Труба профильная',sheet:'Лист / полоса',round:'Круг / арматура',square:'Квадрат',hex:'Шестигранник',angle:'Уголок',linear:'Профиль по паспортной массе'};
 const am={pipe:'Диаметр, мм',profile:'Ширина, мм',sheet:'Ширина, мм',round:'Диаметр, мм',square:'Сторона, мм',hex:'Размер под ключ, мм',angle:'Первая полка, мм'};
 by('mALabel').querySelector('span').textContent=am[type]||'Размер';
 show('mALabel',type!=='linear');show('mBLabel',['profile','angle'].includes(type));by('mBLabel').querySelector('span').textContent=type==='angle'?'Вторая полка, мм':'Высота, мм';
 show('mTLabel',['pipe','profile','sheet','angle'].includes(type));by('mTLabel').querySelector('span').textContent=['pipe','profile'].includes(type)?'Толщина стенки, мм':'Толщина, мм';
 show('mLinearLabel',type==='linear');show('mMatLabel',type!=='linear');show('mRhoLabel',type!=='linear');
 if(!positive(L)||!integer(count)||type!=='linear'&&(!positive(a,rho)))return bad();
 let area=0,size='';
 if(type==='pipe'){if(!positive(t)||2*t>=a)return bad('Толщина стенки должна быть меньше половины диаметра.');area=pi*t*(a-t);size=a+'×'+t;}
 if(type==='profile'){if(!positive(b,t)||2*t>=Math.min(a,b))return bad('Проверьте высоту и толщину стенки.');area=a*b-(a-2*t)*(b-2*t);size=a+'×'+b+'×'+t;}
 if(type==='sheet'){if(!positive(t))return bad();area=a*t;size=t+'×'+a;}
 if(type==='round'){area=pi*a*a/4;size='Ø'+a;}
 if(type==='square'){area=a*a;size=a+'×'+a;}
 if(type==='hex'){area=Math.sqrt(3)/2*a*a;size='S='+a;}
 if(type==='angle'){if(!positive(b,t)||t>=Math.min(a,b))return bad();area=t*(a+b-t);size=a+'×'+b+'×'+t;}
 if(type==='linear'&&!positive(linear))return bad('Укажите массу одного метра.');
 let kgm=type==='linear'?linear:area*rho/1e6, single=kgm*L/1000,total=single*count;
 if(!positive(total))return bad();
 const text=desc[type]+(size?' '+size+' мм':'')+' L='+L+' мм — '+count+' шт.; теоретическая масса '+fmt(total)+' кг; '+fmt(kgm)+' кг/м.'+(type==='linear'?' По заданной удельной массе.':' Плотность '+rho+' кг/м³.');
 setResult('Масса партии',fmt(total)+' кг',[['Тонн',fmt(total/1000,6)+' т'],['Масса 1 изделия',fmt(single)+' кг'],['Масса 1 м',fmt(kgm)+' кг/м'],['Общий метраж',fmt(L*count/1000)+' м']],'Расчёт теоретический. Допуски и упаковка не учтены.',text);
}
function convert(){
 const k=num('cLinear'),l=num('cLength'),a=num('cAmount'),u=val('cUnit');if(!positive(k,l,a)||u==='pc'&&!integer(a))return bad('Укажите положительную удельную массу, длину и количество; штуки — целым числом.');
 const total=u==='t'?a*1000:u==='kg'?a:u==='m'?a*k:a*l*k;
 if(!positive(total))return bad();
 const meters=total/k,exact=meters/l,pcs=Math.ceil(exact-1e-10);
 setResult('Масса партии',fmt(total)+' кг',[['Тонн',fmt(total/1000,6)+' т'],['Метраж',fmt(meters)+' м'],['Хлыстов расчётно',fmt(exact,4)],['Целых хлыстов с запасом',fmt(pcs,0)+' шт.'],['Масса целых хлыстов',fmt(pcs*l*k)+' кг']],'Удельный вес введён пользователем. Округление вверх — только ориентир.','Перевод единиц: '+fmt(total)+' кг = '+fmt(meters)+' м; L='+fmt(l)+' м; '+pcs+' цел. хлыстов, '+fmt(pcs*l*k)+' кг с запасом.');
}
function vat(){
 const p=num('vPrice'),n=num('vQty'),r=num('vRate'),mode=val('vMode');
 if(!nonnegative(p,r)||!positive(n)||r>100)return bad('Проверьте цену, количество и ставку НДС.');
 const sum=p*n,net=mode==='gross'?sum/(1+r/100):sum,gross=mode==='gross'?sum:sum*(1+r/100),tax=gross-net;
 if(!Number.isFinite(gross))return bad();
 setResult('Итого с НДС',money(gross),[['Стоимость без НДС',money(net)],['НДС '+fmt(r,2)+'%',money(tax)],['Цена за ед. без НДС',money(net/n)],['Цена за ед. с НДС',money(gross/n)]],'Округление при выставлении документов может зависеть от правил учёта.','Расчёт стоимости (ввод пользователя): '+fmt(n)+' ед.; без НДС '+money(net)+', НДС '+fmt(r,2)+'% '+money(tax)+', всего '+money(gross)+'.');
}
function surface(){
 const type=val('sShape'),a=num('sA'),b=num('sB'),t=num('sT'),l=num('sL'),qty=num('sQ'),both=val('sMode')==='both';
 show('sBLabel',['profile','angle'].includes(type));show('sTLabel',type!=='round');show('sModeLabel',['pipe','profile'].includes(type));
 by('sALabel').querySelector('span').textContent=['pipe','round'].includes(type)?'Диаметр, мм':type==='angle'?'Первая полка, мм':'Ширина, мм';
 if(!positive(a,l)||!integer(qty))return bad();let area=0,size='',kind='';
 if(type==='pipe'){if(!positive(t)||2*t>=a)return bad('Проверьте толщину стенки.');area=pi*a*l+(both?pi*(a-2*t)*l:0);size=a+'×'+t;kind='труба круглая';}
 if(type==='profile'){if(!positive(b,t)||2*t>=Math.min(a,b))return bad('Проверьте профиль и толщину.');area=2*(a+b)*l+(both?2*(a+b-4*t)*l:0);size=a+'×'+b+'×'+t;kind='профильная труба';}
 if(type==='sheet'){if(!positive(t))return bad();area=2*a*l+2*t*(a+l);size=t+'×'+a;kind='лист';}
 if(type==='round'){area=pi*a*l;size='Ø'+a;kind='круг';}
 if(type==='angle'){if(!positive(b,t)||t>=Math.min(a,b))return bad();area=2*(a+b)*l;size=a+'×'+b+'×'+t;kind='уголок';}
 const per=area/1e6,total=per*qty;if(!positive(total))return bad();
 const scope=['pipe','profile'].includes(type)?(both?'наружная и внутренняя':'наружная'):'указанные поверхности';
 setResult('Площадь обработки',fmt(total)+' м²',[['1 изделие',fmt(per)+' м²'],['Количество',qty+' шт.'],['Поверхность',scope]],'Без торцов труб/профилей, угловых радиусов и технологических потерь.','Площадь обработки: '+kind+' '+size+' мм L='+l+' мм — '+qty+' шт.; '+scope+', ориентировочно '+fmt(total)+' м².');
}
function cut(){
 const w=num('rW'),l=num('rL'),a=num('rA'),b=num('rB'),k=num('rK'),e=num('rE'),n=num('rQ');
 if(!positive(w,l,a,b)||!nonnegative(k,e)||!integer(n)||2*e>=Math.min(w,l))return bad('Проверьте лист, детали, зазор и отступ.');
 const fit=(x,y)=>{const nx=Math.floor((w-2*e+k)/(x+k)),ny=Math.floor((l-2*e+k)/(y+k));return {nx,ny,count:nx*ny,x,y};};
 const first=fit(a,b),second=val('rRotate')==='yes'?fit(b,a):first,best=second.count>first.count?second:first;
 if(!best.count)return bad('Деталь не проходит в лист с заданными отступами.');
 const sheets=Math.ceil(n/best.count),used=n*a*b/1e6,stock=sheets*w*l/1e6,eff=used/stock*100;
 setResult('Расчётное количество листов',sheets+' шт.',[['Деталей с листа',fmt(best.count,0)],['Прямоугольная сетка',best.nx+' × '+best.ny],['Ориентация детали',best.x+' × '+best.y+' мм'],['Площадь чистовых деталей',fmt(used)+' м²'],['Площадь закупки',fmt(stock)+' м²'],['Использование площади',fmt(eff,1)+' %']],'Ориентировочная раскладка; остаток включает кромки, зазоры и неполный последний лист.','Раскрой '+w+'×'+l+' мм → '+a+'×'+b+' мм; '+n+' деталей, '+sheets+' листов по простой раскладке; зазор '+k+' мм, отступ '+e+' мм.');
}
function addAssembly(name='',count=1,kg=1){
 const box=document.createElement('div');box.className='assembly-row';
 box.innerHTML='<input aria-label="Наименование детали" value="'+esc(name)+'" placeholder="Деталь"><input aria-label="Количество деталей" type="number" min="1" step="1" value="'+count+'"><input aria-label="Масса одной детали, кг" type="number" min="0.001" step="any" value="'+kg+'"><button class="small-btn" type="button" aria-label="Удалить деталь">×</button>';
 box.querySelector('button').onclick=()=>{box.remove();calculate();};by('assemblyRows').append(box);
}
function assembly(){
 const rows=q('.assembly-row',by('assemblyRows')),res=num('aReserve');if(!rows.length||!nonnegative(res)||res>100)return bad('Добавьте детали и укажите допустимый припуск.');
 let total=0,descr=[];
 for(const row of rows){const [n,c,k]=q('input',row),qty=Number(c.value),kg=Number(k.value);if(!integer(qty)||!positive(kg))return bad('Проверьте количество и массу каждой детали.');total+=qty*kg;descr.push((n.value.trim()||'Деталь')+' — '+qty+' шт. × '+fmt(kg)+' кг');}
 const sum=total*(1+res/100);
 setResult('Расчётная масса сборки',fmt(sum)+' кг',[['Сумма деталей',fmt(total)+' кг'],['Дополнительная масса',fmt(sum-total)+' кг'],['Тонн',fmt(sum/1000,6)+' т']],'Масса деталей задана пользователем; это не расчёт прочности.','Сборка:\n'+descr.join('\n')+'\nСуммарная масса '+fmt(sum)+' кг, включён припуск '+fmt(res)+'%.');
}
function freight(){
 const m=num('fMass'),l=num('fLen'),w=num('fWidth'),h=num('fHeight'),km=num('fKm'),rate=num('fRate'),extra=num('fExtra'),factor=Number(val('fReturn'));
 if(!positive(m,l,w,h)||!nonnegative(km,extra)||val('fRate')!==''&&!nonnegative(rate))return bad('Проверьте массу, габариты, пробег и тариф.');
 const fleet=[['Газель',1500,4.2,2,1.8],['5 т',5000,6.2,2.4,2.3],['10 т',10000,8.5,2.45,2.5],['20 т',20000,13.6,2.45,2.65]];
 const fit=fleet.find(x=>m<=x[1]&&l<=x[2]&&w<=x[3]&&h<=x[4]);
 if(!fit){const x=fleet.at(-1),n=Math.ceil(m/x[1]);if(l>x[2]||w>x[3]||h>x[4])return setResult('Подбор транспорта','Индивидуально',[['Масса',fmt(m)+' кг'],['Габарит места',[l,w,h].join(' × ')+' м']],'Габарит выходит за ориентировочный диапазон; требуется согласование перевозчика.','Логистика: '+fmt(m)+' кг; '+[l,w,h].join('×')+' м; требуется индивидуальный подбор.');const cost=Number.isFinite(rate)?km*factor*rate*n+extra:null;
 return setResult('По массе, при делимом грузе','Не менее '+n+' машин',[['Ориентир','20 т'],['Пробег на машину',fmt(km*factor)+' км'],['Условная стоимость',cost===null?'Тариф не указан':money(cost)]],'Только если груз делится на допустимые места; отдельно проверить объём, фактическую развесовку и упаковку.','Логистика: '+fmt(m)+' кг, '+[l,w,h].join('×')+' м, ориентир не менее '+n+' машин 20 т при делимости груза. '+(cost===null?'Тариф уточнить.':'Условный расчёт '+money(cost)+'.'));}
 const cost=Number.isFinite(rate)?km*factor*rate+extra:null;
 setResult('Предварительный тип транспорта',fit[0],[['Масса',fmt(m)+' кг'],['Габарит места',[l,w,h].join(' × ')+' м'],['Пробег',fmt(km*factor)+' км'],['Условная стоимость',cost===null?'Тариф не указан':money(cost)]],'Не гарантия вместимости. Подтверждение после сведений о всей упаковке, грузе и маршруте.','Логистика: '+fmt(m)+' кг; '+[l,w,h].join('×')+' м; '+fmt(km*factor)+' км; ориентир '+fit[0]+'. '+(cost===null?'Тариф уточнить.':'Условный расчёт '+money(cost)+'.'));
}
const calculators={mass,convert,vat,surface,cut,assembly,freight};
function calculate(){try{calculators[tool]();}catch(e){bad('Не удалось рассчитать: проверьте параметры.');}}
q('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;q('[data-tool]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});q('[data-panel]').forEach(x=>x.hidden=x.dataset.panel!==tool);calculate();});
q('[data-panel]').forEach(p=>p.addEventListener('input',e=>{if(e.target.id==='mMat'&&val('mMat')!=='custom')by('mRho').value=val('mMat');calculate();}));
by('mMat').addEventListener('change',()=>{if(val('mMat')!=='custom')by('mRho').value=val('mMat');calculate();});
by('assemblyAdd').onclick=()=>{if(q('.assembly-row').length>=100)return;addAssembly();calculate();};addAssembly('Лист',1,100);addAssembly('Профиль',2,20);
function addDraft(text,go=false){const area=by('draftText'),next=[area.value.trim(),text.trim()].filter(Boolean).join('\n\n');if(next.length>30000){by('draftStatus').textContent='Лимит черновика — 30 000 символов. Скачайте или скопируйте текущий текст.';location.hash='constructor';return;}area.value=next;by('draftStatus').textContent='Добавлено в черновик. Проверьте текст перед отправкой.';if(go){location.hash='constructor';area.focus({preventScroll:true});}}
async function copy(txt,status){if(!txt)return;try{await navigator.clipboard.writeText(txt);if(status)status.textContent='Скопировано.';}catch(_){if(status)status.textContent='Автокопирование недоступно. Выделите текст и скопируйте вручную.';}}
by('resultAdd').onclick=()=>{if(resultText)addDraft(resultText,true);};by('resultCopy').onclick=()=>copy(resultText,by('resultNotice'));
by('buildAdd').onclick=()=>{const name=val('bName'),amount=num('bQty'),unit=val('bUnit');if(!name||!positive(amount)||['шт.','компл.'].includes(unit)&&!integer(amount)){by('buildStatus').textContent='Введите наименование и корректное количество.';return;}const attrs=[val('bGrade'),val('bSize'),val('bGost')].filter(Boolean).join(' · ');
const text=name+(attrs?' · '+attrs:'')+' — '+fmt(amount)+' '+unit+[['Обработка',val('bProcess')],['Доставка',val('bCity')],['Срок',val('bTerm')],['Комментарий',val('bComment')]].filter(x=>x[1]).map(([a,b])=>'\n'+a+': '+b).join('');
addDraft(text);by('buildStatus').textContent='Позиция добавлена.';by('bName').value='';by('bSize').value='';by('bQty').value='1';};
by('draftCopy').onclick=()=>copy(val('draftText'),by('draftStatus'));
by('draftDownload').onclick=()=>{if(!val('draftText'))return;const url=URL.createObjectURL(new Blob(['\ufeff'+val('draftText')],{type:'text/plain;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download='specification-tmk.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
by('draftClear').onclick=()=>{by('draftText').value='';by('draftStatus').textContent='Черновик очищен.';};
by('draftTransfer').onclick=()=>{const text=val('draftText');if(!text){by('draftStatus').textContent='Добавьте хотя бы одну позицию.';return;}if(text.length>2500){by('draftStatus').textContent='Для текущего канала уведомлений переносим до 2500 символов. Укоротите текст либо скачайте полный TXT и направьте на info@tmk-ural.ru.';return;}try{sessionStorage.setItem('tmkLeadDraftV4',JSON.stringify({text,city:val('bCity')}));location.href='./index.html#order-form';}catch(_){by('draftStatus').textContent='Не удалось перенести автоматически. Скопируйте текст и вставьте в форму КП.';}};
const normalize=s=>String(s??'').toLowerCase().replace(/ё/g,'е').replace(/[–—−]/g,'-').replace(/\s+/g,' ').trim();
function changeRef(){const data=window.TMK_REFERENCE[refType]||[];by('refGroup').innerHTML='<option value="">Все группы</option>'+[...new Set(data.map(x=>x.group))].map(x=>'<option>'+esc(x)+'</option>').join('');page=1;renderRef();}
function renderRef(){
 const terms=normalize(val('refSearch')).split(' ').filter(Boolean),group=val('refGroup');
 const data=(window.TMK_REFERENCE[refType]||[]).filter(x=>(!group||x.group===group)&&terms.every(term=>normalize(Object.values(x).join(' ')).includes(term)));
 const pages=Math.max(1,Math.ceil(data.length/refPageSize));page=Math.max(1,Math.min(page,pages));
 by('refCount').textContent='Найдено: '+data.length;by('refPage').textContent=page+' / '+pages;by('refPrev').disabled=page===1;by('refNext').disabled=page>=pages;
 by('refList').innerHTML=data.slice((page-1)*refPageSize,page*refPageSize).map((x,i)=>'<article class="ref-item"><span class="ref-tag">'+esc(x.group)+'</span><h3>'+esc(x.name)+'</h3><p>'+esc(x.desc)+'</p>'+(x.standard?'<p><strong>Стандарт:</strong> '+esc(x.standard)+'</p>':'')+(x.compare?'<p><strong>Сопоставление:</strong> '+esc(x.compare)+'</p>':'')+(x.check?'<p class="tool-note"><strong>Уточнить:</strong> '+esc(x.check)+'</p>':'')+'<button type="button" class="small-btn" data-ref-add="'+i+'">Добавить в запрос</button></article>').join('')||'<p>Совпадений нет. Измените запрос или выберите другую группу.</p>';
 q('[data-ref-add]',by('refList')).forEach(b=>b.onclick=()=>{const x=data[(page-1)*refPageSize+Number(b.dataset.refAdd)];addDraft('Требуется подбор по '+x.name+(x.standard?' ('+x.standard+')':'')+'. Уточнить размеры, количество и условия.',true);});
}
q('[data-ref]').forEach(b=>b.onclick=()=>{refType=b.dataset.ref;q('[data-ref]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});changeRef();});
by('refSearch').addEventListener('input',()=>{page=1;renderRef();});by('refGroup').onchange=()=>{page=1;renderRef();};by('refPrev').onclick=()=>{page--;renderRef();};by('refNext').onclick=()=>{page++;renderRef();};
by('industryList').innerHTML=window.TMK_INDUSTRIES.map(([n,p,s],i)=>'<article class="industry-card"><h3>'+esc(n)+'</h3><p><strong>Продукция:</strong> '+esc(p)+'</p><p><strong>Услуги:</strong> '+esc(s)+'</p><button class="small-btn" type="button" data-industry="'+i+'">Подготовить запрос</button></article>').join('');
q('[data-industry]').forEach(b=>b.onclick=()=>{const [n,p,s]=window.TMK_INDUSTRIES[Number(b.dataset.industry)];addDraft('Направление: '+n+'\nИнтересующий ассортимент: '+p+'\nУслуги: '+s+'\nУточнить перечень, количество и сроки.',true);});
calculate();changeRef();
})();
