import { buildColumnSectionPreview, buildStructuralPreview, getStructuralFieldWarnings } from '../quantity-structural-calculator.js';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {quantityShapes,quantityRowValue,quantitySummary,newQuantityRow,validateQuantityRows} from '../quantity-core.js';
import {quantityWorks,quantityModeChooser,quantityResultForItem,quantitySheet,quantityExpression,quantityOverview} from '../quantity-ui.js';
import {structuralSectors,structuralTemplates,newStructuralQuantity,validateStructuralQuantity,calculateStructuralQuantity,structuralTargetForUnit,structuralTargetsForUnit} from '../quantity-structural.js';
import {validateProject,calculateProject,rateKey} from '../rab-core.js';
import {shapeIllustration} from '../quantity-illustration.js';
const row=(shape,dimensions,extra={})=>({...newQuantityRow(shape),dimensions,...extra});
test('All supported area shapes use the expected geometric formulas',()=>{
 const examples=[['square',{a:3},9],['rectangle',{l:3,w:4},12],['triangle',{b:6,h:4},12],['trapezoid',{a:3,b:5,h:4},16],['parallelogram',{b:6,h:4},24],['rhombus',{d1:6,d2:4},12],['kite',{d1:6,d2:4},12],['circle',{r:2},4*Math.PI],['ellipse',{a:3,b:2},6*Math.PI]];
 for(const [shape,d,expected] of examples)assert(Math.abs(quantityRowValue(row(shape,d)).value-expected)<1e-10,shape);
});
test('Count, length and solid volumes calculate independently and support repetition',()=>{
 assert.equal(quantitySummary([row('count',{n:6},{multiplier:3})],'buah').total,18);
 assert.equal(quantitySummary([row('length',{l:250},{dimensionUnit:'cm',multiplier:4})],"m'").total,10);
 const examples=[['box',{l:2,w:3,h:4},24],['cube',{a:3},27],['cylinder',{r:2,h:3},12*Math.PI],['triangularPrism',{b:2,h:3,l:4},12],['trapezoidalPrism',{a:2,b:4,h:3,l:4},36],['cone',{r:3,h:4},12*Math.PI],['sphere',{r:3},36*Math.PI]];
 for(const [shape,d,expected] of examples)assert(Math.abs(quantityRowValue(row(shape,d)).value-expected)<1e-10,shape);
});
test('Mixed area shapes sum with deductions and metric conversion, including RAB cm² output',()=>{
 const rows=[row('rectangle',{l:400,w:300},{dimensionUnit:'cm'}),row('triangle',{b:4,h:2}),row('rectangle',{l:100,w:200},{dimensionUnit:'cm',sign:-1})];
 assert.equal(quantitySummary(rows,'m²').total,14);assert.equal(quantitySummary(rows,'cm2').total,140000);
 assert.equal(quantitySummary([row('box',{l:1000,w:2000,h:3000},{dimensionUnit:'mm'})],'m3').total,6);
});
test('Incompatible measurement types, negative totals, invalid dimensions and unknown shapes are rejected',()=>{
 assert.throws(()=>quantitySummary([row('rectangle',{l:2,w:3})],'m³'));
 assert.throws(()=>quantitySummary([row('rectangle',{l:2,w:3}),row('length',{l:3})],'m²'));
 assert.throws(()=>quantitySummary([row('length',{l:3},{sign:-1})],'m'));
 assert.throws(()=>quantitySummary([row('length',{l:3})],''));
 assert.throws(()=>validateQuantityRows([row('square',{a:-1})]));assert.throws(()=>validateQuantityRows([row('square',{a:Infinity})]));assert.throws(()=>newQuantityRow('eval(1)'));
});
test('Linked quantities restore their computed volume and correct RAB cost, while manual overrides preserve their volume and basis',()=>{
 const item={id:'i',code:'Empiris',empirical:true,manual:true,note:'Pengamatan',title:'Luas lantai',unit:'m²',group:'Lantai',volume:999,quantityRows:[row('rectangle',{l:4,w:3})],quantityLinked:true,components:[{group:'Tenaga kerja',name:'Pekerja',unit:'OH',coefficient:1}]};
 const p={name:'Proyek',owner:'',location:'',date:'2026-11-05',items:[item],smkk:[],rates:{[rateKey(item,item.components[0])]:100000},overhead:10,tax:0};
 const restored=validateProject(p);assert.equal(restored.items[0].volume,12);assert.equal(calculateProject(restored).total,1320000);assert.equal(restored.items[0].quantityRows[0].dimensions.l,4);
 item.quantityLinked=false;item.volume=7;const manual=validateProject(p);assert.equal(manual.items[0].volume,7);assert.equal(manual.items[0].quantityRows.length,1);
});

