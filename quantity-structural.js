const field=(key,label,unit,defaultValue,options={})=>({key,label,unit,defaultValue,min:options.min??0,max:options.max??1e6,step:options.step??'any',integer:Boolean(options.integer)});
const countField=field('count','n Factor','buah',1,{min:1,max:100000,step:1,integer:true});
const countUnit=unit=>field('count','n Factor',unit,1,{min:1,max:100000,step:1,integer:true});
const wasteField=field('waste','Faktor waste tulangan','%',0,{min:0,max:100});
const coverField=field('cover','Selimut beton','mm',40,{min:0,max:500});
const weightPerMetre=diameter=>diameter**2/162;
const rounded=value=>Math.round((value+Number.EPSILON)*1e6)/1e6;
const result=(key,label,unit,value,formula,note='')=>({key,label,unit,value:rounded(value),formula,note});
const face=(key,label)=>({key,label});
const selectedFace=(faces,key)=>faces.includes(key)?1:0;

export const structuralSectors=[
 {key:'ciptaKarya',label:'Bidang Cipta Karya',description:'Bangunan gedung: tanah, fondasi, struktur beton, dinding, tangga, dan atap.'},
 {key:'sda',label:'Bidang SDA',description:'Sumber Daya Air: saluran, DPT, bronjong, tanggul/embung, turap, dan bangunan air.'},
 {key:'binaMarga',label:'Bidang Bina Marga',description:'Jalan & jembatan: box culvert, perkerasan kaku (beton), dan perkerasan lentur (aspal).'}
];

export const templateAliases={
 practicalColumn:'column',
 ringBeam:'sloof'
};
export const resolveTemplateKey=key=>templateAliases[key]||key;

const formworkFaces={
 column:[face('front','Sisi depan'),face('back','Sisi belakang'),face('left','Sisi kiri'),face('right','Sisi kanan')],
 member:[face('bottom','Sisi bawah'),face('left','Sisi kiri'),face('right','Sisi kanan'),face('top','Sisi atas')],
 pad:[face('front','Sisi depan'),face('back','Sisi belakang'),face('left','Sisi kiri'),face('right','Sisi kanan')],
 slab:[face('bottom','Sisi bawah'),face('front','Tepi depan'),face('back','Tepi belakang'),face('left','Tepi kiri'),face('right','Tepi kanan')],
 wall:[face('front','Muka depan'),face('back','Muka belakang'),face('left','Tepi kiri'),face('right','Tepi kanan'),face('top','Tepi atas'),face('bottom','Tepi bawah')],
 pavement:[face('left','Tepi kiri'),face('right','Tepi kanan'),face('front','Ujung depan'),face('back','Ujung belakang')]
};
const defaultFaces={
 column:['front','back','left','right'],
 member:['bottom','left','right'],
 sloof:['left','right','bottom'],
 pad:['front','back','left','right'],
 slab:['bottom','front','back','left','right'],
 wall:['front','back'],
 pavement:['left','right']
};
const outputLink=(key,label,group)=>({key,label,group});
const normalizeUnit=unit=>{
 const raw=String(unit||'').toLowerCase().replace(/\s/g,'').replace(/²/g,'2').replace(/³/g,'3').replace(/\^/g,'');
 if(['m3','m3.'].includes(raw))return 'm3';
 if(['m2','m2.'].includes(raw))return 'm2';
 if(['kg'].includes(raw))return 'kg';
 if(['ton','t'].includes(raw))return 'ton';
 if(["m'",'m','m1','meter','ml','m’'].includes(raw))return 'm';
 return raw;
};
const linkKeysForTemplate=template=>{
 const keys=(template?.outputLinks||[]).map(row=>row.key);
 return keys.length?keys:['formwork','reinforcementPrimary','reinforcementSecondary'];
};

