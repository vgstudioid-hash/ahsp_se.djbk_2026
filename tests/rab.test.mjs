import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculateProject, calculateItem, calculateTkdnItem, calculateTkdnReport, rateKey, resources, toCsv, importRates, validateProject } from '../rab-core.js';
import { formHeader, ahsForm, tkdnForm, tkdnDetailForm, tkdnRecapForm, hsdForm } from '../workbook-forms.js';
const root = new URL('../public/data/',import.meta.url);
const catalog = JSON.parse(await readFile(new URL('ahs-catalog.json',root),'utf8'));
function fixture(){return {name:'Tes RAB',location:'Jakarta',owner:'Pemilik',date:'2026-11-05',overhead:10,tax:11,rates:{},items:[{...structuredClone(catalog[0]),id:'i1',group:'Persiapan',volume:100}],smkk:[{id:'s1',name:'Helm keselamatan',unit:'buah',volume:2,price:50000}]};}
test('RAB follows actual AHS coefficients, applies overhead once, SMKK separately, and tax to the configured base',()=>{
 const p=fixture(),i=p.items[0];p.rates[rateKey(i,i.components[0])]=100000;p.rates[rateKey(i,i.components[1])]=150000;
 const r=calculateProject(p);
 assert.equal(r.items[0].direct,5750);assert.equal(r.items[0].margin,575);assert.equal(r.items[0].unitPrice,6325);
 assert.equal(r.subtotal,632500);assert.equal(r.smkk,100000);assert.equal(r.taxBase,732500);assert.equal(r.tax,80575);assert.equal(r.total,813075);assert.equal(r.incomplete,false);
 assert.equal(resources(p).find(c=>c.name==='Pekerja').quantity,5);
});
test('Missing rates are incomplete; explicit zero rates are valid; zero-volume and empty projects remain drafts',()=>{
 const p=fixture();assert.equal(calculateProject(p).missing,2);assert.equal(calculateProject(p).incomplete,true);
 for(const c of p.items[0].components)p.rates[rateKey(p.items[0],c)]=0;
 assert.equal(calculateProject(p).missing,0);assert.equal(calculateProject(p).incomplete,false);
 p.items[0].volume=0;assert.equal(calculateProject(p).incomplete,true);p.items=[];assert.equal(calculateProject(p).incomplete,true);
});
test('Shared resource prices recalculate all matching items while trades, fields, and units remain distinct',()=>{
 const p=fixture();p.items.push({...structuredClone(p.items[0]),id:'i2',volume:20});
 const c=p.items[0].components[0],key=rateKey(p.items[0],c);p.rates[key]=200000;
 assert.equal(calculateProject(p).items[1].breakdown[0].price,200000);
 assert.equal(resources(p).find(c=>c.name==='Pekerja').quantity,6);
 assert.notEqual(key,rateKey(p.items[0],{...c,unit:'jam'}));assert.notEqual(key,rateKey({...p.items[0],docId:'vi'},c));
 assert.notEqual(rateKey(p.items[0],{...c,name:'Tukang Kayu'}),rateKey(p.items[0],{...c,name:'Tukang batu'}));
});
test('CSV prices round-trip quoted JSON keys; imports are atomic and reject invalid/negative rates',()=>{
 const p=fixture(),res=resources(p);const csv=toCsv([['kunci','nama','satuan','kelompok','harga'],...res.map(c=>[c.key,c.name,c.unit,c.group,'100000,50'])]);
 const out=importRates(csv,p);assert.equal(out.count,2);assert.equal(out.rates[res[0].key],100000.5);assert.deepEqual(p.rates,{});
 assert.throws(()=>importRates(toCsv([['kunci','harga'],[res[0].key,-1]]),p));assert.throws(()=>importRates('kunci;harga\nunknown;100',p));
 assert(toCsv([['=HYPERLINK("bad")']]).includes("'=HYPERLINK"));
});
test('Backup schema rejects invalid quantities and component types and preserves rates for valid projects',()=>{
 const p=fixture();const restored=validateProject(p);assert.equal(restored.items[0].volume,100);
 p.items[0].volume=-1;assert.throws(()=>validateProject(p));p.items[0].volume=1;p.items[0].components[0].group='Unknown';assert.throws(()=>validateProject(p));
});
test('Every curated AHS coefficient and code is present in its declared source page',async()=>{
 const verified=JSON.parse(await readFile(new URL('ahs-verified.json',root),'utf8'));assert.equal(verified.length,18);
 const cache={};for(const a of verified){cache[a.docId]??=JSON.parse(await readFile(new URL(`${a.docId}.json`,root),'utf8'));const text=cache[a.docId][a.page-1];
 assert(text, a.id);if(a.docId!=='v')assert(text.includes(a.code),a.id);
 for(const c of a.components){assert(text.includes(c.sourceCoefficient),`${a.id}: ${c.name} ${c.sourceCoefficient}`);assert.equal(c.coefficient,Number(c.sourceCoefficient.replace(',','.')));}
 }
});

test('WBS headings do not add costs; unlinked work stays draft; row descriptions and remarks survive backup',async()=>{
 const {wbsNumbers}=await import('../rab-core.js');
 const p=fixture();for(const c of p.items[0].components)p.rates[rateKey(p.items[0],c)]=0;
 const heading={id:'h',code:'',title:'Persiapan',group:'WBS',unit:'',volume:0,components:[],heading:true,wbsLevel:1,remarks:'Judul'};
 p.items.unshift(heading);p.items[1].wbsLevel=2;p.items[1].remarks='Sesuai gambar kerja';
 assert.equal(calculateProject(p).incomplete,false);
 const restored=validateProject(p);assert.equal(restored.items[0].heading,true);assert.equal(restored.items[1].remarks,'Sesuai gambar kerja');
 p.items.push({...heading,heading:false,wbsLevel:3,title:'Pekerjaan belum dipilih',id:'u'});assert.equal(calculateProject(p).incomplete,true);
 assert.deepEqual(wbsNumbers([{wbsLevel:1},{wbsLevel:2},{wbsLevel:3},{wbsLevel:4},{wbsLevel:3},{wbsLevel:2},{wbsLevel:1},{wbsLevel:2}]),['A','1','a','•','b','2','B','1']);
});

