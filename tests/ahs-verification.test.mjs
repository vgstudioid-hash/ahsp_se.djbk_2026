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
 assert.equal(statuses.verified,4913);
 assert.equal(statuses.extracted,undefined);
 assert.equal(statuses.review,284);
 assert.equal(statuses.reference,440);
 assert.deepEqual(coverage.statuses,statuses);
 assert.deepEqual(report.summary.statusCounts,statuses);
 assert.equal(report.entries.length,catalog.length);
 assert.equal(report.summary.verifiedComponents,32151);
 assert.equal(catalog.find(a=>a.id==='iv:table:479:380').extractionStatus,'review');
 assert.equal(catalog.find(a=>a.id==='v:table:2574:898').extractionStatus,'review');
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
