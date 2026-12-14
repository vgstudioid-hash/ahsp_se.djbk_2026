import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const dataRoot=new URL('../public/data/',import.meta.url);
const reportRoot=new URL('../public/reports/',import.meta.url);
const read=async(url)=>JSON.parse(await readFile(url,'utf8'));
const [catalog,coverage,sources,corrections,report]=await Promise.all([
 read(new URL('ahs-catalog.json',dataRoot)),
 read(new URL('ahs-coverage.json',dataRoot)),
 read(new URL('ahs-source.json',dataRoot)),
 read(new URL('ahs-corrections.json',dataRoot)),
 read(new URL('verifikasi-sumber-ahsp.json',reportRoot))
]);
const words=value=>String(value??'').toLocaleLowerCase('id').match(/[a-z]+|\d+/g)||[];
const subsequence=(needle,haystack)=>{let index=0;for(const token of haystack)if(token===needle[index])index++;return index===needle.length;};

test('source verification promotes only fully evidenced AHSP and retains unresolved rows',()=>{
 const statuses=Object.fromEntries(Object.entries(Object.groupBy(catalog,a=>a.extractionStatus)).map(([key,rows])=>[key,rows.length]));
 assert.equal(statuses.verified,4927);
 assert.equal(statuses.extracted,undefined);
 assert.equal(statuses.review,284);
 assert.equal(statuses.reference,426);
 assert.deepEqual(coverage.statuses,statuses);
 assert.deepEqual(report.summary.statusCounts,statuses);
 assert.equal(report.entries.length,catalog.length);
 assert.equal(report.summary.verifiedComponents,32207);
 assert.equal(catalog.find(a=>a.id==='iv:table:479:380').extractionStatus,'review');
 assert.equal(catalog.find(a=>a.id==='v:table:2574:898').extractionStatus,'review');
});

test('parameter-matrix variants are selectable only when their source code is unambiguous',()=>{
 const promoted=catalog.filter(a=>a.verification?.method==='curated-parameter-matrix-check-v1');assert.equal(promoted.length,14);assert(promoted.every(a=>a.extractionStatus==='verified'&&a.components.length===4));
 for(const code of ['A.1.02.4a.1.b','A.1.02.4a.1.c','A.1.02.4a.1.j','A.1.02.4a.2.b','A.1.02.4a.2.j'])assert(promoted.some(a=>a.code===code),code);
 for(const code of ['A.1.02.4a.2.g','A.1.02.4a.2.h']){const held=catalog.find(a=>a.code===code);assert.equal(held.extractionStatus,'reference');assert.equal(held.components.length,0);}
 assert.equal(coverage.pickerReadiness.selectable+coverage.pickerReadiness.referenceOnly,catalog.length);
});

test('every automatically verified AHSP retains a reproducible component-to-source proof',()=>{
 const automated=catalog.filter(a=>a.verification?.method==='source-layout-cross-check-v1');
 assert.equal(automated.length,4895);
 for(const item of automated){
  const source=sources[item.id];assert(source,item.id);
  assert.equal(item.verification.evidenceSha256,createHash('sha256').update(source).digest('hex'),item.id);
  assert(['extracted','review','reference'].includes(item.verification.previousStatus),item.id);
  const components=corrections.entries[item.id]?.components||item.components;
  assert.equal(item.verification.componentCount,components.length,item.id);
  assert(components.length,item.id);
  const sourceWords=words(source);
  for(const component of components){
   assert(source.includes(component.sourceCoefficient),`${item.id}: ${component.sourceCoefficient}`);
   assert(subsequence(words(component.name),sourceWords),`${item.id}: ${component.name}`);
   assert(subsequence(words(component.unit),sourceWords),`${item.id}: ${component.unit}`);
   if(component.code)assert(subsequence(words(component.code),sourceWords),`${item.id}: ${component.code}`);
  }
 }
});