test('Workbook HSD metadata round-trips without replacing actual prices with SHB or copying sample discounts',()=>{
 const p=fixture(),c=resources(p)[0];
 const csv=toCsv([['kunci','kode','harga shb','harga','keterangan'],[c.key,'L.01','200000','175000','Harga setempat, per OH']]);
 const result=importRates(csv,p);assert.equal(result.rates[c.key],175000);assert.equal(result.resourceMeta[c.key].shb,200000);assert.equal(result.resourceMeta[c.key].code,'L.01');
 const restored=validateProject({...p,rates:result.rates,resourceMeta:result.resourceMeta,year:'2026',coordinates:'Koordinat proyek',documentType:'HPS'});
 assert.equal(restored.resourceMeta[c.key].remarks,'Harga setempat, per OH');assert.equal(restored.year,'2026');assert.equal(restored.documentType,'HPS');
 assert.throws(()=>importRates(toCsv([['kunci','harga shb','harga'],[c.key,'-1','123']]),p));assert.deepEqual(p.rates,{});
});
test('Workbook fourth AHS group is included in direct cost and overhead once',()=>{
 const p=fixture(),i=p.items[0];i.components=[{group:'Lain-lain',name:'Biaya tambahan terukur',unit:'buah',coefficient:2}];p.rates[rateKey(i,i.components[0])]=1000;
 const r=calculateItem(i,p.rates,10);assert.equal(r.direct,2000);assert.equal(r.margin,200);assert.equal(r.unitPrice,2200);
});

test('Empirical AHS uses fixed Empiris code, preserves independent rates and basis through backup, and contributes to RAB',()=>{
 const p=fixture(),i=p.items[0];Object.assign(i,{code:'Empiris',docId:'',page:1,empirical:true,manual:true,note:'Pengamatan 2 OH untuk hasil 4 m²',components:[{group:'Tenaga kerja',name:'Pekerja',unit:'OH',coefficient:0.5}],volume:3});p.smkk=[];p.tax=0;p.rates[rateKey(i,i.components[0])]=100000;
 assert.equal(calculateProject(p).total,165000);const restored=validateProject(p);assert.equal(restored.items[0].empirical,true);assert.equal(restored.items[0].code,'Empiris');assert.equal(calculateProject(restored).total,165000);
 assert.notEqual(rateKey(i,i.components[0]),rateKey({...i,empirical:false},i.components[0]));
 assert.throws(()=>validateProject({...p,items:[{...i,code:'A.1'}]}));assert.throws(()=>validateProject({...p,items:[{...i,docId:'iv'}]}));assert.throws(()=>validateProject({...p,items:[{...i,note:''}]}));
});

test('Adjusted AHS component insertion/removal recalculates costs and preserves source catalog and backup flags',()=>{
 const p=fixture(),item=p.items[0];p.smkk=[];p.tax=0;for(const c of item.components)p.rates[rateKey(item,c)]=0;
 const original=JSON.stringify(catalog[0]);
 for(const group of ['Tenaga kerja','Bahan','Peralatan','Lain-lain']){
  const c={group,name:'Tambahan '+group,unit:'buah',coefficient:2};item.components.push(c);p.rates[rateKey(item,c)]=1000;
 }
 item.adjusted=true;item.manual=true;
 assert.equal(calculateProject(p).subtotal,880000);const restored=validateProject(p);assert.equal(restored.items[0].adjusted,true);assert.equal(restored.items[0].manual,true);
 item.components.splice(2,4);assert.equal(calculateProject(p).subtotal,0);assert.equal(JSON.stringify(catalog[0]),original);
});

test('Reviewed WBS format uses uppercase scope titles, uppercase/lowercase alphabetic numbering and bullets',async()=>{
 const {wbsNumbers,wbsTitle}=await import('../rab-core.js');
 assert.equal(wbsTitle({title:'Lingkup pekerjaan beton',wbsLevel:1}),'LINGKUP PEKERJAAN BETON');assert.equal(wbsTitle({title:'Uraian pekerjaan',wbsLevel:2}),'Uraian pekerjaan');
 const items=Array.from({length:28},()=>({wbsLevel:1}));assert.equal(wbsNumbers(items)[26],'AA');assert.equal(wbsNumbers(items)[27],'AB');
 assert.deepEqual(wbsNumbers([{wbsLevel:1},{wbsLevel:2},{wbsLevel:3},{wbsLevel:4},{wbsLevel:4}]),['A','1','a','•','•']);
 const p=fixture();p.items.unshift({id:'scope',code:'',title:'pekerjaan persiapan',unit:'',group:'Lingkup',volume:0,heading:true,wbsLevel:1,components:[]});assert.equal(validateProject(p).items[0].title,'PEKERJAAN PERSIAPAN');
});

test('Scope recap uses level-1 boundaries, preserves ungrouped work and duplicate scope names, and matches RAB totals',async()=>{
 const {summarizeScopes}=await import('../rab-core.js');const p=fixture();p.overhead=10;p.tax=10;p.smkk=[{id:'s',name:'SMKK',unit:'ls',volume:1,price:20}];
 const work=n=>({...structuredClone(p.items[0]),id:'work'+n,volume:n,wbsLevel:2,components:[{group:'Tenaga kerja',name:'Pekerja',unit:'OH',coefficient:1}]});
 const heading=id=>({id,code:'',title:'LINGKUP SAMA',group:'Lingkup',unit:'',volume:0,components:[],heading:true,wbsLevel:1});
 p.items=[work(1),heading('scopeA'),work(2),{...heading('sub'),wbsLevel:2},heading('scopeB'),{...work(3),wbsLevel:3}];p.rates={[rateKey(p.items[0],p.items[0].components[0])]:100};
 const r=summarizeScopes(p);assert.deepEqual(r.scopes.map(s=>s.amount),[110,220,330,20]);assert.deepEqual(r.scopes.map(s=>s.count),[1,1,1,1]);assert.deepEqual(r.scopes.map(s=>s.number),['—','A','B','C']);assert.equal(r.scopes[0].id,null);assert.equal(r.scopes[1].title,r.scopes[2].title);assert.notEqual(r.scopes[1].id,r.scopes[2].id);assert.equal(r.subtotal,660);assert.equal(r.smkk,20);assert.equal(r.tax,68);assert.equal(r.total,748);assert.equal(r.scopes.reduce((n,s)=>n+s.amount,0),calculateProject(p).beforeTax);
});
test('Scope recap reports partial prices, unlinked work and empty scopes without inventing totals',async()=>{
 const {summarizeScopes}=await import('../rab-core.js');const p=fixture();p.items.unshift({id:'h',code:'',title:'LINGKUP A',group:'Lingkup',unit:'',volume:0,components:[],heading:true,wbsLevel:1});p.items.push({id:'empty',code:'',title:'LINGKUP B',group:'Lingkup',unit:'',volume:0,components:[],heading:true,wbsLevel:1});const r=summarizeScopes(p);assert.equal(r.scopes[0].incomplete,true);assert.equal(r.scopes[0].missing,2);assert.equal(r.scopes[1].count,0);assert.equal(r.scopes[1].amount,0);assert.equal(r.incomplete,true);
});