function memberFields(lengthLabel='Panjang elemen',defaults={}){
 return [
  field('width','Lebar penampang','m',defaults.width??.3,{min:.001}),
  field('depth','Tinggi penampang','m',defaults.depth??.3,{min:.001}),
  field('length',lengthLabel,'m',defaults.length??3,{min:.001}),
  field('mainBars','Jumlah tulangan utama','batang',defaults.mainBars??8,{min:1,max:1000,step:1,integer:true}),
  field('mainDiameter','Diameter tulangan utama','mm',defaults.mainDiameter??16,{min:1,max:100}),
  field('extraMainLength','Tambahan panjang tiap batang','m',defaults.extraMainLength??0,{min:0}),
  field('stirrupDiameter','Diameter sengkang','mm',defaults.stirrupDiameter??8,{min:1,max:100}),
  field('stirrupSpacing','Jarak sengkang','mm',defaults.stirrupSpacing??150,{min:1,max:5000}),
  defaults.cover!=null?field('cover','Selimut beton','mm',defaults.cover,{min:0,max:500}):coverField,
  wasteField,
  defaults.count!=null?field('count','n Factor','buah',defaults.count,{min:1,max:100000,step:1,integer:true}):countField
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
  result('concrete','Volume beton','m³',concrete,'lebar × tinggi × panjang × n'),
  result('formwork','Luas bekisting','m²',formwork,'jumlah luas sisi bekisting yang dipilih × n',`${faceSelection.length} sisi/posisi bekisting dipilih.`),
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
 field('length','Panjang','m',3,{min:.001}),
 field('width','Lebar','m',3,{min:.001}),
 field('thickness',thicknessLabel,'m',.15,{min:.001}),
 field('diameterX','Diameter tulangan arah X','mm',12,{min:1,max:100}),
 field('spacingX','Jarak tulangan arah X','mm',150,{min:1,max:5000}),
 field('diameterY','Diameter tulangan arah Y','mm',12,{min:1,max:100}),
 field('spacingY','Jarak tulangan arah Y','mm',150,{min:1,max:5000}),
 field('layers','Jumlah lapis tulangan','lapis',1,{min:1,max:10,step:1,integer:true}),
 coverField,
 wasteField,
 countField
];

export const structuralTemplates={
 // ═══════════════════ BIDANG CIPTA KARYA ═══════════════════
 stripEarthwork:{
  label:'Galian & fondasi jalur',sector:'ciptaKarya',group:'Pekerjaan Tanah',
  description:'Galian trapesium sepanjang jalur beserta turunan urugan pasir, aanstamping, pasangan batu kali, dan urugan kembali.',
  fields:[
   field('topWidth','Lebar atas galian','m',.9,{min:.001}),field('bottomWidth','Lebar bawah galian','m',.7,{min:.001}),field('depth','Kedalaman galian','m',.8,{min:.001}),field('length','Panjang jalur','m',20,{min:.001}),
   field('sandThickness','Tebal pasir urug','m',.05,{min:0}),field('aanstampingThickness','Tebal aanstamping','m',.15,{min:0}),
   field('foundationTopWidth','Lebar atas batu kali','m',.3,{min:0}),field('foundationBottomWidth','Lebar bawah batu kali','m',.6,{min:0}),field('foundationHeight','Tinggi batu kali','m',.6,{min:0}),
   countUnit('jalur')
  ],
  outputLinks:[
   outputLink('sandBed','Urugan pasir bawah fondasi','Urugan Pasir'),
   outputLink('aanstamping','Pasangan batu kosong / aanstamping','Aanstamping'),
   outputLink('masonry','Pasangan fondasi batu kali','Fondasi Batu Kali'),
   outputLink('backfill','Urugan tanah kembali','Urugan Kembali')
  ],
  calculate:i=>{
   const excavation=(i.topWidth+i.bottomWidth)/2*i.depth*i.length*i.count;
   const sandBed=i.bottomWidth*i.sandThickness*i.length*i.count;
   const aanstamping=i.bottomWidth*i.aanstampingThickness*i.length*i.count;
   const masonry=(i.foundationTopWidth+i.foundationBottomWidth)/2*i.foundationHeight*i.length*i.count;
   const backfill=Math.max(0,excavation-sandBed-aanstamping-masonry);
   return [
    result('excavation','Volume galian tanah','m³',excavation,'½ × (lebar atas + lebar bawah) × kedalaman × panjang × n'),
    result('sandBed','Volume urugan pasir','m³',sandBed,'lebar bawah × tebal pasir × panjang × n'),
    result('aanstamping','Volume aanstamping (batu kosong)','m³',aanstamping,'lebar bawah × tebal aanstamping × panjang × n'),
    result('masonry','Volume pasangan batu kali','m³',masonry,'½ × (lebar atas + lebar bawah batu) × tinggi × panjang × n'),
    result('backfill','Volume urugan tanah kembali','m³',backfill,'maks(0, galian − pasir − aanstamping − batu kali)')
   ];
  }
 },
 padEarthwork:{
  label:'Galian fondasi setempat',sector:'ciptaKarya',group:'Pekerjaan Tanah',
  description:'Galian prisma terpancung per titik fondasi telapak berikut pasir urug, lantai kerja, dan urugan kembali.',
  fields:[
   field('bottomLength','Panjang dasar galian','m',1.4,{min:.001}),field('bottomWidth','Lebar dasar galian','m',1.4,{min:.001}),
   field('topLength','Panjang atas galian','m',1.8,{min:.001}),field('topWidth','Lebar atas galian','m',1.8,{min:.001}),
   field('depth','Kedalaman galian','m',1.5,{min:.001}),field('sandThickness','Tebal pasir urug','m',.05,{min:0}),
   field('leanThickness','Tebal lantai kerja','m',.05,{min:0}),field('footingVolume','Volume beton fondasi per titik','m³',.45,{min:0}),
   field('count','n Factor','titik',4,{min:1,max:100000,step:1,integer:true})
  ],
  outputLinks:[
   outputLink('sandBed','Urugan pasir bawah fondasi','Urugan Pasir'),
   outputLink('leanConcrete','Lantai kerja beton','Lantai Kerja'),
   outputLink('backfill','Urugan tanah kembali','Urugan Kembali')
  ],
  calculate:i=>{
   const a1=i.bottomLength*i.bottomWidth,a2=i.topLength*i.topWidth;
   const excavation=(i.depth/3)*(a1+a2+Math.sqrt(a1*a2))*i.count;
   const sandBed=a1*i.sandThickness*i.count;
   const leanConcrete=a1*i.leanThickness*i.count;
   const backfill=Math.max(0,excavation-sandBed-leanConcrete-i.footingVolume*i.count);
   return [
    result('excavation','Volume galian tanah setempat','m³',excavation,'(kedalaman/3) × (A_dasar + A_atas + √(A_dasar×A_atas)) × n'),
    result('sandBed','Volume urugan pasir','m³',sandBed,'luas dasar × tebal pasir × n'),
    result('leanConcrete','Volume lantai kerja','m³',leanConcrete,'luas dasar × tebal lantai kerja × n'),
    result('backfill','Volume urugan tanah kembali','m³',backfill,'maks(0, galian − pasir − lantai kerja − volume beton fondasi)')
   ];
  }
 },
 earthFill:{
  label:'Timbunan & pemadatan tanah',sector:'ciptaKarya',group:'Pekerjaan Tanah',
  description:'Volume timbunan tanah padat dan kebutuhan tanah gembur dengan faktor pemadatan/susut.',
  fields:[
   field('length','Panjang bidang','m',10,{min:.001}),field('width','Lebar bidang','m',6,{min:.001}),field('thickness','Tebal timbunan padat','m',.3,{min:.001}),
   field('compactionFactor','Faktor pemadatan / susut','%',20,{min:0,max:100}),
   countUnit('bidang')
  ],
  outputLinks:[outputLink('looseFill','Kebutuhan tanah gembur','Tanah Gembur')],
  calculate:i=>{
   const fill=i.length*i.width*i.thickness*i.count;
   const looseFill=fill*(1+i.compactionFactor/100);
   return [
    result('fill','Volume timbunan padat','m³',fill,'panjang × lebar × tebal × n'),
    result('looseFill','Kebutuhan tanah gembur','m³',looseFill,'volume padat × (1 + faktor pemadatan)')
   ];
  }
 },
 stoneFoundation:{
  label:'Fondasi batu kali',sector:'ciptaKarya',group:'Fondasi',
  description:'Penampang trapesium pasangan batu sepanjang jalur fondasi.',
  fields:[field('topWidth','Lebar atas','m',.3,{min:.001}),field('bottomWidth','Lebar bawah','m',.6,{min:.001}),field('height','Tinggi fondasi','m',.6,{min:.001}),field('length','Panjang fondasi','m',10,{min:.001}),countField],
  calculate:i=>[result('masonry','Volume pasangan batu','m³',(i.topWidth+i.bottomWidth)/2*i.height*i.length*i.count,'½ × (lebar atas + lebar bawah) × tinggi × panjang × n')]
 },
 padFooting:{
  label:'Fondasi telapak',sector:'ciptaKarya',group:'Fondasi',
  description:'Beton, bekisting sisi, dan tulangan dua arah fondasi telapak.',
  fields:gridFields('Tebal fondasi'),
  formworkFaces:formworkFaces.pad,defaultFormworkFaces:defaultFaces.pad,
  outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan arah X','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan arah Y','Tulangan Utama')],
  calculate:(i,faces)=>{
   const grid=gridReinforcement(i),formwork=((selectedFace(faces,'front')+selectedFace(faces,'back'))*i.length+(selectedFace(faces,'left')+selectedFace(faces,'right'))*i.width)*i.thickness*i.count;
   return [
    result('concrete','Volume beton','m³',i.length*i.width*i.thickness*i.count,'panjang × lebar × tebal × n'),
    result('formwork','Luas bekisting','m²',formwork,'jumlah luas sisi bekisting yang dipilih × n'),
    result('reinforcementPrimary','Berat tulangan arah X','kg',grid.steelX,'panjang batang arah X × d²/162 × lapis × n × (1 + waste)',`${grid.barsX} batang arah X per lapis.`),
    result('reinforcementSecondary','Berat tulangan arah Y','kg',grid.steelY,'panjang batang arah Y × d²/162 × lapis × n × (1 + waste)',`${grid.barsY} batang arah Y per lapis.`)
   ];
  }
 },
 borePile:{
  label:'Fondasi tiang bor (bore pile)',sector:'ciptaKarya',group:'Fondasi',
  description:'Beton silinder, panjang pengeboran, tulangan utama, dan tulangan spiral.',
  fields:[
   field('diameter','Diameter tiang','m',.4,{min:.05}),field('length','Kedalaman / panjang tiang','m',6,{min:.1}),
   field('mainBars','Jumlah tulangan utama','batang',6,{min:1,max:1000,step:1,integer:true}),field('mainDiameter','Diameter tulangan utama','mm',13,{min:1,max:100}),
   field('extraMainLength','Tambahan panjang stek','m',.5,{min:0}),field('spiralDiameter','Diameter spiral / sengkang','mm',8,{min:1,max:100}),
   field('spiralPitch','Jarak lilitan spiral','mm',150,{min:10,max:5000}),field('cover','Selimut beton','mm',50,{min:0,max:300}),wasteField,
   field('count','n Factor','tiang',8,{min:1,max:100000,step:1,integer:true})
  ],
  outputLinks:[
   outputLink('pileLength','Panjang pengeboran tiang','Pengeboran'),
   outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),
   outputLink('reinforcementSecondary','Tulangan spiral','Tulangan Spiral')
  ],
  calculate:i=>{
   const coreDiameter=i.diameter-2*(i.cover/1000);
   if(coreDiameter<=0)throw Error('Selimut beton harus lebih kecil dari jari-jari tiang.');
   const concrete=(Math.PI/4)*(i.diameter**2)*i.length*i.count;
   const pileLength=i.length*i.count;
   const mainSteel=(i.length+i.extraMainLength)*i.mainBars*i.count*weightPerMetre(i.mainDiameter)*(1+i.waste/100);
   const pitch=i.spiralPitch/1000,turns=Math.ceil(i.length/pitch)+1;
   const spiralLength=turns*Math.hypot(Math.PI*coreDiameter,pitch);
   const spiralSteel=spiralLength*i.count*weightPerMetre(i.spiralDiameter)*(1+i.waste/100);
   return [
    result('concrete','Volume beton tiang bor','m³',concrete,'¼ × π × D² × panjang × n'),
    result('pileLength','Panjang pengeboran tiang',"m'",pileLength,'panjang tiang × n'),
    result('reinforcementPrimary','Berat tulangan utama','kg',mainSteel,'(panjang + stek) × jumlah batang × d²/162 × (1 + waste)'),
    result('reinforcementSecondary','Berat tulangan spiral','kg',spiralSteel,'jumlah lilitan × √((π×D_inti)² + jarak²) × d²/162 × (1 + waste)',`${turns} lilitan/tiang.`)
   ];
  }
 },
 column:{
  label:'Kolom',sector:'ciptaKarya',group:'Struktur Beton',
  description:'Kolom struktur maupun kolom praktis (atur 2 sisi bekisting bila mengapit dinding), tulangan utama, dan sengkang.',
  fields:memberFields('Tinggi kolom'),
  formworkFaces:formworkFaces.column,defaultFormworkFaces:defaultFaces.column,
  outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan sengkang','Tulangan Sengkang')],
  calculate:(i,faces)=>memberOutputs(i,faces)
 },
 sloof:{
  label:'Sloof / ring balok',sector:'ciptaKarya',group:'Struktur Beton',
  description:'Balok pengikat bawah (sloof) maupun atas dinding (ring balok) dengan pilihan sisi bekisting, tulangan utama, dan sengkang.',
  fields:memberFields('Panjang sloof / ring balok'),
  formworkFaces:formworkFaces.member,defaultFormworkFaces:defaultFaces.sloof,
  outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan sengkang','Tulangan Sengkang')],
  calculate:(i,faces)=>memberOutputs(i,faces)
 },
 beam:{
  label:'Balok struktur',sector:'ciptaKarya',group:'Struktur Beton',
  description:'Beton balok lantai/portal, pilihan sisi bekisting, tulangan utama, dan sengkang.',
  fields:memberFields('Panjang balok',{width:.25,depth:.45,length:4,mainBars:6,mainDiameter:16}),
  formworkFaces:formworkFaces.member,defaultFormworkFaces:defaultFaces.member,
  outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan sengkang','Tulangan Sengkang')],
  calculate:(i,faces)=>memberOutputs(i,faces)
 },
 slab:{
  label:'Pelat / slab',sector:'ciptaKarya',group:'Struktur Beton',
  description:'Beton pelat lantai/atap, pilihan bidang bekisting, serta tulangan dua arah.',
  fields:gridFields('Tebal pelat'),
  formworkFaces:formworkFaces.slab,defaultFormworkFaces:defaultFaces.slab,
  outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan arah X','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan arah Y','Tulangan Utama')],
  calculate:(i,faces)=>{
   const grid=gridReinforcement(i),formwork=(selectedFace(faces,'bottom')*i.length*i.width+(selectedFace(faces,'front')+selectedFace(faces,'back'))*i.length*i.thickness+(selectedFace(faces,'left')+selectedFace(faces,'right'))*i.width*i.thickness)*i.count;
   return [
    result('concrete','Volume beton','m³',i.length*i.width*i.thickness*i.count,'panjang × lebar × tebal × n'),
    result('formwork','Luas bekisting','m²',formwork,'jumlah luas bidang bekisting yang dipilih × n'),
    result('reinforcementPrimary','Berat tulangan arah X','kg',grid.steelX,'panjang batang arah X × d²/162 × lapis × n × (1 + waste)',`${grid.barsX} batang arah X per lapis.`),
    result('reinforcementSecondary','Berat tulangan arah Y','kg',grid.steelY,'panjang batang arah Y × d²/162 × lapis × n × (1 + waste)',`${grid.barsY} batang arah Y per lapis.`)
   ];
  }
 },
 wall:{
  label:'Dinding beton',sector:'ciptaKarya',group:'Dinding',
  description:'Beton dinding geser/core wall, pilihan muka bekisting, dan tulangan vertikal–horizontal.',
  fields:[
   field('length','Panjang dinding','m',4,{min:.001}),field('height','Tinggi dinding','m',3,{min:.001}),field('thickness','Tebal dinding','m',.15,{min:.001}),
   field('diameterVertical','Diameter tulangan vertikal','mm',12,{min:1,max:100}),field('spacingVertical','Jarak tulangan vertikal','mm',150,{min:1,max:5000}),
   field('diameterHorizontal','Diameter tulangan horizontal','mm',10,{min:1,max:100}),field('spacingHorizontal','Jarak tulangan horizontal','mm',150,{min:1,max:5000}),
   field('layers','Jumlah muka/lapis tulangan','lapis',2,{min:1,max:10,step:1,integer:true}),coverField,wasteField,countField
  ],
  formworkFaces:formworkFaces.wall,defaultFormworkFaces:defaultFaces.wall,
  outputLinks:[outputLink('formwork','Bekisting','Bekisting'),outputLink('reinforcementPrimary','Tulangan vertikal','Tulangan Utama'),outputLink('reinforcementSecondary','Tulangan horizontal','Tulangan Utama')],
  calculate:(i,faces)=>{
   const cover=i.cover/1000,clearLength=i.length-2*cover,clearHeight=i.height-2*cover;
   if(clearLength<=0||clearHeight<=0)throw Error('Selimut beton harus lebih kecil dari setengah panjang dan tinggi dinding.');
   const verticalCount=Math.ceil(clearLength/(i.spacingVertical/1000))+1,horizontalCount=Math.ceil(clearHeight/(i.spacingHorizontal/1000))+1;
   const verticalSteel=verticalCount*clearHeight*weightPerMetre(i.diameterVertical)*i.layers*i.count*(1+i.waste/100);
   const horizontalSteel=horizontalCount*clearLength*weightPerMetre(i.diameterHorizontal)*i.layers*i.count*(1+i.waste/100);
   const formwork=((selectedFace(faces,'front')+selectedFace(faces,'back'))*i.length*i.height+(selectedFace(faces,'left')+selectedFace(faces,'right'))*i.thickness*i.height+(selectedFace(faces,'top')+selectedFace(faces,'bottom'))*i.length*i.thickness)*i.count;
   return [
    result('concrete','Volume beton','m³',i.length*i.height*i.thickness*i.count,'panjang × tinggi × tebal × n'),
    result('formwork','Luas bekisting','m²',formwork,'jumlah luas muka/tepi bekisting yang dipilih × n'),
    result('reinforcementPrimary','Berat tulangan vertikal','kg',verticalSteel,'jumlah tulangan vertikal × panjang × d²/162 × lapis × n × (1 + waste)',`${verticalCount} batang vertikal per lapis.`),
    result('reinforcementSecondary','Berat tulangan horizontal','kg',horizontalSteel,'jumlah tulangan horizontal × panjang × d²/162 × lapis × n × (1 + waste)',`${horizontalCount} batang horizontal per lapis.`)
   ];
  }
 },
 masonryWall:{
  label:'Dinding pasangan & finishing',sector:'ciptaKarya',group:'Dinding',
  description:'Luas pasangan bata/bata ringan bersih dikurangi bukaan berikut turunan plesteran, acian, dan pengecatan.',
  fields:[
   field('length','Panjang dinding','m',10,{min:.001}),field('height','Tinggi dinding','m',3.2,{min:.001}),
   field('openingArea','Pengurangan bukaan pintu/jendela','m²',2.4,{min:0}),
   field('finishSides','Jumlah sisi finishing','sisi',2,{min:1,max:2,step:1,integer:true}),
   countUnit('bidang')
  ],
  outputLinks:[
   outputLink('plaster','Plesteran dinding','Plesteran'),
   outputLink('skimCoat','Acian dinding','Acian'),
   outputLink('paint','Pengecatan dinding','Pengecatan')
  ],
  calculate:i=>{
   const netArea=Math.max(0,i.length*i.height-i.openingArea)*i.count;
   const finishArea=netArea*i.finishSides;
   return [
    result('masonryWall','Luas pasangan dinding bersih','m²',netArea,'maks(0, panjang × tinggi − bukaan) × n'),
    result('plaster','Luas plesteran dinding','m²',finishArea,'luas dinding bersih × jumlah sisi'),
    result('skimCoat','Luas acian dinding','m²',finishArea,'luas dinding bersih × jumlah sisi'),
    result('paint','Luas pengecatan dinding','m²',finishArea,'luas dinding bersih × jumlah sisi')
   ];
  }
 },
 staircase:{
  label:'Tangga beton bertulang',sector:'ciptaKarya',group:'Struktur Lainnya',
  description:'Beton pelat miring, anak tangga, dan bordes beserta bekisting serta tulangan utama dan bagi.',
  fields:[
   field('width','Lebar tangga','m',1.2,{min:.1}),field('flightLength','Panjang proyeksi miring','m',3.6,{min:.1}),
   field('riseHeight','Tinggi elevasi tangga','m',3,{min:.1}),field('waistThickness','Tebal pelat miring (waist)','m',.15,{min:.05}),
   field('stepCount','Jumlah anak tangga','buah',16,{min:1,max:500,step:1,integer:true}),
   field('landingLength','Panjang bordes','m',1.2,{min:0}),field('landingThickness','Tebal bordes','m',.15,{min:.05}),
   field('mainDiameter','Diameter tulangan utama','mm',13,{min:1,max:100}),field('mainSpacing','Jarak tulangan utama','mm',150,{min:10,max:5000}),
   field('distDiameter','Diameter tulangan bagi','mm',10,{min:1,max:100}),field('distSpacing','Jarak tulangan bagi','mm',200,{min:10,max:5000}),
   field('layers','Jumlah lapis tulangan','lapis',2,{min:1,max:4,step:1,integer:true}),field('cover','Selimut beton','mm',25,{min:0,max:200}),wasteField,
   countField
  ],
  outputLinks:[
   outputLink('formwork','Bekisting tangga & bordes','Bekisting'),
   outputLink('reinforcementPrimary','Tulangan utama tangga','Tulangan Utama'),
   outputLink('reinforcementSecondary','Tulangan bagi tangga','Tulangan Bagi')
  ],
  calculate:i=>{
   const slopeLength=Math.hypot(i.flightLength,i.riseHeight);
   const tread=i.flightLength/i.stepCount,riser=i.riseHeight/i.stepCount;
   const waistVol=slopeLength*i.width*i.waistThickness;
   const stepsVol=0.5*tread*riser*i.width*i.stepCount;
   const landingVol=i.landingLength*i.width*i.landingThickness;
   const concrete=(waistVol+stepsVol+landingVol)*i.count;
   const formwork=(slopeLength*i.width+2*slopeLength*i.waistThickness+i.stepCount*riser*i.width+i.landingLength*i.width+(2*i.landingLength+i.width)*i.landingThickness)*i.count;
   const totalRun=slopeLength+i.landingLength;
   const cover=i.cover/1000,clearWidth=i.width-2*cover;
   if(clearWidth<=0)throw Error('Selimut beton harus lebih kecil dari setengah lebar tangga.');
   const mainCount=Math.ceil(clearWidth/(i.mainSpacing/1000))+1;
   const distCount=Math.ceil(totalRun/(i.distSpacing/1000))+1;
   const mainSteel=mainCount*totalRun*i.layers*i.count*weightPerMetre(i.mainDiameter)*(1+i.waste/100);
   const distSteel=distCount*clearWidth*i.layers*i.count*weightPerMetre(i.distDiameter)*(1+i.waste/100);
   return [
    result('concrete','Volume beton tangga','m³',concrete,'(pelat miring + anak tangga + bordes) × n',`Panjang miring ${rounded(slopeLength)} m; optrade ${rounded(riser*100)} cm, antrade ${rounded(tread*100)} cm.`),
    result('formwork','Luas bekisting tangga','m²',formwork,'(sisi bawah + 2 tepi miring + riser anak tangga + bordes) × n'),
    result('reinforcementPrimary','Berat tulangan utama','kg',mainSteel,'jumlah batang utama × (panjang miring + bordes) × lapis × d²/162 × (1 + waste)',`${mainCount} batang/lapis.`),
    result('reinforcementSecondary','Berat tulangan bagi','kg',distSteel,'jumlah batang bagi × lebar efektif × lapis × d²/162 × (1 + waste)',`${distCount} batang/lapis.`)
   ];
  }
 },
 roofTrussLightSteel:{
  label:'Konstruksi atap baja ringan',sector:'ciptaKarya',group:'Atap',
  description:'Luas rangka atap baja ringan berikut turunan penutup atap, bubungan/nok, dan lisplang.',
  fields:[
   field('span','Bentang kuda-kuda','m',8,{min:.5}),field('buildingLength','Panjang bangunan','m',12,{min:.5}),
   field('overhang','Overstek tiap sisi','m',.8,{min:0}),field('pitch','Sudut kemiringan atap','°',30,{min:5,max:65}),
   field('sides','Jumlah sisi miring','bidang',2,{min:1,max:4,step:1,integer:true}),
   field('trussSpacing','Jarak antarkuda-kuda','m',1.2,{min:.3,max:5}),
   field('roofWaste','Faktor waste penutup atap','%',5,{min:0,max:100})
  ],
  outputLinks:[
   outputLink('roofing','Penutup atap','Penutup Atap'),
   outputLink('ridge','Bubungan / nok','Bubungan / Nok'),
   outputLink('fascia','Lisplang','Lisplang')
  ],
  calculate:i=>{
   const rad=i.pitch*Math.PI/180,halfSpan=i.sides===1?i.span:i.span/2;
   const slopeLength=(halfSpan+i.overhang)/Math.cos(rad);
   const trussArea=slopeLength*i.buildingLength*i.sides;
   const trussCount=Math.ceil(i.buildingLength/i.trussSpacing)+1;
   const roofing=trussArea*(1+i.roofWaste/100);
   const ridge=i.buildingLength;
   const fascia=i.buildingLength*i.sides;
   return [
    result('roofTrussArea','Luas rangka atap baja ringan','m²',trussArea,'((½ bentang + overstek) / cos α) × panjang × jumlah sisi',`Panjang miring ${rounded(slopeLength)} m; perkiraan ${trussCount} kuda-kuda.`),
    result('roofing','Luas penutup atap','m²',roofing,'luas bidang miring × (1 + waste)'),
    result('ridge','Panjang bubungan / nok',"m'",ridge,'panjang bangunan'),
    result('fascia','Panjang lisplang',"m'",fascia,'panjang bangunan × jumlah sisi')
   ];
  }
 },
 roofTrussTimber:{
  label:'Kuda-kuda kayu & atap',sector:'ciptaKarya',group:'Atap',
  description:'Volume kayu kuda-kuda dan gording berikut turunan luas penutup atap, bubungan/nok, dan lisplang.',
  fields:[
   field('span','Bentang kuda-kuda','m',8,{min:.5}),field('buildingLength','Panjang bangunan','m',12,{min:.5}),
   field('overhang','Overstek tiap sisi','m',.8,{min:0}),field('pitch','Sudut kemiringan atap','°',30,{min:5,max:65}),
   field('trussWidth','Lebar penampang kuda-kuda','m',.08,{min:.01}),field('trussDepth','Tinggi penampang kuda-kuda','m',.12,{min:.01}),
   field('purlinRowsPerSide','Jalur gording per sisi','jalur',3,{min:1,max:30,step:1,integer:true}),
   field('purlinWidth','Lebar penampang gording','m',.08,{min:.01}),field('purlinDepth','Tinggi penampang gording','m',.12,{min:.01}),
   field('roofWaste','Faktor waste penutup atap','%',5,{min:0,max:100}),
   field('trussCount','n Factor (kuda-kuda)','buah',4,{min:1,max:200,step:1,integer:true})
  ],
  outputLinks:[
   outputLink('purlinTimber','Volume kayu gording','Gording'),
   outputLink('roofing','Penutup atap','Penutup Atap'),
   outputLink('ridge','Bubungan / nok','Bubungan / Nok'),
   outputLink('fascia','Lisplang','Lisplang')
  ],
  calculate:i=>{
   const rad=i.pitch*Math.PI/180,halfSpan=i.span/2,kingPost=halfSpan*Math.tan(rad);
   const rafter=(halfSpan+i.overhang)/Math.cos(rad),strut=Math.hypot(halfSpan/2,kingPost/2);
   const totalTrussLength=(i.span+2*rafter+kingPost+2*strut)*i.trussCount;
   const timberFrame=totalTrussLength*i.trussWidth*i.trussDepth;
   const purlinLines=i.purlinRowsPerSide*2+1;
   const purlinTimber=i.buildingLength*purlinLines*i.purlinWidth*i.purlinDepth;
   const roofing=2*rafter*i.buildingLength*(1+i.roofWaste/100);
   const ridge=i.buildingLength;
   const fascia=2*i.buildingLength;
   return [
    result('timberFrame','Volume kayu kuda-kuda','m³',timberFrame,'(balok tarik + 2×kaki + tiang raja + 2×sokong) × penampang × n',`Tinggi bubungan ${rounded(kingPost)} m; total panjang batang ${rounded(totalTrussLength)} m'.`),
    result('purlinTimber','Volume kayu gording','m³',purlinTimber,'panjang bangunan × (2 × jalur + 1 nok) × penampang gording',`${purlinLines} jalur gording/nok.`),
    result('roofing','Luas penutup atap','m²',roofing,'2 × panjang miring × panjang bangunan × (1 + waste)'),
    result('ridge','Panjang bubungan / nok',"m'",ridge,'panjang bangunan'),
    result('fascia','Panjang lisplang',"m'",fascia,'2 × panjang bangunan')
   ];
  }
 },
 roof:{
  label:'Penutup atap',sector:'ciptaKarya',group:'Atap',
  description:'Luas bersih bidang miring penutup atap berikut faktor waste.',
  fields:[field('slopeLength','Panjang bidang miring','m',4,{min:.001}),field('buildingLength','Panjang atap','m',10,{min:.001}),field('waste','Faktor waste penutup','%',5,{min:0,max:100}),field('sides','n Factor (sisi miring)','bidang',2,{min:1,max:100,step:1,integer:true})],
  calculate:i=>[result('roofing','Luas penutup atap','m²',i.slopeLength*i.buildingLength*i.sides*(1+i.waste/100),'panjang bidang miring × panjang atap × jumlah sisi × (1 + waste)')]
 },

 // ═══════════════════ BIDANG SDA ═══════════════════
 openChannel:{
  label:'Saluran terbuka (trapesium / persegi)',sector:'sda',group:'Sumber Daya Air',
  description:'Pasangan batu atau beton lining saluran berikut turunan galian, pasir urug, plesteran, dan siaran.',
  fields:[
   field('bottomWidth','Lebar dasar dalam','m',1,{min:.1}),field('height','Tinggi saluran dalam','m',1,{min:.1}),
   field('sideSlope','Kemiringan talud m (H:V, 0 = persegi)','rasio',.5,{min:0,max:10}),
   field('wallThickness','Tebal dinding pasangan / lining','m',.3,{min:.05}),field('floorThickness','Tebal lantai saluran','m',.2,{min:0}),
   field('length','Panjang ruas saluran','m',50,{min:.1}),field('sandThickness','Tebal pasir urug / lantai kerja','m',.05,{min:0}),
   countUnit('ruas')
  ],
  outputLinks:[
   outputLink('excavation','Galian tanah saluran','Galian'),
   outputLink('sandBed','Pasir urug / lantai kerja','Pasir / Lantai Kerja'),
   outputLink('plaster','Plesteran saluran','Plesteran'),
   outputLink('pointing','Siaran saluran','Siaran')
  ],
  calculate:i=>{
   const slopeLen=i.height*Math.hypot(1,i.sideSlope);
   const outerBottom=i.bottomWidth+2*i.wallThickness;
   const outerTop=outerBottom+2*i.sideSlope*i.height;
   const masonry=(2*slopeLen*i.wallThickness+outerBottom*i.floorThickness)*i.length*i.count;
   const totalDepth=i.height+i.floorThickness+i.sandThickness;
   const excavation=0.5*(outerBottom+outerTop)*totalDepth*i.length*i.count;
   const sandBed=outerBottom*i.sandThickness*i.length*i.count;
   const plaster=(2*slopeLen+2*i.wallThickness)*i.length*i.count;
   const pointing=(2*slopeLen+i.bottomWidth)*i.length*i.count;
   return [
    result('masonry','Volume pasangan / lining saluran','m³',masonry,'(2 × panjang miring × tebal dinding + lebar luar × tebal lantai) × panjang × n',`Panjang miring dinding ${rounded(slopeLen)} m/sisi.`),
    result('excavation','Volume galian tanah saluran','m³',excavation,'½ × (lebar luar dasar + lebar luar atas) × kedalaman total × panjang × n'),
    result('sandBed','Volume pasir urug / lantai kerja','m³',sandBed,'lebar luar dasar × tebal lapis bawah × panjang × n'),
    result('plaster','Luas plesteran saluran','m²',plaster,'(2 × panjang miring + 2 × lebar puncak) × panjang × n'),
    result('pointing','Luas siaran saluran','m²',pointing,'(2 × panjang miring + lebar dasar) × panjang × n')
   ];
  }
 },
 retainingWall:{
  label:'Dinding penahan tanah (DPT gravitasi)',sector:'sda',group:'Sumber Daya Air',
  description:'Pasangan batu DPT trapesium berikut galian dudukan, pasir urug, pipa suling-suling, filter kerikil, dan siaran.',
  fields:[
   field('topWidth','Lebar puncak DPT','m',.4,{min:.1}),field('bottomWidth','Lebar dasar DPT','m',1.2,{min:.1}),
   field('height','Tinggi total DPT','m',2.5,{min:.2}),field('length','Panjang ruas DPT','m',30,{min:.1}),
   field('embedDepth','Kedalaman galian dudukan','m',.8,{min:0}),field('sandThickness','Tebal pasir urug','m',.05,{min:0}),
   field('weepSpacing','Jarak suling-suling horizontal','m',2,{min:.2}),field('weepRows','Jumlah baris suling-suling','baris',2,{min:0,max:20,step:1,integer:true}),
   field('filterThickness','Tebal filter kerikil belakang','m',.2,{min:0}),
   countUnit('ruas')
  ],
  outputLinks:[
   outputLink('excavation','Galian dudukan DPT','Galian'),
   outputLink('sandBed','Pasir urug bawah DPT','Urugan Pasir'),
   outputLink('weepPipe','Pipa suling-suling PVC','Suling-Suling'),
   outputLink('gravelFilter','Filter kerikil belakang DPT','Filter Kerikil'),
   outputLink('pointing','Siaran / plesteran muka DPT','Siaran / Plesteran')
  ],
  calculate:i=>{
   const masonry=0.5*(i.topWidth+i.bottomWidth)*i.height*i.length*i.count;
   const excavation=(i.bottomWidth+0.4)*i.embedDepth*i.length*i.count;
   const sandBed=i.bottomWidth*i.sandThickness*i.length*i.count;
   const weepCount=i.weepRows>0?(Math.floor(i.length/i.weepSpacing)+1)*i.weepRows:0;
   const avgPipeLen=(i.topWidth+i.bottomWidth)/2+0.1;
   const weepPipe=weepCount*avgPipeLen*i.count;
   const gravelFilter=i.filterThickness*Math.max(0,i.height-i.embedDepth)*i.length*i.count;
   const faceSlope=Math.hypot(i.height,Math.max(0,i.bottomWidth-i.topWidth));
   const pointing=(faceSlope+i.topWidth)*i.length*i.count;
   return [
    result('masonry','Volume pasangan batu DPT','m³',masonry,'½ × (lebar puncak + lebar dasar) × tinggi × panjang × n'),
    result('excavation','Volume galian dudukan DPT','m³',excavation,'(lebar dasar + 0,4 m ruang kerja) × kedalaman × panjang × n'),
    result('sandBed','Volume pasir urug','m³',sandBed,'lebar dasar × tebal pasir × panjang × n'),
    result('weepPipe','Panjang pipa suling-suling',"m'",weepPipe,'jumlah titik × rata-rata panjang pipa × n',`${weepCount} titik/ruas.`),
    result('gravelFilter','Volume filter kerikil','m³',gravelFilter,'tebal filter × tinggi efektif belakang × panjang × n'),
    result('pointing','Luas siaran / plesteran muka','m²',pointing,'(panjang miring muka + lebar puncak) × panjang × n')
   ];
  }
 },
 gabionWall:{
  label:'Bronjong kawat (gabion)',sector:'sda',group:'Sumber Daya Air',
  description:'Pasangan batu bronjong bertingkat pengaman tebing berikut galian dudukan dan geotekstil non-woven.',
  fields:[
   field('unitLength','Panjang 1 modul bronjong','m',2,{min:.5}),field('unitWidth','Lebar 1 modul bronjong','m',1,{min:.3}),
   field('unitHeight','Tinggi 1 modul bronjong','m',.5,{min:.2}),field('tiers','Jumlah trap / susunan vertikal','lapis',3,{min:1,max:30,step:1,integer:true}),
   field('avgRowsPerTier','Rata-rata baris ke belakang','baris',1.5,{min:.5,max:20}),field('totalLength','Panjang ruas proteksi','m',40,{min:.5}),
   field('excavationDepth','Kedalaman galian dudukan','m',.5,{min:0}),field('geotextileOverlap','Tambahan overlap geotekstil','m',1,{min:0}),
   countUnit('ruas')
  ],
  outputLinks:[
   outputLink('excavation','Galian dudukan bronjong','Galian'),
   outputLink('geotextile','Geotekstil non-woven','Geotekstil')
  ],
  calculate:i=>{
   const gabion=i.totalLength*i.unitWidth*i.unitHeight*i.tiers*i.avgRowsPerTier*i.count;
   const units=Math.ceil((i.totalLength/i.unitLength)*i.tiers*i.avgRowsPerTier)*i.count;
   const excavation=i.totalLength*(i.unitWidth*i.avgRowsPerTier)*i.excavationDepth*i.count;
   const geotextile=i.totalLength*(i.tiers*i.unitHeight+i.unitWidth*i.avgRowsPerTier+i.geotextileOverlap)*i.count;
   return [
    result('gabion','Volume pasangan batu bronjong','m³',gabion,'panjang × lebar modul × tinggi modul × trap × rata-rata baris × n',`Kebutuhan sekitar ${units} unit modul bronjong.`),
    result('excavation','Volume galian dudukan','m³',excavation,'panjang × lebar dudukan × kedalaman × n'),
    result('geotextile','Luas geotekstil non-woven','m²',geotextile,'panjang × (tinggi total + lebar dasar + overlap) × n')
   ];
  }
 },
 embankmentLevee:{
  label:'Tanggul tanah / embung (trapesium)',sector:'sda',group:'Sumber Daya Air',
  description:'Timbunan tanggul padat trapesium berikut kupasan (stripping), tanah gembur, gebalan rumput, dan riprap lereng.',
  fields:[
   field('crestWidth','Lebar puncak tanggul','m',3,{min:.5}),field('height','Tinggi tanggul','m',2.5,{min:.2}),
   field('innerSlope','Kemiringan lereng dalam m₁ (H:V)','rasio',2,{min:0,max:10}),field('outerSlope','Kemiringan lereng luar m₂ (H:V)','rasio',1.5,{min:0,max:10}),
   field('length','Panjang tanggul','m',100,{min:.5}),field('strippingThickness','Tebal kupasan / stripping','m',.2,{min:0}),
   field('compactionFactor','Faktor pemadatan / susut','%',20,{min:0,max:100}),field('riprapThickness','Tebal riprap lereng dalam','m',.3,{min:0}),
   countUnit('ruas')
  ],
  outputLinks:[
   outputLink('stripping','Kupasan / stripping tanah','Stripping'),
   outputLink('looseFill','Kebutuhan tanah gembur','Tanah Gembur'),
   outputLink('sodding','Gebalan rumput lereng luar','Gebalan Rumput'),
   outputLink('riprap','Riprap batu lereng dalam','Riprap')
  ],
  calculate:i=>{
   const baseWidth=i.crestWidth+(i.innerSlope+i.outerSlope)*i.height;
   const fill=0.5*(i.crestWidth+baseWidth)*i.height*i.length*i.count;
   const stripping=baseWidth*i.strippingThickness*i.length*i.count;
   const looseFill=fill*(1+i.compactionFactor/100);
   const innerSlopeLen=i.height*Math.hypot(1,i.innerSlope),outerSlopeLen=i.height*Math.hypot(1,i.outerSlope);
   const sodding=outerSlopeLen*i.length*i.count;
   const riprap=innerSlopeLen*i.riprapThickness*i.length*i.count;
   return [
    result('fill','Volume timbunan tanggul padat','m³',fill,'½ × (lebar puncak + lebar dasar) × tinggi × panjang × n',`Lebar dasar tanggul ${rounded(baseWidth)} m.`),
    result('stripping','Volume kupasan / stripping','m³',stripping,'lebar dasar × tebal kupasan × panjang × n'),
    result('looseFill','Kebutuhan tanah gembur','m³',looseFill,'volume padat × (1 + faktor pemadatan)'),
    result('sodding','Luas gebalan rumput lereng luar','m²',sodding,'panjang miring lereng luar × panjang × n'),
    result('riprap','Volume riprap batu lereng dalam','m³',riprap,'panjang miring lereng dalam × tebal riprap × panjang × n')
   ];
  }
 },
 sheetPileWall:{
  label:'Turap / sheet pile & capping beam',sector:'sda',group:'Sumber Daya Air',
  description:'Panjang pemancangan dan luas bidang turap berikut beton, bekisting, dan tulangan capping beam.',
  fields:[
   field('wallLength','Panjang ruas perkuatan','m',40,{min:.5}),field('pileEffectiveWidth','Lebar efektif 1 lembar turap','m',.5,{min:.1}),
   field('pileDepth','Panjang / kedalaman 1 turap','m',8,{min:.5}),field('capWidth','Lebar capping beam','m',.5,{min:.1}),
   field('capDepth','Tinggi capping beam','m',.5,{min:.1}),field('capMainBars','Jumlah tulangan utama capping','batang',8,{min:2,max:100,step:1,integer:true}),
   field('capMainDiameter','Diameter tulangan utama','mm',16,{min:1,max:100}),field('capStirrupDiameter','Diameter sengkang','mm',10,{min:1,max:100}),
   field('capStirrupSpacing','Jarak sengkang','mm',150,{min:10,max:5000}),wasteField
  ],
  outputLinks:[
   outputLink('pileArea','Luas bidang turap','Luas Turap'),
   outputLink('concrete','Beton capping beam','Beton Capping'),
   outputLink('formwork','Bekisting capping beam','Bekisting'),
   outputLink('reinforcement','Tulangan capping beam','Tulangan')
  ],
  calculate:i=>{
   const pileCount=Math.ceil(i.wallLength/i.pileEffectiveWidth);
   const pileLength=pileCount*i.pileDepth;
   const pileArea=i.wallLength*i.pileDepth;
   const concrete=i.capWidth*i.capDepth*i.wallLength;
   const formwork=2*i.capDepth*i.wallLength;
   const cover=0.04,cw=Math.max(0.05,i.capWidth-2*cover),cd=Math.max(0.05,i.capDepth-2*cover);
   const mainSteel=i.wallLength*i.capMainBars*weightPerMetre(i.capMainDiameter)*(1+i.waste/100);
   const stirrupCount=Math.ceil(i.wallLength/(i.capStirrupSpacing/1000))+1;
   const stirrupSteel=stirrupCount*(2*(cw+cd)+20*(i.capStirrupDiameter/1000))*weightPerMetre(i.capStirrupDiameter)*(1+i.waste/100);
   return [
    result('pileLength','Panjang pemancangan turap',"m'",pileLength,'jumlah lembar turap × panjang 1 turap',`Kebutuhan ${pileCount} lembar turap.`),
    result('pileArea','Luas bidang turap','m²',pileArea,'panjang ruas × kedalaman turap'),
    result('concrete','Volume beton capping beam','m³',concrete,'lebar × tinggi × panjang ruas'),
    result('formwork','Luas bekisting capping beam','m²',formwork,'2 × tinggi capping × panjang ruas'),
    result('reinforcement','Berat tulangan capping beam','kg',mainSteel+stirrupSteel,'tulangan utama + sengkang capping beam × (1 + waste)')
   ];
  }
 },
 hydraulicStructure:{
  label:'Bangunan air (apron, sayap & koperan)',sector:'sda',group:'Sumber Daya Air',
  description:'Beton lantai apron/kolam olak, dinding sayap, dan koperan (cut-off) berikut galian, lantai kerja, bekisting, tulangan, dan waterstop.',
  fields:[
   field('apronLength','Panjang lantai apron / kolam olak','m',6,{min:.5}),field('apronWidth','Lebar dalam lantai apron','m',3,{min:.5}),
   field('apronThickness','Tebal lantai apron','m',.35,{min:.1}),field('wingHeight','Tinggi dinding sayap','m',2.2,{min:.2}),
   field('wingThickness','Tebal dinding sayap','m',.35,{min:.1}),field('cutoffDepth','Kedalaman koperan hulu–hilir','m',1.2,{min:0}),
   field('cutoffThickness','Tebal koperan (cut-off)','m',.35,{min:.1}),field('leanThickness','Tebal lantai kerja','m',.05,{min:0}),
   field('rebarRatio','Rasio tulangan praktis','kg/m³',110,{min:0,max:400}),
   countField
  ],
  outputLinks:[
   outputLink('excavation','Galian tanah bangunan air','Galian'),
   outputLink('leanConcrete','Lantai kerja beton','Lantai Kerja'),
   outputLink('formwork','Bekisting bangunan air','Bekisting'),
   outputLink('reinforcement','Pembesian / tulangan','Tulangan'),
   outputLink('waterstop','Waterstop sambungan','Waterstop')
  ],
  calculate:i=>{
   const totalWidth=i.apronWidth+2*i.wingThickness;
   const apronVol=i.apronLength*totalWidth*i.apronThickness;
   const wingVol=2*i.apronLength*i.wingHeight*i.wingThickness;
   const cutoffVol=2*totalWidth*i.cutoffDepth*i.cutoffThickness;
   const concrete=(apronVol+wingVol+cutoffVol)*i.count;
   const excavation=(i.apronLength*(totalWidth+0.6)*(i.apronThickness+i.leanThickness+0.5)+cutoffVol)*i.count;
   const leanConcrete=i.apronLength*totalWidth*i.leanThickness*i.count;
   const formwork=(4*i.apronLength*i.wingHeight+2*i.apronLength*i.apronThickness)*i.count;
   const reinforcement=concrete*i.rebarRatio;
   const waterstop=(2*totalWidth+4*i.wingHeight)*i.count;
   return [
    result('concrete','Volume beton bangunan air','m³',concrete,'(lantai apron + 2 dinding sayap + 2 koperan) × n'),
    result('excavation','Volume galian tanah','m³',excavation,'(galian lantai + koperan) × n'),
    result('leanConcrete','Volume lantai kerja','m³',leanConcrete,'panjang apron × lebar total × tebal lantai kerja × n'),
    result('formwork','Luas bekisting bangunan air','m²',formwork,'(4 muka dinding sayap + 2 tepi lantai apron) × n'),
    result('reinforcement','Berat tulangan (estimasi rasio)','kg',reinforcement,'volume beton × rasio tulangan (kg/m³)'),
    result('waterstop','Panjang waterstop sambungan',"m'",waterstop,'(2 × lebar total + 4 × tinggi sayap) × n')
   ];
  }
 },

 // ═══════════════════ BIDANG BINA MARGA ═══════════════════
 boxCulvert:{
  label:'Box culvert / gorong-gorong beton',sector:'binaMarga',group:'Jalan & Jembatan',
  description:'Beton box culvert 1–4 sel berikut galian, pasir urug, lantai kerja, bekisting, tulangan, dan waterstop.',
  fields:[
   field('innerWidth','Lebar dalam per sel','m',2,{min:.3}),field('innerHeight','Tinggi dalam sel','m',2,{min:.3}),
   field('cells','Jumlah sel','sel',1,{min:1,max:4,step:1,integer:true}),field('wallThickness','Tebal dinding & pelat','m',.25,{min:.1}),
   field('length','Panjang box culvert','m',12,{min:.5}),field('excavationDepth','Kedalaman galian','m',2.8,{min:0}),
   field('sandThickness','Tebal pasir urug','m',.1,{min:0}),field('leanThickness','Tebal lantai kerja','m',.05,{min:0}),
   field('mainDiameter','Diameter tulangan utama','mm',16,{min:1,max:100}),field('mainSpacing','Jarak tulangan utama','mm',150,{min:10,max:5000}),
   field('distDiameter','Diameter tulangan bagi','mm',12,{min:1,max:100}),field('distSpacing','Jarak tulangan bagi','mm',200,{min:10,max:5000}),
   field('waterstopJoints','Jumlah sambungan waterstop','sambungan',1,{min:0,max:200,step:1,integer:true}),wasteField
  ],
  outputLinks:[
   outputLink('excavation','Galian tanah','Galian'),
   outputLink('sandBed','Pasir urug','Urugan Pasir'),
   outputLink('leanConcrete','Lantai kerja beton','Lantai Kerja'),
   outputLink('formwork','Bekisting box culvert','Bekisting'),
   outputLink('reinforcementPrimary','Tulangan utama','Tulangan Utama'),
   outputLink('reinforcementSecondary','Tulangan bagi','Tulangan Bagi'),
   outputLink('waterstop','Waterstop PVC','Waterstop')
  ],
  calculate:i=>{
   const outerWidth=i.cells*i.innerWidth+(i.cells+1)*i.wallThickness;
   const outerHeight=i.innerHeight+2*i.wallThickness;
   const concrete=(outerWidth*outerHeight-i.cells*i.innerWidth*i.innerHeight)*i.length;
   const excavation=(outerWidth+0.6)*i.excavationDepth*i.length;
   const sandBed=outerWidth*i.sandThickness*i.length;
   const leanConcrete=outerWidth*i.leanThickness*i.length;
   const formwork=(2*outerHeight+i.cells*(2*i.innerHeight+i.innerWidth))*i.length;
   const loopPerimeter=2*outerWidth+(i.cells+1)*outerHeight;
   const mainCount=Math.ceil(i.length/(i.mainSpacing/1000))+1;
   const mainSteel=mainCount*loopPerimeter*2*weightPerMetre(i.mainDiameter)*(1+i.waste/100);
   const distCount=(Math.ceil(loopPerimeter/(i.distSpacing/1000))+1)*2;
   const distSteel=distCount*i.length*weightPerMetre(i.distDiameter)*(1+i.waste/100);
   const waterstop=i.waterstopJoints*(2*outerWidth+2*outerHeight);
   return [
    result('concrete','Volume beton box culvert','m³',concrete,'(luas penampang luar − luas rongga sel) × panjang',`Dimensi luar ${rounded(outerWidth)} × ${rounded(outerHeight)} m.`),
    result('excavation','Volume galian tanah','m³',excavation,'(lebar luar + 0,6 m ruang kerja) × kedalaman × panjang'),
    result('sandBed','Volume pasir urug','m³',sandBed,'lebar luar × tebal pasir × panjang'),
    result('leanConcrete','Volume lantai kerja','m³',leanConcrete,'lebar luar × tebal lantai kerja × panjang'),
    result('formwork','Luas bekisting','m²',formwork,'(2 × tinggi luar + dinding & langit-langit sel) × panjang'),
    result('reinforcementPrimary','Berat tulangan utama','kg',mainSteel,'jumlah cincin × keliling elemen × 2 lapis × d²/162 × (1 + waste)'),
    result('reinforcementSecondary','Berat tulangan bagi','kg',distSteel,'jumlah batang memanjang (2 lapis) × panjang × d²/162 × (1 + waste)'),
    result('waterstop','Panjang waterstop PVC',"m'",waterstop,'jumlah sambungan × keliling penampang luar')
   ];
  }
 },
 rigidPavement:{
  label:'Perkerasan kaku (beton)',sector:'binaMarga',group:'Jalan & Jembatan',
  description:'Pelat jalan beton rigid pavement berikut lantai kerja (LC), bekisting tepi, serta estimasi dowel/wiremesh.',
  fields:[
   field('length','Panjang ruas jalan','m',100,{min:.5}),field('width','Lebar perkerasan','m',6,{min:1}),
   field('slabThickness','Tebal pelat beton','m',.25,{min:.1}),field('leanThickness','Tebal lantai kerja (LC)','m',.1,{min:0}),
   field('subbaseThickness','Tebal lapis pondasi agregat (LPA)','m',.15,{min:0}),
   field('rebarRatio','Rasio tulangan / dowel','kg/m³',45,{min:0,max:300}),
   countUnit('ruas')
  ],
  formworkFaces:formworkFaces.pavement,defaultFormworkFaces:defaultFaces.pavement,
  outputLinks:[
   outputLink('leanConcrete','Lantai kerja (lean concrete)','Lantai Kerja'),
   outputLink('subbase','Lapis pondasi agregat (LPA)','LPA'),
   outputLink('formwork','Bekisting tepi jalan beton','Bekisting'),
   outputLink('reinforcement','Wiremesh / dowel & tie bar','Pembesian')
  ],
  calculate:(i,faces)=>{
   const concrete=i.length*i.width*i.slabThickness*i.count;
   const leanConcrete=i.length*i.width*i.leanThickness*i.count;
   const subbase=i.length*i.width*i.subbaseThickness*i.count;
   const formwork=((selectedFace(faces,'left')+selectedFace(faces,'right'))*i.length+(selectedFace(faces,'front')+selectedFace(faces,'back'))*i.width)*i.slabThickness*i.count;
   const reinforcement=concrete*i.rebarRatio;
   return [
    result('concrete','Volume beton perkerasan kaku','m³',concrete,'panjang × lebar × tebal pelat × n'),
    result('leanConcrete','Volume lantai kerja (LC)','m³',leanConcrete,'panjang × lebar × tebal LC × n'),
    result('subbase','Volume lapis pondasi agregat','m³',subbase,'panjang × lebar × tebal LPA × n'),
    result('formwork','Luas bekisting tepi','m²',formwork,'panjang tepi aktif × tebal pelat × n',`${faces.length} sisi tepi bekisting dipilih.`),
    result('reinforcement','Berat tulangan / dowel (estimasi)','kg',reinforcement,'volume beton × rasio tulangan (kg/m³)')
   ];
  }
 },
 flexiblePavement:{
  label:'Perkerasan lentur (aspal)',sector:'binaMarga',group:'Jalan & Jembatan',
  description:'Lapis aus (AC-WC), lapis pengikat (AC-BC), LPA, dan LPB perkerasan jalan aspal.',
  fields:[
   field('length','Panjang ruas jalan','m',100,{min:.5}),field('width','Lebar perkerasan','m',6,{min:1}),
   field('acwcThickness','Tebal AC-WC (lapis aus)','m',.04,{min:0}),field('acbcThickness','Tebal AC-BC (lapis pengikat)','m',.06,{min:0}),
   field('lpaThickness','Tebal LPA (agregat kelas A)','m',.2,{min:0}),field('lpbThickness','Tebal LPB (agregat kelas B)','m',.2,{min:0}),
   field('asphaltDensity','Berat jenis campuran aspal','ton/m³',2.3,{min:1.5,max:3}),
   countUnit('ruas')
  ],
  outputLinks:[
   outputLink('acwcTon','Campuran aspal AC-WC','AC-WC'),
   outputLink('acbcTon','Campuran aspal AC-BC','AC-BC'),
   outputLink('lpa','Lapis pondasi agregat A (LPA)','LPA'),
   outputLink('lpb','Lapis pondasi agregat B (LPB)','LPB'),
   outputLink('surfaceArea','Luas prime / tack coat','Coat')
  ],
  calculate:i=>{
   const surfaceArea=i.length*i.width*i.count;
   const acwcTon=surfaceArea*i.acwcThickness*i.asphaltDensity;
   const acbcTon=surfaceArea*i.acbcThickness*i.asphaltDensity;
   const lpa=surfaceArea*i.lpaThickness;
   const lpb=surfaceArea*i.lpbThickness;
   return [
    result('acwcTon','Berat campuran AC-WC','ton',acwcTon,'luas × tebal AC-WC × berat jenis'),
    result('acbcTon','Berat campuran AC-BC','ton',acbcTon,'luas × tebal AC-BC × berat jenis'),
    result('lpa','Volume LPA (kelas A)','m³',lpa,'luas × tebal LPA'),
    result('lpb','Volume LPB (kelas B)','m³',lpb,'luas × tebal LPB'),
    result('surfaceArea','Luas bidang (prime / tack coat)','m²',surfaceArea,'panjang × lebar × n')
   ];
  }
 }
};

