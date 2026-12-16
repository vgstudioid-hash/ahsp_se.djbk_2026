const field=(key,label,unit,defaultValue,options={})=>({key,label,unit,defaultValue,min:options.min??0,max:options.max??1e6,step:options.step??'any',integer:Boolean(options.integer)});
const countField=field('count','Jumlah elemen','buah',1,{min:1,max:100000,step:1,integer:true});
const wasteField=field('waste','Faktor waste tulangan','%',0,{min:0,max:100});
const coverField=field('cover','Selimut beton','mm',40,{min:0,max:500});
const weightPerMetre=diameter=>diameter**2/162;
const rounded=value=>Math.round((value+Number.EPSILON)*1e6)/1e6;
const result=(key,label,unit,value,formula,note='')=>({key,label,unit,value:rounded(value),formula,note});
const face=(key,label)=>({key,label});
const selectedFace=(faces,key)=>faces.includes(key)?1:0;
const formworkFaces={
 column:[face('front','Sisi depan'),face('back','Sisi belakang'),face('left','Sisi kiri'),face('right','Sisi kanan')],
 member:[face('bottom','Sisi bawah'),face('left','Sisi kiri'),face('right','Sisi kanan'),face('top','Sisi atas')],
 pad:[face('front','Sisi depan'),face('back','Sisi belakang'),face('left','Sisi kiri'),face('right','Sisi kanan')],
 slab:[face('bottom','Sisi bawah'),face('front','Tepi depan'),face('back','Tepi belakang'),face('left','Tepi kiri'),face('right','Tepi kanan')],
 wall:[face('front','Muka depan'),face('back','Muka belakang'),face('left','Tepi kiri'),face('right','Tepi kanan'),face('top','Tepi atas'),face('bottom','Tepi bawah')]
};
const defaultFaces={column:['front','back','left','right'],member:['bottom','left','right'],pad:['front','back','left','right'],slab:['bottom','front','back','left','right'],wall:['front','back']};
const outputLink=(key,label,group)=>({key,label,group});