test('DPP 11/12 with PPN 12% adds 11% effective tax while keeping the full contract value in the final total',()=>{
 const p=fixture();p.taxScheme='dpp11of12';p.tax=12;p.smkk=[];p.overhead=0;p.items[0].volume=1;p.items[0].components=[{group:'Lain-lain',name:'Biaya pekerjaan',unit:'ls',coefficient:1}];p.rates={[rateKey(p.items[0],p.items[0].components[0])]:1200000};
 const r=calculateProject(p);assert.equal(r.beforeTax,1200000);assert.equal(r.taxBase,1100000);assert.equal(r.tax,132000);assert.equal(r.total,1332000);assert.notEqual(r.total,r.taxBase+r.tax);
 const restored=validateProject(p);assert.equal(restored.taxScheme,'dpp11of12');assert.equal(calculateProject(restored).total,1332000);
 p.smkk=[{id:'s',name:'SMKK',unit:'ls',volume:1,price:120000}];const smkk=calculateProject(p);assert.equal(smkk.beforeTax,1320000);assert.equal(smkk.taxBase,1210000);assert.equal(smkk.tax,145200);assert.equal(smkk.total,1465200);
});
test('Legacy tax settings and explicit zero tax are preserved; invalid DPP schemes are rejected',()=>{
 const p=fixture();p.tax=0;delete p.taxScheme;const old=validateProject(p);assert.equal(old.taxScheme,'full');assert.equal(old.tax,0);p.taxScheme='dpp11of12';p.tax=0;const exempt=validateProject(p);assert.equal(calculateProject(exempt).tax,0);p.taxScheme='unknown';assert.throws(()=>validateProject(p));
});

test('General Information requires all seven blanks and validates budget/year without dropping MA/Sub MA or Unit Kerja',async()=>{
 const {projectInformationErrors}=await import('../rab-core.js');const p=fixture();Object.assign(p,{name:'',ma:'',subMa:'',workUnit:'',programCategory:'',year:'',budget:null});assert.equal(Object.keys(projectInformationErrors(p)).length,7);
 Object.assign(p,{name:'Pekerjaan',ma:'0001',subMa:'0002',workUnit:'Unit A',programCategory:'Beban',year:'2026',budget:1000000});assert.deepEqual(projectInformationErrors(p),{});
 for(const key of ['name','ma','subMa','workUnit','programCategory','year','budget']){const bad={...p,[key]:key==='budget'?null:' '};assert(Object.hasOwn(projectInformationErrors(bad),key));}
 assert(projectInformationErrors({...p,year:'20xx'}).year);assert(projectInformationErrors({...p,budget:-1}).budget);assert(projectInformationErrors({...p,budget:0}).budget);
 const restored=validateProject(p);assert.equal(restored.ma,'0001');assert.equal(restored.subMa,'0002');assert.equal(restored.workUnit,'Unit A');assert.equal(restored.budget,1000000);
 p.year='';assert.equal(validateProject(p).year,'');assert.throws(()=>validateProject({...p,budget:-1}));
});

test('Program category and four-digit account codes validate and survive backup with listed work units',async()=>{
 const {projectInformationErrors}=await import('../rab-core.js');const units=JSON.parse(await readFile(new URL('work-units.json',root),'utf8'));assert.equal(units.length,9);assert.deepEqual(units.slice(0,7),['I','II','III','IV','V','VI','VII'].map(n=>'Unit Wilayah '+n));
 const p={...fixture(),ma:'0012',subMa:'0034',workUnit:units[0],programCategory:'Investasi',year:'2026',budget:1000000};assert.deepEqual(projectInformationErrors(p,units),{});assert.equal(validateProject(p).programCategory,'Investasi');assert.equal(validateProject(p).ma,'0012');
 for(const code of ['123','12345','12ab'])assert(projectInformationErrors({...p,ma:code},units).ma);
 assert(projectInformationErrors({...p,programCategory:''},units).programCategory);assert(projectInformationErrors({...p,workUnit:'Tidak terdaftar'},units).workUnit);assert.throws(()=>validateProject({...p,programCategory:'Lainnya'}));
});

test('SMKK is one fixed level-1 scope without mutating project rows or adding overhead/tax twice',async()=>{
 const {summarizeScopes,smkkScope}=await import('../rab-core.js');const p=fixture();p.items[0].wbsLevel=2;p.overhead=15;p.tax=12;p.taxScheme='dpp11of12';p.smkk=[{id:'s1',name:'APD',unit:'set',volume:2,price:100}];
 const before=JSON.stringify(p),base=calculateProject(p),first=summarizeScopes(p),second=summarizeScopes(p);
 assert.equal(JSON.stringify(p),before);assert.equal(first.scopes.filter(s=>s.kind==='smkk').length,1);assert.equal(second.scopes.filter(s=>s.kind==='smkk').length,1);assert.equal(smkkScope(p).wbsLevel,1);assert.equal(first.scopes.at(-1).title,'BIAYA PENERAPAN SMKK');assert.equal(first.scopes.at(-1).amount,200);assert.equal(first.scopeSubtotal,base.subtotal+200);assert.equal(first.total,base.total);assert.equal(first.tax,base.tax);
 const draft={...p,smkk:[]};assert.equal(summarizeScopes(draft).scopes.at(-1).amount,0);assert.equal(summarizeScopes(draft).scopes.at(-1).number,'A');
 const restored=validateProject(p);assert.equal(restored.smkk.length,1);assert.equal(summarizeScopes(restored).scopes.filter(s=>s.kind==='smkk').length,1);
});

test('Budget summary uses all work plus SMKK, DPP 11/12, PPN 12%, and rounds only the final total to nearest hundred',()=>{
 const p=fixture();p.taxScheme='dpp11of12';p.tax=12;p.overhead=0;p.items[0].volume=1;p.items[0].components=[{group:'Lain-lain',name:'Biaya pekerjaan',unit:'ls',coefficient:1}];p.rates={[rateKey(p.items[0],p.items[0].components[0])]:1234567.89};p.smkk=[{id:'smkk',name:'SMKK',unit:'ls',volume:1,price:321.11}];
 const r=calculateProject(p);assert.equal(r.beforeTax,1234889);assert.equal(r.taxBase,1131981.58);assert.equal(r.tax,135837.79);assert.equal(r.total,1370726.79);assert.equal(r.roundedTotal,1370700);
 p.tax=0;p.smkk=[];for(const [price,rounded]of [[0,0],[49.99,0],[50,100],[149.99,100],[150,200],[199.99,200],[123450,123500]]){p.rates[rateKey(p.items[0],p.items[0].components[0])]=price;const row=calculateProject(p);assert.equal(row.total,price);assert.equal(row.roundedTotal,rounded);}
});

