import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanResourceName,cleanResourceUnit,normalizedResourceUnit,resourceAlternatives,normalizeItemResources,normalizeResourceCode,normalizeResourceGroup,buildResourceCodeIndex} from '../resource-cleanup.js';
import {calculateItem,calculateProject,rateKey,resources,validateProject,setResourcePrice,resourceMetadata,setResourceMetadata,selectPriceRegion,importRates,toCsv} from '../rab-core.js';
const c=(name,unit='kg',code='')=>({group:'Bahan',name,unit,code,coefficient:.25});
const item=(docId,component)=>({id:docId,docId,code:'AHS',title:'Pekerjaan',group:'Pekerjaan',unit:'m³',volume:2,components:[component]});
const fixture=items=>({name:'Audit',location:'',owner:'',date:'2026-11-13',overhead:0,tax:0,items,smkk:[],rates:{},resourceMeta:{}});
test('resource cleanup removes footnote markers but preserves diameter, D reinforcement and technical parentheses/dimensions',()=>{
 assert.equal(cleanResourceName('1** Karung plastik/bagor'),'Karung plastik/bagor');assert.equal(cleanResourceName('3* Pasir Kasar'),'Pasir Kasar');assert.equal(cleanResourceName('Pasir Kasar *)'),'Pasir Kasar');assert.equal(cleanResourceName('Paku (galvanis)'),'Paku (galvanis)');assert.equal(cleanResourceName('Baja D13 Ø 10 mm (BjTS 420) **'),'Baja D13 Ø 10 mm (BjTS 420)');assert.equal(resourceAlternatives('Kaso 5/7 cm *').names.length,1);assert.equal(resourceAlternatives('Pompa 30 m3/jam').names.length,1);assert.equal(resourceAlternatives('Stang bor Ø 1 1/4 inci').names.length,1);assert.equal(resourceAlternatives('Tukang besi/besi').names.length,1);assert.deepEqual(resourceAlternatives('Papan Kayu Kelas I atau II').names,['Papan Kayu Kelas I','Papan Kayu Kelas II']);
});
test('explicit alternatives keep identical coefficients, retain provenance and do not reappear after deletion/reload',()=>{
 const a=normalizeItemResources(item('iv',c('1** Karung plastik/ bagor/ goni','Buah')));assert.deepEqual(a.components.map(c=>c.name),['Karung plastik','Karung bagor','Karung goni']);assert(a.components.every(c=>c.coefficient===.25&&c.sourceName==='1** Karung plastik/ bagor/ goni'));assert.deepEqual(resourceAlternatives('Tali rapia/goni/rami').names,['Tali Rafia','Tali goni','Tali rami']);a.components.splice(1);const restored=validateProject(fixture([a]));assert.equal(restored.items[0].components.length,1);assert.equal(restored.items[0].components[0].name,'Karung plastik');
 const p=fixture([a]);p.rates[rateKey(a,c('Karung plastik','Buah'))]=200;assert.equal(calculateItem(a,p.rates,0).direct,50);
});
test('HSD merges identical resources across source fields, infers known codes and updates all old and new aliases',()=>{
 const a=item('iv',c('3* Pasir Kasar','m3')),b=item('vi',c('Pasir Kasar','m³','M.10')),p=fixture([a,b]);const old=JSON.stringify(['iv','Bahan','3* pasir kasar','m3']);p.rates[old]=100;p.resourceMeta[old]={remarks:'Sumber lama'};const rows=resources(p);assert.equal(rows.length,1);assert.equal(rows[0].code,'M.10');assert.equal(rows[0].quantity,1);assert.equal(rows[0].price,100);assert.equal(calculateItem(a,p.rates,0).direct,25);assert.equal(calculateItem(b,p.rates,0).direct,25);assert.equal(resourceMetadata(p,rows[0]).remarks,'Sumber lama');setResourcePrice(p,rows[0].key,120);assert.equal(p.rates[old],120);assert.equal(calculateItem(b,p.rates,0).direct,30);setResourceMetadata(p,rows[0].key,'code','M.10');assert.equal(resourceMetadata(p,{...b.components[0],key:rateKey(b,b.components[0])}).code,'M.10');setResourcePrice(p,rows[0].key,null);assert.equal(calculateItem(a,p.rates,0).missing,1);
});
test('conflicting legacy prices are retained until the user sets one shared HSD price; regional banks and CSV remain isolated',()=>{
 const a=item('iv',c('Pekerja','OH')),b=item('vi',c('Pekerja','OH')),p=fixture([a,b]);p.rates[rateKey(a,a.components[0])]=100;p.rates[rateKey(b,b.components[0])]=200;assert.equal(resources(p).length,1);assert.equal(resources(p)[0].priceConflict,true);assert.equal(calculateItem(a,p.rates,0).direct,25);assert.equal(calculateItem(b,p.rates,0).direct,50);selectPriceRegion(p,'Jawa Barat','Kabupaten Purwakarta');setResourcePrice(p,resources(p)[0].key,300);selectPriceRegion(p,'');assert.equal(resources(p)[0].priceConflict,true);const out=importRates(toCsv([['kunci','harga'],[rateKey(b,b.components[0]),150]]),p);p.rates=out.rates;assert.equal(calculateItem(a,p.rates,0).direct,37.5);assert.equal(calculateItem(b,p.rates,0).direct,37.5);selectPriceRegion(p,'Jawa Barat','Kabupaten Purwakarta');assert.equal(resources(p)[0].price,300);
 assert.equal(resources(fixture([a,item('vi',c('Pekerja','jam'))])).length,2);
});