function memberFields(lengthLabel='Panjang elemen'){
 return [
  field('width','Lebar penampang','m',.3,{min:.001}),field('depth','Tinggi penampang','m',.3,{min:.001}),field('length',lengthLabel,'m',3,{min:.001}),countField,
  field('mainBars','Jumlah tulangan utama','batang',8,{min:1,max:1000,step:1,integer:true}),field('mainDiameter','Diameter tulangan utama','mm',16,{min:1,max:100}),field('extraMainLength','Tambahan panjang tiap batang','m',0,{min:0}),
  field('stirrupDiameter','Diameter sengkang','mm',8,{min:1,max:100}),field('stirrupSpacing','Jarak sengkang','mm',150,{min:1,max:5000}),coverField,wasteField
 ];
}
function memberOutputs(input,faceSelection){
 const cover=input.cover/1000,clearWidth=input.width-2*cover,clearDepth=input.depth-2*cover;
 if(clearWidth<=0||clearDepth<=0)throw Error('Selimut beton harus lebih kecil dari setengah dimensi penampang.');
 const concrete=input.width*input.depth*input.length*input.count;
 const formworkFactor=(selectedFace(faceSelection,'front')+selectedFace(faceSelection,'back'))*input.width+(selectedFace(faceSelection,'left')+selectedFace(faceSelection,'right'))*input.depth+(selectedFace(faceSelection,'bottom')+selectedFace(faceSelection,'top'))*input.width;
 const formwork=formworkFactor*input.length*input.count;
 const mainLength=(input.length+input.extraMainLength)*input.mainBars*input.count;
 const stirrupLength=2*(clearWidth+clearDepth)+20*(input.stirrupDiameter/1000);
 const stirrupCount=Math.ceil(input.length/(input.stirrupSpacing/1000))+1;
 const mainSteel=mainLength*weightPerMetre(input.mainDiameter)*(1+input.waste/100);
 const stirrupSteel=stirrupLength*stirrupCount*input.count*weightPerMetre(input.stirrupDiameter)*(1+input.waste/100);
 return [
  result('concrete','Volume beton','m³',concrete,'lebar × tinggi × panjang × jumlah'),
  result('formwork','Luas bekisting','m²',formwork,'jumlah luas sisi bekisting yang dipilih × jumlah elemen',`${faceSelection.length} sisi/posisi bekisting dipilih.`),
  result('reinforcementPrimary','Berat tulangan utama','kg',mainSteel,'panjang tulangan utama × d²/162 × (1 + waste)'),
  result('reinforcementSecondary','Berat tulangan sengkang','kg',stirrupSteel,'panjang sengkang × jumlah sengkang × d²/162 × (1 + waste)',`Sengkang: ${stirrupCount} buah/elemen; kait dihitung 2 × 10d.`)
 ];
}
function gridReinforcement(input,layers=input.layers){
 const cover=input.cover/1000,clearLength=input.length-2*cover,clearWidth=input.width-2*cover;
 if(clearLength<=0||clearWidth<=0)throw Error('Selimut beton harus lebih kecil dari setengah panjang dan lebar bidang.');
 const barsX=Math.ceil(clearWidth/(input.spacingX/1000))+1,barsY=Math.ceil(clearLength/(input.spacingY/1000))+1;
 const lengthX=barsX*clearLength,lengthY=barsY*clearWidth;
 const steelX=lengthX*weightPerMetre(input.diameterX)*layers*input.count*(1+input.waste/100),steelY=lengthY*weightPerMetre(input.diameterY)*layers*input.count*(1+input.waste/100);
 return {steel:steelX+steelY,steelX,steelY,barsX,barsY,clearLength,clearWidth};
}
const gridFields=(thicknessLabel='Tebal')=>[
 field('length','Panjang','m',3,{min:.001}),field('width','Lebar','m',3,{min:.001}),field('thickness',thicknessLabel,'m',.15,{min:.001}),countField,
 field('diameterX','Diameter tulangan arah X','mm',12,{min:1,max:100}),field('spacingX','Jarak tulangan arah X','mm',150,{min:1,max:5000}),
 field('diameterY','Diameter tulangan arah Y','mm',12,{min:1,max:100}),field('spacingY','Jarak tulangan arah Y','mm',150,{min:1,max:5000}),
 field('layers','Jumlah lapis tulangan','lapis',1,{min:1,max:10,step:1,integer:true}),coverField,wasteField
];