export function newStructuralQuantity(template='column'){
 const key=resolveTemplateKey(template);
 const selected=structuralTemplates[key];if(!selected)throw Error('Template struktur tidak valid.');
 const links=Object.fromEntries(linkKeysForTemplate(selected).map(k=>[k,'']));
 return {template:key,label:'',inputs:Object.fromEntries(selected.fields.map(f=>[f.key,f.defaultValue])),formworkFaces:[...(selected.defaultFormworkFaces||[])],links};
}
export function validateStructuralQuantity(value){
 if(!value||typeof value!=='object'||typeof value.label!=='string'||value.label.length>1000)throw Error('Perhitungan struktur tidak valid.');
 const key=resolveTemplateKey(value.template);
 if(!Object.hasOwn(structuralTemplates,key))throw Error('Perhitungan struktur tidak valid.');
 const template=structuralTemplates[key],inputs={};
 for(const f of template.fields){
  const rawInput=value.inputs?.[f.key];
  const number=rawInput==null?f.defaultValue:Number(rawInput);
  if(!Number.isFinite(number)||number<f.min||number>f.max||(f.integer&&!Number.isInteger(number)))throw Error(`${f.label} harus berada pada rentang ${f.min}–${f.max}${f.integer?' dan berupa bilangan bulat':''}.`);
  inputs[f.key]=number;
 }
 const validFaces=new Set((template.formworkFaces||[]).map(row=>row.key)),sourceFaces=Array.isArray(value.formworkFaces)?value.formworkFaces:template.defaultFormworkFaces||[],faces=[...new Set(sourceFaces.filter(k=>validFaces.has(k)))];
 const links={};for(const k of linkKeysForTemplate(template))links[k]=typeof value.links?.[k]==='string'?value.links[k].slice(0,200):'';
 return {template:key,label:value.label.trim(),inputs,formworkFaces:faces,links};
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
 const calculated=calculateStructuralQuantity(value),normalized=normalizeUnit(unit);
 if(!['m3','m2','kg','ton','m'].includes(normalized))throw Error(`Satuan RAB ${unit||'belum diisi'} belum didukung oleh perhitungan struktur.`);
 const compatible=row=>{
  const src=normalizeUnit(row.unit);
  return src===normalized||(src==='kg'&&normalized==='ton')||(src==='ton'&&normalized==='kg');
 };
 const primary=calculated.outputs[0];
 if(primary&&compatible(primary)&&!(normalized==='kg'||normalized==='ton')){
  const total=rounded(primary.value);
  return {total,unit,output:{...primary,value:total,unit:unit||primary.unit},calculated};
 }
 const matching=calculated.outputs.filter(compatible);
 if(!matching.length)throw Error(`Template ${calculated.templateLabel} tidak menghasilkan satuan RAB ${unit}.`);
 if(normalized==='kg'||normalized==='ton'){
  const sumKg=matching.reduce((sum,row)=>sum+(normalizeUnit(row.unit)==='ton'?row.value*1000:row.value),0);
  const factor=normalized==='ton'?1/1000:1,total=rounded(sumKg*factor);
  const output=matching.length===1?matching[0]:result('reinforcement','Berat tulangan total','kg',sumKg,'jumlah seluruh kelompok tulangan');
  return {total,unit,output:{...output,value:total,unit:unit||output.unit},calculated};
 }
 const selected=matching[0],total=rounded(selected.value);
 return {total,unit,output:{...selected,value:total,unit:unit||selected.unit},calculated};
}
export function structuralTargetsForUnit(values,unit){
 const clean=validateStructuralQuantities(values);if(!clean.length)throw Error('Tambahkan setidaknya satu segmen perhitungan struktur.');
 const segments=clean.map(value=>structuralTargetForUnit(value,unit)),labels=[...new Set(segments.map(row=>row.output.label))],total=rounded(segments.reduce((sum,row)=>sum+row.total,0));
 return {total,unit,output:{key:'structural-total',label:labels.length===1?`Total ${labels[0].toLowerCase()}`:`Total ${labels.join(' + ')}`,value:total,unit},segments};
}