test('unresolved alternatives keep the project draft until unwanted options are removed',()=>{const p=fixture([normalizeItemResources(item('iv',c('Karung plastik/goni','buah')))]);for(const component of p.items[0].components)setResourcePrice(p,rateKey(p.items[0],component),100);assert.equal(calculateProject(p).incomplete,true);assert.equal(calculateProject(p).items[0].unresolvedAlternatives,1);p.items[0].components.pop();assert.equal(calculateProject(p).incomplete,false);});

test('different legacy footnote prices within the same AHS retain their original totals until HSD resolution',()=>{const a=item('iv',c('1* Pasir Kasar','m3'));a.components.push(c('2* Pasir Kasar','m3'));const p=fixture([a]);p.rates[JSON.stringify(['iv','Bahan','1* pasir kasar','m3'])]=100;p.rates[JSON.stringify(['iv','Bahan','2* pasir kasar','m3'])]=200;const restored=validateProject(p);assert.equal(calculateItem(restored.items[0],restored.rates,0).direct,75);assert.equal(resources(restored).length,1);assert.equal(resources(restored)[0].priceConflict,true);});

test('breakdown sumber daya alternatif mencakup tali rafia/ijuk, tambang, batu, dolken, dan slepan/gerinda',()=>{
 assert.deepEqual(resourceAlternatives('Tali rafia/ tali ijuk').names,['Tali rafia','Tali ijuk']);
 assert.deepEqual(resourceAlternatives('Tambang ijuk atau 3 plastik').names,['Tambang ijuk','Tambang plastik']);
 assert.deepEqual(resourceAlternatives('Batu alam/Batu Kali 12-25cm').names,['Batu alam 12-25cm','Batu Kali 12-25cm']);
 assert.deepEqual(resourceAlternatives('Dolken atau kayu klas I ø 8 cm – <10 cm pjg 4 m').names,['Dolken ø 8 cm – <10 cm pjg 4 m','Kayu klas I ø 8 cm – <10 cm pjg 4 m']);
 assert.deepEqual(resourceAlternatives('Slepan atau gerinda 3 Potong logam').names,['Slepan Potong logam','Gerinda Potong logam']);
});

test('penyeragaman kode sumber daya menyatukan format titik antar bidang tanpa mengarang kode yang kosong',()=>{
 assert.equal(normalizeResourceCode('L01'),'L.01');
 assert.equal(normalizeResourceCode('L.04'),'L.04');
 assert.equal(normalizeResourceCode('M92'),'M.92');
 assert.equal(normalizeResourceCode('E15'),'E.15');
 assert.equal(normalizeResourceCode('To18'),'To.18');
 assert.equal(normalizeResourceCode(''),'');
 const idx=buildResourceCodeIndex([item('iv',c('Mandor','OH','L.04')),item('v',c('Mandor','OH','L04')),item('vi',c('Kayu Kaso 5/7','m3',''))]);
 assert.equal(idx.get(JSON.stringify(['Bahan','mandor','oh'])),'L.04');
 assert.equal(idx.get(JSON.stringify(['Bahan','kayu kaso 5/7','m3'])),undefined);
});

