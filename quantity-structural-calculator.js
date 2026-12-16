import {wbsStructure} from './rab-core.1d5462089aed.js';
import {structuralTemplates,newStructuralQuantity,validateStructuralQuantity,calculateStructuralQuantity,structuralTargetForUnit} from './quantity-structural.1d5462089aed.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:6}).format(value);
const closeButton='<button type="button" class="icon-button" data-close-dialog aria-label="Tutup perhitungan struktur"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button>';
const warningIcon='<svg class="resource-alternative-warning" viewBox="0 0 24 24" aria-hidden="true"><path class="warning-triangle" d="M9.4 4.5a3 3 0 0 1 5.2 0l7.5 13a3 3 0 0 1-2.6 4.5h-15a3 3 0 0 1-2.6-4.5Z"/><path class="warning-mark" d="M12 9v5m0 3v.1"/></svg>';
const ahsReady=item=>Boolean(item?.unit&&item?.components?.length);
const optionLabel=item=>`${item.title||'Uraian belum diisi'} · ${item.unit||'satuan belum diisi'}`;

function installationSketch(template,faces){
 const active=key=>faces.includes(key)?' active':'';
 const grid=['slab','padFooting','wall'].includes(template);
 const faceSvg=template==='column'
  ?`<g class="formwork-plane concrete"><path d="M54 37h58v58H54z"/></g><g class="formwork-plane${active('front')}"><path d="M54 22h58v11H54z"/></g><g class="formwork-plane${active('back')}"><path d="M54 99h58v11H54z"/></g><g class="formwork-plane${active('left')}"><path d="M39 37h11v58H39z"/></g><g class="formwork-plane${active('right')}"><path d="M116 37h11v58h-11z"/></g>`
  :template==='wall'
  ?`<g class="formwork-plane concrete"><path d="M55 29h55v75H55z"/></g><g class="formwork-plane${active('front')}"><path d="M24 29h22v75H24z"/></g><g class="formwork-plane${active('back')}"><path d="M119 29h22v75h-22z"/></g><g class="formwork-plane${active('top')}"><path d="M55 14h55v10H55z"/></g><g class="formwork-plane${active('bottom')}"><path d="M55 109h55v10H55z"/></g><g class="formwork-plane${active('left')}"><path d="M50 29h7v75h-7z"/></g><g class="formwork-plane${active('right')}"><path d="M108 29h7v75h-7z"/></g>`
  :['slab','padFooting'].includes(template)
  ?`<g class="formwork-plane concrete${active('bottom')}"><path d="M48 35h69v61H48z"/></g><g class="formwork-plane${active('front')}"><path d="M48 20h69v11H48z"/></g><g class="formwork-plane${active('back')}"><path d="M48 100h69v11H48z"/></g><g class="formwork-plane${active('left')}"><path d="M33 35h11v61H33z"/></g><g class="formwork-plane${active('right')}"><path d="M121 35h11v61h-11z"/></g>`
  :`<g class="formwork-plane${active('left')}"><path d="m30 43 18-12v65l-18 12z"/></g><g class="formwork-plane concrete"><path d="m49 31 67 14v65L49 96z"/></g><g class="formwork-plane${active('right')}"><path d="m117 45 18-11v65l-18 11z"/></g><g class="formwork-plane${active('bottom')}"><path d="m49 97 67 14 19-12-67-14z"/></g><g class="formwork-plane${active('top')}"><path d="m49 31 67 14 19-11-67-14z"/></g>`;
 const bars=grid
  ?`<g class="rebar primary">${[42,55,68,81,94,107].map(x=>`<path d="M${x} 28v72"/>`).join('')}</g><g class="rebar secondary">${[38,51,64,77,90].map(y=>`<path d="M34 ${y}h82"/>`).join('')}</g>`
  :`<g class="rebar primary"><path d="M45 35v62M105 35v62M58 35v62M92 35v62"/></g><g class="rebar secondary"><rect x="40" y="31" width="70" height="70" rx="5"/><rect x="47" y="40" width="56" height="52" rx="4"/></g>`;
 return `<div class="structural-installation-preview"><figure><svg viewBox="0 0 165 132" role="img" aria-label="Sketsa bidang bekisting yang dipilih">${faceSvg}</svg><figcaption>Sketsa pemasangan bekisting</figcaption></figure><figure><svg viewBox="0 0 150 126" role="img" aria-label="Sketsa susunan tulangan">${bars}</svg><figcaption>${grid?'Tulangan utama dua arah':'Tulangan utama dan sengkang'}</figcaption></figure></div>`;
}

