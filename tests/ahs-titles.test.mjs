import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyCatalogTitles,validateProject,calculateItem} from '../rab-core.js';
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
 assert.equal(applyCatalogTitles(p,catalog),1);assert.equal(p.items[0].title,byId('vi:table:162:8').title);
 const updated=structuredClone(p);updated.items[0].title=before.items[0].title;assert.deepEqual(updated,before);
 assert.deepEqual(calculateItem(p.items[0],p.rates,p.overhead),cost);assert.equal(applyCatalogTitles(p,catalog),0);
 assert.equal(validateProject(p).items[0].title,p.items[0].title);
});
test('custom names, deliberate edits, headings, ambiguous variants and other source pages stay intact',()=>{
 for(const change of [{title:'Nama khusus pengguna'},{titleEdited:true},{heading:true,components:[]},{empirical:true},{page:9999},{unit:'unit lain'}]){
  const p=fixture();Object.assign(p.items[0],change);const before=structuredClone(p);assert.equal(applyCatalogTitles(p,catalog),0);assert.deepEqual(p,before);
 }
 const p=fixture(),source=byId('vi:table:162:8');assert.equal(applyCatalogTitles(p,[source,{...source,title:'Varian sumber lain'}]),0);
 const edited=fixture();edited.items[0].titleEdited=true;assert.equal(validateProject(edited).items[0].titleEdited,true);
});