test('reklasifikasi kelompok sumber daya dan pembersihan nama OCR berjalan aman tanpa mengubah spesifikasi teknis',()=>{
 assert.equal(normalizeResourceGroup({group:'Tenaga kerja',code:'M.05.a.3',name:'Pasir beton kasar',unit:'m3'}),'Bahan');
 assert.equal(normalizeResourceGroup({group:'Tenaga kerja',code:'M10',name:'Semen Portland',unit:'kg'}),'Bahan');
 assert.equal(normalizeResourceGroup({group:'Tenaga kerja',code:'E.45.f',name:'Pompa beton (D) 13,5 KW',unit:'Hari'}),'Peralatan');
 assert.equal(normalizeResourceGroup({group:'Tenaga kerja',code:'To.05.b',name:'Bor duduk manual (Engkol)',unit:'Jam'}),'Peralatan');
 assert.equal(normalizeResourceGroup({group:'Bahan',code:'To.24.b',name:'Palu/Godam (Baja keras)',unit:'Hari'}),'Peralatan');
 assert.equal(normalizeResourceGroup({group:'Peralatan',code:'M.114.b',name:'Dump Truck 7 Ton',unit:'Jam'}),'Peralatan');
 assert.equal(normalizeResourceGroup({group:'Tenaga kerja',code:'L.04',name:'Mandor',unit:'OH'}),'Tenaga kerja');
 assert.equal(cleanResourceName('Mandor B Bahan*'),'Mandor');
 assert.equal(cleanResourceName('Mandor B Bahan *)'),'Mandor');
 assert.equal(cleanResourceName('Mandor B Bahan/Material'),'Mandor');
 assert.equal(cleanResourceName('Mandor B Bahan Grouting'),'Mandor');
 assert.equal(cleanResourceName('a bambu* dia. 5-8 cm'),'Bambu dia. 5-8 cm');
 assert.equal(cleanResourceName('a bambu* dia. 3-5 cm tali ijuk/pengikat'),'Bambu dia. 3-5 cm (tali ijuk/pengikat)');
 assert.equal(cleanResourceName('b tali/pengikat sejenisnya Media Tanam'),'Tali/pengikat sejenisnya');
 assert.equal(cleanResourceName('T2/mekanik / cilinder saw'),'Cilinder saw (mekanik)');
 assert.equal(cleanResourceName('T1/manual (gergaji) /saw'),'Gergaji (manual)');
 assert.deepEqual(resourceAlternatives('b tali/pengikat sejenisnya Media Tanam').names,['Tali/pengikat sejenisnya']);
 assert.deepEqual(resourceAlternatives('a bambu* dia. 3-5 cm tali ijuk/pengikat').names,['Bambu dia. 3-5 cm (tali ijuk/pengikat)']);
 const normItem=normalizeItemResources(item('iv',{group:'Tenaga kerja',code:'M10',name:'Semen Portland',unit:'kg',coefficient:10}));
 assert.equal(normItem.components[0].group,'Bahan');
 assert.equal(normItem.components[0].code,'M.10');
});

test('v5.16.1.0: pembersihan satuan OCR, perbaikan kode tergeser, dan artefak nama minor (strip, titik, footer)',()=>{
 assert.equal(cleanResourceUnit('Jam S'),'Jam');
 assert.equal(cleanResourceUnit('Ls Sub'),'Ls');
 assert.equal(cleanResourceUnit('Ls Sub To'),'Ls');
 assert.equal(cleanResourceUnit('Ls Sub T'),'Ls');
 assert.equal(cleanResourceUnit('hari 0,'),'hari');
 assert.equal(normalizedResourceUnit('m1'),'m');
 assert.equal(cleanResourceUnit('Kg Su'),'Kg');
 assert.equal(cleanResourceUnit('Buah Sub'),'Buah');
 assert.equal(cleanResourceUnit('hari 0,0'),'hari');
 assert.equal(cleanResourceUnit('Hari i'),'Hari');
 assert.equal(cleanResourceUnit('01 OJ'),'OJ');
 assert.equal(cleanResourceUnit('13.a ja'),'Jam');
 assert.equal(cleanResourceUnit('Ja'),'Jam');
 assert.equal(normalizedResourceUnit('Kg Su'),'kg');
 assert.equal(normalizedResourceUnit('Ls Sub To'),'ls');
 assert.equal(cleanResourceName('- Bata merah press uk. 5 x 10 x 20 cm3'),'Bata merah press uk. 5 x 10 x 20 cm3');
 assert.equal(cleanResourceName('Ampelas halus + sedang …………………….'),'Ampelas halus + sedang');
 assert.equal(cleanResourceName('Molen/Beton Mixer 0,35 m3 + feeder Bahan D (A+B+C)'),'Molen/Beton Mixer 0,35 m3 + feeder');
 const shifted=normalizeItemResources(item('iv',{group:'Tenaga kerja',code:'L.',name:'Pekerja',unit:'01 OJ',coefficient:0.5}));
 assert.equal(shifted.components[0].code,'L.01');
 assert.equal(shifted.components[0].unit,'OJ');
});

test('v5.18.0.0: pembersihan satuan d 000 m2/ ja (A.5.3.6b), M1 tampilan -> m, dan Mandor B Bahan PC (A.3.04.5)',()=>{
 assert.equal(cleanResourceUnit('d 000 m2/ ja'),'Jam');
 assert.equal(cleanResourceUnit('-5.000 jam m'),'Jam');
 assert.equal(cleanResourceUnit('M1'),'m');
 assert.equal(cleanResourceUnit('m1'),'m');
 assert.equal(cleanResourceUnit('OJ Buah'),'OJ');
 assert.equal(cleanResourceName('Mandor B Bahan PC: Portland Cement'),'Mandor');
});