test('Recap package quantities default to one, multiply scope prices, survive restored IDs and preserve source RAB',async()=>{
 const {summarizeScopePackages}=await import('../rab-core.js');const p=fixture();
 p.items.unshift({id:'scope',code:'',title:'LINGKUP',unit:'',group:'',heading:true,wbsLevel:1,volume:0,components:[]});
 for(const c of p.items[1].components)p.rates[rateKey(p.items[1],c)]=1000;
 p.taxScheme='dpp11of12';p.tax=12;
 const base=calculateProject(p),first=summarizeScopePackages(p);assert.equal(first.total,base.total);assert(first.scopes.every(s=>s.volume===1&&s.unit==='paket'&&s.unitPrice===s.packageAmount));
 p.items[0].recapVolume=2.5;p.smkkRecapVolume=0;const changed=summarizeScopePackages(p);
 assert.equal(changed.scopes[0].packageAmount,Math.round(base.subtotal*2.5*100)/100);assert.equal(changed.beforeTax,changed.scopes[0].packageAmount);assert.equal(changed.taxBase,Math.round(changed.beforeTax*11/12*100)/100);assert.deepEqual(calculateProject(p),base);
 const restored=validateProject(JSON.parse(JSON.stringify(p)));assert.equal(restored.items[0].recapVolume,2.5);assert.equal(restored.smkkRecapVolume,0);assert.equal(summarizeScopePackages(restored).total,changed.total);
 assert.throws(()=>validateProject({...p,smkkRecapVolume:-1}));assert.throws(()=>validateProject({...p,items:p.items.map(i=>({...i,recapVolume:-1}))}));
 p.items.shift();p.recapUnassignedVolume=3;assert.equal(summarizeScopePackages(validateProject(p)).scopes[0].volume,3);
});

test('Empirical numbering is sequential, survives backups and deletion, and preserves legacy codes',async()=>{
 const {nextEmpiricalCode}=await import('../rab-core.js');const p=fixture();p.items=[];assert.equal(nextEmpiricalCode(p),'Empiris-001');
 const item={...fixture().items[0],empirical:true,code:'Empiris-011',docId:'',note:'Observasi lapangan'};p.items=[item];assert.equal(nextEmpiricalCode(p),'Empiris-012');
 const restored=validateProject(p);assert.equal(restored.empiricalSequence,11);assert.equal(restored.items[0].code,'Empiris-011');restored.items=[];assert.equal(nextEmpiricalCode(validateProject(restored)),'Empiris-012');
 assert.throws(()=>validateProject({...p,empiricalSequence:-1}));assert.throws(()=>validateProject({...p,items:[{...item,code:'Empiris-000'}]}));
 const legacy=validateProject({...p,items:[{...item,code:'Empiris'}]});assert.equal(legacy.items[0].code,'Empiris');assert.equal(nextEmpiricalCode(legacy),'Empiris-001');
});

test('Nested WBS parents roll up leaf costs without billing their own AHS, volumes or resources twice',async()=>{
 const {summarizeScopes,wbsStructure}=await import('../rab-core.js');const p=fixture();p.overhead=0;p.tax=0;p.smkk=[];p.rates={};
 const work=(id,level,volume,price)=>{const item={id,code:id,title:id,unit:'m³',group:'Pekerjaan',docId:'',page:1,wbsLevel:level,volume,components:[{group:'Bahan',name:id,unit:'m³',coefficient:1}]};if(price!=null)p.rates[rateKey(item,item.components[0])]=price;return item;};
 p.items=[{...work('Scope',1,0,null),heading:true,components:[]},work('Parent',2,999,null),work('Sub-parent',3,2,null),work('Leaf a',4,3,20),work('Leaf b',3,4,5),work('Sibling',2,2,15)];
 const r=calculateProject(p);assert.deepEqual(r.items.map(r=>r.amount),[110,80,60,60,20,30]);assert.equal(r.subtotal,110);assert.equal(r.missing,0);assert.equal(r.incomplete,false);assert.deepEqual(r.items.map(r=>r.billable),[false,false,false,true,true,true]);assert.equal(summarizeScopes(p).scopes[0].amount,110);assert.equal(summarizeScopes(p).scopes[0].count,3);assert.deepEqual(resources(p).map(r=>r.name).sort(),['Leaf a','Leaf b','Sibling']);assert.equal(wbsStructure(p.items)[1].children.length,2);
 p.items.splice(3,1);p.rates[rateKey(p.items[2],p.items[2].components[0])]=10;const next=calculateProject(p);assert.equal(next.items[2].billable,true);assert.equal(next.items[2].amount,20);assert.equal(next.subtotal,70);assert.equal(calculateProject(validateProject(p)).subtotal,70);
 p.items[1].components=[];assert.equal(calculateProject(p).incomplete,false);p.items.splice(2,2);assert.equal(calculateProject(p).items[1].unlinked,true);assert.equal(calculateProject(p).incomplete,true);
});

test('Resource categories distinguish material, wages, equipment, explicit rentals and other costs; source/KDN metadata survives import and backup',async()=>{
 const {resourceCategories,resourceCategory}=await import('../rab-core.js');assert.deepEqual(resourceCategories,['BAHAN/ MATERIAL','TENAGA KERJA','ALAT','SEWA','LAINNYA']);
 for(const [group,name,expected]of [['Bahan','Semen','BAHAN/ MATERIAL'],['Tenaga kerja','Mandor','TENAGA KERJA'],['Peralatan','Excavator','ALAT'],['Peralatan','Sewa crane','SEWA'],['Lain-lain','Biaya rental pompa','SEWA'],['Lain-lain','Biaya pengujian','LAINNYA']])assert.equal(resourceCategory({group,name}),expected);
 const p=fixture(),key=rateKey(p.items[0],p.items[0].components[0]);p.resourceMeta={[key]:{code:'L1',remarks:'Upah lokal',priceSource:'Survei proyek',kdn:'85%',shb:100}};const restored=validateProject(p);assert.deepEqual(restored.resourceMeta[key],p.resourceMeta[key]);
 const imported=importRates(toCsv([['kunci','harga','sumber harga','nilai kdn','keterangan'],[key,'120000','Survei toko','90','Sesuai lokasi']]),restored);assert.equal(imported.resourceMeta[key].priceSource,'Survei toko');assert.equal(imported.resourceMeta[key].kdn,'90');assert.equal(imported.resourceMeta[key].remarks,'Sesuai lokasi');assert.equal(imported.rates[key],120000);assert.equal(validateProject({...restored,...imported}).resourceMeta[key].kdn,'90');
 const modern=importRates(toCsv([['kunci','harga satuan','tkdn (%)'],[key,'125000','91%']]),restored);assert.equal(modern.rates[key],125000);assert.equal(modern.resourceMeta[key].kdn,'91%');
 const html=hsdForm(resources({...restored,...imported}),{...restored,...imported});assert.ok(html.indexOf('HARGA SATUAN (Rp)')<html.indexOf('TKDN (%)'));assert.doesNotMatch(html,/HARGA SHB/);assert.match(html,/class="hsd-note-cell"/);assert.match(html,/data-field="priceSource"/);assert.doesNotMatch(html,/data-field="remarks"/);assert.doesNotMatch(html,/>SDA</);assert.match(html,/TKDN belum diisi/);
 const duplicate={...restored,resourceMeta:{[key]:{priceSource:'Sumber sama',remarks:'Sumber sama'}}},duplicateHtml=hsdForm(resources(duplicate),duplicate);assert.equal((duplicateHtml.match(/Sumber sama/g)||[]).length,1);
 const history=group=>`<button data-ahs-history="i1" data-group="${group}" data-direction="undo"></button><button data-ahs-history="i1" data-group="${group}" data-direction="redo"></button>`,ahsHtml=ahsForm(restored.items[0],calculateItem(restored.items[0],restored.rates,restored.overhead),restored,true,false,{historyControls:history});assert.match(ahsHtml,/data-component-move=/);assert.match(ahsHtml,/data-direction="-1"/);assert.match(ahsHtml,/data-direction="1"/);assert.match(ahsHtml,/data-component-edit=/);assert.match(ahsHtml,/<th class="ahs-action-column">AKSI<\/th>/);assert.match(ahsHtml,/class="ahs-action-cell"/);assert.equal((ahsHtml.match(/data-ahs-history="i1"/g)||[]).length,8);for(const group of ['Tenaga kerja','Bahan','Peralatan','Lain-lain'])assert.match(ahsHtml,new RegExp(`data-group="${group}"`));assert.doesNotMatch(ahsHtml,/data-rate=/);assert.doesNotMatch(ahsHtml,/<span>Tambah<\/span>/);assert.match(ahsHtml,/Harga wajib diisi melalui HSD/);
 assert.throws(()=>validateProject({...p,resourceMeta:{[key]:{kdn:42}}}));assert.throws(()=>validateProject({...p,resourceMeta:{[key]:{priceSource:'x'.repeat(2001)}}}));
});