export const structuralTemplates={
 stoneFoundation:{label:'Fondasi batu kali',group:'Fondasi',description:'Penampang trapesium sepanjang jalur fondasi.',fields:[field('topWidth','Lebar atas','m',.3,{min:.001}),field('bottomWidth','Lebar bawah','m',.6,{min:.001}),field('height','Tinggi fondasi','m',.6,{min:.001}),field('length','Panjang fondasi','m',10,{min:.001}),countField],calculate:i=>[result('masonry','Volume pasangan batu','m³',(i.topWidth+i.bottomWidth)/2*i.height*i.length*i.count,'½ × (lebar atas + lebar bawah) × tinggi × panjang × jumlah')]},
 padFooting:{label:'Fondasi telapak',group:'Fondasi',description:'Beton, bekisting sisi, dan tulangan dua arah.',fields:gridFields('Tebal fondasi'),formworkFaces:formworkFaces.pad,defaultFormworkFaces:defaultFaces.pad,outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan arah X','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan arah Y','Tulangan Utama')],calculate:(i,faces)=>{const grid=gridReinforcement(i),formwork=((selectedFace(faces,'front')+selectedFace(faces,'back'))*i.length+(selectedFace(faces,'left')+selectedFace(faces,'right'))*i.width)*i.thickness*i.count;return [result('concrete','Volume beton','m³',i.length*i.width*i.thickness*i.count,'panjang × lebar × tebal × jumlah'),result('formwork','Luas bekisting','m²',formwork,'jumlah luas sisi bekisting yang dipilih × jumlah elemen'),result('reinforcementPrimary','Berat tulangan arah X','kg',grid.steelX,'panjang batang arah X × d²/162 × lapis × jumlah × (1 + waste)',`${grid.barsX} batang arah X per lapis.`),result('reinforcementSecondary','Berat tulangan arah Y','kg',grid.steelY,'panjang batang arah Y × d²/162 × lapis × jumlah × (1 + waste)',`${grid.barsY} batang arah Y per lapis.`)];}},
 sloof:{label:'Sloof',group:'Balok',description:'Elemen balok bawah dengan pilihan sisi bekisting, tulangan utama, dan sengkang.',fields:memberFields('Panjang sloof'),formworkFaces:formworkFaces.member,defaultFormworkFaces:defaultFaces.member,outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan sengkang','Tulangan Sengkang')],calculate:(i,faces)=>memberOutputs(i,faces)},
 column:{label:'Kolom',group:'Kolom',description:'Beton, pilihan sisi bekisting, tulangan utama, dan sengkang.',fields:memberFields('Tinggi kolom'),formworkFaces:formworkFaces.column,defaultFormworkFaces:defaultFaces.column,outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan sengkang','Tulangan Sengkang')],calculate:(i,faces)=>memberOutputs(i,faces)},
 beam:{label:'Balok',group:'Balok',description:'Beton, pilihan sisi bekisting, tulangan utama, dan sengkang.',fields:memberFields('Panjang balok'),formworkFaces:formworkFaces.member,defaultFormworkFaces:defaultFaces.member,outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan sengkang','Tulangan Sengkang')],calculate:(i,faces)=>memberOutputs(i,faces)},
 slab:{label:'Pelat / slab',group:'Pelat',description:'Beton, pilihan bidang bekisting, serta tulangan dua arah.',fields:gridFields('Tebal pelat'),formworkFaces:formworkFaces.slab,defaultFormworkFaces:defaultFaces.slab,outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan arah X','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan arah Y','Tulangan Utama')],calculate:(i,faces)=>{const grid=gridReinforcement(i),formwork=(selectedFace(faces,'bottom')*i.length*i.width+(selectedFace(faces,'front')+selectedFace(faces,'back'))*i.length*i.thickness+(selectedFace(faces,'left')+selectedFace(faces,'right'))*i.width*i.thickness)*i.count;return [result('concrete','Volume beton','m³',i.length*i.width*i.thickness*i.count,'panjang × lebar × tebal × jumlah'),result('formwork','Luas bekisting','m²',formwork,'jumlah luas bidang bekisting yang dipilih × jumlah elemen'),result('reinforcementPrimary','Berat tulangan arah X','kg',grid.steelX,'panjang batang arah X × d²/162 × lapis × jumlah × (1 + waste)',`${grid.barsX} batang arah X per lapis.`),result('reinforcementSecondary','Berat tulangan arah Y','kg',grid.steelY,'panjang batang arah Y × d²/162 × lapis × jumlah × (1 + waste)',`${grid.barsY} batang arah Y per lapis.`)];}},
 wall:{label:'Dinding beton',group:'Dinding',description:'Beton, pilihan muka bekisting, dan tulangan utama vertikal–horizontal.',fields:[field('length','Panjang dinding','m',4,{min:.001}),field('height','Tinggi dinding','m',3,{min:.001}),field('thickness','Tebal dinding','m',.15,{min:.001}),countField,field('diameterVertical','Diameter tulangan vertikal','mm',12,{min:1,max:100}),field('spacingVertical','Jarak tulangan vertikal','mm',150,{min:1,max:5000}),field('diameterHorizontal','Diameter tulangan horizontal','mm',10,{min:1,max:100}),field('spacingHorizontal','Jarak tulangan horizontal','mm',150,{min:1,max:5000}),field('layers','Jumlah muka/lapis tulangan','lapis',2,{min:1,max:10,step:1,integer:true}),coverField,wasteField],formworkFaces:formworkFaces.wall,defaultFormworkFaces:defaultFaces.wall,outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan vertikal','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan horizontal','Tulangan Utama')],calculate:(i,faces)=>{const cover=i.cover/1000,clearLength=i.length-2*cover,clearHeight=i.height-2*cover;if(clearLength<=0||clearHeight<=0)throw Error('Selimut beton harus lebih kecil dari setengah panjang dan tinggi dinding.');const verticalCount=Math.ceil(clearLength/(i.spacingVertical/1000))+1,horizontalCount=Math.ceil(clearHeight/(i.spacingHorizontal/1000))+1,verticalSteel=verticalCount*clearHeight*weightPerMetre(i.diameterVertical)*i.layers*i.count*(1+i.waste/100),horizontalSteel=horizontalCount*clearLength*weightPerMetre(i.diameterHorizontal)*i.layers*i.count*(1+i.waste/100),formwork=((selectedFace(faces,'front')+selectedFace(faces,'back'))*i.length*i.height+(selectedFace(faces,'left')+selectedFace(faces,'right'))*i.thickness*i.height+(selectedFace(faces,'top')+selectedFace(faces,'bottom'))*i.length*i.thickness)*i.count;return [result('concrete','Volume beton','m³',i.length*i.height*i.thickness*i.count,'panjang × tinggi × tebal × jumlah'),result('formwork','Luas bekisting','m²',formwork,'jumlah luas muka/tepi bekisting yang dipilih × jumlah elemen'),result('reinforcementPrimary','Berat tulangan vertikal','kg',verticalSteel,'jumlah tulangan vertikal × panjang × d²/162 × lapis × jumlah × (1 + waste)',`${verticalCount} batang vertikal per lapis.`),result('reinforcementSecondary','Berat tulangan horizontal','kg',horizontalSteel,'jumlah tulangan horizontal × panjang × d²/162 × lapis × jumlah × (1 + waste)',`${horizontalCount} batang horizontal per lapis.`)];}},
 roof:{label:'Penutup atap',group:'Atap',description:'Luas bersih bidang miring berikut faktor waste.',fields:[field('slopeLength','Panjang bidang miring','m',4,{min:.001}),field('buildingLength','Panjang atap','m',10,{min:.001}),field('sides','Jumlah bidang/sisi','bidang',2,{min:1,max:100,step:1,integer:true}),field('waste','Faktor waste penutup','%',5,{min:0,max:100})],calculate:i=>[result('roofing','Luas penutup atap','m²',i.slopeLength*i.buildingLength*i.sides*(1+i.waste/100),'panjang bidang miring × panjang atap × jumlah sisi × (1 + waste)')]}
};

export function newStructuralQuantity(template='column'){
 const selected=structuralTemplates[template];if(!selected)throw Error('Template struktur tidak valid.');
 return {template,label:'',inputs:Object.fromEntries(selected.fields.map(f=>[f.key,f.defaultValue])),formworkFaces:[...(selected.defaultFormworkFaces||[])],links:{formwork:'',reinforcementPrimary:'',reinforcementSecondary:''}};
}
export function validateStructuralQuantity(value){
 if(!value||typeof value!=='object'||!Object.hasOwn(structuralTemplates,value.template)||typeof value.label!=='string'||value.label.length>1000)throw Error('Perhitungan struktur tidak valid.');
 const template=structuralTemplates[value.template],inputs={};
 for(const f of template.fields){const number=Number(value.inputs?.[f.key]);if(!Number.isFinite(number)||number<f.min||number>f.max||(f.integer&&!Number.isInteger(number)))throw Error(`${f.label} harus berada pada rentang ${f.min}–${f.max}${f.integer?' dan berupa bilangan bulat':''}.`);inputs[f.key]=number;}
 const validFaces=new Set((template.formworkFaces||[]).map(row=>row.key)),sourceFaces=Array.isArray(value.formworkFaces)?value.formworkFaces:template.defaultFormworkFaces||[],faces=[...new Set(sourceFaces.filter(key=>validFaces.has(key)))];
 const links={};for(const key of ['formwork','reinforcementPrimary','reinforcementSecondary'])links[key]=typeof value.links?.[key]==='string'?value.links[key].slice(0,200):'';
 return {template:value.template,label:value.label.trim(),inputs,formworkFaces:faces,links};
}
export function validateStructuralQuantities(values){
 if(!Array.isArray(values)||values.length>500)throw Error('Daftar segmen struktur tidak valid atau melebihi 500 segmen.');
 return values.map(validateStructuralQuantity);
}
export function calculateStructuralQuantity(value){
 const clean=validateStructuralQuantity(value),template=structuralTemplates[clean.template],outputs=template.calculate(clean.inputs,clean.formworkFaces);
 if(!outputs.length||outputs.some(row=>!Number.isFinite(row.value)||row.value<0||row.value>1e15))throw Error('Hasil perhitungan struktur melampaui batas.');
 return {...clean,templateLabel:template.label,description:template.description,outputs};
}
export function calculateStructuralQuantities(values){
 const segments=validateStructuralQuantities(values).map(calculateStructuralQuantity),outputs=new Map();
 for(const segment of segments)for(const row of segment.outputs){const key=`${row.key}\u0000${row.unit}`,current=outputs.get(key);if(current)current.value=rounded(current.value+row.value);else outputs.set(key,{...row,segmentCount:0});outputs.get(key).segmentCount++;}
 return {segments,outputs:[...outputs.values()]};
}
export function structuralTargetForUnit(value,unit){
 const calculated=calculateStructuralQuantity(value),normalized=String(unit||'').toLowerCase().replace(/\s/g,'').replace(/²/g,'2').replace(/³/g,'3').replace(/\^/g,'');
 const mapping={m3:['concrete','masonry'],m2:['formwork','roofing'],kg:['reinforcement','reinforcementPrimary','reinforcementSecondary'],ton:['reinforcement','reinforcementPrimary','reinforcementSecondary'],t:['reinforcement','reinforcementPrimary','reinforcementSecondary']},keys=mapping[normalized];
 if(!keys)throw Error(`Satuan RAB ${unit||'belum diisi'} belum didukung oleh perhitungan struktur.`);
 const matching=calculated.outputs.filter(row=>keys.includes(row.key));if(!matching.length)throw Error(`Template ${calculated.templateLabel} tidak menghasilkan satuan RAB ${unit}.`);
 const factor=['ton','t'].includes(normalized)?1/1000:1,total=rounded(matching.reduce((sum,row)=>sum+row.value,0)*factor),output=matching.length===1?matching[0]:result('reinforcement','Berat tulangan total','kg',matching.reduce((sum,row)=>sum+row.value,0),'jumlah seluruh kelompok tulangan');
 return {total,unit,output:{...output,value:total,unit:unit||output.unit},calculated};
}
export function structuralTargetsForUnit(values,unit){
 const clean=validateStructuralQuantities(values);if(!clean.length)throw Error('Tambahkan setidaknya satu segmen perhitungan struktur.');
 const segments=clean.map(value=>structuralTargetForUnit(value,unit)),labels=[...new Set(segments.map(row=>row.output.label))],total=rounded(segments.reduce((sum,row)=>sum+row.total,0));
 return {total,unit,output:{key:'structural-total',label:labels.length===1?`Total ${labels[0].toLowerCase()}`:`Total ${labels.join(' + ')}`,value:total,unit},segments};
}