test('Quantity segment groups and raster illustrations survive validation and reject unsafe image formats',()=>{
 const row={...newQuantityRow('rectangle'),groupId:'calculation-1',image:'data:image/png;base64,aGVsbG8='};
 const [clean]=validateQuantityRows([row]);assert.equal(clean.groupId,'calculation-1');assert.equal(clean.image,row.image);
 assert.throws(()=>validateQuantityRows([{...row,image:'data:image/svg+xml;base64,aGVsbG8='}]));
 assert.throws(()=>validateQuantityRows([{...row,image:'https://untrusted.example/image.png'}]));
 assert.throws(()=>validateQuantityRows([{...row,image:'data:image/png;base64,'+'A'.repeat(400001)}]));
});
test('Quantity illustrations label every requested dimension with the selected unit',()=>{
 const expected={length:['L'],square:['s'],rectangle:['p','l'],triangle:['alas','t'],trapezoid:['a','b','t'],parallelogram:['alas','t'],rhombus:['d₁','d₂'],kite:['d₁','d₂'],circle:['r'],ellipse:['a','b'],box:['p','l','t'],cube:['s'],cylinder:['r','t'],triangularPrism:['alas','t','p'],trapezoidalPrism:['a','b','t','p'],cone:['r','t'],sphere:['r']};
 for(const [shape,labels]of Object.entries(expected)){
  const svg=shapeIllustration(shape,'cm');assert.match(svg,/satuan dimensi cm/);for(const label of labels)assert(svg.includes(`${label} (cm)`),`${shape}: ${label}`);
 }
 const count=shapeIllustration('count','cm','buah');assert.match(count,/satuan pekerjaan buah/);assert.match(count,/n \(buah\)/);
 assert(shapeIllustration('rectangle','unsafe').includes('p (m)'));
 assert.match(shapeIllustration('trapezoidalPrism','m'),/<text x="228" y="151"[^>]*>p \(m\)<\/text>/);
});
test('Quantity work list follows every billable RAB work in WBS order',()=>{
 const heading={id:'h',heading:true,wbsLevel:1,title:'Lingkup',components:[]};
 const first={id:'a',heading:false,wbsLevel:2,title:'Pekerjaan A',components:[]};
 const second={id:'b',heading:false,wbsLevel:2,title:'Pekerjaan B',components:[]};
 assert.deepEqual(quantityWorks({items:[heading,first,second]}).map(item=>item.id),['a','b']);
});
test('Quantity mode chooser exposes direct general and structural calculator buttons',()=>{
 const html=quantityModeChooser();
 assert.equal((html.match(/name="quantity-mode"/g)||[]).length,2);
 assert.equal((html.match(/name="quantity-structural-sector"/g)||[]).length,3);
 assert.match(html,/value="general" checked/);assert.match(html,/Bidang\/Bangun Umum/);
 assert.match(html,/value="structural"/);assert.match(html,/Bangun Struktural/);
 assert.match(html,/Fondasi batu kali/);assert.match(html,/Pelat \/ slab/);assert.match(html,/Penutup atap/);
 for(const category of ['count','length','area','volume'])assert.match(html,new RegExp(`data-quantity-general="${category}"`));
 for(const template of ['stoneFoundation','padFooting','sloof','column','beam','slab','wall','roof'])assert.match(html,new RegExp(`data-quantity-structural="${template}"`));
 assert.doesNotMatch(html,/formula, dan hasil belum diaktifkan|Template menyusul|Pratinjau/);
 assert.match(html,/data-quantity-mode-continue>Perhitungan/);
});

test('General and structural Quantity use the same user-facing terms',async()=>{
 const calculation=row('rectangle',{l:4,w:3},{label:'Bidang A',multiplier:2}),item={id:'a',heading:false,wbsLevel:2,title:'Lantai',unit:'m²',volume:24,quantityRows:[calculation],components:[]};
 const html=quantitySheet({items:[item]},item.id),expression=quantityExpression(calculation);
 for(const term of ['Uraian / lokasi','Jenis / bentuk','Jumlah elemen','Operasi','Hasil segmen'])assert.match(html,new RegExp(term.replace('/','\\/')));
 assert.match(expression,/jumlah elemen=2/);assert.doesNotMatch(html,/n-Factor|Bidang Hitung|Pengaruh segmen/);
 const [general,structural]=await Promise.all([readFile(new URL('../quantity-calculator.js',import.meta.url),'utf8'),readFile(new URL('../quantity-structural-calculator.js',import.meta.url),'utf8')]);
 for(const source of [general,structural])assert.match(source,/Uraian \/ lokasi/);assert.match(general,/Jenis \/ bentuk/);assert.match(general,/Jumlah elemen/);assert.match(general,/>Operasi</);
 assert.doesNotMatch(general,/Faktor \/ jumlah bagian|Isi faktor perkalian|Pengaruh segmen|Jenis \/ bentuk dasar/);
});