test('TKDN analysis mirrors RAB volume, AHS component amount and HSD percentages without changing the AHS form',()=>{
 const p=fixture(),item=p.items[0];p.overhead=10;p.resourceMeta={};
 item.components.forEach((component,index)=>{const key=rateKey(item,component);p.rates[key]=(index+1)*100000;p.resourceMeta[key]={kdn:index?'50%':'80%'};});
 item.volume=4;const result=calculateTkdnItem(item,p),first=result.breakdown[0];
 assert.equal(result.volume,4);assert.equal(first.workCost,first.cost*4);assert.equal(first.kdn,first.workCost*.8);assert.equal(result.workDirect,result.direct*4);assert.equal(result.workMargin,result.margin*4);assert.equal(result.amount,result.unitPrice*4);assert.equal(result.missingTkdn,0);
 item.volume=7;const connected=calculateTkdnItem(item,p);assert.equal(connected.breakdown[0].workCost,first.cost*7);assert.equal(connected.breakdown[0].kdn,first.cost*7*.8);
 const html=tkdnForm(item,connected,p);assert.match(html,/Volume pekerjaan/);assert.match(html,/HARGA PEKERJAAN \(Rp\)/);assert.match(html,/TKDN \(%\)/);assert.match(html,/KDN \(Rp\)/);assert.doesNotMatch(html,/\(A\)|\(C\)|\(D\)/);assert.doesNotMatch(html,/Biaya Umum dan Keuntungan/);assert.match(html,/Nilai KDN/);assert.doesNotMatch(html,/<th>KODE<\/th>/);assert.doesNotMatch(html,/<th>SATUAN<\/th>/);assert.doesNotMatch(html,/<th>KOEFISIEN<\/th>/);assert.doesNotMatch(html,/<th>HARGA SATUAN \(Rp\)<\/th>/);
 delete p.resourceMeta[rateKey(item,item.components[0])].kdn;const incomplete=calculateTkdnItem(item,p);assert.equal(incomplete.missingTkdn,1);assert.match(tkdnForm(item,incomplete,p),/TKDN belum diisi di HSD/);
});

test('TKDN report merges identical AHS volumes and keeps analysis, detail and recap totals identical',()=>{
 const p=fixture(),components=[['Tenaga kerja','Pekerja',100,100],['Bahan','Semen',200,50],['Peralatan','Molen',300,25],['Lain-lain','Uji mutu',400,0]].map(([group,name,price,kdn])=>({group,name,unit:'unit',coefficient:1,price,kdn}));
 const work=(id,title,volume)=>({id,code:'A.1',catalogId:'same-ahs',docId:'iv',page:10,title,ahsTitle:'AHS YANG SAMA',unit:'m²',volume,wbsLevel:2,components:components.map(({price,kdn,...component})=>component)}),heading=(id,title)=>({id,code:'',title,unit:'',volume:0,wbsLevel:1,heading:true,components:[]});
 const first=work('w1','Pekerjaan satu',2),second=work('w2','Pekerjaan dua',3);p.items=[heading('s1','LINGKUP SATU'),first,heading('s2','LINGKUP DUA'),second];p.rates={};p.resourceMeta={};p.smkk=[];
 components.forEach((source,index)=>{const component=first.components[index],key=rateKey(first,component);p.rates[key]=source.price;p.resourceMeta[key]={kdn:`${source.kdn}%`};});
 const report=calculateTkdnReport(p);assert.equal(report.analyses.length,1);assert.equal(report.analyses[0].result.volume,5);assert.equal(report.analyses[0].result.itemCount,2);assert.equal(report.total,5000);assert.equal(report.kdn,1375);assert.equal(report.percent,27.5);assert.equal(report.goods.total,1000);assert.equal(report.services.total,4000);assert.equal(report.categories.find(row=>row.id==='IV').total,1500);assert.equal(report.categories.find(row=>row.id==='V').total,500);
 const analysis=tkdnForm(report.analyses[0].item,report.analyses[0].result,p),detail=tkdnDetailForm(report,p),recap=tkdnRecapForm(report,p);assert.match(analysis,/5 m²/);assert.match(analysis,/2 pekerjaan digabung/);assert.match(analysis,/27,5%/);assert.match(detail,/LINGKUP SATU/);assert.match(detail,/LINGKUP DUA/);assert.match(detail,/Material Langsung/);assert.match(detail,/Alat Kerja \/ Fasilitas Kerja/);assert.match(detail,/27,5%/);assert.doesNotMatch(detail,/tkdn-report-identity/);assert.match(recap,/Sub Total Barang/);assert.match(recap,/Sub Total Jasa/);assert.match(recap,/27,5%/);assert.doesNotMatch(recap,/FORMULIR PERHITUNGAN|Self Assessment|Formulir Rekapitulasi|tkdn-report-identity/);
});

