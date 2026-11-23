import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyCatalogTitles,validateProject,calculateItem,ahsTitle,ahsCode} from '../rab-core.js';
import {ahsForm} from '../workbook-forms.js';
const data=name=>JSON.parse(readFileSync(new URL(`../public/data/${name}.json`,import.meta.url),'utf8'));
const catalog=data('ahs-catalog');
const audit=JSON.parse(readFileSync(new URL('../public/reports/audit-nama-pekerjaan-ahsp.json',import.meta.url),'utf8'));
const byId=id=>catalog.find(a=>a.id===id);

test('all catalogue names have source evidence, including complete wrapped specifications',()=>{
 assert.equal(audit.entries.length,catalog.length);
 const indexed=new Map(audit.entries.map(a=>[a.id,a]));
 for(const a of catalog){const row=indexed.get(a.id);assert(row?.evidence,a.id);assert.equal(a.title,row.title,a.id);assert(a.title.length<2000,a.id);assert(!/PERKIRAAN KUANTITAS|JUMLAH HARGA|No\.? Uraian/i.test(a.title),a.id);}
 assert.match(byId('vi:table:162:8').title,/Lampiran B U\.1\.3\.f\.2 \(a\)\)$/);
 assert.match(byId('v:table:79:11').title,/landasan beton\) \(2\.3\.\(3a\)\)$/);
 assert.match(byId('vi:table:747:980').title,/per m2 Permukaan Lereng \(Menggunakan Jenis Biji Rumput\)$/);
 assert.match(byId('vi:table:167:15').title,/∅\s*< 5 cm/);
 assert.match(byId('iv:table:187:101').title,/Contoh jarak 2 km$/);
 assert.match(byId('iv:table:187:102').title,/Contoh jarak 3 km$/);
 assert.match(byId('iv:table:1507:1215').title,/0,3 m \(tersumbat > 60% penampang\)$/);
 assert.equal(byId('iv:table:1654:1271').title,'Pemanenan Gulma Air, Pemanen Gulma Air Medium');
 assert.equal(byId('iv:table:1654:1272').title,'Pemanenan Gulma Air, Pemanen Gulma Air Kapasitas Besar');
 assert.match(byId('vi:toc-variant:1317').title,/500 x 100 mm TRU OCP$/);
 assert.match(byId('vi:toc:2.2.1.3.11').title,/pemanfaatan kembali bekisting\)$/);
});

function fixture(){const a=structuredClone(byId('vi:table:162:8'));return {name:'Audit',location:'Jakarta',owner:'',date:'2026-11-21',overhead:10,tax:11,rates:{},smkk:[],items:[{...a,group:'Cipta Karya',volume:2,title:a.previousTitles[0],adjusted:true}]};}
test('existing and imported jobs get complete titles without changing prices, quantities or adjusted components',()=>{
 const p=validateProject(fixture()),before=structuredClone(p),cost=calculateItem(p.items[0],p.rates,p.overhead);
 assert.equal(applyCatalogTitles(p,catalog),2);assert.equal(p.items[0].title,byId('vi:table:162:8').title);assert.equal(p.items[0].ahsTitle,byId('vi:table:162:8').title);
 const updated=structuredClone(p);updated.items[0].title=before.items[0].title;delete updated.items[0].ahsTitle;assert.deepEqual(updated,before);
 assert.deepEqual(calculateItem(p.items[0],p.rates,p.overhead),cost);assert.equal(applyCatalogTitles(p,catalog),0);
 const restored=validateProject(p);assert.equal(restored.items[0].title,p.items[0].title);assert.equal(restored.items[0].ahsTitle,p.items[0].ahsTitle);
});
test('custom names, deliberate edits, headings, ambiguous variants and other source pages stay intact',()=>{
 for(const change of [{title:'Nama khusus pengguna'},{titleEdited:true}]){
  const p=fixture();Object.assign(p.items[0],change);const rabTitle=p.items[0].title;assert.equal(applyCatalogTitles(p,catalog),1);assert.equal(p.items[0].title,rabTitle);assert.equal(p.items[0].ahsTitle,byId('vi:table:162:8').title);
 }
 for(const change of [{heading:true,components:[]},{empirical:true},{page:9999},{unit:'unit lain'}]){
  const p=fixture();Object.assign(p.items[0],change);const before=structuredClone(p);assert.equal(applyCatalogTitles(p,catalog),0);assert.deepEqual(p,before);
 }
 const p=fixture(),source=byId('vi:table:162:8');assert.equal(applyCatalogTitles(p,[source,{...source,title:'Varian sumber lain'}]),0);
 const edited=fixture();Object.assign(edited.items[0],{titleEdited:true,ahsTitle:source.title,catalogId:source.id});const restored=validateProject(edited);assert.equal(restored.items[0].titleEdited,true);assert.equal(restored.items[0].ahsTitle,source.title);assert.equal(restored.items[0].catalogId,source.id);
});
test('RAB work name stays independent while the AHS keeps its source name and adjusted code',()=>{
 const source=byId('vi:table:162:8'),item={...structuredClone(source),title:'Papan informasi proyek sisi timur',ahsTitle:source.title,catalogId:source.id,adjusted:true};
 assert.equal(ahsTitle(item),source.title);assert.equal(item.title,'Papan informasi proyek sisi timur');assert.equal(ahsCode({...item,code:'A.01.002'}),'A.01.002.Emp');assert.equal(ahsCode({...item,code:'A.01.002.Emp'}),'A.01.002.Emp');assert.equal(ahsCode({...item,code:'Empiris-001',empirical:true}),'Empiris-001');
 const result=calculateItem(item,{},10),html=ahsForm(item,result,{overhead:10,rates:{},resourceMeta:{}});
 assert(html.includes(source.title.split(' &')[0]));assert(html.includes(source.code+'.Emp'));assert(!html.includes(item.title));
});
