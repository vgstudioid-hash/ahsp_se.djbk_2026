import {wbsStructure} from './rab-core.0c204395ccbe.js';
import {structuralTemplates,newStructuralQuantity,validateStructuralQuantity,calculateStructuralQuantity,structuralTargetForUnit} from './quantity-structural.0c204395ccbe.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:6}).format(value);
const closeButton='<button type="button" class="icon-button" data-close-dialog aria-label="Tutup perhitungan struktur"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button>';
const warningIcon='<svg class="resource-alternative-warning" viewBox="0 0 24 24" aria-hidden="true"><path class="warning-triangle" d="M9.4 4.5a3 3 0 0 1 5.2 0l7.5 13a3 3 0 0 1-2.6 4.5h-15a3 3 0 0 1-2.6-4.5Z"/><path class="warning-mark" d="M12 9v5m0 3v.1"/></svg>';
const ahsReady=item=>Boolean(item?.unit&&item?.components?.length);
const optionLabel=item=>`${item.title||'Uraian belum diisi'} · ${item.unit||'satuan belum diisi'}`;


function distributeColumnBars(n,b,h){
 const pts=[[0,0],[1,0],[1,1],[0,1]];
 const rem=Math.max(0,Math.floor(n)-4);
 if(!rem)return{pts,nx:2,ny:2};
 const pairs=Math.floor(rem/2);
 const ratio=b/(b+h);
 let topPairs=Math.round(pairs*ratio),sidePairs=pairs-topPairs;
 if(pairs===1){if(b>=h){topPairs=1;sidePairs=0;}else{topPairs=0;sidePairs=1;}}
 for(let i=1;i<=topPairs;i++){const t=i/(topPairs+1);pts.push([t,0],[t,1]);}
 for(let j=1;j<=sidePairs;j++){const t=j/(sidePairs+1);pts.push([0,t],[1,t]);}
 if(rem%2===1)pts.push([0.5,0]);
 return{pts,nx:topPairs+2,ny:sidePairs+2};
}