test('print workbook follows the requested A4 sequence, orientation, margins and typography',async()=>{
 const app=await readFile(new URL('../rab-app.js',import.meta.url),'utf8'),start=app.indexOf('function printRab()'),end=app.indexOf('function openSavedProject',start),print=app.slice(start,end),sequence=print.slice(print.indexOf('printHtml(['));
 const order=["formHeader(p,'REKAPITULASI RENCANA","formHeader(p,'RENCANA ANGGARAN",'ahsPages',"formHeader(p,'HARGA SATUAN DASAR","formHeader(p,'REKAPITULASI TKDN","formHeader(p,'RINCIAN TKDN",'tkdnPages'].map(token=>sequence.indexOf(token));assert.ok(order.every(index=>index>=0));assert.deepEqual([...order].sort((a,b)=>a-b),order);
 assert.match(print,/recap-rab'\)/);assert.match(print,/rab'\)/);assert.match(print,/hsd'\)/);for(const name of ['ahs','tkdn-recap','tkdn-detail','tkdn-analysis'])assert.match(print,new RegExp(`'landscape','${name}'`));
 const css=await readFile(new URL('../rab.css',import.meta.url),'utf8');assert.match(css,/@page print-portrait\{size:A4 portrait;margin:20mm 15mm 15mm 15mm\}/);assert.match(css,/@page print-landscape\{size:A4 landscape;margin:20mm 15mm 15mm 15mm\}/);assert.match(css,/font-size:11pt/);assert.match(css,/height:16pt/);assert.match(css,/height:20pt/);assert.match(css,/font-size:14pt;text-transform:uppercase/);
 const header=formHeader({...fixture(),name:'Proyek Contoh'},'RENCANA ANGGARAN BIAYA (RAB)');assert.match(header,/class="print-project-title">Proyek Contoh<\/h1>/);assert.doesNotMatch(header,/<dt>Nama Pekerjaan<\/dt>/);
});