export function openStructuralCalculator(dialog,project,selectedId,onSave,options={}){
 const structure=wbsStructure(project.items),work=project.items.filter((item,index)=>!item.heading&&!structure[index].rollup),selected=work.find(item=>item.id===selectedId)||work[0];
 if(!selected)throw Error('Tambahkan pekerjaan pada RAB sebelum menghitung struktur.');
 const editing=Number.isInteger(options.index),existing=options.calculation?validateStructuralQuantity(options.calculation):null;
 let model=existing||(options.template?newStructuralQuantity(options.template):newStructuralQuantity('column'));
 dialog.querySelector('#analysis-content').innerHTML=`<div class="analysis-head structural-calculator-head"><div><span class="eyebrow">QUANTITY · BANGUN STRUKTURAL</span><h2 id="analysis-title">${editing?'Ubah':'Tambah'} Segmen Struktur</h2><p>Hitung hasil beton, bekisting, dan kelompok tulangan dari satu set dimensi.</p></div>${closeButton}</div><form id="structural-calculator-form"><div class="structural-calculator-top"><label class="calculator-label">Pekerjaan utama (A)<select id="structural-work" ${editing?'disabled':''}>${work.map(item=>`<option value="${esc(item.id)}" ${item.id===selected.id?'selected':''}>${esc(optionLabel(item))}</option>`).join('')}</select></label><div id="structural-ahs-warning"></div><label class="calculator-label">Template struktur<select id="structural-template">${Object.entries(structuralTemplates).map(([key,template])=>`<option value="${key}" ${key===model.template?'selected':''}>${esc(template.label)}</option>`).join('')}</select></label><label class="calculator-label">Uraian / lokasi<input id="structural-label" maxlength="1000" value="${esc(model.label)}" placeholder="Contoh: Kolom K1 lantai 1"></label></div><div class="structural-calculator-layout"><section><div class="structural-section-heading"><span class="eyebrow">INPUT</span><h3 id="structural-input-title"></h3><p id="structural-description"></p></div><div id="structural-fields" class="structural-fields"></div><div id="structural-formwork"></div><div id="structural-sketch"></div></section><section><div class="structural-section-heading"><span class="eyebrow">HASIL TURUNAN</span><h3>Ringkasan Quantity</h3><p>Nilai diperbarui otomatis setiap kali input berubah.</p></div><div id="structural-results" class="structural-results" aria-live="polite"></div><div id="structural-target" class="structural-target" role="status"></div><div id="structural-output-links"></div><p id="structural-error" class="structural-error" role="alert"></p></section></div><details class="structural-formula-notes"><summary>Rumus dan ketentuan perhitungan</summary><div id="structural-formulas"></div><p>Berat baja memakai pendekatan teoritis <strong>d²/162 kg/m</strong>. Panjang sambungan, penyaluran, tekukan khusus, zona sengkang rapat, bukaan, dan kondisi lapangan harus ditambahkan melalui parameter atau pemeriksaan teknis.</p></details><div class="dialog-actions structural-calculator-actions"><button type="button" class="button subtle" data-action="back-quantity-mode" data-keep-navigation-label>Kembali</button><button type="button" class="button subtle" data-close-dialog>Batal</button><button type="submit" class="button">${editing?'Simpan Perubahan':'Tambah Segmen'}</button></div></form>`;
 const form=dialog.querySelector('#structural-calculator-form'),$=selector=>form.querySelector(selector);
 function selectedWork(){return work.find(item=>item.id===$('#structural-work').value)||selected;}
 function selectedLink(key){return form.querySelector(`[data-structural-link="${key}"]`)?.value??model.links?.[key]??'';}
 function selectedFaces(){const boxes=[...form.querySelectorAll('[data-formwork-face]')];return boxes.length?boxes.filter(box=>box.checked).map(box=>box.dataset.formworkFace):model.formworkFaces||[];}
 function read(){
  const template=structuralTemplates[$('#structural-template').value],inputs={};
  for(const f of template.fields){const input=form.querySelector(`[data-structural-field="${f.key}"]`);if(!input||input.value==='')throw Error(`Isi ${f.label.toLowerCase()}.`);inputs[f.key]=Number(input.value);}
  const links={formwork:selectedLink('formwork'),reinforcementPrimary:selectedLink('reinforcementPrimary'),reinforcementSecondary:selectedLink('reinforcementSecondary')};
  return validateStructuralQuantity({template:$('#structural-template').value,label:$('#structural-label').value,inputs,formworkFaces:selectedFaces(),links});
 }
 function renderAhsWarning(){
  const item=selectedWork(),box=$('#structural-ahs-warning');
  box.innerHTML=ahsReady(item)?'':`<div class="quantity-ahs-warning" role="alert">${warningIcon}<span>Pilih AHS yang memiliki satuan dan rincian komponen agar hasil dapat memperbarui volume RAB.</span><button type="button" class="button subtle" data-structural-pick-ahs="${esc(item.id)}">Pilih AHS</button></div>`;
 }
 function renderLinks(calculated){
  const template=structuralTemplates[calculated.template],definitions=template.outputLinks||[],box=$('#structural-output-links');
  if(!definitions.length){box.innerHTML='';return;}
  box.innerHTML=`<section class="structural-output-links"><div class="structural-section-heading"><span class="eyebrow">PEMETAAN KE RAB</span><h3>Pekerjaan hasil turunan</h3><p>A memperbarui pekerjaan utama. B, C1, dan C2 dapat diarahkan ke pekerjaan RAB lain.</p></div><div class="structural-output-link primary"><span class="structural-output-code">A</span><div><strong>${esc(calculated.outputs[0]?.label||'Hasil utama')}</strong><small>${esc(optionLabel(selectedWork()))}</small></div></div>${definitions.map((definition,index)=>{const value=model.links?.[definition.key]||'',linked=work.find(item=>item.id===value),code=index===0?'B':`C${index}`;return `<div class="structural-output-link"><span class="structural-output-code">${code}</span><label><strong>${esc(definition.group)}</strong><small>${esc(definition.label)}</small><select data-structural-link="${definition.key}"><option value="">Tidak dihubungkan</option>${work.filter(item=>item.id!==selectedWork().id).map(item=>`<option value="${esc(item.id)}" ${item.id===value?'selected':''}>${esc(optionLabel(item))}</option>`).join('')}</select></label>${linked&&!ahsReady(linked)?`<div class="quantity-ahs-warning compact" role="alert">${warningIcon}<span>AHS/satuan belum lengkap.</span><button type="button" class="button subtle" data-structural-pick-ahs="${esc(linked.id)}">Pilih AHS</button></div>`:''}</div>`;}).join('')}</section>`;
 }
 function renderResults(){
  try{
   model=read();const calculated=calculateStructuralQuantity(model);
   $('#structural-results').innerHTML=calculated.outputs.map(row=>`<article><span>${esc(row.label)}</span><strong>${fmt(row.value)} <small>${esc(row.unit)}</small></strong></article>`).join('');
   $('#structural-formulas').innerHTML=calculated.outputs.map(row=>`<div><strong>${esc(row.label)}</strong><span>${esc(row.formula)}</span>${row.note?`<small>${esc(row.note)}</small>`:''}</div>`).join('');
   try{const target=structuralTargetForUnit(model,selectedWork().unit);$('#structural-target').className='structural-target compatible';$('#structural-target').innerHTML=`<strong>Hasil sesuai satuan RAB</strong><span>${esc(target.output.label)} → ${fmt(target.total)} ${esc(target.unit)}</span><small>Setelah disimpan, tekan Perbarui Volume untuk menghubungkan hasil ke RAB.</small>`;}catch(error){$('#structural-target').className='structural-target warning';$('#structural-target').innerHTML=`${warningIcon}<div><strong>Hasil tetap dapat disimpan</strong><span>${esc(error.message)}</span></div>`;}
   renderLinks(calculated);$('#structural-sketch').innerHTML=structuralTemplates[model.template].formworkFaces?.length?installationSketch(model.template,model.formworkFaces):'';$('#structural-error').textContent='';
  }catch(error){$('#structural-results').innerHTML='<div class="structural-result-empty">Lengkapi input untuk melihat hasil.</div>';$('#structural-formulas').innerHTML='';$('#structural-target').innerHTML='';$('#structural-output-links').innerHTML='';$('#structural-error').textContent=error.message;}
 }
 function renderFields(){
  const template=structuralTemplates[$('#structural-template').value],source=model.template===$('#structural-template').value?model:newStructuralQuantity($('#structural-template').value);model=source;
  $('#structural-input-title').textContent=template.label;$('#structural-description').textContent=template.description;$('#structural-label').value=source.label;
  $('#structural-fields').innerHTML=template.fields.map(f=>`<label><span>${esc(f.label)}</span><span class="structural-input"><input type="number" min="${f.min}" max="${f.max}" step="${f.step}" value="${source.inputs[f.key]}" required data-structural-field="${f.key}" aria-label="${esc(f.label)}"><small>${esc(f.unit)}</small></span></label>`).join('');
  $('#structural-formwork').innerHTML=template.formworkFaces?.length?`<fieldset class="structural-formwork-options"><legend>Bidang bekisting yang digunakan</legend><p>Centang sesuai kebutuhan pemasangan di lapangan. Luas bekisting dihitung dari bidang terpilih.</p><div class="structural-face-options">${template.formworkFaces.map(face=>`<label><input type="checkbox" data-formwork-face="${face.key}" ${source.formworkFaces.includes(face.key)?'checked':''}><span>${esc(face.label)}</span></label>`).join('')}</div></fieldset>`:'';
  renderAhsWarning();renderResults();
 }
 $('#structural-template').addEventListener('change',()=>{model=newStructuralQuantity($('#structural-template').value);renderFields();});
 $('#structural-work').addEventListener('change',()=>{renderAhsWarning();renderResults();});
 form.addEventListener('input',event=>{if(event.target.matches('[data-structural-field],#structural-label,[data-formwork-face]'))renderResults();});
 form.addEventListener('change',event=>{if(event.target.matches('[data-structural-link]')){try{model=read();}catch{}renderResults();}});
 form.addEventListener('click',event=>{const button=event.target.closest('[data-structural-pick-ahs]');if(!button)return;event.preventDefault();let calculation=model;try{calculation=read();}catch{}options.onChooseAhs?.({id:button.dataset.structuralPickAhs,calculation,index:editing?options.index:null});});
 form.addEventListener('submit',event=>{event.preventDefault();try{const calculation=read();calculateStructuralQuantity(calculation);onSave({id:$('#structural-work').value,calculation,index:editing?options.index:null});}catch(error){$('#structural-error').textContent=error.message;}});
 renderFields();if(!dialog.open)dialog.showModal();requestAnimationFrame(()=>form.querySelector('[data-structural-field]')?.focus({preventScroll:true}));
}