export function buildColumnSectionPreview(inputs,faces=[]){
 const b=Math.max(50,Math.round((Number(inputs.width)||0.3)*1000));
 const h=Math.max(50,Math.round((Number(inputs.depth)||0.3)*1000));
 const H=Math.max(0.1,Number(inputs.length)||3);
 const c=Math.max(0,Number(inputs.cover)||40);
 const bars=Math.max(4,Math.round(Number(inputs.mainBars)||8));
 const d=Math.max(6,Number(inputs.mainDiameter)||16);
 const ds=Math.max(6,Number(inputs.stirrupDiameter)||8);
 const s=Math.max(25,Number(inputs.stirrupSpacing)||150);

 const maxDraw=148,scale=Math.min(maxDraw/b,maxDraw/h);
 const rw=b*scale,rh=h*scale,cx=144,cy=118,x0=cx-rw/2,y0=cy-rh/2;
 const cPx=Math.min(c*scale,Math.min(rw,rh)*0.34);
 const dsPx=Math.max(2.1,ds*scale);
 const dRad=Math.max(3.4,Math.min(8.5,(d*scale)/2));
 const stW=Math.min(3.2,Math.max(2,dsPx));

 const sx=x0+cPx,sy=y0+cPx,sw=Math.max(16,rw-2*cPx),sh=Math.max(16,rh-2*cPx);
 const bendR=Math.min(Math.min(sw,sh)*0.28,dRad+stW*0.55+1.0);
 const bcx=sx+sw-bendR,bcy=sy+bendR,S=Math.SQRT1_2;
 const hkLen=Math.min(22,Math.max(12,Math.min(sw,sh)*0.2));

 const p2x=bcx-bendR*S,p2y=bcy-bendR*S,t2x=p2x-hkLen*S,t2y=p2y+hkLen*S;
 const p1x=bcx+bendR*S,p1y=bcy+bendR*S,t1x=p1x-hkLen*S,t1y=p1y+hkLen*S;

 const stirrupPath=[
  `M ${t2x.toFixed(2)} ${t2y.toFixed(2)}`,
  `L ${p2x.toFixed(2)} ${p2y.toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${(sx+sw).toFixed(2)} ${bcy.toFixed(2)}`,
  `L ${(sx+sw).toFixed(2)} ${(sy+sh-bendR).toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${(sx+sw-bendR).toFixed(2)} ${(sy+sh).toFixed(2)}`,
  `L ${(sx+bendR).toFixed(2)} ${(sy+sh).toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${sx.toFixed(2)} ${(sy+sh-bendR).toFixed(2)}`,
  `L ${sx.toFixed(2)} ${(sy+bendR).toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${(sx+bendR).toFixed(2)} ${sy.toFixed(2)}`,
  `L ${bcx.toFixed(2)} ${sy.toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${p1x.toFixed(2)} ${p1y.toFixed(2)}`,
  `L ${t1x.toFixed(2)} ${t1y.toFixed(2)}`
 ].join(' ');

 const bx0=sx+bendR,by0=sy+bendR,bw=Math.max(2,sw-2*bendR),bh=Math.max(2,sh-2*bendR);
 const {pts,nx,ny}=distributeColumnBars(bars,b,h);
 const barCircles=pts.map(([u,v])=>`<circle data-role="main-bar" cx="${(bx0+u*bw).toFixed(2)}" cy="${(by0+v*bh).toFixed(2)}" r="${dRad.toFixed(2)}" class="col-bar"/>`).join('');

 const faceSet=new Set(faces||[]);
 const fwGap=5,fwThick=4;
 const formworkEdges=[
  faceSet.has('front')?`<rect data-formwork-edge="front" x="${x0.toFixed(1)}" y="${(y0-fwGap-fwThick).toFixed(1)}" width="${rw.toFixed(1)}" height="${fwThick}" rx="1.5" class="col-formwork-edge"/>`:'',
  faceSet.has('back')?`<rect data-formwork-edge="back" x="${x0.toFixed(1)}" y="${(y0+rh+fwGap).toFixed(1)}" width="${rw.toFixed(1)}" height="${fwThick}" rx="1.5" class="col-formwork-edge"/>`:'',
  faceSet.has('left')?`<rect data-formwork-edge="left" x="${(x0-fwGap-fwThick).toFixed(1)}" y="${y0.toFixed(1)}" width="${fwThick}" height="${rh.toFixed(1)}" rx="1.5" class="col-formwork-edge"/>`:'',
  faceSet.has('right')?`<rect data-formwork-edge="right" x="${(x0+rw+fwGap).toFixed(1)}" y="${y0.toFixed(1)}" width="${fwThick}" height="${rh.toFixed(1)}" rx="1.5" class="col-formwork-edge"/>`:''
 ].join('');

 const dimY=y0+rh+24,dimX=x0-22,callX=x0+rw+15;
 const coverY=cy-14,barY=by0,stY=y0+rh-cPx-3;

 // Right view: longitudinal elevation
 const ex=398,ey=42,ew=Math.min(86,Math.max(52,rw*0.58)),eh=156;
 const ecPx=Math.max(6,Math.min(15,(c/b)*ew));
 const barCols=Math.min(4,Math.max(2,nx));
 let elevBars='';
 for(let i=0;i<barCols;i++){
  const bx=ex+ecPx+3+(i/(barCols-1))*(ew-2*ecPx-6);
  elevBars+=`<line x1="${bx.toFixed(1)}" y1="${ey+4}" x2="${bx.toFixed(1)}" y2="${ey+eh-4}" class="col-bar-line"/>`;
 }
 const visSpacing=Math.max(13,Math.min(32,s*0.16));
 const stCountVis=Math.floor((eh-20)/visSpacing);
 const firstY=ey+14;
 let elevStirrups='';
 for(let k=0;k<=stCountVis;k++){
  const y=firstY+k*visSpacing;
  if(y>ey+eh-10)break;
  elevStirrups+=`<line x1="${(ex+ecPx).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(ex+ew-ecPx).toFixed(1)}" y2="${y.toFixed(1)}" class="col-stirrup-line"/>`;
 }
 const sDimX=ex+ew+10,yA=firstY+visSpacing,yB=firstY+2*visSpacing;

 // Engineering metrics (SNI 2847)
 const Ag=b*h,As=bars*(Math.PI*d*d/4),rho=(As/Ag)*100;
 const coreW=Math.max(0,b-2*c),coreH=Math.max(0,h-2*c);
 const innerX=b-2*c-2*ds,innerY=h-2*c-2*ds;
 const clearX=nx>1?(innerX-nx*d)/(nx-1):innerX;
 const clearY=ny>1?(innerY-ny*d)/(ny-1):innerY;
 const minClear=Math.max(0,Math.round(Math.min(clearX,clearY)));
 const stirrupCount=Math.ceil(H/(s/1000))+1;
 const minClearReq=Math.max(40,Math.round(1.5*d));
 let statusText='SNI 2847:2019 / ACI 318-19 OK',statusClass='ok';
 if(rho<1){statusText='Periksa: ρ < 1%';statusClass='warn';}
 else if(rho>8){statusText='Periksa: ρ > 8%';statusClass='warn';}
 else if(minClear<minClearReq){statusText=`Spasi rapat (< ${minClearReq} mm)`;statusClass='warn';}

 const fmt1=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1}).format(v);
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return promoteStatusBanner(`<div class="structural-column-preview" data-column-preview><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-dot bar"></i>Tulangan pokok (${bars}D${d})</span>
   <span><i class="col-line stirrup"></i>Sengkang + kait 135° (Ø${ds}-${s})</span>
   <span><i class="col-line cover"></i>Selimut beton (${c} mm)</span>
   <span><i class="col-line formwork"></i>Bekisting aktif (${faceSet.size} sisi)</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview penampang melintang dan tampak memanjang kolom ${b} kali ${h} milimeter">
   <text x="${cx}" y="17" text-anchor="middle" class="col-title">Potongan Melintang (b × h)</text>
   <text x="${(ex+ew/2+10).toFixed(1)}" y="17" text-anchor="middle" class="col-title">Tampak Memanjang</text>
   ${formworkEdges}
   <rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" rx="2.5" class="col-concrete"/>
   <rect x="${(x0+rw-cPx).toFixed(2)}" y="${y0.toFixed(2)}" width="${cPx.toFixed(2)}" height="${rh.toFixed(2)}" class="col-cover-band"/>
   <path data-role="stirrup-135" d="${stirrupPath}" fill="none" stroke-width="${stW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" class="col-stirrup"/>
   ${barCircles}
   <line x1="${x0.toFixed(1)}" y1="${(y0+rh+11).toFixed(1)}" x2="${x0.toFixed(1)}" y2="${(dimY+4).toFixed(1)}" class="col-dim-ext"/>
   <line x1="${(x0+rw).toFixed(1)}" y1="${(y0+rh+11).toFixed(1)}" x2="${(x0+rw).toFixed(1)}" y2="${(dimY+4).toFixed(1)}" class="col-dim-ext"/>
   <line x1="${x0.toFixed(1)}" y1="${dimY.toFixed(1)}" x2="${(x0+rw).toFixed(1)}" y2="${dimY.toFixed(1)}" class="col-dim-line"/>
   <text x="${cx}" y="${(dimY+14).toFixed(1)}" text-anchor="middle" class="col-dim-text">b = ${b} mm</text>
   <line x1="${(x0-11).toFixed(1)}" y1="${y0.toFixed(1)}" x2="${(dimX-4).toFixed(1)}" y2="${y0.toFixed(1)}" class="col-dim-ext"/>
   <line x1="${(x0-11).toFixed(1)}" y1="${(y0+rh).toFixed(1)}" x2="${(dimX-4).toFixed(1)}" y2="${(y0+rh).toFixed(1)}" class="col-dim-ext"/>
   <line x1="${dimX.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${dimX.toFixed(1)}" y2="${(y0+rh).toFixed(1)}" class="col-dim-line"/>
   <text x="${(dimX-9).toFixed(1)}" y="${cy}" text-anchor="middle" transform="rotate(-90 ${(dimX-9).toFixed(1)} ${cy})" class="col-dim-text">h = ${h} mm</text>
   <line x1="${(x0+rw-cPx/2).toFixed(1)}" y1="${coverY.toFixed(1)}" x2="${(callX+6).toFixed(1)}" y2="${coverY.toFixed(1)}" class="col-callout cover"/>
   <text x="${(callX+10).toFixed(1)}" y="${(coverY+4).toFixed(1)}" class="col-dim-text">c = ${c} mm</text>
   <line x1="${(bx0+bw).toFixed(1)}" y1="${barY.toFixed(1)}" x2="${(callX+6).toFixed(1)}" y2="${(barY-6).toFixed(1)}" class="col-callout bar"/>
   <text x="${(callX+10).toFixed(1)}" y="${(barY-2).toFixed(1)}" class="col-dim-text">${bars}D${d}</text>
   <line x1="${(sx+sw).toFixed(1)}" y1="${stY.toFixed(1)}" x2="${(callX+6).toFixed(1)}" y2="${(stY+7).toFixed(1)}" class="col-callout stirrup"/>
   <text x="${(callX+10).toFixed(1)}" y="${(stY+11).toFixed(1)}" class="col-dim-text">Ø${ds}-${s}</text>
   <line x1="348" y1="28" x2="348" y2="232" class="col-divider"/>
   <rect x="${ex}" y="${ey}" width="${ew.toFixed(1)}" height="${eh}" rx="2" class="col-concrete"/>
   ${elevBars}
   ${elevStirrups}
   <line x1="${(ex+ew+3).toFixed(1)}" y1="${yA.toFixed(1)}" x2="${(sDimX+3).toFixed(1)}" y2="${yA.toFixed(1)}" class="col-callout stirrup"/>
   <line x1="${(ex+ew+3).toFixed(1)}" y1="${yB.toFixed(1)}" x2="${(sDimX+3).toFixed(1)}" y2="${yB.toFixed(1)}" class="col-callout stirrup"/>
   <line x1="${sDimX.toFixed(1)}" y1="${yA.toFixed(1)}" x2="${sDimX.toFixed(1)}" y2="${yB.toFixed(1)}" class="col-callout stirrup"/>
   <text x="${(sDimX+5).toFixed(1)}" y="${((yA+yB)/2+4).toFixed(1)}" class="col-dim-text">s=${s}</text>
   <text x="${(ex+ew/2).toFixed(1)}" y="${ey+eh+19}" text-anchor="middle" class="col-sub-text">H = ${fmt1(H)} m (${stirrupCount} bg)</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Rasio ρ: <strong>${fmt2(rho)}%</strong></span>
   <span>Inti beton: <strong>${coreW} × ${coreH} mm</strong></span>
   <span>Jarak bersih: <strong>${minClear} mm</strong></span>
   <span>Aₛ pokok: <strong>${Math.round(As).toLocaleString('id-ID')} mm²</strong></span>
   <span class="col-status-badge ${statusClass}">${esc(statusText)}</span>
  </div>
 </div>`);
}


