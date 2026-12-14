"""Promote AHSP variants whose complete coefficients are printed in a source matrix.

This is intentionally narrow: only rows with an unambiguous variant code are
promoted.  Source rows A.1.02.4a.2.g/h remain references because the PDF matrix
prints inconsistent row letters (j/k) for those two positions.
"""
import collections,json
from datetime import date
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1];DATA=ROOT/'public/data';REPORTS=ROOT/'public/reports'
catalog=json.loads((DATA/'ahs-catalog.json').read_text());source=json.loads((DATA/'ahs-source.json').read_text());pages=json.loads((DATA/'iv.json').read_text())

SERIES={
 'A.1.02.4a.1':{
  'page':307,'material':('1,250',1.25),
  'rows':{'b':('0,9754','0,4877','0,0975'),'c':('1,0566','0,5283','0,1056'),'e':('1,2310','0,6155','0,1231'),'f':('1,3246','0,6623','0,1324'),'g':('1,4228','0,7114','0,1422'),'h':('1,5257','0,7628','0,1525'),'i':('1,6336','0,8168','0,1633'),'j':('1,7464','0,8732','0,1746')}
 },
 'A.1.02.4a.2':{
  'page':308,'material':('1,200',1.2),
  'rows':{'b':('0,5754','0,2877','0,0575'),'c':('0,6566','0,3283','0,0656'),'e':('0,8310','0,4155','0,0831'),'f':('0,9246','0,4623','0,0924'),'i':('1,2336','0,6168','0,1233'),'j':('1,3464','0,6732','0,1346')}
 }
}
def number(token):return float(token.replace('.','').replace(',','.'))
promoted=[]
for item in catalog:
 for prefix,definition in SERIES.items():
  if not item['code'].startswith(prefix+'.'):continue
  suffix=item['code'].removeprefix(prefix+'.');coefficients=definition['rows'].get(suffix)
  if not coefficients or item.get('components'):continue
  page=definition['page'];material_token,material_value=definition['material']
  item.update(page=page,components=[
   {'group':'Tenaga kerja','name':'Pekerja','code':'L.01','unit':'OH','coefficient':number(coefficients[0]),'sourceCoefficient':coefficients[0],'sourcePage':page},
   {'group':'Tenaga kerja','name':'Tukang batu','code':'L.02','unit':'OH','coefficient':number(coefficients[1]),'sourceCoefficient':coefficients[1],'sourcePage':page},
   {'group':'Tenaga kerja','name':'Mandor','code':'L.04','unit':'OH','coefficient':number(coefficients[2]),'sourceCoefficient':coefficients[2],'sourcePage':page},
   {'group':'Bahan','name':'Batu alam/Batu Kali 12-25cm','code':'M.04.a.3','unit':'m3','coefficient':material_value,'sourceCoefficient':material_token,'sourcePage':page}
  ],extractionStatus='verified',issues=[],sourcePages=[page],note='Komponen dan koefisien diverifikasi terhadap matriks parameter serta tabel contoh pada PDF sumber.',verification={'method':'curated-parameter-matrix-check-v1','verifiedOn':date.today().isoformat(),'componentCount':4,'matrixPage':page})
  source[item['id']]=pages[page-1]
  promoted.append(item['code'])

(DATA/'ahs-catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':')))
(DATA/'ahs-source.json').write_text(json.dumps(source,ensure_ascii=False,separators=(',',':')))
coverage=json.loads((DATA/'ahs-coverage.json').read_text());coverage['statuses']=dict(collections.Counter(x['extractionStatus'] for x in catalog));coverage['totalEntries']=len(catalog)
for document in coverage['documents']:document['statuses']=dict(collections.Counter(x['extractionStatus'] for x in catalog if x['docId']==document['docId']))
corrections=json.loads((DATA/'ahs-corrections.json').read_text()).get('entries',{})
def effective_components(item):return corrections.get(item['id'],{}).get('components',item.get('components',[]))
coverage['pickerReadiness']={'selectable':sum(bool(effective_components(x)) for x in catalog),'referenceOnly':sum(not effective_components(x) for x in catalog)}
(DATA/'ahs-coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2))
empty=[{'id':x['id'],'docId':x['docId'],'page':x['page'],'code':x['code'],'title':x['title'],'status':x['extractionStatus'],'issues':x.get('issues',[])} for x in catalog if not effective_components(x)]
matrix_codes=[x['code'] for x in catalog if x.get('verification',{}).get('method')=='curated-parameter-matrix-check-v1']
audit={'summary':{'catalogEntries':len(catalog),'selectable':len(catalog)-len(empty),'referenceOnly':len(empty),'byDocument':dict(collections.Counter(x['docId'] for x in empty)),'byStatus':dict(collections.Counter(x['status'] for x in empty)),'promotedFromParameterMatrix':len(matrix_codes),'heldSourceCodeConflicts':['A.1.02.4a.2.g','A.1.02.4a.2.h']},'entries':empty}
(REPORTS/'audit-rujukan-ahs-tanpa-komponen.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2))
verification_path=REPORTS/'verifikasi-sumber-ahsp.json';verification=json.loads(verification_path.read_text());matrix_ids={x['id'] for x in catalog if x.get('verification',{}).get('method')=='curated-parameter-matrix-check-v1'}
for row in verification['entries']:
 if row['id'] in matrix_ids:row.update(to='verified',method='curated-parameter-matrix-check-v1',componentCount=4,failures=[])
verification['summary']['statusCounts']=dict(collections.Counter(x['extractionStatus'] for x in catalog));verification['summary']['promoted']['reference']=sum(row.get('from')=='reference' and row.get('to')=='verified' for row in verification['entries']);verification['summary']['held']['reference']=verification['summary']['statusCounts'].get('reference',0);verification['summary']['verifiedComponents']=sum(len(effective_components(x)) for x in catalog if x['extractionStatus']=='verified')
verification_path.write_text(json.dumps(verification,ensure_ascii=False,indent=2))
print(json.dumps({'promoted':len(matrix_codes),'codes':matrix_codes},ensure_ascii=False,indent=2))
