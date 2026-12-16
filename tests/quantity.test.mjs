import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {quantityShapes,quantityRowValue,quantitySummary,newQuantityRow,validateQuantityRows} from '../quantity-core.js';
import {quantityWorks,quantityModeChooser,quantityResultForItem,quantitySheet,quantityExpression,quantityOverview} from '../quantity-ui.js';
import {newStructuralQuantity,validateStructuralQuantity,calculateStructuralQuantity,structuralTargetForUnit,structuralTargetsForUnit} from '../quantity-structural.js';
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
 assert.equal((html.match(/type="radio"/g)||[]).length,2);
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
 assert.match(general,/calculator-pick-ahs/);assert.match(general,/onChooseAhs/);assert.match(structural,/data-structural-pick-ahs/);assert.match(structural,/PEMETAAN KE RAB/);assert.match(structural,/Sketsa pemasangan bekisting/);assert.match(structural,/Tulangan utama dan sengkang/);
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