function buildBeamSectionPreview(inputs,faces=[],titleLabel='Balok'){
 const b=Math.max(50,Math.round((Number(inputs.width)||0.25)*1000));
 const h=Math.max(50,Math.round((Number(inputs.depth)||0.45)*1000));
 const L=Math.max(0.2,Number(inputs.length)||4);
 const c=Math.max(0,Number(inputs.cover)||40);
 const bars=Math.max(4,Math.round(Number(inputs.mainBars)||6));
 const d=Math.max(6,Number(inputs.mainDiameter)||16);
 const ds=Math.max(6,Number(inputs.stirrupDiameter)||8);
 const s=Math.max(25,Number(inputs.stirrupSpacing)||150);

 const scale=Math.min(130/b,152/h);
 const rw=b*scale,rh=h*scale,cx=136,cy=118,x0=cx-rw/2,y0=cy-rh/2;
 const cPx=Math.min(c*scale,Math.min(rw,rh)*0.3);
 const dRad=Math.max(3.4,Math.min(7.5,(d*scale)/2));
 const stW=Math.min(3.2,Math.max(2,ds*scale));
 const sx=x0+cPx,sy=y0+cPx,sw=Math.max(18,rw-2*cPx),sh=Math.max(22,rh-2*cPx);
 const bendR=Math.min(Math.min(sw,sh)*0.28,dRad+stW*0.55+1.0);
 const bcx=sx+sw-bendR,bcy=sy+bendR,S=Math.SQRT1_2;
 const hkLen=Math.min(20,Math.max(11,Math.min(sw,sh)*0.22));
 const p2x=bcx-bendR*S,p2y=bcy-bendR*S,t2x=p2x-hkLen*S,t2y=p2y+hkLen*S;
 const p1x=bcx+bendR*S,p1y=bcy+bendR*S,t1x=p1x-hkLen*S,t1y=p1y+hkLen*S;

 const stirrupPath=[
  `M ${t2x.toFixed(2)} ${t2y.toFixed(2)} L ${p2x.toFixed(2)} ${p2y.toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${(sx+sw).toFixed(2)} ${bcy.toFixed(2)}`,
  `L ${(sx+sw).toFixed(2)} ${(sy+sh-bendR).toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${(sx+sw-bendR).toFixed(2)} ${(sy+sh).toFixed(2)}`,
  `L ${(sx+bendR).toFixed(2)} ${(sy+sh).toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${sx.toFixed(2)} ${(sy+sh-bendR).toFixed(2)}`,
  `L ${sx.toFixed(2)} ${(sy+bendR).toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${(sx+bendR).toFixed(2)} ${sy.toFixed(2)}`,
  `L ${bcx.toFixed(2)} ${sy.toFixed(2)}`,
  `A ${bendR.toFixed(2)} ${bendR.toFixed(2)} 0 0 1 ${p1x.toFixed(2)} ${p1y.toFixed(2)}`,
  `L ${t1x.toFixed(2)} ${t1y.toFixed(2)}`
 ].join(' ');

 const topCount=Math.floor(bars/2),botCount=bars-topCount;
 const bx0=sx+bendR,bw=Math.max(2,sw-2*bendR);
 let barCircles='';
 const pushRow=(cnt,y)=>{for(let i=0;i<cnt;i++){const u=cnt===1?0.5:i/(cnt-1);barCircles+=`<circle data-role="main-bar" cx="${(bx0+u*bw).toFixed(2)}" cy="${y.toFixed(2)}" r="${dRad.toFixed(2)}" class="col-bar"/>`;}};
 pushRow(topCount,sy+bendR);pushRow(botCount,sy+sh-bendR);

 const faceSet=new Set(faces||[]);
 const fwGap=5,fwThick=4;
 const formworkEdges=[
  faceSet.has('top')?`<rect data-formwork-edge="top" x="${x0.toFixed(1)}" y="${(y0-fwGap-fwThick).toFixed(1)}" width="${rw.toFixed(1)}" height="${fwThick}" rx="1.5" class="col-formwork-edge"/>`:'',
  faceSet.has('bottom')?`<rect data-formwork-edge="bottom" x="${x0.toFixed(1)}" y="${(y0+rh+fwGap).toFixed(1)}" width="${rw.toFixed(1)}" height="${fwThick}" rx="1.5" class="col-formwork-edge"/>`:'',
  faceSet.has('left')?`<rect data-formwork-edge="left" x="${(x0-fwGap-fwThick).toFixed(1)}" y="${y0.toFixed(1)}" width="${fwThick}" height="${rh.toFixed(1)}" rx="1.5" class="col-formwork-edge"/>`:'',
  faceSet.has('right')?`<rect data-formwork-edge="right" x="${(x0+rw+fwGap).toFixed(1)}" y="${y0.toFixed(1)}" width="${fwThick}" height="${rh.toFixed(1)}" rx="1.5" class="col-formwork-edge"/>`:''
 ].join('');

 const dimY=y0+rh+24,dimX=x0-22,callX=x0+rw+14;
 const ex=326,ey=74,ew=204,eh=Math.min(108,Math.max(64,h*0.18));
 const ec=Math.max(8,Math.min(15,(c/h)*eh));
 let elevStirrups='';
 for(let x=ex+14;x<=ex+ew-14;x+=22)elevStirrups+=`<line x1="${x}" y1="${(ey+ec-2).toFixed(1)}" x2="${x}" y2="${(ey+eh-ec+2).toFixed(1)}" class="col-stirrup-line"/>`;

 const Ag=b*h,As=bars*(Math.PI*d*d/4),rho=(As/Ag)*100;
 const clearBot=botCount>1?Math.max(0,Math.round((b-2*c-2*ds-botCount*d)/(botCount-1))):b;
 const stirrupCount=Math.ceil(L/(s/1000))+1;
 const warn=clearBot<25||rho<0.35;
 const fmt1=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1}).format(v);
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="beam"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-dot bar"></i>Tulangan pokok (${bars}D${d})</span>
   <span><i class="col-line stirrup"></i>Sengkang + kait 135° (Ø${ds}-${s})</span>
   <span><i class="col-line cover"></i>Selimut beton (${c} mm)</span>
   <span><i class="col-line formwork"></i>Bekisting aktif (${faceSet.size} sisi)</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview penampang ${esc(titleLabel)} ${b} kali ${h} milimeter">
   <text x="${cx}" y="17" text-anchor="middle" class="col-title">Potongan ${esc(titleLabel)} (b × h)</text>
   <text x="${ex+ew/2}" y="17" text-anchor="middle" class="col-title">Tampak Memanjang (L = ${fmt1(L)} m)</text>
   ${formworkEdges}
   <rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" rx="2.5" class="col-concrete"/>
   <rect x="${(x0+rw-cPx).toFixed(2)}" y="${y0.toFixed(2)}" width="${cPx.toFixed(2)}" height="${rh.toFixed(2)}" class="col-cover-band"/>
   <path data-role="stirrup-135" d="${stirrupPath}" fill="none" stroke-width="${stW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" class="col-stirrup"/>
   ${barCircles}
   <line x1="${x0.toFixed(1)}" y1="${dimY.toFixed(1)}" x2="${(x0+rw).toFixed(1)}" y2="${dimY.toFixed(1)}" class="col-dim-line"/>
   <text x="${cx}" y="${(dimY+14).toFixed(1)}" text-anchor="middle" class="col-dim-text">b = ${b} mm</text>
   <line x1="${dimX.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${dimX.toFixed(1)}" y2="${(y0+rh).toFixed(1)}" class="col-dim-line"/>
   <text x="${(dimX-9).toFixed(1)}" y="${cy}" text-anchor="middle" transform="rotate(-90 ${(dimX-9).toFixed(1)} ${cy})" class="col-dim-text">h = ${h} mm</text>
   <line x1="${(x0+rw-cPx/2).toFixed(1)}" y1="${cy}" x2="${(callX+5).toFixed(1)}" y2="${cy}" class="col-callout cover"/>
   <text x="${(callX+9).toFixed(1)}" y="${cy+4}" class="col-dim-text">c = ${c} mm</text>
   <line x1="302" y1="28" x2="302" y2="232" class="col-divider"/>
   <rect x="${ex}" y="${ey}" width="${ew}" height="${eh.toFixed(1)}" rx="2" class="col-concrete"/>
   <line x1="${ex+6}" y1="${(ey+ec).toFixed(1)}" x2="${ex+ew-6}" y2="${(ey+ec).toFixed(1)}" class="col-bar-line"/>
   <line x1="${ex+6}" y1="${(ey+eh-ec).toFixed(1)}" x2="${ex+ew-6}" y2="${(ey+eh-ec).toFixed(1)}" class="col-bar-line"/>
   ${elevStirrups}
   <text x="${ex+ew/2}" y="${(ey+eh+21).toFixed(1)}" text-anchor="middle" class="col-sub-text">Atas ${topCount}D${d} · Bawah ${botCount}D${d} · ${stirrupCount} bg</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Rasio ρ: <strong>${fmt2(rho)}%</strong></span>
   <span>Inti beton: <strong>${Math.max(0,b-2*c)} × ${Math.max(0,h-2*c)} mm</strong></span>
   <span>Jarak bersih bawah: <strong>${clearBot} mm</strong></span>
   <span>Aₛ pokok: <strong>${Math.round(As).toLocaleString('id-ID')} mm²</strong></span>
   <span class="col-status-badge ${warn?'warn':'ok'}">${warn?'Periksa spasi / ρ':'SNI 2847:2019 / ACI 318-19 OK'}</span>
  </div>
 </div>`;
}

function buildPadFootingPreview(inputs,faces=[]){
 const L=Math.max(200,Math.round((Number(inputs.length)||1.2)*1000));
 const B=Math.max(200,Math.round((Number(inputs.width)||1.2)*1000));
 const t=Math.max(100,Math.round((Number(inputs.thickness)||0.35)*1000));
 const c=Math.max(0,Number(inputs.cover)||75);
 const dX=Math.max(6,Number(inputs.diameterX)||13),sX=Math.max(50,Number(inputs.spacingX)||150);
 const dY=Math.max(6,Number(inputs.diameterY)||13),sY=Math.max(50,Number(inputs.spacingY)||150);
 const layers=Math.max(1,Math.round(Number(inputs.layers)||1));

 const scale=Math.min(138/B,138/L);
 const rw=B*scale,rh=L*scale,cx=134,cy=122,x0=cx-rw/2,y0=cy-rh/2;
 const cPx=Math.max(7,Math.min(18,(c/Math.min(B,L))*Math.min(rw,rh)*2));
 const nX=Math.max(2,Math.floor((B-2*c)/sX)+1),nY=Math.max(2,Math.floor((L-2*c)/sY)+1);
 const visX=Math.min(9,Math.max(4,nX)),visY=Math.min(9,Math.max(4,nY));
 let planLines='';
 for(let i=0;i<visX;i++){const x=x0+cPx+(i/(visX-1))*(rw-2*cPx);planLines+=`<line x1="${x.toFixed(1)}" y1="${(y0+cPx).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y0+rh-cPx).toFixed(1)}" class="col-bar-thin"/>`;}
 for(let j=0;j<visY;j++){const y=y0+cPx+(j/(visY-1))*(rh-2*cPx);planLines+=`<line x1="${(x0+cPx).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x0+rw-cPx).toFixed(1)}" y2="${y.toFixed(1)}" class="col-stirrup-thin"/>`;}

 const fx=328,fy=120,fw=194,fh=Math.min(70,Math.max(36,t*0.13));
 const fcPx=Math.max(8,Math.min(20,(c/t)*fh)),by=fy+fh-fcPx,hookTop=fy+10;
 let secDots='';
 for(let i=0;i<7;i++){const dx=fx+22+(i/6)*(fw-44);secDots+=`<circle cx="${dx.toFixed(1)}" cy="${(by-4.5).toFixed(1)}" r="2.6" class="col-bar"/>`;}
 const warn=c<70;

 return `<div class="structural-column-preview" data-structural-preview="padFooting"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-line bar"></i>Tulangan X (D${dX}-${sX})</span>
   <span><i class="col-line stirrup"></i>Tulangan Y (D${dY}-${sY})</span>
   <span><i class="col-line cover"></i>Selimut kontak tanah (${c} mm)</span>
   <span><i class="col-line formwork"></i>Bekisting aktif (${(faces||[]).length} sisi)</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview denah dan potongan fondasi telapak ${B} kali ${L} milimeter">
   <text x="${cx}" y="17" text-anchor="middle" class="col-title">Denah Anyaman (B × L)</text>
   <text x="${fx+fw/2}" y="17" text-anchor="middle" class="col-title">Potongan Melintang Telapak</text>
   <rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="2" class="col-concrete"/>
   ${planLines}
   <rect x="${(cx-16).toFixed(1)}" y="${(cy-16).toFixed(1)}" width="32" height="32" rx="2" class="col-pedestal"/>
   <text x="${cx}" y="${(y0+rh+18).toFixed(1)}" text-anchor="middle" class="col-dim-text">${B} × ${L} mm (${nX}×${nY} btg)</text>
   <line x1="292" y1="28" x2="292" y2="232" class="col-divider"/>
   <rect x="${fx-8}" y="${(fy+fh).toFixed(1)}" width="${fw+16}" height="10" class="col-lean"/>
   <rect x="${fx-8}" y="${(fy+fh+10).toFixed(1)}" width="${fw+16}" height="8" class="col-cover-band"/>
   <rect x="${(fx+fw/2-18).toFixed(1)}" y="${fy-54}" width="36" height="54" class="col-concrete"/>
   <rect x="${fx}" y="${fy}" width="${fw}" height="${fh.toFixed(1)}" rx="2" class="col-concrete"/>
   <rect x="${fx}" y="${by.toFixed(1)}" width="${fw}" height="${fcPx.toFixed(1)}" class="col-cover-band"/>
   <path d="M ${fx+10} ${hookTop} L ${fx+10} ${by.toFixed(1)} L ${fx+fw-10} ${by.toFixed(1)} L ${fx+fw-10} ${hookTop}" fill="none" class="col-bar-line"/>
   ${secDots}
   <path d="M ${fx+fw/2-11} ${fy-48} L ${fx+fw/2-11} ${(by-3).toFixed(1)} L ${fx+fw/2-28} ${(by-3).toFixed(1)} M ${fx+fw/2+11} ${fy-48} L ${fx+fw/2+11} ${(by-3).toFixed(1)} L ${fx+fw/2+28} ${(by-3).toFixed(1)}" fill="none" class="col-stirrup-line"/>
   <text x="${fx+fw/2}" y="${(fy+fh+35).toFixed(1)}" text-anchor="middle" class="col-sub-text">t = ${t} mm · c = ${c} mm · ${layers} lapis</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Dimensi telapak: <strong>${B} × ${L} × ${t} mm</strong></span>
   <span>Anyaman: <strong>D${dX}-${sX} / D${dY}-${sY}</strong></span>
   <span>Lapisan: <strong>${layers} lapis</strong></span>
   <span class="col-status-badge ${warn?'warn':'ok'}">${warn?'Cek selimut tanah min 75 mm (SNI 2847:2019)':'SNI 2847:2019 / ACI 318-19 OK'}</span>
  </div>
 </div>`;
}

function buildSlabPreview(inputs,faces=[]){
 const L=Math.max(0.2,Number(inputs.length)||4);
 const W=Math.max(0.2,Number(inputs.width)||3);
 const t=Math.max(50,Math.round((Number(inputs.thickness)||0.12)*1000));
 const c=Math.max(0,Number(inputs.cover)||20);
 const dX=Math.max(6,Number(inputs.diameterX)||10),sX=Math.max(50,Number(inputs.spacingX)||150);
 const dY=Math.max(6,Number(inputs.diameterY)||10),sY=Math.max(50,Number(inputs.spacingY)||150);
 const layers=Math.max(1,Math.round(Number(inputs.layers)||2));

 const sx=30,sy=74,sw=232,sh=Math.min(104,Math.max(54,t*0.52));
 const cPx=Math.max(8,Math.min(19,(c/t)*sh)),yBot=sy+sh-cPx,yTop=sy+cPx;
 let botDots='',topLayer='';
 for(let i=0;i<6;i++)botDots+=`<circle cx="${sx+22+i*37}" cy="${(yBot-4.8).toFixed(1)}" r="3.2" class="col-stirrup-dot"/>`;
 if(layers>=2){
  let topDots='';
  for(let i=0;i<6;i++)topDots+=`<circle cx="${sx+22+i*37}" cy="${(yTop+4.8).toFixed(1)}" r="3.2" class="col-stirrup-dot"/>`;
  topLayer=`<rect x="${sx}" y="${sy}" width="${sw}" height="${cPx.toFixed(1)}" class="col-cover-band"/><line x1="${sx+8}" y1="${yTop.toFixed(1)}" x2="${sx+sw-8}" y2="${yTop.toFixed(1)}" class="col-bar-line"/>${topDots}`;
 }
 const gx=352,gy=50,gs=138,cells=Math.min(8,Math.max(4,Math.round(1000/Math.min(sX,sY))));
 let gridLines='';
 for(let i=0;i<=cells;i++){
  const off=10+(i/cells)*(gs-20);
  gridLines+=`<line x1="${(gx+off).toFixed(1)}" y1="${gy+8}" x2="${(gx+off).toFixed(1)}" y2="${gy+gs-8}" class="col-bar-thin"/><line x1="${gx+8}" y1="${(gy+off).toFixed(1)}" x2="${gx+gs-8}" y2="${(gy+off).toFixed(1)}" class="col-stirrup-thin"/>`;
 }
 const AsPerM=(1000/sX)*(Math.PI*dX*dX/4),rho=(AsPerM/(1000*t))*100;
 const warn=c<20||rho<0.18;
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="slab"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-line bar"></i>Tulangan arah X (Ø${dX}-${sX})</span>
   <span><i class="col-dot stirrup"></i>Tulangan arah Y (Ø${dY}-${sY})</span>
   <span><i class="col-line cover"></i>Selimut beton (${c} mm)</span>
   <span><i class="col-line formwork"></i>Bekisting aktif (${(faces||[]).length} sisi)</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview potongan dan anyaman pelat tebal ${t} milimeter">
   <text x="${sx+sw/2}" y="17" text-anchor="middle" class="col-title">Potongan Pelat (${layers} Lapis)</text>
   <text x="${gx+gs/2}" y="17" text-anchor="middle" class="col-title">Grid Anyaman 1 m × 1 m</text>
   <rect x="${sx}" y="${sy}" width="${sw}" height="${sh.toFixed(1)}" rx="2" class="col-concrete"/>
   <rect x="${sx}" y="${yBot.toFixed(1)}" width="${sw}" height="${cPx.toFixed(1)}" class="col-cover-band"/>
   <line x1="${sx+8}" y1="${yBot.toFixed(1)}" x2="${sx+sw-8}" y2="${yBot.toFixed(1)}" class="col-bar-line"/>
   ${botDots}
   ${topLayer}
   <text x="${sx+sw/2}" y="${(sy+sh+22).toFixed(1)}" text-anchor="middle" class="col-dim-text">t = ${t} mm · c = ${c} mm · ${layers} lapis</text>
   <line x1="296" y1="28" x2="296" y2="232" class="col-divider"/>
   <rect x="${gx}" y="${gy}" width="${gs}" height="${gs}" rx="2" class="col-concrete"/>
   ${gridLines}
   <text x="${gx+gs/2}" y="${gy+gs+19}" text-anchor="middle" class="col-sub-text">Bidang ${fmt2(L)} × ${fmt2(W)} m · Spasi ${sX}/${sY} mm</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Tebal pelat: <strong>${t} mm</strong></span>
   <span>Rasio/lapis: <strong>${fmt2(rho)}%</strong></span>
   <span>Aₛ arah X: <strong>${Math.round(AsPerM)} mm²/m</strong></span>
   <span class="col-status-badge ${warn?'warn':'ok'}">${warn?'Cek c ≥ 20 mm / ρ (SNI 2847:2019)':'SNI 2847:2019 / ACI 318-19 OK'}</span>
  </div>
 </div>`;
}