test('AHS action and transfer icons use the requested palette and cloud concept',async()=>{
 const icon=async name=>readFile(new URL(`../public/icons/${name}.svg`,import.meta.url),'utf8');
 for(const name of ['up','down']){const move=await icon(name);assert.match(move,/#cfd661/i);assert.match(move,/#324e90/i);assert.doesNotMatch(move,/x="3\.5"/);}
 for(const name of ['roll-up','roll-down']){const roll=await icon(name);assert.match(roll,/#a6c8e2/i);assert.match(roll,/#324e90/i);assert.doesNotMatch(roll,/x="3\.5"/);assert.equal((roll.match(/<rect/g)||[]).length,1);assert.equal((roll.match(/<path/g)||[]).length,1);}
 assert.match(await icon('undo'),/#aa5e7a/);assert.match(await icon('redo'),/#aa5e7a/);
 const edit=await icon('edit');assert.match(edit,/#3572EF/);assert.equal((edit.match(/<path/g)||[]).length,1);assert.match(edit,/fill="#fff"/);
 for(const name of ['upload','download']){const transfer=await icon(name);assert.match(transfer,/fill="#fff"/);assert.match(transfer,/A6 6/);assert.match(transfer,/<rect x="1" y="1" width="22" height="22" rx="4"/);}
 for(const name of ['next','previous']){const jump=await icon(name);assert.match(jump,/#324e90/i);assert.match(jump,/stroke="#fff"/);}
 for(const name of ['indent','outdent']){const indent=await icon(name);assert.match(indent,/#843054/i);assert.match(indent,/stroke="#fff"/);}
 const print=await icon('print');assert.match(print,/#8bccb9/i);assert.match(print,/#324e90/i);
 const update=await icon('update');assert.match(update,/#6061b6/i);assert.equal((update.match(/fill="#fff"/g)||[]).length,2);assert.equal((update.match(/<rect/g)||[]).length,1);assert.equal((update.match(/<path/g)||[]).length,2);
 const change=await icon('change-calculation');assert.match(change,/#f04438/i);assert.match(change,/stroke="#fff"/);assert.match(change,/stroke-width="2\.2"/);assert.equal((change.match(/<rect/g)||[]).length,1);assert.equal((change.match(/<path/g)||[]).length,5);assert.match(change,/M5\.5 7\.5h2\.4/);assert.match(change,/M5\.5 16\.5h2\.4/);
 const quantityUi=await readFile(new URL('../quantity-ui.js',import.meta.url),'utf8');assert.match(quantityUi,/data-quantity-apply[^>]*><span class="update-icon"[^>]*><\/span>Perbarui Volume/);assert.match(quantityUi,/data-quantity-structural-add/);assert.match(quantityUi,/data-quantity-structural-edit[^>]*><span class="change-calculation-icon"[^>]*><\/span>Ubah Perhitungan/);
});

test('global header is removed, edition moves to every footer, toolbars match and money uses Indonesian separators',async()=>{
 const index=await readFile(new URL('../index.html',import.meta.url),'utf8'),references=await readFile(new URL('../references.html',import.meta.url),'utf8'),app=await readFile(new URL('../rab-app.js',import.meta.url),'utf8'),library=await readFile(new URL('../app.js',import.meta.url),'utf8'),navigation=await readFile(new URL('../button-navigation.js',import.meta.url),'utf8'),menu=await readFile(new URL('../menu-icons.js',import.meta.url),'utf8'),sidebarToggle=await readFile(new URL('../sidebar-toggle.js',import.meta.url),'utf8'),server=await readFile(new URL('../scripts/server.mjs',import.meta.url),'utf8'),css=await readFile(new URL('../theme.css',import.meta.url),'utf8');
 for(const html of [index,references]){assert.doesNotMatch(html,/<header class="topbar">/);assert.match(html,/<footer>.*VGSTudio\.id ©.*class="footer-edition">EDISI 2026/s);assert.match(html,/floating-mobile-menu/);assert.match(html,/id="sidebar-toggle"[^>]*aria-controls="sidebar"[^>]*aria-expanded="false"/);}
 assert.match(app,/const breadcrumb=\$\('#breadcrumb-current'\);if\(breadcrumb\)/);assert.match(library,/const breadcrumb=\$\('#breadcrumb-current'\);if\(breadcrumb\)/);
 assert.match(app,/class="button subtle" data-action="import-project"/);assert.match(app,/key==='budget'\?'data-money'/);assert.match(app,/moneyInput\(p\.budget\)/);
 assert.match(css,/min-height:44px;height:44px;padding:9px 13px;font-family:inherit;font-size:12px/);assert.match(css,/background:#e3efe4!important;border-color:#7fa58a!important/);assert.match(css,/width:24px!important;height:24px!important/);
 assert.match(css,/--ui-action-height:44px;--ui-action-radius:9px;--ui-action-border:1px;--ui-action-icon:20px;--ui-action-stroke:2\.4px/);assert.match(css,/#main \.rab-heading>\.action-row\{[^}]*justify-content:flex-end/);assert.match(css,/\.workspace\{box-sizing:border-box;min-width:0;max-width:calc\(100vw - var\(--sidebar\)\);overflow-x:clip\}/);assert.match(css,/project-entry-choice\[data-action="start-project"\].*icons\/add\.svg/);assert.match(css,/project-entry-choice\[data-action="import-project"\].*icons\/upload\.svg/);
 assert.match(navigation,/icon\.classList\.add\('action-symbol-icon',`action-symbol-\$\{kind\}`\)/);assert.match(navigation,/icon\.replaceChildren\(\)/);assert.match(navigation,/explicit==='none'/);assert.doesNotMatch(navigation,/action-symbol-surface|navigation-direction-surface/);
 assert.match(css,/--ui-control-font-size:13px;--ui-icon-button-size:28px;--ui-action-icon:20px;--ui-entry-icon-size:44px/);assert.match(css,/icon-only-control[^}]*border:0!important/);assert.match(css,/background-size:var\(--ui-entry-icon-size\) var\(--ui-entry-icon-size\)!important/);for(const name of ['add','upload','download','print','previous','next','up','down','indent','outdent','edit','delete','undo','redo'])assert.match(css,new RegExp(`icons/${name}\\.svg`));assert.match(css,/\.workbook-ahs \.ahs-action-column,\.workbook-ahs \.ahs-action-cell/);
 assert.match(css,/--sidebar-rail:72px/);assert.match(css,/\.sidebar\.sidebar-pinned\{width:var\(--sidebar-expanded\)/);assert.match(css,/\.workspace\{margin-left:var\(--sidebar-rail\);max-width:calc\(100vw - var\(--sidebar-rail\)\);transition:margin-left \.18s ease,max-width \.18s ease\}/);assert.match(css,/\.sidebar\.sidebar-pinned~\.workspace\{margin-left:var\(--sidebar-expanded\);max-width:calc\(100vw - var\(--sidebar-expanded\)\)\}/);assert.match(css,/\.sidebar-toggle,\.sidebar-toggle\.balloon-control\.icon-only-control\{[^}]*position:fixed[^}]*left:18px[^}]*width:36px!important;height:36px!important[^}]*background:transparent!important[^}]*border:0!important/);assert.match(css,/\.sidebar\.sidebar-pinned~\.sidebar-toggle\{left:calc\(var\(--sidebar-expanded\) - 52px\)\}/);assert.doesNotMatch(css,/\.sidebar:is\(:hover,:focus-within\)/);
 assert.match(css,/--white:#fff;--gray:#f4f4f4;--yellow:#ffde68;--orange:#ffb018;--teal:#00beaa;--dark-teal:#007f78;--forest:#203233/);assert.match(css,/--sidebar-expanded:280px/);assert.match(css,/\.sidebar:not\(\.sidebar-pinned\) #navigation a>span:not\(\.nav-symbol\)/);assert.match(css,/#navigation \.sidebar-menu-icon,#navigation \.tkdn-sidebar-menu-icon\{[^}]*width:24px;height:24px/);assert.match(css,/\.sidebar\.sidebar-pinned~\.workspace \.ahs-grid\{grid-template-columns:1fr\}/);assert.match(css,/@media screen and \(max-width:760px\)\{\s*\.page-freeze-controls,\.hsd-controls\{top:60px\}/);
 assert.match(app,/import \{ initPersistentSidebar, setSidebarExpanded \} from '\.\/sidebar-toggle\.js'/);assert.match(library,/import \{ initPersistentSidebar \} from '\.\/sidebar-toggle\.js'/);for(const script of [app,library])assert.match(script,/initPersistentSidebar\(\)/);
 assert.match(sidebarToggle,/rab-studio-sidebar-expanded/);assert.match(sidebarToggle,/localStorage\.getItem\(sidebarStateKey\)/);assert.match(sidebarToggle,/localStorage\.setItem\(sidebarStateKey, String\(expanded\)\)/);assert.match(sidebarToggle,/classList\.toggle\('sidebar-pinned', expanded\)/);assert.match(sidebarToggle,/aria-expanded/);assert.match(sidebarToggle,/export function setSidebarExpanded\(expanded, persist = false\)/);
 assert.match(app,/pinned=table\.matches\('\.workbook-hsd,\.resource-sheet'\)\?0:innerWidth<=760\?1:2/);assert.match(menu,/preserveAspectRatio="xMidYMid meet"/);
 assert.doesNotMatch(app,/references\.html#library" target="_blank"/);assert.match(references,/href="index\.html#home" class="brand"/);assert.match(references,/>RAB<span class="brand-bold">Studio/);
 assert.match(server,/relative\.startsWith\('icons\/'\)/);assert.match(server,/'sidebar-toggle\.js'/);
 assert.match(app,/const fmt = n => new Intl\.NumberFormat\('id-ID'/);assert.match(app,/const rp = n => 'Rp ' \+ fmt\(n\)/);
 assert.match(app,/const sidebarRoutes=\['project','quantity','recap','rab','catalog','prices','tkdn','assistant'\]/);assert.match(app,/function tkdnPreviewNavigation\(index,pages\)/);for(const page of ['analysis','detail','recap'])assert.match(app,new RegExp(`tkdn-preview-${page}`));assert.match(app,/data-action="tkdn-preview-\$\{page\.key\}"/);assert.doesNotMatch(app,/function tkdnDetailView|function tkdnRecapView/);
 assert.match(app,/function quantityWorkList\(p\)/);assert.match(app,/data-quantity-work=/);assert.match(css,/#calculator-table \.calculator-field-label/);assert.match(css,/\.tkdn-preview-tab\[aria-current="page"\]/);assert.doesNotMatch(css,/\.tkdn-preview-progress/);
});

test('home routes, compact splash content, mobile drawer layering and shared type scale stay connected',async()=>{
 const index=await readFile(new URL('../index.html',import.meta.url),'utf8'),references=await readFile(new URL('../references.html',import.meta.url),'utf8'),app=await readFile(new URL('../rab-app.js',import.meta.url),'utf8'),library=await readFile(new URL('../app.js',import.meta.url),'utf8'),css=await readFile(new URL('../theme.css',import.meta.url),'utf8');
 const home=app.slice(app.indexOf('function homeFooter'),app.indexOf('function header'));
 assert.match(index,/href="#home" class="brand"/);assert.match(references,/href="index\.html#home" class="brand"/);
 assert.match(app,/function view\(\).*\['home','project','quantity','recap','rab','catalog','prices','tkdn','assistant'\].*\?route:'home'/);
 assert.match(home,/function homeView\(\)/);assert.match(home,/Rencanakan .*\|.* Hitung .*\|.* Wujudkan/);assert.match(home,/href="#project"[^>]*>Mulai Rencanakan</);assert.doesNotMatch(home,/references\.html#home|Ikhtisar Pustaka/);assert.match(home,/class="app-home-brand"/);assert.match(home,/class="app-home-message"/);assert.match(home,/class="app-home-footer"/);assert.match(app,/if\(v==='home'\)setSidebarExpanded\(false,true\)/);
 assert.match(app,/!\['home','project'\]\.includes\(requested\)/);assert.match(app,/main\.classList\.toggle\('home-page',v==='home'\)/);assert.match(app,/v==='home'\?homeView\(\)/);
 assert.match(library,/\['home','library','regulations','fields','saved','search'\]\.includes\(value\) \? value : 'home'/);assert.match(library,/href="#home" class="active"/);
 assert.match(css,/--type-caption:11px/);assert.match(css,/--type-page:32px/);assert.match(css,/\.app-home\{/);assert.match(css,/\.app-home-brand-mark\{[^}]*width:88px;height:92px/);assert.match(css,/\.app-home-brand-name\{[^}]*font-size:27px/);assert.match(css,/\.app-home-message\{[^}]*margin-top:44px/);assert.match(css,/\.app-home-flow\{[^}]*margin-top:136px/);assert.match(css,/\.app-home-footer\{[^}]*grid-column:1\/-1/);assert.match(css,/\.sidebar:not\(\.sidebar-pinned\) #navigation\{margin-top:54px\}/);assert.match(css,/\.app-home h1\{[^}]*font-size:clamp\(27px,2\.4vw,30px\)/);assert.match(css,/\.sidebar\{z-index:80\}/);assert.match(css,/\.nav-overlay\{z-index:79\}/);assert.match(css,/\.floating-mobile-menu\{z-index:82;transition:left \.2s ease/);assert.match(css,/\.sidebar\.open~\.workspace \.floating-mobile-menu\{left:calc\(var\(--sidebar\) - 52px\)\}/);
});

test('sidebar artwork uses five-sixths scale and the requested distinct reference concepts',async()=>{
 const css=await readFile(new URL('../theme.css',import.meta.url),'utf8'),icons=await readFile(new URL('../menu-icons.js',import.meta.url),'utf8');
 assert.match(css,/#navigation \.sidebar-menu-icon\{width:23\.3333px;height:23\.3333px/);assert.match(css,/#navigation \.tkdn-sidebar-menu-icon\{width:23\.3333px;height:23\.3333px/);
 assert.match(icons,/const tkdnPageIcon = body => pageIcon\(body\)\.replace\('class="sidebar-menu-icon"','class="sidebar-menu-icon tkdn-sidebar-menu-icon"'\)/);
 assert.match(icons,/tkdn: tkdnAnalysisIcon/);assert.doesNotMatch(icons,/'tkdn-detail'|'tkdn-recap'|tkdnDetailIcon|tkdnRecapIcon/);
 assert.equal((icons.match(/const tkdnAnalysisIcon =/g)||[]).length,1);
 const tkdnAnalysis=icons.match(/const tkdnAnalysisIcon = tkdnPageIcon\('([^']+)'\)/)?.[1];
 for(const color of ['#5686df','#ed464d'])assert.match(tkdnAnalysis,new RegExp(color,'i'));
 for(const old of ['#d2a05f','#6d9fc5','#d96f7a','#c9787d','#8ea675','#d9b469'])assert.doesNotMatch(icons,new RegExp(old,'i'));
 for(const project of ['#ff4b50','#f2385a','fill="#fff"'])assert.match(icons,new RegExp(project,'i'));
 for(const quantity of ['#e95c61','#85b53b','#3c4857','#e5ad21'])assert.match(icons,new RegExp(quantity,'i'));const quantityIcon=icons.match(/quantity: pageIcon\('([^']+)'\)/)?.[1];assert.equal((quantityIcon.match(/<rect/g)||[]).length,4);assert.match(quantityIcon,/x="1" y="1" width="14" height="14"/);assert.match(quantityIcon,/x="17" y="17" width="14" height="14"/);
 const rab=icons.match(/rab: pageIcon\('([^']+)'\)/)?.[1],ahs=icons.match(/export const ahsMenuIcon='([^']+)'/)?.[1];
 for(const color of ['#ec7da2','#f5c389','#8bcaf0'])assert.match(rab,new RegExp(color,'i'));assert.match(rab,/m8\.7 4\.5 7\.3-4\.3/);assert.match(rab,/m17\.1 19\.2 7\.3-4\.3/);
 for(const color of ['#919fc2','#8cdd81','#8bcaf0'])assert.match(ahs,new RegExp(color,'i'));assert.match(ahs,/M15 0A15 15/);assert.match(ahs,/M32 17A15 15/);
 for(const varied of ['#ffb627','#d946ef','#ff9f43','#ffc145'])assert.match(icons,new RegExp(varied,'i'));
});

test('RAB and Rekap share project and cost panels while long work units remain intact',async()=>{
 const app=await readFile(new URL('../rab-app.js',import.meta.url),'utf8'),library=await readFile(new URL('../app.js',import.meta.url),'utf8'),css=await readFile(new URL('../theme.css',import.meta.url),'utf8');
 const sheet=app.slice(app.indexOf('function sheet()'),app.indexOf('function editProject'));
 const recap=app.slice(app.indexOf('function recapView()'),app.indexOf('function exportRecap'));
 assert.match(sheet,/compactProjectToolbar\(\).*budgetSummaryCard\(p,r\)/);
 assert.match(recap,/compactProjectToolbar\(\).*recapReport\(r\)/);
 assert.doesNotMatch(recap,/data-action="new"|data-action="import-project"/);
 assert.match(app,/function recapReport\(r,printing=false\).*printing\?budgetSummaryReport\(project\(\),r,true\):budgetSummaryCard\(project\(\),r\)/);
 assert.match(app,/function workUnitLabel\(unit\).*Divisi Operasi & Pemeliharaan SDA \/ Listrik/);
 assert.match(app,/class="work-unit-select"[^>]*title="\$\{esc\(p\.workUnit\|\|'Pilih Unit Kerja'\)\}"/);
 assert.match(app,/option value="\$\{esc\(unit\)\}" title="\$\{esc\(unit\)\}"[^>]*>\$\{esc\(workUnitLabel\(unit\)\)\}/);
 assert.match(css,/:is\(\[data-freeze-page="rab"\],\[data-freeze-page="recap"\]\) \.compact-rab-toolbar/);
 assert.match(css,/\.project-identity-form \.work-unit-select\{display:block;width:100%;max-width:100%;min-width:0;text-overflow:ellipsis;white-space:nowrap;overflow:hidden\}/);
 assert.match(library,/\['project','Informasi Umum Pekerjaan'\]/);
 assert.doesNotMatch(app,/Ekspor rekap CSV|Cetak rekap \/ PDF|Proyek|proyek|PROYEK|Impor Project/);assert.match(app,/Project Baru/);
 assert.match(css,/\.workspace>footer\{justify-content:center;text-align:center\}/);
});

test('v5.15.0.0: Daftar Pustaka mencakup regulasi harga, pajak, TKDN, dan SNI yang dirujuk RAB Studio',async()=>{
 const lib=await readFile(new URL('../app.js',import.meta.url),'utf8');
 for(const ref of ['Permen PUPR No. 8 Tahun 2023','PMK No. 131 Tahun 2024','PMK No. 31 Tahun 2024','900/Kep.319, 713 & 892-BPKAD/2025','Permenperin No. 16/M-IND/PER/2/2011','SNI 2847:2019','SNI 2052:2017','regulationsSection'])assert(lib.includes(ref),ref);
});
