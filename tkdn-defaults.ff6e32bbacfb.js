// Fast QS TKDN default helper (user-triggered, explicit assumption; never fabricates P3DN certificates).
import { resources, resourceMetadata, setResourceMetadata } from './rab-core.ff6e32bbacfb.js';

const NATURAL_MATERIAL_PATTERN = /^(?:air(?:\s+(?:kerja|bersih|tawar|laut|minum))?|pasir(?:\s+(?:pasang|beton|urug|kali|gunung|sungai|kasar|halus|darat|silika|batu))?|batu\s+(?:kali|belah|gunung|pecah|bulat|boulder|koral|kerikil|alam|andesit|granit|kapur|apung|karang)|kerikil|koral|sirtu|agregat\s+(?:kasar|halus|kelas\s+[abc]|pecah|alam)|tanah\s+(?:urug|timbun|timbunan|liat|merah|subur|biasa|padas)|bambu(?:\s|$)|dolken(?:\s|$)|ijuk(?:\s|$)|kayu\s+(?:gelam|bakar|bulat|cerucuk)|rumput(?:\s|$)|kapur\s+(?:padam|tohor|tulis)|trass(?:\s|$)|pozzolan(?:\s|$)|abu\s+batu|makadam|base\s+course)/i;

const MANUFACTURED_EXCLUDE_PATTERN = /\b(?:semen|portland|aspal|bitumen|emulsi|baja|besi|wiremesh|pvc|hdpe|upvc|cpvc|fiber|fiberglass|geosintetik|geotekstil|geomembran|geogrid|cat|thinner|epoksi|epoxy|resin|admixture|aditif|plasticizer|grout|sealant|waterstop|kabel|lampu|pompa|valve|pipa|kaca|aluminium|alumunium|stainless|keramik|granit\s+tile|marmer\s+impor|paku|baut|mur|sekrup|elektroda|las|kawat|bronjong|panel|box|mcc|plc|inverter|solar\s+panel|baterai)\b/i;

export function classifyResourceTkdn(component) {
  const group = String(component?.group || '').trim();
  const name = String(component?.name || '').replace(/\s+/g, ' ').trim();
  if (group === 'Tenaga kerja') {
    return {
      category: 'local-labor',
      suggestedKdn: 100,
      basis: 'Asumsi QS cepat: tenaga kerja lokal (WNI) — bukan sertifikat produk P3DN; dapat diedit per proyek.'
    };
  }
  if (group === 'Bahan' && NATURAL_MATERIAL_PATTERN.test(name) && !MANUFACTURED_EXCLUDE_PATTERN.test(name)) {
    return {
      category: 'natural-material',
      suggestedKdn: 100,
      basis: 'Asumsi QS cepat: material alam/Galian C lokal — bukan sertifikat produk P3DN; verifikasi sumber lokasi.'
    };
  }
  if (group === 'Peralatan') {
    return {
      category: 'equipment',
      suggestedKdn: null,
      basis: 'Peralatan/sewa alat: nilai KDN bergantung pada kepemilikan/asal alat (isi manual sesuai bukti sewa).'
    };
  }
  return {
    category: 'manufactured',
    suggestedKdn: null,
    basis: 'Material pabrikan/spesifik: rujuk sertifikat P3DN Kemenperin (lihat laporan Kandidat TKDN).'
  };
}

export function applyQuickTkdn(project, { overwrite = false } = {}) {
  const list = resources(project);
  const summary = {
    total: list.length,
    filledLabor: 0,
    filledNatural: 0,
    skippedExisting: 0,
    skippedManual: 0,
    pendingManufactured: 0,
    pendingEquipment: 0
  };
  for (const c of list) {
    const meta = resourceMetadata(project, c);
    const manual = Array.isArray(meta.catalogManual) ? meta.catalogManual : [];
    const cls = classifyResourceTkdn(c);
    if (cls.suggestedKdn == null) {
      if (cls.category === 'equipment') summary.pendingEquipment++;
      else summary.pendingManufactured++;
      continue;
    }
    if (!overwrite && meta.kdn != null && String(meta.kdn).trim() !== '') {
      summary.skippedExisting++;
      continue;
    }
    if (!overwrite && manual.includes('kdn')) {
      summary.skippedManual++;
      continue;
    }
    setResourceMetadata(project, c.key, 'kdn', `${cls.suggestedKdn}%`);
    if (!manual.includes('remarks') && !String(meta.remarks || '').includes('Asumsi QS cepat')) {
      const prev = String(meta.remarks || '').trim();
      const note = (prev ? `${prev} ` : '') + cls.basis;
      setResourceMetadata(project, c.key, 'remarks', note.slice(0, 4000));
    }
    if (cls.category === 'local-labor') summary.filledLabor++;
    else summary.filledNatural++;
  }
  return summary;
}