function buildRetainingWallPreview(inputs){
 const b1=Math.max(150,Math.round((Number(inputs.topWidth)||0.4)*1000));
 const b2=Math.max(b1+100,Math.round((Number(inputs.bottomWidth)||1.4)*1000));
 const H=Math.max(500,Math.round((Number(inputs.height)||2.5)*1000));
 const L=Math.max(1,Number(inputs.length)||20);
 const weepRows=Math.max(1,Math.min(4,Math.round(Number(inputs.weepRows)||2)));

 const scale=Math.min(144/b2,144/H);
 const wTop=b1*scale,wBot=b2*scale,hPx=H*scale;
 const xLeft=88,yBot=194,yTop=yBot-hPx,xRight=xLeft+wBot,xTopLeft=xRight-wTop;
 let weepLines='',weepDots='';
 for(let r=1;r<=weepRows;r++){
  const f=r/(weepRows+0.6),py=yTop+f*hPx,pxL=xTopLeft-f*(wBot-wTop);
  weepLines+=`<line x1="${(pxL-4).toFixed(1)}" y1="${(py+3).toFixed(1)}" x2="${(xRight+10).toFixed(1)}" y2="${(py-2).toFixed(1)}" class="col-bar-line"/>`;
  const wy=64+(r/(weepRows+0.6))*124,off=r%2===0?18:0;
  for(let wx=350+off;wx<514;wx+=34)weepDots+=`<circle cx="${wx}" cy="${wy.toFixed(1)}" r="3.8" class="col-bar"/>`;
 }
 const ratioBH=b2/H,warn=ratioBH<0.45;
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="retainingWall"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-line formwork"></i>Pasangan batu DPT (${b1}/${b2} mm)</span>
   <span><i class="col-line bar"></i>Pipa suling-suling (${weepRows} baris)</span>
   <span><i class="col-line cover"></i>Filter kerikil &amp; pasir urug</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview potongan melintang DPT gravitasi tinggi ${H} milimeter">
   <text x="148" y="17" text-anchor="middle" class="col-title">Potongan Melintang DPT</text>
   <text x="424" y="17" text-anchor="middle" class="col-title">Tampak Muka (L = ${L} m)</text>
   <rect x="${xLeft-6}" y="${yBot}" width="${(wBot+12).toFixed(1)}" height="9" class="col-cover-band"/>
   <rect x="${xRight.toFixed(1)}" y="${(yTop+12).toFixed(1)}" width="18" height="${Math.max(10,hPx-12).toFixed(1)}" class="col-gravel"/>
   <polygon points="${xTopLeft.toFixed(1)},${yTop.toFixed(1)} ${xRight.toFixed(1)},${yTop.toFixed(1)} ${xRight.toFixed(1)},${yBot.toFixed(1)} ${xLeft.toFixed(1)},${yBot.toFixed(1)}" class="col-concrete"/>
   ${weepLines}
   <text x="${((xTopLeft+xRight)/2).toFixed(1)}" y="${(yTop-7).toFixed(1)}" text-anchor="middle" class="col-dim-text">B₁=${b1}</text>
   <text x="${((xLeft+xRight)/2).toFixed(1)}" y="${yBot+24}" text-anchor="middle" class="col-dim-text">B₂ = ${b2} mm</text>
   <text x="${xLeft-22}" y="${((yTop+yBot)/2).toFixed(1)}" text-anchor="middle" transform="rotate(-90 ${xLeft-22} ${((yTop+yBot)/2).toFixed(1)})" class="col-dim-text">H = ${fmt2(H/1000)} m</text>
   <line x1="298" y1="28" x2="298" y2="232" class="col-divider"/>
   <rect x="330" y="64" width="190" height="124" rx="2" class="col-concrete"/>
   ${weepDots}
   <text x="425" y="210" text-anchor="middle" class="col-sub-text">Suling-suling zig-zag · ${weepRows} baris</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Rasio B₂ / H: <strong>${fmt2(ratioBH)}</strong></span>
   <span>Tinggi DPT: <strong>${fmt2(H/1000)} m</strong></span>
   <span>Panjang segmen: <strong>${L} m</strong></span>
   <span class="col-status-badge ${warn?'warn':'ok'}">${warn?'Cek stabilitas SNI 8460:2017 (B₂ &lt; 0,45H)':'SNI 8460:2017 OK (B₂/H ≥ 0,45)'}</span>
  </div>
 </div>`;
}


function buildBorePilePreview(inputs){
 const D=Math.max(200,Math.round((Number(inputs.diameter)||0.6)*1000));
 const L=Math.max(1,Number(inputs.length)||10);
 const c=Math.max(20,Number(inputs.cover)||75);
 const bars=Math.max(4,Math.round(Number(inputs.mainBars)||12));
 const d=Math.max(8,Number(inputs.mainDiameter)||16);
 const ds=Math.max(6,Number(inputs.spiralDiameter)||10);
 const pitch=Math.max(50,Number(inputs.spiralPitch)||150);

 const cx=144,cy=122,R=72;
 const cPx=Math.max(8,Math.min(22,(c/(D/2))*R));
 const spR=R-cPx,barR=spR-6.5;
 let barCircles='';
 for(let i=0;i<bars;i++){
  const ang=(i/bars)*Math.PI*2-Math.PI/2;
  barCircles+=`<circle data-role="main-bar" cx="${(cx+barR*Math.cos(ang)).toFixed(2)}" cy="${(cy+barR*Math.sin(ang)).toFixed(2)}" r="4.2" class="col-bar"/>`;
 }
 const ex=396,ey=40,ew=74,eh=162,ec=10;
 let elevBars='',dPath='';
 for(let i=0;i<4;i++){const bx=ex+ec+3+(i/3)*(ew-2*ec-6);elevBars+=`<line x1="${bx.toFixed(1)}" y1="${ey+4}" x2="${bx.toFixed(1)}" y2="${ey+eh-4}" class="col-bar-line"/>`;}
 const visStep=Math.max(12,Math.min(26,pitch*0.12));
 for(let y=ey+14;y<ey+eh-14;y+=visStep)dPath+=`M ${ex+ec} ${y.toFixed(1)} L ${ex+ew-ec} ${(y+visStep*0.5).toFixed(1)} `;

 const coreD=Math.max(50,D-2*c);
 const As=bars*(Math.PI*d*d/4),rho=(As/(Math.PI*D*D/4))*100;
 const turns=Math.round(L/(pitch/1000));
 const warn=rho<0.5||rho>8;
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="borePile"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-dot bar"></i>Tulangan pokok (${bars}D${d})</span>
   <span><i class="col-line stirrup"></i>Sengkang spiral (Ø${ds}-${pitch})</span>
   <span><i class="col-line cover"></i>Selimut cor tanah (${c} mm)</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview penampang dan tampak memanjang bore pile diameter ${D} milimeter">
   <text x="${cx}" y="17" text-anchor="middle" class="col-title">Potongan Tiang Bor (Ø${D})</text>
   <text x="${ex+ew/2}" y="17" text-anchor="middle" class="col-title">Tampak Memanjang (L = ${L} m)</text>
   <circle cx="${cx}" cy="${cy}" r="${R}" class="col-concrete"/>
   <circle cx="${cx}" cy="${cy}" r="${((R+spR)/2).toFixed(1)}" fill="none" stroke="#d97706" stroke-width="${cPx.toFixed(1)}" stroke-opacity="0.16"/>
   <circle data-role="spiral-hoop" cx="${cx}" cy="${cy}" r="${spR.toFixed(1)}" fill="none" stroke-width="2.4" class="col-stirrup"/>
   ${barCircles}
   <line x1="${cx-R}" y1="${cy+R+15}" x2="${cx+R}" y2="${cy+R+15}" class="col-dim-line"/>
   <text x="${cx}" y="${cy+R+30}" text-anchor="middle" class="col-dim-text">D = ${D} mm · c = ${c} mm</text>
   <line x1="304" y1="28" x2="304" y2="232" class="col-divider"/>
   <rect x="${ex}" y="${ey}" width="${ew}" height="${eh}" rx="3" class="col-concrete"/>
   ${elevBars}
   <path d="${dPath}" fill="none" stroke-width="1.9" stroke-linecap="round" class="col-stirrup"/>
   <text x="${ex+ew/2}" y="${ey+eh+20}" text-anchor="middle" class="col-sub-text">Pitch ${pitch} mm · ${turns} lilitan</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Rasio ρ: <strong>${fmt2(rho)}%</strong></span>
   <span>Inti beton: <strong>Ø${coreD} mm</strong></span>
   <span>Aₛ pokok: <strong>${Math.round(As).toLocaleString('id-ID')} mm²</strong></span>
   <span class="col-status-badge ${warn?'warn':'ok'}">${warn?'Periksa rasio ρ tiang':'SNI 2847:2019 / ACI 318-19 OK'}</span>
  </div>
 </div>`;
}

