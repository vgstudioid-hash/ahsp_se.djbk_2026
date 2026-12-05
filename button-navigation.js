let initialized=false;
function directionFor(control){
 if(control.matches('#navigation a,.brand,.skip-link'))return null;
 const explicit=control.dataset.navigation;
 if(explicit==='back'||explicit==='forward')return explicit;
 if(control.id==='previous-page')return 'back';
 if(control.id==='next-page')return 'forward';
 const label=control.textContent.replace(/[←→]/g,'').trim();
 if(/^(Kembali|Sebelumnya|Mundur)\b/i.test(label))return 'back';
 if(/^(Lanjut(?:kan)?|Menuju|Berikutnya|Buka|Rekapitulasi|Jelajahi|Pelajari)\b/i.test(label))return 'forward';
 if(control.matches('a.button[href^="#"]'))return 'forward';
 if(control.matches('button,a.button,.quantity-row-link,.text-link')&&/→/.test(control.textContent)&&! /^(Cetak|Ekspor|Impor)\b/i.test(label))return 'forward';
 return null;
}
function decorateActionSymbols(){
 const downloads=new Set(['backup','csv','quantity-csv','recap-csv','smkk-csv','price-template','resource-csv']);
 const uploads=new Set(['import-project','import-rates']);
 const prints=new Set(['print','print-hsd','print-quantity','print-recap','print-smkk']);
 const additions=new Set(['new','start-project','open-project-manager','add-heading','add-description','empirical','manual','manual-row','smkk-add','calculate-volume']);
 const artwork={
  add:'<rect class="action-symbol-surface action-symbol-surface-add" x="1" y="1" width="22" height="22" rx="4"/><path class="action-symbol-glyph" d="M12 7.5v9M7.5 12h9"/>',
  download:'<rect class="action-symbol-surface action-symbol-surface-transfer" x="1" y="1" width="22" height="22" rx="4"/><path class="action-symbol-cloud" d="M6.5 18a4.2 4.2 0 0 1-.7-8.3A6 6 0 0 1 17.3 9a4.5 4.5 0 0 1-.4 9Z"/><path class="action-symbol-transfer-arrow" d="M12 9v7m-2.5-2.5L12 16l2.5-2.5"/>',
  upload:'<rect class="action-symbol-surface action-symbol-surface-transfer" x="1" y="1" width="22" height="22" rx="4"/><path class="action-symbol-cloud" d="M6.5 18a4.2 4.2 0 0 1-.7-8.3A6 6 0 0 1 17.3 9a4.5 4.5 0 0 1-.4 9Z"/><path class="action-symbol-transfer-arrow" d="M12 16V9m-2.5 2.5L12 9l2.5 2.5"/>',
  print:'<rect class="action-symbol-surface action-symbol-surface-print" x="1" y="1" width="22" height="22" rx="4"/><path class="action-symbol-glyph" d="M7 9V5h10v4M7 17H5V9h14v8h-2M7 14h10v5H7z"/>'
 };
 for(const control of document.querySelectorAll('button')){
  const action=control.dataset.action,kind=downloads.has(action)?'download':uploads.has(action)?'upload':prints.has(action)||control.hasAttribute('data-print-ahs')?'print':additions.has(action)?'add':null;
  const direction=kind==='download'||kind==='upload'||control.matches('[data-move],[data-component-move],[data-wbs-shift],[data-smkk-group-toggle],[data-action="toggle-smkk"],#previous-page,#next-page');
  const destructive=control.matches('.trash-button,[data-component-remove],[data-component-last],[data-close-dialog].icon-button,#close-reader');
  control.classList.toggle('symbol-direction',direction);
  control.classList.toggle('symbol-general',!direction&&!destructive);control.classList.toggle('symbol-destructive',destructive);
  if(!kind)continue;
  const walker=document.createTreeWalker(control,NodeFilter.SHOW_TEXT);let text;while(text=walker.nextNode()){const value=text.nodeValue.replace(/[←→↑↓]/g,'');if(value!==text.nodeValue)text.nodeValue=value;}
  let icon=control.querySelector('svg:not(.navigation-direction-icon)');
  if(!icon){icon=document.createElementNS('http://www.w3.org/2000/svg','svg');control.prepend(icon);}
  if(icon.dataset.actionSymbol!==kind){icon.classList.add('action-symbol-icon',`action-symbol-${kind}`);icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','2.4');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');icon.innerHTML=artwork[kind];icon.dataset.actionSymbol=kind;}
 }
}
function decorate(){
 for(const control of document.querySelectorAll('button,a[href]')){
  const direction=directionFor(control);
  if(!direction||control.querySelector('.navigation-direction-icon'))continue;
  // Replace only arrow artwork, preserving functional icons such as Add and Download.
  for(const icon of control.querySelectorAll('svg'))if([...icon.querySelectorAll('path')].some(p=>p.getAttribute('d')==='M4 12h15m-5-5 5 5-5 5'))icon.remove();
  const fullLabel=(control.getAttribute('aria-label')||control.textContent).replace(/[←→]/g,'').replace(/\s+/g,' ').trim();
  if(!control.hasAttribute('aria-label'))control.setAttribute('aria-label',fullLabel|| (direction==='back'?'Kembali':'Lanjut'));
  control.dataset.navigation=direction;
  if(!control.hasAttribute('data-keep-navigation-label')&&control.dataset.action!=='continue-rab'){
   const walker=document.createTreeWalker(control,NodeFilter.SHOW_TEXT);let text,first=true;
   while(text=walker.nextNode()){
    let value=text.nodeValue.replace(/[←→]/g,'').replace(/\b(?:lanjut(?:kan)?|buka|kembali)\b(?:\s+ke\b)?\s*/gi,'');
    if(first&&value.trim()){value=value.replace(/\S/,c=>c.toLocaleUpperCase('id'));first=false;}
    if(value!==text.nodeValue)text.nodeValue=value;
   }
  }
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.classList.add('navigation-direction-icon');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.dataset.direction=direction;
  icon.innerHTML='<rect class="navigation-direction-surface" x="1" y="1" width="22" height="22" rx="4"/>'+(direction==='back'?'<path class="navigation-direction-glyph" d="m10 8-4 4 4 4m5-8-4 4 4 4"/>':'<path class="navigation-direction-glyph" d="m9 8 4 4-4 4m5-8 4 4-4 4"/>');
  control.classList.add('navigation-button');if(direction==='back')control.prepend(icon);else control.append(icon);
 }
 decorateActionSymbols();
 for(const control of document.querySelectorAll('button:not(.nav-overlay),a.button,a.navigation-button,a.quantity-row-link')){control.classList.add('balloon-control');control.classList.toggle('icon-only-control',!control.textContent.trim());}
 for(const button of document.querySelectorAll('button')){
  if(button.hasAttribute('title')&&!button.dataset.autoTooltip)continue;
  const label=button.getAttribute('aria-label')||button.textContent.replace(/\s+/g,' ').trim();
  if(label){button.title=label;button.dataset.autoTooltip='true';}
 }
}
export function initButtonNavigation(){
 if(initialized)return;initialized=true;decorate();let queued=false;
 new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;decorate();});}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-label','data-navigation']});
}
