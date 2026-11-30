"""Extract the statutory Jabar 2025 wage matrix, without treating Excel as law."""
import pathlib,json,re,copy
import fitz
root=pathlib.Path('/workspace/price-sources');out=pathlib.Path(__file__).resolve().parents[1]/'public/data';fid='1KXEj1gp7afNY_GGnOMWWmk6MRW7UgaQP';doc=fitz.open(root/(fid+'.pdf'))
numbers={page:[int(x.replace('.','')) for x in re.findall(r'(?m)^\s*(\d{3}\.\d{3})\s*$',doc[page-1].get_text())] for page in (24,25,26)}
assert [len(numbers[p]) for p in (24,25,26)]==[60,138,72]
blocks=[
 (numbers[24],24,'1',['Kota Bekasi','Kota Bandung','Kota Bogor','Kota Depok','Kabupaten Sumedang','Kabupaten Bandung']),
 (numbers[25][:60],25,'2',['Kota Cimahi','Kabupaten Bekasi','Kabupaten Karawang','Kabupaten Purwakarta','Kabupaten Bogor','Kota Cirebon']),
 (numbers[25][60:120],25,'3',['Kota Sukabumi','Kabupaten Indramayu','Kabupaten Cirebon','Kabupaten Cianjur','Kabupaten Sukabumi','Kabupaten Subang']),
 (numbers[25][120:]+numbers[26][:42],25,'4 (berlanjut PDF 26)',['Kabupaten Garut','Kabupaten Tasikmalaya','Kota Tasikmalaya','Kabupaten Ciamis','Kabupaten Kuningan','Kabupaten Majalengka']),
 (numbers[26][42:],26,'5',['Kota Banjar','Kabupaten Bandung Barat','Kabupaten Pangandaran'])
]
requested={'Kabupaten Bandung','Kabupaten Bandung Barat','Kabupaten Bekasi','Kabupaten Bogor','Kabupaten Cirebon','Kabupaten Indramayu','Kabupaten Karawang','Kabupaten Kuningan','Kabupaten Majalengka','Kabupaten Purwakarta','Kabupaten Subang','Kabupaten Sumedang','Kota Bekasi','Kota Bogor','Kota Cirebon'}
regions={}
for values,page,table,names in blocks:
 assert len(values)==len(names)*10
 for col,sub in enumerate(names):
  if sub in requested:regions[sub]=(values,page,table,col,len(names))
assert set(regions)==requested
roles=['Pekerja','Tukang','Kepala Tukang','Mandor','Mekanik','Operator','Pembantu Operator','Supir Truk','Kenek Truk','Penjaga Malam'];rows=[]
for sub,(values,page,table,col,column_count) in regions.items():
 for i,role in enumerate(roles):
  price=values[i*column_count+col]
  r=dict(id=f'{fid}:p{page}:table{table}:{i+1}:{col+1}',sourceId=fid,sourceTitle='Kepgub Jawa Barat No.900/Kep.239-BPKAD/2024 — SHS Tahun 2025',sourceUrl=f'https://drive.google.com/file/d/{fid}/view',locator=f'PDF {page}, Tabel 1.10 blok {table}, {sub}, {role}',page=page,name=role,matchNames=[role],specification=f'{sub}; 1 hari / 8 jam',unit='OH',sourcePrice=price,sourceYear=2025,region='Jawa Barat',subRegion=sub,group='Tenaga kerja',hoursPerDay=8,tax={'included':False,'basis':'Honorarium Non ASN langsung untuk pekerjaan fisik/konstruksi; tidak dikurangi PPN barang.'},reviewed=True,authority='regional-regulation',legalBasis='Kepgub Jawa Barat No.900/Kep.239-BPKAD/2024, Tabel1.10, PDF24–26',applicability='Honorarium Non ASN untuk pekerjaan fisik/konstruksi swakelola; acuan perencanaan, bukan otomatis tarif pasar kontraktor.',sourcePriority=0)
  rows.append(r);h=copy.deepcopy(r);h['id']+=':OJ';h['matchUnit']='OJ';h['unitConversion']={'factor':1/8,'reason':'Sumber Tabel1.10 menyatakan 1 OH / 8 jam; OH dibagi8 untuk OJ'};rows.append(h)
  if role=='Tukang':
   for base in [r,h]:
    a=copy.deepcopy(base);a['id']+=':trade-estimate';a['matchNames']=['Tukang Aluminium','Tukang Batu','Tukang Kayu','Tukang Besi','Tukang besi beton','Tukang Cat','Tukang Kaca','Tukang tembok','Tukang Pelitur','Tukang Listrik','Tukang Elektronik','Tukang Tanam'];a['mappingBasis']='Estimasi klasifikasi ke kelompok Tukang pada tarif daerah; sumber tidak merinci tarif keahlian ini.';rows.append(a)
json.dump({'schemaVersion':1,'rows':rows},open(out/'official-wage-sources.json','w'),ensure_ascii=False,indent=2)
print('Official Jabar wage source rows',len(rows))