function buildOpenChannelPreview(inputs){
 const b=Math.max(0.1,Number(inputs.bottomWidth)||0.8);
 const H=Math.max(0.1,Number(inputs.height)||1.0);
 const m=Math.max(0,Number(inputs.sideSlope)??0.5);
 const tw=Math.max(0.05,Number(inputs.wallThickness)||0.25);
 const tf=Math.max(0.05,Number(inputs.floorThickness)||0.2);
 const L=Math.max(1,Number(inputs.length)||25);

 const topW=b+2*m*H,totW=topW+2*tw,totH=H+tf;
 const scale=Math.min(250/totW,130/totH);
 const cx=274,yBotIn=182;
 const bPx=b*scale,hPx=H*scale,twPx=Math.max(8,tw*scale),tfPx=Math.max(8,tf*scale),offX=m*H*scale;
 const xBL=cx-bPx/2,xBR=cx+bPx/2,xTL=xBL-offX,xTR=xBR+offX,yTop=yBotIn-hPx;
 const outerPts=[
  `${(xTL-twPx).toFixed(1)},${yTop.toFixed(1)}`,`${xTL.toFixed(1)},${yTop.toFixed(1)}`,
  `${xBL.toFixed(1)},${yBotIn.toFixed(1)}`,`${xBR.toFixed(1)},${yBotIn.toFixed(1)}`,
  `${xTR.toFixed(1)},${yTop.toFixed(1)}`,`${(xTR+twPx).toFixed(1)},${yTop.toFixed(1)}`,
  `${(xBR+twPx).toFixed(1)},${(yBotIn+tfPx).toFixed(1)}`,`${(xBL-twPx).toFixed(1)},${(yBotIn+tfPx).toFixed(1)}`
 ].join(' ');
 const wY=yBotIn-hPx*0.8,wOff=offX*0.8;
 const waterPts=`${(xBL-wOff).toFixed(1)},${wY.toFixed(1)} ${(xBR+wOff).toFixed(1)},${wY.toFixed(1)} ${xBR.toFixed(1)},${yBotIn.toFixed(1)} ${xBL.toFixed(1)},${yBotIn.toFixed(1)}`;
 const slopeLen=H*Math.hypot(1,m);
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="openChannel"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-line formwork"></i>Lining dinding/lantai (${Math.round(tw*1000)}/${Math.round(tf*1000)} mm)</span>
   <span><i class="col-line bar"></i>Muka air rencana (0,8 H)</span>
   <span><i class="col-line cover"></i>Pasir urug / lantai kerja</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview potongan melintang saluran terbuka lebar dasar ${b} meter">
   <text x="${cx}" y="17" text-anchor="middle" class="col-title">Potongan Saluran ${m===0?'Persegi':'Trapesium'} (L = ${L} m)</text>
   <rect x="${(xBL-twPx-6).toFixed(1)}" y="${(yBotIn+tfPx).toFixed(1)}" width="${(bPx+2*twPx+12).toFixed(1)}" height="9" class="col-cover-band"/>
   <polygon points="${outerPts}" class="col-concrete"/>
   <polygon points="${waterPts}" class="col-water"/>
   <line x1="${(xBL-wOff).toFixed(1)}" y1="${wY.toFixed(1)}" x2="${(xBR+wOff).toFixed(1)}" y2="${wY.toFixed(1)}" class="col-water-line"/>
   <text x="${cx}" y="${(yBotIn-8).toFixed(1)}" text-anchor="middle" class="col-dim-text">b = ${fmt2(b)} m</text>
   <text x="${cx}" y="${(yTop-10).toFixed(1)}" text-anchor="middle" class="col-sub-text">Lebar atas B = ${fmt2(topW)} m</text>
   <text x="${(xTR+twPx+14).toFixed(1)}" y="${((yTop+yBotIn)/2+4).toFixed(1)}" class="col-dim-text">H = ${fmt2(H)} m</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Talud: <strong>${m===0?'Tegak (0)':`1 : ${fmt2(m)}`}</strong></span>
   <span>Keliling basah: <strong>${fmt2(b+2*slopeLen)} m</strong></span>
   <span>Penampang basah: <strong>${fmt2(0.5*(b+topW)*H*0.8)} m²</strong></span>
   <span class="col-status-badge ok">Geometri saluran OK</span>
  </div>
 </div>`;
}

function buildBoxCulvertPreview(inputs){
 const B=Math.max(0.3,Number(inputs.innerWidth)||1.5);
 const H=Math.max(0.3,Number(inputs.innerHeight)||1.5);
 const cells=Math.max(1,Math.min(4,Math.round(Number(inputs.cells)||1)));
 const t=Math.max(0.08,Number(inputs.wallThickness)||0.2);
 const L=Math.max(1,Number(inputs.length)||12);

 const outW=cells*B+(cells+1)*t,outH=H+2*t;
 const scale=Math.min(340/outW,136/outH);
 const rw=outW*scale,rh=outH*scale,cx=274,cy=118,x0=cx-rw/2,y0=cy-rh/2;
 const tPx=Math.max(9,t*scale),cW=B*scale,cH=H*scale;
 let cellSvgs='';
 for(let i=0;i<cells;i++){
  const ix=x0+tPx+i*(cW+tPx),iy=y0+tPx;
  cellSvgs+=`<rect data-role="culvert-cell" x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" width="${cW.toFixed(1)}" height="${cH.toFixed(1)}" class="col-void"/><rect x="${(ix-3).toFixed(1)}" y="${(iy-3).toFixed(1)}" width="${(cW+6).toFixed(1)}" height="${(cH+6).toFixed(1)}" fill="none" class="col-bar-thin"/>`;
 }
 const fmt2=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="boxCulvert"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-line formwork"></i>Dinding beton (t = ${Math.round(t*1000)} mm)</span>
   <span><i class="col-line bar"></i>Tulangan rangkap luar &amp; dalam</span>
   <span><i class="col-line cover"></i>Lantai kerja + pasir urug</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview potongan box culvert ${cells} sel">
   <text x="${cx}" y="17" text-anchor="middle" class="col-title">Potongan Box Culvert ${cells} Sel (${fmt2(B)} × ${fmt2(H)} m)</text>
   <rect x="${(x0-10).toFixed(1)}" y="${(y0+rh).toFixed(1)}" width="${(rw+20).toFixed(1)}" height="10" class="col-lean"/>
   <rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="2" class="col-concrete"/>
   <rect x="${(x0+3.5).toFixed(1)}" y="${(y0+3.5).toFixed(1)}" width="${(rw-7).toFixed(1)}" height="${(rh-7).toFixed(1)}" rx="1.5" fill="none" stroke-dasharray="4 2" class="col-bar-thin"/>
   ${cellSvgs}
   <text x="${cx}" y="${(y0+rh+27).toFixed(1)}" text-anchor="middle" class="col-dim-text">Luar ${fmt2(outW)} × ${fmt2(outH)} m · Panjang ${L} m</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Jumlah sel: <strong>${cells} sel</strong></span>
   <span>Luas aliran: <strong>${fmt2(cells*B*H)} m²</strong></span>
   <span>Waterstop/joint: <strong>${fmt2(2*(outW+outH))} m'</strong></span>
   <span class="col-status-badge ok">Geometri box culvert OK</span>
  </div>
 </div>`;
}

function buildStaircasePreview(inputs){
 const rise=Math.max(0.5,Number(inputs.riseHeight)||3.2);
 const flight=Math.max(rise+0.2,Number(inputs.flightLength)||4.8);
 const run=Math.max(0.8,Math.sqrt(Math.max(0.64,flight*flight-rise*rise)));
 const steps=Math.max(4,Math.min(30,Math.round(Number(inputs.stepCount)||16)));
 const waist=Math.max(0.08,Number(inputs.waistThickness)||0.15);

 const optrade=(rise/steps)*1000,antrade=(run/steps)*1000;
 const angleDeg=Math.atan2(rise,run)*180/Math.PI;
 const comfort=2*optrade+antrade;
 const warn=angleDeg>38||optrade>210||antrade<240;

 const x0=72,y0=200,sc=Math.min(340/run,142/rise);
 const wPx=run*sc,hPx=rise*sc,tPx=Math.max(12,waist*sc*1.1);
 const dx=wPx/steps,dy=hPx/steps;
 const pts=[`${x0.toFixed(1)},${y0.toFixed(1)}`];
 for(let i=0;i<steps;i++){const sx=x0+i*dx,sy=y0-i*dy;pts.push(`${sx.toFixed(1)},${(sy-dy).toFixed(1)}`,`${(sx+dx).toFixed(1)},${(sy-dy).toFixed(1)}`);}
 const topX=x0+wPx,topY=y0-hPx;
 pts.push(`${(topX+42).toFixed(1)},${topY.toFixed(1)}`,`${(topX+42).toFixed(1)},${(topY+tPx).toFixed(1)}`,`${(topX+4).toFixed(1)},${(topY+tPx).toFixed(1)}`);
 const ang=Math.atan2(hPx,wPx),nx=Math.sin(ang)*tPx,ny=Math.cos(ang)*tPx;
 pts.push(`${(x0+nx).toFixed(1)},${(y0+ny).toFixed(1)}`);
 let distDots='';
 for(let i=1;i<=7;i++){const f=i/8;distDots+=`<circle cx="${((x0+nx*0.58)+f*wPx).toFixed(1)}" cy="${((y0+ny*0.58)-f*hPx).toFixed(1)}" r="2.7" class="col-stirrup-dot"/>`;}
 const fmt1=v=>new Intl.NumberFormat('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1}).format(v);

 return `<div class="structural-column-preview" data-structural-preview="staircase"><div class="col-status-banner" data-status-banner></div><div class="col-preview-legend">
   <span><i class="col-line formwork"></i>Pelat tangga (tebal ${Math.round(waist*1000)} mm)</span>
   <span><i class="col-line bar"></i>Tulangan utama miring</span>
   <span><i class="col-dot stirrup"></i>Tulangan bagi melintang</span>
  </div>
  <svg viewBox="0 0 548 244" role="img" aria-label="Preview potongan memanjang tangga beton ${steps} anak tangga">
   <text x="274" y="17" text-anchor="middle" class="col-title">Potongan Tangga (${steps} Anak Tangga · ${fmt1(angleDeg)}°)</text>
   <polygon points="${pts.join(' ')}" class="col-concrete"/>
   <line x1="${(x0+nx*0.72).toFixed(1)}" y1="${(y0+ny*0.72).toFixed(1)}" x2="${(topX+nx*0.72).toFixed(1)}" y2="${(topY+ny*0.72).toFixed(1)}" class="col-bar-line"/>
   ${distDots}
   <text x="${(x0+wPx/2).toFixed(1)}" y="${y0+26}" text-anchor="middle" class="col-dim-text">Datar ${fmt1(run)} m · Tinggi ${fmt1(rise)} m</text>
  </svg>
  <div class="col-preview-metrics">
   <span>Optrade / Antrade: <strong>${Math.round(optrade)} / ${Math.round(antrade)} mm</strong></span>
   <span>2O + A: <strong>${Math.round(comfort)} mm</strong></span>
   <span>Sudut: <strong>${fmt1(angleDeg)}°</strong></span>
   <span class="col-status-badge ${warn?'warn':'ok'}">${warn?'Periksa curam / injakan':'Kemiringan &amp; injakan OK (2O+A)'}</span>
  </div>
 </div>`;
}

function promoteStatusBanner(html){
 const m=html.match(/<span class="col-status-badge (ok|warn)">([\s\S]*?)<\/span>/);
 if(!m)return html;
 const cls=m[1],txt=m[2];
 return html
  .replace('<div class="col-status-banner" data-status-banner></div>',`<div class="col-status-banner ${cls}" role="status"><strong>${cls==='ok'?'Status Standar: Memenuhi':'Perlu Pemeriksaan'}</strong><span>${txt}</span></div>`)
  .replace(m[0],'');
}

export function buildStructuralPreview(template,inputs,faces=[]){
 const raw=buildRawStructuralPreview(template,inputs,faces);
 return raw.includes('data-status-banner')?promoteStatusBanner(raw):raw;
}
function buildRawStructuralPreview(template,inputs,faces=[]){
 if(['column','practicalColumn'].includes(template))return buildColumnSectionPreview(inputs,faces);
 if(template==='beam')return buildBeamSectionPreview(inputs,faces,'Balok');
 if(template==='sloof')return buildBeamSectionPreview(inputs,faces,'Sloof');
 if(template==='ringBeam')return buildBeamSectionPreview(inputs,faces,'Ring Balok');
 if(template==='padFooting')return buildPadFootingPreview(inputs,faces);
 if(template==='slab')return buildSlabPreview(inputs,faces);
 if(template==='retainingWall')return buildRetainingWallPreview(inputs);
 if(template==='borePile')return buildBorePilePreview(inputs);
 if(template==='openChannel')return buildOpenChannelPreview(inputs);
 if(template==='boxCulvert')return buildBoxCulvertPreview(inputs);
 if(template==='staircase')return buildStaircasePreview(inputs);
 return structuralTemplates[template]?.formworkFaces?.length?installationSketch(template,faces):'';
}

function installationSketch(template,faces){
 const active=key=>faces.includes(key)?' active':'';
 const grid=['slab','padFooting','wall'].includes(template);
 const faceSvg=['column','practicalColumn'].includes(template)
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
 dialog.querySelector('#analysis-content').innerHTML=`<div class="analysis-head structural-calculator-head"><div><span class="eyebrow">QUANTITY · BANGUN STRUKTURAL</span><h2 id="analysis-title">${editing?'Ubah':'Tambah'} Segmen Struktur</h2></div>${closeButton}</div><form id="structural-calculator-form"><div class="structural-calculator-top"><label class="calculator-label">Pekerjaan utama (A)<select id="structural-work" ${editing?'disabled':''}>${work.map(item=>`<option value="${esc(item.id)}" ${item.id===selected.id?'selected':''}>${esc(optionLabel(item))}</option>`).join('')}</select></label><div id="structural-ahs-warning"></div><label class="calculator-label">Template struktur<select id="structural-template">${Object.entries(structuralTemplates).map(([key,template])=>`<option value="${key}" ${key===model.template?'selected':''}>${esc(template.label)}</option>`).join('')}</select></label><label class="calculator-label">Uraian / lokasi<input id="structural-label" maxlength="1000" value="${esc(model.label)}" placeholder="Mis. Kolom K1 Lt. 1"></label></div><div class="structural-calculator-layout structural-split-visual"><section class="structural-param-panel"><div class="structural-section-heading"><span class="eyebrow">PARAMETER</span><h3 id="structural-input-title"></h3><p id="structural-description"></p></div><div id="structural-fields" class="structural-fields"></div><div id="structural-formwork"></div><p id="structural-error" class="structural-error" role="alert"></p></section><section class="structural-visual-panel"><div class="structural-section-heading"><span class="eyebrow">PREVIEW PENAMPANG</span></div><div id="structural-sketch"></div></section></div><section class="structural-output-panel"><div class="structural-section-heading"><span class="eyebrow">HASIL TURUNAN</span><h3>Ringkasan Volume &amp; Pemetaan RAB</h3></div><div id="structural-results" class="structural-results" aria-live="polite"></div><div id="structural-target" class="structural-target" role="status"></div><div id="structural-output-links"></div></section><details class="structural-formula-notes"><summary>Catatan rumus &amp; ketentuan</summary><div id="structural-formulas"></div><p>Berat baja memakai pendekatan teoritis <strong>d²/162 kg/m</strong>. Panjang lewatan, penyaluran, tekukan khusus, zona sengkang rapat, dan kondisi lapangan dapat ditambahkan pada input terkait.</p></details><div class="dialog-actions structural-calculator-actions"><button type="button" class="button subtle" data-action="back-quantity-mode" data-keep-navigation-label>Kembali</button><button type="button" class="button subtle" data-close-dialog>Batal</button><button type="submit" class="button">${editing?'Simpan Perubahan':'Tambah Segmen'}</button></div></form>`;
 const form=dialog.querySelector('#structural-calculator-form'),$=selector=>form.querySelector(selector);
 function selectedWork(){return work.find(item=>item.id===$('#structural-work').value)||selected;}
 function selectedLink(key){return form.querySelector(`[data-structural-link="${key}"]`)?.value??model.links?.[key]??'';}
 function selectedFaces(){const boxes=[...form.querySelectorAll('[data-formwork-face]')];return boxes.length?boxes.filter(box=>box.checked).map(box=>box.dataset.formworkFace):model.formworkFaces||[];}
 function read(){
  const template=structuralTemplates[$('#structural-template').value],inputs={};
  for(const f of template.fields){const input=form.querySelector(`[data-structural-field="${f.key}"]`);if(!input||input.value==='')throw Error(`Isi ${f.label.toLowerCase()}.`);const rawVal=Number(input.value);inputs[f.key]=f.unit==='m'?rawVal/100:rawVal;}
  const linkKeys=(template.outputLinks||[]).map(row=>row.key);const links=Object.fromEntries((linkKeys.length?linkKeys:['formwork','reinforcementPrimary','reinforcementSecondary']).map(key=>[key,selectedLink(key)]));
  return validateStructuralQuantity({template:$('#structural-template').value,label:$('#structural-label').value,inputs,formworkFaces:selectedFaces(),links});
 }
 function renderAhsWarning(){
  const item=selectedWork(),box=$('#structural-ahs-warning');
  box.innerHTML=ahsReady(item)?'':`<div class="quantity-ahs-warning" role="alert">${warningIcon}<span>Pilih AHS yang memiliki satuan dan rincian komponen agar hasil dapat memperbarui volume RAB.</span><button type="button" class="button subtle" data-structural-pick-ahs="${esc(item.id)}">Pilih AHS</button></div>`;
 }
 function renderLinks(calculated){
  const template=structuralTemplates[calculated.template],definitions=template.outputLinks||[],box=$('#structural-output-links');
  if(!definitions.length){box.innerHTML='';return;}
  box.innerHTML=`<section class="structural-output-links"><div class="structural-section-heading"><span class="eyebrow">PEMETAAN KE RAB</span><h3>Pekerjaan hasil turunan</h3><p>A mengisi pekerjaan utama. B, C1, dan C2 opsional ke item RAB lain.</p></div><div class="structural-output-link primary"><span class="structural-output-code">A</span><div><strong>${esc(calculated.outputs[0]?.label||'Hasil utama')}</strong><small>${esc(optionLabel(selectedWork()))}</small></div></div>${definitions.map((definition,index)=>{const value=model.links?.[definition.key]||'',linked=work.find(item=>item.id===value),code=index===0?'B':`C${index}`;return `<div class="structural-output-link"><span class="structural-output-code">${code}</span><label><strong>${esc(definition.group)}</strong><small>${esc(definition.label)}</small><select data-structural-link="${definition.key}"><option value="">Tidak dihubungkan</option>${work.filter(item=>item.id!==selectedWork().id).map(item=>`<option value="${esc(item.id)}" ${item.id===value?'selected':''}>${esc(optionLabel(item))}</option>`).join('')}</select></label>${linked&&!ahsReady(linked)?`<div class="quantity-ahs-warning compact" role="alert">${warningIcon}<span>AHS/satuan belum lengkap.</span><button type="button" class="button subtle" data-structural-pick-ahs="${esc(linked.id)}">Pilih AHS</button></div>`:''}</div>`;}).join('')}</section>`;
 }
 function renderResults(){
  try{
   model=read();const calculated=calculateStructuralQuantity(model);
   $('#structural-results').innerHTML=calculated.outputs.map(row=>`<article><span>${esc(row.label)}</span><strong>${fmt(row.value)} <small>${esc(row.unit)}</small></strong></article>`).join('');
   $('#structural-formulas').innerHTML=calculated.outputs.map(row=>`<div><strong>${esc(row.label)}</strong><span>${esc(row.formula)}</span>${row.note?`<small>${esc(row.note)}</small>`:''}</div>`).join('');
   try{const target=structuralTargetForUnit(model,selectedWork().unit);$('#structural-target').className='structural-target compatible';$('#structural-target').innerHTML=`<strong>Hasil sesuai satuan RAB</strong><span>${esc(target.output.label)} → ${fmt(target.total)} ${esc(target.unit)}</span><small>Klik Perbarui Volume setelah disimpan.</small>`;}catch(error){$('#structural-target').className='structural-target warning';$('#structural-target').innerHTML=`${warningIcon}<div><strong>Hasil tetap dapat disimpan</strong><span>${esc(error.message)}</span></div>`;}
   renderLinks(calculated);$('#structural-sketch').innerHTML=buildStructuralPreview(model.template,model.inputs,model.formworkFaces);$('#structural-error').textContent='';
  }catch(error){$('#structural-results').innerHTML='<div class="structural-result-empty">Lengkapi input untuk melihat hasil.</div>';$('#structural-formulas').innerHTML='';$('#structural-target').innerHTML='';$('#structural-output-links').innerHTML='';$('#structural-error').textContent=error.message;}
 }
 function renderFields(){
  const template=structuralTemplates[$('#structural-template').value],source=model.template===$('#structural-template').value?model:newStructuralQuantity($('#structural-template').value);model=source;
  $('#structural-input-title').textContent=template.label;$('#structural-description').textContent=template.description;$('#structural-label').value=source.label;
  $('#structural-fields').innerHTML=template.fields.map(f=>{const isM=f.unit==='m',unitLabel=isM?'cm':f.unit,val=isM?Math.round(Number(source.inputs[f.key])*10000)/100:source.inputs[f.key],minVal=isM?Math.round(Number(f.min)*10000)/100:f.min,maxVal=isM?Math.round(Number(f.max)*10000)/100:f.max;return `<label><span>${esc(f.label)}</span><span class="structural-input"><input type="number" min="${minVal}" max="${maxVal}" step="${f.step}" value="${val}" required data-structural-field="${f.key}" aria-label="${esc(f.label)}"><small>${esc(unitLabel)}</small></span></label>`;}).join('');
  $('#structural-formwork').innerHTML=template.formworkFaces?.length?`<fieldset class="structural-formwork-options"><legend>Bidang bekisting yang digunakan</legend><div class="structural-face-options">${template.formworkFaces.map(face=>`<label><input type="checkbox" data-formwork-face="${face.key}" ${source.formworkFaces.includes(face.key)?'checked':''}><span>${esc(face.label)}</span></label>`).join('')}</div></fieldset>`:'';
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