test('Quantity buttons and icons share one responsive alignment system',async()=>{
 const css=await readFile(new URL('../theme.css',import.meta.url),'utf8');
 assert.match(css,/Quantity controls: one alignment system for overview, tables and calculators/);
 assert.match(css,/\.quantity-segment-actions\{\s*justify-content:center;\s*flex-wrap:nowrap;\s*min-height:42px/);
 assert.match(css,/\.quantity-table>thead th:last-child,[\s\S]*?min-width:76px;\s*text-align:center/);
 assert.match(css,/@media screen and \(max-width:600px\)[\s\S]*?\.quantity-work-details \.quantity-summary-actions\{[\s\S]*?grid-template-columns:1fr;[\s\S]*?max-width:100%/);
 assert.match(css,/#quantity-calculator-form>\.dialog-actions\{\s*display:grid;\s*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('Column template derives concrete, four-side formwork, and theoretical reinforcement',()=>{
 const calculation=newStructuralQuantity('column');Object.assign(calculation.inputs,{width:.3,depth:.4,length:3,count:2,mainBars:8,mainDiameter:16,extraMainLength:0,stirrupDiameter:8,stirrupSpacing:150,cover:40,waste:0});
 const outputs=Object.fromEntries(calculateStructuralQuantity(calculation).outputs.map(row=>[row.key,row.value]));
 assert.equal(outputs.concrete,.72);assert.equal(outputs.formwork,8.4);assert.equal(outputs.reinforcementPrimary,75.851852);assert.equal(outputs.reinforcementSecondary,20.574815);assert(Math.abs(outputs.reinforcementPrimary+outputs.reinforcementSecondary-96.426667)<1e-6);
 assert.equal(structuralTargetForUnit(calculation,'m³').total,.72);assert.equal(structuralTargetForUnit(calculation,'m²').total,8.4);assert(Math.abs(structuralTargetForUnit(calculation,'kg').total-96.426667)<1e-6);assert(Math.abs(structuralTargetForUnit(calculation,'ton').total-.096427)<1e-6);
});

test('Slab and stone-foundation templates calculate their distinct derived quantities',()=>{
 const slab=newStructuralQuantity('slab');Object.assign(slab.inputs,{length:4,width:3,thickness:.15,count:1,diameterX:12,spacingX:200,diameterY:12,spacingY:200,layers:2,cover:50,waste:5});
 const slabOutputs=Object.fromEntries(calculateStructuralQuantity(slab).outputs.map(row=>[row.key,row.value]));
 assert.deepEqual(slabOutputs,{concrete:1.8,formwork:14.1,reinforcementPrimary:116.48,reinforcementSecondary:113.68});
 const stone=newStructuralQuantity('stoneFoundation');Object.assign(stone.inputs,{topWidth:.3,bottomWidth:.6,height:.6,length:10,count:1});
 assert.equal(calculateStructuralQuantity(stone).outputs[0].value,2.7);assert.equal(structuralTargetForUnit(stone,'m3').total,2.7);assert.throws(()=>structuralTargetForUnit(stone,'kg'));
});

test('Structural formwork faces and A/B/C result links are validated and calculated independently',()=>{
 const column=newStructuralQuantity('column');column.formworkFaces=['front'];column.links={formwork:'work-b',reinforcementPrimary:'work-c1',reinforcementSecondary:'work-c2'};
 const clean=validateStructuralQuantity(column),outputs=Object.fromEntries(calculateStructuralQuantity(clean).outputs.map(row=>[row.key,row.value]));
 assert.deepEqual(clean.formworkFaces,['front']);assert.deepEqual(clean.links,column.links);assert.equal(outputs.formwork,.9);
 const legacy=validateStructuralQuantity({template:'column',label:'Legacy',inputs:column.inputs});assert.deepEqual(legacy.formworkFaces,['front','back','left','right']);
 const slab=newStructuralQuantity('slab'),slabOutputs=calculateStructuralQuantity(slab).outputs;assert.match(slabOutputs.find(row=>row.key==='reinforcementPrimary').label,/arah X/);assert.match(slabOutputs.find(row=>row.key==='reinforcementSecondary').label,/arah Y/);
 const wall=newStructuralQuantity('wall'),wallOutputs=calculateStructuralQuantity(wall).outputs;assert.match(wallOutputs.find(row=>row.key==='reinforcementPrimary').label,/vertikal/);assert.match(wallOutputs.find(row=>row.key==='reinforcementSecondary').label,/horizontal/);
});

test('Structural A/B/C links survive project ID regeneration on every backup restore',()=>{
 const calculation=newStructuralQuantity('column');calculation.links={formwork:'b',reinforcementPrimary:'c1',reinforcementSecondary:'c2'};
 const component={group:'Tenaga kerja',name:'Pekerja',unit:'OH',coefficient:1},work=(id,title,unit,extra={})=>({id,code:'Empiris',empirical:true,manual:true,note:'Uji pemetaan',title,unit,group:'Struktur',volume:0,quantityRows:[],components:[component],...extra});
 const project={name:'Pemetaan struktur',owner:'',location:'',date:'2026-12-13',items:[work('a','Beton','m³',{quantityMode:'structural',structuralQuantities:[calculation]}),work('b','Bekisting','m²'),work('c1','Tulangan Utama','kg'),work('c2','Tulangan Sengkang','kg')],smkk:[],rates:{},overhead:10,tax:0};
 for(const restored of [validateProject(project),validateProject(validateProject(project))]){
  const source=restored.items.find(item=>item.title==='Beton'),links=source.structuralQuantities[0].links;
  assert.equal(links.formwork,restored.items.find(item=>item.title==='Bekisting').id);assert.equal(links.reinforcementPrimary,restored.items.find(item=>item.title==='Tulangan Utama').id);assert.equal(links.reinforcementSecondary,restored.items.find(item=>item.title==='Tulangan Sengkang').id);
 }
});

test('Quantity warns and offers AHS selection before a volume can update RAB',async()=>{
 const item={id:'blank',heading:false,wbsLevel:2,title:'Pekerjaan belum ber-AHS',unit:'',volume:0,quantityRows:[row('count',{n:1})],components:[]},html=quantityOverview({items:[item]},item.id);
 assert.match(html,/data-quantity-pick-ahs="blank"/);assert.match(html,/resource-alternative-warning/);assert.match(html,/data-quantity-apply disabled/);
 const [general,structural]=await Promise.all([readFile(new URL('../quantity-calculator.js',import.meta.url),'utf8'),readFile(new URL('../quantity-structural-calculator.js',import.meta.url),'utf8')]);
 assert.match(general,/calculator-pick-ahs/);assert.match(general,/onChooseAhs/);assert.match(structural,/data-structural-pick-ahs/);assert.match(structural,/PEMETAAN KE RAB/);assert.match(structural,/PREVIEW PENAMPANG &amp; BEKISTING/);assert.match(structural,/data-structural-create-link/);
});

test('Structural inputs reject invalid geometry, migrate legacy data, and sum multiple linked segments',()=>{
 const column=newStructuralQuantity('column');column.inputs.cover=200;assert.throws(()=>calculateStructuralQuantity(column),/Selimut beton/);
 const invalid=newStructuralQuantity('column');invalid.inputs.mainBars=8.5;assert.throws(()=>validateStructuralQuantity(invalid),/bilangan bulat/);
 assert.throws(()=>newStructuralQuantity('unknown'));
 const calculation=newStructuralQuantity('column'),item={id:'i',code:'Empiris',empirical:true,manual:true,note:'Pengamatan',title:'Kolom K1',unit:'m³',group:'Struktur',volume:999,quantityRows:[],quantityMode:'structural',structuralQuantity:calculation,quantityLinked:true,components:[{group:'Tenaga kerja',name:'Pekerja',unit:'OH',coefficient:1}]};
 const p={name:'Project',owner:'',location:'',date:'2026-12-13',items:[item],smkk:[],rates:{[rateKey(item,item.components[0])]:100000},overhead:10,tax:0};
 const restored=validateProject(p),expected=structuralTargetForUnit(calculation,'m³').total;assert.equal(restored.items[0].volume,expected);assert.equal(restored.items[0].quantityMode,'structural');assert.equal(restored.items[0].structuralQuantities[0].template,'column');assert.equal(restored.items[0].structuralQuantity,undefined);assert.equal(quantityResultForItem(restored.items[0]).total,expected);
 const second=structuredClone(calculation);second.label='Kolom K2';second.inputs.count=2;const multi=validateProject({...p,items:[{...item,structuralQuantity:undefined,structuralQuantities:[calculation,second]}]}),total=structuralTargetsForUnit([calculation,second],'m³').total;assert.equal(multi.items[0].volume,total);assert.equal(multi.items[0].structuralQuantities.length,2);assert.equal(quantityResultForItem(multi.items[0]).total,total);
});
test('Structural Quantity modules are included by both local server and production build',async()=>{
 const server=await readFile(new URL('../scripts/server.mjs',import.meta.url),'utf8'),build=await readFile(new URL('../scripts/build.mjs',import.meta.url),'utf8');
 for(const file of ['quantity-structural.js','quantity-structural-calculator.js']){assert.match(server,new RegExp(file.replace('.','\\.')));assert.match(build,new RegExp(file.replace('.','\\.')));}
});

test('New structural templates calculate earthwork, bore pile, ring beam, roof truss, staircase, and masonry outputs accurately', () => {
  const strip = calculateStructuralQuantity({
    template: 'stripEarthwork',
    label: 'Fondasi jalur keliling',
    inputs: { topWidth: 1, bottomWidth: 0.8, depth: 1, length: 10, sandThickness: 0.05, aanstampingThickness: 0.15, foundationTopWidth: 0.3, foundationBottomWidth: 0.6, foundationHeight: 0.6, count: 1 },
  });
  const byKey = rows => Object.fromEntries(rows.map(r => [r.key, r.value]));
  const sv = byKey(strip.outputs);
  assert.equal(sv.excavation, 9);
  assert.equal(sv.sandBed, 0.4);
  assert.equal(sv.aanstamping, 1.2);
  assert.equal(sv.masonry, 2.7);
  assert.equal(sv.backfill, 4.7);
  // Primary m³ target on stripEarthwork must return excavation (9), not sum all m³ derived outputs.
  assert.equal(structuralTargetForUnit(strip, 'm³').total, 9);

  const pad = calculateStructuralQuantity({
    template: 'padEarthwork',
    label: 'Galian footplate P1',
    inputs: { bottomLength: 1.5, bottomWidth: 1.5, topLength: 1.5, topWidth: 1.5, depth: 2, sandThickness: 0.05, leanThickness: 0.05, footingVolume: 0.5, count: 2 },
  });
  const pv = byKey(pad.outputs);
  assert.equal(pv.excavation, 9);
  assert.equal(pv.sandBed, 0.225);
  assert.equal(pv.leanConcrete, 0.225);
  assert.equal(pv.backfill, 7.55);

  const ring = calculateStructuralQuantity({
    template: 'ringBeam',
    label: 'Ring balok lantai 1',
    inputs: { width: 0.15, depth: 0.2, length: 20, count: 1, mainBars: 4, mainDiameter: 12, extraMainLength: 0, stirrupDiameter: 8, stirrupSpacing: 200, cover: 25, waste: 0 },
  });
  const rv = byKey(ring.outputs);
  assert.equal(rv.concrete, 0.6);
  assert.equal(rv.formwork, 11); // aliased to sloof: default left + right + bottom = (2*0.2 + 0.15) * 20

  const truss = calculateStructuralQuantity({
    template: 'roofTrussLightSteel',
    label: 'Atap pelana utama',
    inputs: { span: 8, buildingLength: 10, overhang: 1, pitch: 30, sides: 2, trussSpacing: 1.2, roofWaste: 10 },
  });
  const tv = byKey(truss.outputs);
  assert.ok(Math.abs(tv.roofTrussArea - (2 * (5 / Math.cos(Math.PI / 6)) * 10)) < 1e-4);
  assert.ok(Math.abs(tv.roofing - tv.roofTrussArea * 1.1) < 1e-4);
  assert.equal(tv.ridge, 10);
  assert.equal(tv.fascia, 20);
  assert.equal(structuralTargetForUnit(truss, "m'").total, 10);

  const pile = calculateStructuralQuantity({
    template: 'borePile',
    label: 'Bore pile D40',
    inputs: { diameter: 0.4, length: 6, count: 4, mainBars: 6, mainDiameter: 13, extraMainLength: 0.5, spiralDiameter: 8, spiralPitch: 150, cover: 50, waste: 0 },
  });
  const bv = byKey(pile.outputs);
  assert.ok(Math.abs(bv.concrete - (Math.PI / 4) * 0.16 * 24) < 1e-4);
  assert.equal(bv.pileLength, 24);
  assert.equal(structuralTargetForUnit(pile, "m'").total, 24);

  const wall = calculateStructuralQuantity({
    template: 'masonryWall',
    label: 'Dinding bata ringan',
    inputs: { length: 10, height: 3, openingArea: 4, finishSides: 2, count: 1 },
  });
  const wv = byKey(wall.outputs);
  assert.equal(wv.masonryWall, 26);
  assert.equal(wv.plaster, 52);
  assert.equal(wv.skimCoat, 52);
  assert.equal(wv.paint, 52);
  assert.equal(structuralTargetForUnit(wall, 'm²').total, 26);

  const stair = calculateStructuralQuantity({
    template: 'staircase',
    label: 'Tangga utama',
    inputs: { width: 1.2, flightLength: 3.6, riseHeight: 3, waistThickness: 0.15, stepCount: 16, landingLength: 1.2, landingThickness: 0.15, count: 1, mainDiameter: 13, mainSpacing: 150, distDiameter: 10, distSpacing: 200, layers: 2, cover: 25, waste: 5 },
  });
  assert.ok(Math.abs(byKey(stair.outputs).concrete - 1.464486) < 1e-3);
  assert.ok(byKey(stair.outputs).formwork > 7);
});

test('Extended derived structural links (earthwork and roof outputs) survive project backup/restore ID regeneration', () => {
  const sampleItem = (id, title, unit) => ({
    id, code: id, title, unit, group: 'Pekerjaan Tanah', volume: 0,
    quantityRows: [], components: [{ group: 'Tenaga kerja', code: 'L.01', name: 'Pekerja', unit: 'OH', coefficient: 0.5 }]
  });
  const restored = validateProject({
    name: 'Proyek Uji Struktur Lengkap', owner: '', location: '', date: '2026-12-18',
    overhead: 10, tax: 12, taxScheme: 'dpp11of12', smkk: [],
    items: [
      {
        ...sampleItem('work-galian', 'Galian tanah fondasi', 'm³'),
        quantityMode: 'structural',
        quantityLinked: true,
        structuralQuantities: [{
          template: 'stripEarthwork',
          label: 'Jalur A',
          inputs: { topWidth: 0.9, bottomWidth: 0.7, depth: 0.8, length: 10, sandThickness: 0.05, aanstampingThickness: 0.15, foundationTopWidth: 0.3, foundationBottomWidth: 0.6, foundationHeight: 0.6, count: 1 },
          links: { sandBed: 'work-pasir', aanstamping: 'work-aanst', masonry: 'work-batu', backfill: 'work-urug' }
        }]
      },
      sampleItem('work-pasir', 'Urugan pasir', 'm³'),
      sampleItem('work-aanst', 'Aanstamping', 'm³'),
      sampleItem('work-batu', 'Pasangan batu kali', 'm³'),
      sampleItem('work-urug', 'Urugan kembali', 'm³')
    ],
    rates: {}
  });
  const [galian, pasir, aanst, batu, urug] = restored.items;
  assert.equal(galian.structuralQuantities[0].links.sandBed, pasir.id);
  assert.equal(galian.structuralQuantities[0].links.aanstamping, aanst.id);
  assert.equal(galian.structuralQuantities[0].links.masonry, batu.id);
  assert.equal(galian.structuralQuantities[0].links.backfill, urug.id);
  assert.notEqual(pasir.id, 'work-pasir');
});

test('Water resources (SDA) templates calculate channel, DPT, gabion, box culvert, levee, sheet pile, and hydraulic structure accurately', () => {
  const byKey = rows => Object.fromEntries(rows.map(r => [r.key, r.value]));

  const ch = calculateStructuralQuantity({
    template: 'openChannel',
    label: 'Saluran sekunder HM 0+00 - 0+50',
    inputs: { bottomWidth: 1, height: 1, sideSlope: 0, wallThickness: 0.3, floorThickness: 0.2, length: 10, sandThickness: 0.05, count: 1 },
  });
  const chv = byKey(ch.outputs);
  assert.equal(chv.masonry, 9.2); // (2*1*0.3 + 1.6*0.2) * 10
  assert.equal(chv.sandBed, 0.8);  // 1.6 * 0.05 * 10
  assert.equal(chv.plaster, 26);   // (2 + 0.6) * 10
  assert.equal(chv.pointing, 30);  // (2 + 1) * 10
  assert.equal(structuralTargetForUnit(ch, 'm³').total, 9.2);

  const dpt = calculateStructuralQuantity({
    template: 'retainingWall',
    label: 'DPT tebing kanan',
    inputs: { topWidth: 0.4, bottomWidth: 1.2, height: 2, length: 10, embedDepth: 0.5, sandThickness: 0.05, weepSpacing: 2, weepRows: 2, filterThickness: 0.2, count: 1 },
  });
  const dptv = byKey(dpt.outputs);
  assert.equal(dptv.masonry, 16);
  assert.equal(dptv.sandBed, 0.6);
  assert.equal(dptv.weepPipe, 10.8); // 6*2 * 0.9
  assert.equal(dptv.gravelFilter, 3); // 0.2 * 1.5 * 10

  const gab = calculateStructuralQuantity({
    template: 'gabionWall',
    label: 'Bronjong tikungan sungai',
    inputs: { unitLength: 2, unitWidth: 1, unitHeight: 0.5, tiers: 3, avgRowsPerTier: 2, totalLength: 20, excavationDepth: 0.5, geotextileOverlap: 1, count: 1 },
  });
  const gabv = byKey(gab.outputs);
  assert.equal(gabv.gabion, 60);
  assert.equal(gabv.excavation, 20);
  assert.equal(gabv.geotextile, 90);

  const box = calculateStructuralQuantity({
    template: 'boxCulvert',
    label: 'Box culvert 2x2m',
    inputs: { innerWidth: 2, innerHeight: 2, cells: 1, wallThickness: 0.25, length: 10, excavationDepth: 3, sandThickness: 0.1, leanThickness: 0.05, mainDiameter: 16, mainSpacing: 150, distDiameter: 12, distSpacing: 200, waterstopJoints: 2, waste: 0 },
  });
  const boxv = byKey(box.outputs);
  assert.equal(boxv.concrete, 22.5); // (2.5*2.5 - 4) * 10
  assert.equal(boxv.waterstop, 20);  // 2 * (5 + 5)

  const levee = calculateStructuralQuantity({
    template: 'embankmentLevee',
    label: 'Tanggul kiri',
    inputs: { crestWidth: 3, height: 2, innerSlope: 2, outerSlope: 1.5, length: 50, strippingThickness: 0.2, compactionFactor: 20, riprapThickness: 0.3, count: 1 },
  });
  const lev = byKey(levee.outputs);
  assert.equal(lev.fill, 650);       // 0.5 * (3 + 10) * 2 * 50
  assert.equal(lev.looseFill, 780);
  assert.equal(lev.stripping, 100);  // 10 * 0.2 * 50

  const sp = calculateStructuralQuantity({
    template: 'sheetPileWall',
    label: 'Turap CCSP W-325',
    inputs: { wallLength: 20, pileEffectiveWidth: 0.5, pileDepth: 8, capWidth: 0.5, capDepth: 0.5, capMainBars: 8, capMainDiameter: 16, capStirrupDiameter: 10, capStirrupSpacing: 150, waste: 0 },
  });
  const spv = byKey(sp.outputs);
  assert.equal(spv.pileLength, 320); // 40 * 8
  assert.equal(spv.pileArea, 160);
  assert.equal(spv.concrete, 5);
  assert.equal(structuralTargetForUnit(sp, "m'").total, 320);

  const hyd = calculateStructuralQuantity({
    template: 'hydraulicStructure',
    label: 'Kolam olak & koperan',
    inputs: { apronLength: 6, apronWidth: 3, apronThickness: 0.35, wingHeight: 2, wingThickness: 0.35, cutoffDepth: 1, cutoffThickness: 0.35, leanThickness: 0.05, rebarRatio: 100, count: 1 },
  });
  const hydv = byKey(hyd.outputs);
  assert.equal(hydv.concrete, 18.76);
  assert.equal(hydv.reinforcement, 1876);
});

test('Column section preview renders dynamic rebars, 135-degree hook, cover, formwork faces, and SNI status', () => {
  const html = buildColumnSectionPreview(
    { width: 0.3, depth: 0.3, length: 3.5, cover: 40, mainBars: 8, mainDiameter: 16, stirrupDiameter: 8, stirrupSpacing: 150 },
    ['front', 'back', 'left', 'right']
  );
  assert.match(html, /data-column-preview/);
  assert.match(html, /data-role="stirrup-135"/);
  assert.equal((html.match(/data-role="main-bar"/g) || []).length, 8);
  assert.equal((html.match(/data-formwork-edge=/g) || []).length, 4);
  assert.match(html, /b = 300 mm/);
  assert.match(html, /h = 300 mm/);
  assert.match(html, /c = 40 mm/);
  assert.match(html, /8D16/);
  assert.match(html, /Ø8-150/);
  assert.match(html, /220 × 220 mm/);
  assert.match(html, /SNI 2847:2019 \/ ACI 318-19 OK/);

  const lowRho = buildColumnSectionPreview(
    { width: 0.6, depth: 0.6, length: 3, cover: 40, mainBars: 4, mainDiameter: 12, stirrupDiameter: 8, stirrupSpacing: 150 },
    ['front', 'back']
  );
  assert.equal((lowRho.match(/data-role="main-bar"/g) || []).length, 4);
  assert.equal((lowRho.match(/data-formwork-edge=/g) || []).length, 2);
  assert.match(lowRho, /Periksa: ρ &lt; 1%/);
});

test('Dynamic structural previews render for beam/sloof/ringBeam, padFooting, slab, and retainingWall', () => {
  const beamHtml = buildStructuralPreview('beam', { width: 0.25, depth: 0.45, length: 4, cover: 40, mainBars: 6, mainDiameter: 16, stirrupDiameter: 8, stirrupSpacing: 150 }, ['left', 'right', 'bottom']);
  assert.match(beamHtml, /data-structural-preview="beam"/);
  assert.match(beamHtml, /data-role="stirrup-135"/);
  assert.equal((beamHtml.match(/data-role="main-bar"/g) || []).length, 6);

  const sloofHtml = buildStructuralPreview('sloof', { width: 0.2, depth: 0.3, length: 5, cover: 40, mainBars: 4, mainDiameter: 12, stirrupDiameter: 8, stirrupSpacing: 150 }, ['left', 'right']);
  assert.match(sloofHtml, /Potongan Sloof/);

  const footHtml = buildStructuralPreview('padFooting', { length: 1.4, width: 1.4, thickness: 0.35, cover: 75, diameterX: 13, spacingX: 150, diameterY: 13, spacingY: 150, layers: 1 }, ['front', 'back', 'left', 'right']);
  assert.match(footHtml, /data-structural-preview="padFooting"/);
  assert.match(footHtml, /SNI 2847:2019 \/ ACI 318-19 OK/);

  const slabHtml = buildStructuralPreview('slab', { length: 4, width: 3, thickness: 0.12, cover: 20, diameterX: 10, spacingX: 150, diameterY: 10, spacingY: 150, layers: 2 }, ['bottom']);
  assert.match(slabHtml, /data-structural-preview="slab"/);
  assert.match(slabHtml, /2 Lapis/);

  const dptHtml = buildStructuralPreview('retainingWall', { topWidth: 0.4, bottomWidth: 1.4, height: 2.5, length: 20, weepRows: 2 });
  assert.match(dptHtml, /data-structural-preview="retainingWall"/);
  assert.match(dptHtml, /SNI 8460:2017 OK/);
});

test('Dynamic structural previews render for borePile, openChannel, boxCulvert, and staircase', () => {
  const bp = buildStructuralPreview('borePile', { diameter: 0.6, length: 10, cover: 75, mainBars: 12, mainDiameter: 16, spiralDiameter: 10, spiralPitch: 150 });
  assert.match(bp, /data-structural-preview="borePile"/);
  assert.match(bp, /data-role="spiral-hoop"/);
  assert.equal((bp.match(/data-role="main-bar"/g) || []).length, 12);

  const ch = buildStructuralPreview('openChannel', { bottomWidth: 0.8, height: 1.0, sideSlope: 0.5, wallThickness: 0.25, floorThickness: 0.2, length: 25 });
  assert.match(ch, /data-structural-preview="openChannel"/);
  assert.match(ch, /Geometri saluran OK/);

  const bc = buildStructuralPreview('boxCulvert', { innerWidth: 1.5, innerHeight: 1.5, cells: 2, wallThickness: 0.2, length: 12 });
  assert.match(bc, /data-structural-preview="boxCulvert"/);
  assert.equal((bc.match(/data-role="culvert-cell"/g) || []).length, 2);

  const st = buildStructuralPreview('staircase', { riseHeight: 3.2, flightLength: 5.3, stepCount: 16, waistThickness: 0.15 });
  assert.match(st, /data-structural-preview="staircase"/);
  assert.match(st, /Kemiringan &amp; injakan OK/);
});

test('All 25 structural templates belong to 3 sectors, have dynamic SVG previews, keep n Factor last, and emit inline field warnings', () => {
  assert.deepEqual(structuralSectors.map(sec => sec.key), ['ciptaKarya', 'sda', 'binaMarga']);
  const entries = Object.entries(structuralTemplates);
  assert.equal(entries.length, 25);
  assert.equal(Object.hasOwn(structuralTemplates, 'practicalColumn'), false);
  assert.equal(Object.hasOwn(structuralTemplates, 'ringBeam'), false);
  assert.equal(validateStructuralQuantity({ ...newStructuralQuantity('practicalColumn') }).template, 'column');
  assert.equal(validateStructuralQuantity({ ...newStructuralQuantity('ringBeam') }).template, 'sloof');
  for (const [key, tpl] of entries) {
    assert.ok(['ciptaKarya', 'sda', 'binaMarga'].includes(tpl.sector), `${key} missing valid sector`);
    const sample = newStructuralQuantity(key);
    const svgHtml = buildStructuralPreview(key, sample.inputs, sample.formworkFaces);
    assert.match(svgHtml, /<svg viewBox=/, `${key} missing SVG preview`);
    assert.match(svgHtml, /data-status-banner|col-status-banner/, `${key} missing top status banner`);
    if (tpl.fields.some(f => f.key === 'count')) {
      assert.equal(tpl.fields.at(-1).key, 'count', `${key} count (n Factor) should be last`);
    }
  }
  const colWarns = getStructuralFieldWarnings('column', { width: 0.6, depth: 0.6, cover: 40, mainBars: 4, mainDiameter: 12, stirrupDiameter: 8 });
  assert.ok(colWarns.mainBars && colWarns.mainDiameter, 'column low rho should flag mainBars & mainDiameter');
  const dptWarns = getStructuralFieldWarnings('retainingWall', { bottomWidth: 0.8, height: 2.5 });
  assert.ok(dptWarns.bottomWidth, 'low B2/H should flag bottomWidth');
});

test('v5.7.0.0: sector radio buttons exist in chooser and filter templates', () => {
  const html = quantityModeChooser({ items: [{ id: '1', title: 'Beton Kolom', unit: 'm3', components: [{}] }] }, '1');
  assert.match(html, /name="quantity-structural-sector"/);
  assert.match(html, /value="ciptaKarya" checked/);
  assert.match(html, /value="sda"/);
  assert.match(html, /value="binaMarga"/);
  assert.match(html, /data-sector="sda" hidden/);
  assert.match(html, /data-sector="binaMarga" hidden/);
});

test('v5.11.0.0: non-rebar/non-concrete templates have no reinforcement or formwork outputLinks and no duplicate primary link', () => {
  const nonRebar = ['stripEarthwork','padEarthwork','earthFill','stoneFoundation','masonryWall','roofTrussLightSteel','roofTrussTimber','roof','openChannel','retainingWall','gabionWall','embankmentLevee','flexiblePavement'];
  for (const key of nonRebar) {
    const t = structuralTemplates[key];
    assert.ok(t, `missing template ${key}`);
    const linkKeys = (t.outputLinks || []).map(l => l.key);
    for (const bad of ['formwork','reinforcement','reinforcementPrimary','reinforcementSecondary']) {
      assert.equal(linkKeys.includes(bad), false, `${key} should not include ${bad}`);
    }
  }
  const fpLinks = (structuralTemplates.flexiblePavement.outputLinks || []).map(l => l.key);
  assert.equal(fpLinks.includes('acwcTon'), false, 'flexiblePavement should not duplicate primary acwcTon in outputLinks');
});
