"""Integrate verified 2026 gross material prices from ssh Provinsi Jawa Barat 2026.xlsx
into regional-price-catalog.json, price-source-register.json, price-database.zip (SQLite),
price-database-summary.json, and harga-terverifikasi-2026.csv.
"""
import collections
import csv
import hashlib
import json
import pathlib
import re
import sqlite3
import tempfile
import zipfile
import openpyxl

REPO = pathlib.Path(__file__).resolve().parents[1]
OUT = REPO / 'public/data'
REPORTS = REPO / 'public/reports'
SSH_XLSX = pathlib.Path('/working_dir/c_62c0f66cf5ec8db2/downloads/ssh_jabar_2026.xlsx')

SOURCE_ID = '18F8VHhK-jRbw80nrbPLQ5mel-wZ0sRaw'
SOURCE_TITLE = 'ssh Provinsi Jawa Barat 2026.xlsx'
SOURCE_URL = f'https://drive.google.com/file/d/{SOURCE_ID}/view'

JABAR_15 = {
    'Kabupaten Bandung', 'Kabupaten Bandung Barat', 'Kabupaten Bekasi', 'Kabupaten Bogor',
    'Kabupaten Cirebon', 'Kabupaten Indramayu', 'Kabupaten Karawang', 'Kabupaten Kuningan',
    'Kabupaten Majalengka', 'Kabupaten Purwakarta', 'Kabupaten Subang', 'Kabupaten Sumedang',
    'Kota Bekasi', 'Kota Bogor', 'Kota Cirebon',
}

# Curated QS-verified mapping: normalized SSH URAIAN -> (inventory norm names, norm unit, min_sane, max_sane, override_local_2026_outliers)
CURATED = {
    'bata merah': (['bata merah'], 'buah', 400, 3500, False),
    'semen warna': (['semen warna'], 'kg', 8000, 40000, False),
    'kayu klas i': (['kayu kelas i', 'kayu klas i'], 'm3', 3000000, 18000000, False),
    'kayu klas ii': (['kayu kelas ii', 'kayu klas ii'], 'm3', 2000000, 15000000, False),
    'kayu klas iii': (['kayu kelas iii', 'kayu klas iii'], 'm3', 1500000, 10000000, False),
    'engsel': (['engsel pintu'], 'buah', 10000, 75000, True),
    'door closer': (['door closer'], 'buah', 100000, 600000, False),
    'slot tanam': (['slot tanam'], 'buah', 25000, 200000, False),
    'kait angin': (['kait angin'], 'buah', 5000, 60000, False),
    'grendel': (['grendel'], 'buah', 5000, 60000, False),
    'triplek t. 3 mm': (['triplek 3 mm', 'tripleks 3 mm', 'plywood 3 mm'], 'lembar', 35000, 120000, False),
    'triplex t. 4 mm': (['triplek 4 mm', 'tripleks 4 mm', 'plywood 4 mm'], 'lembar', 45000, 150000, False),
    'triplex t. 9 mm': (['triplek 9 mm', 'tripleks 9 mm', 'plywood 9 mm'], 'lembar', 90000, 260000, False),
    'kaca polos 3 mm': (['kaca polos 3 mm', 'kaca polos tebal 3 mm'], 'm2', 80000, 350000, False),
    'kaca polos 5 mm': (['kaca polos 5 mm', 'kaca polos tebal 5 mm'], 'm2', 120000, 500000, False),
    'kaca polos 8 mm': (['kaca polos 8 mm', 'kaca polos tebal 8 mm'], 'm2', 200000, 750000, False),
    'plamir kayu': (['plamir kayu'], 'kg', 20000, 150000, False),
    'meni kayu': (['meni kayu'], 'kg', 20000, 120000, False),
    'thinner': (['thinner'], 'liter', 15000, 90000, False),
    'kuas cat tembok': (['kuas'], 'buah', 5000, 55000, True),
    'plamir tembok': (['plamir tembok', 'plamur tembok'], 'kg', 15000, 120000, False),
    'lem kayu': (['lem kayu'], 'kg', 10000, 120000, False),
    'seal tape': (['sealtape', 'seal tape'], 'buah', 2000, 20000, False),
    'minyak bekisting': (['minyak bekisting'], 'liter', 10000, 80000, False),
    'wastafel': (['wastafel'], 'unit', 150000, 2500000, False),
    'kloset duduk': (['kloset duduk'], 'unit', 500000, 5000000, False),
    'kloset jongkok': (['kloset jongkok'], 'unit', 150000, 1500000, False),
    'urinoir': (['urinoir'], 'unit', 600000, 5000000, False),
    'shower spray': (['shower spray'], 'unit', 50000, 450000, False),
    'shower set': (['shower set'], 'unit', 100000, 1000000, False),
    'floordrain': (['floor drain', 'waterdrain'], 'buah', 15000, 150000, False),
    'gypsumboard t. 9 mm': (['gypsum board 9 mm', 'gypsumboard 9 mm', 'papan gypsum 9 mm'], 'lembar', 40000, 130000, False),
    'kawat beton': (['kawat beton', 'kawat bendrat'], 'kg', 12000, 45000, False),
    'saklar tunggal': (['saklar tunggal'], 'buah', 8000, 60000, False),
    'saklar ganda': (['saklar ganda'], 'buah', 10000, 80000, False),
    'isolasi kabel listrik': (['isolasi'], 'buah', 4000, 30000, False),
}

# Known extreme-spread audit notes for remaining outliers not covered by SSH Jabar 2026

# QS-verified unit breakdowns for bulk/packaged rows in ssh_jabar_2026.xlsx where unit column states base unit:
# key (norm URAIAN) -> list of (target_inv_names, target_norm_unit, factor, min_src, max_src, reason)
UNIT_BREAKDOWNS = {
    'kabel nym 2x2 5 mm2': [
        (['kabel nym 2x2.5 mm2'], 'm', 0.02, 350000, 1400000, 'Breakdown kemasan 1 rol kabel NYM = 50 m (faktor 1/50 = 0,02) ke satuan meter'),
    ],
    'kabel nym 3x2 5 mm2': [
        (['kabel nym 3x2.5 mm2', 'kabel nym 3 x 2 5 mm2', 'kabel nym 3 x 2.5 mm2', 'kabel nym 3 x 2.5mm'], 'm', 0.02, 500000, 1800000, 'Breakdown kemasan 1 rol kabel NYM = 50 m (faktor 1/50 = 0,02) ke satuan meter'),
    ],
    'bata beton ringan': [
        (['bata ringan tebal 10 cm'], 'buah', 0.012, 350000, 900000, 'Breakdown 1 m³ bata ringan (dimensi 60×20×10 cm = 0,012 m³/buah; 83,33 buah/m³)'),
        (['bata ringan tebal 7 5 cm'], 'buah', 0.009, 350000, 900000, 'Breakdown 1 m³ bata ringan (dimensi 60×20×7,5 cm = 0,009 m³/buah; 111,11 buah/m³)'),
    ],
    'kawat beton': [
        (['kawat beton'], 'kg', 0.05, 300000, 600000, 'Breakdown kemasan 1 gulung kawat bendrat = 20 kg (faktor 1/20 = 0,05) ke satuan kg'),
    ],
    'besi beton polos diameter 12mm': [
        (['besi beton polos', 'besi beton'], 'kg', 1.0 / (0.006165 * 12 * 12 * 12), 90000, 220000, 'Breakdown 1 batang besi polos Ø12 mm panjang 12 m (berat SNI 2052:2017 = 10,653 kg/batang) ke satuan kg'),
    ],
}

AUDIT_FLAGS = {
    ('Kota Bekasi', 'pasir pasang'): 'Catatan Audit QS v5.17.0.0: nominal sumber (Rp 790.000/m³) jauh di atas rata-rata pasar Jabodetabek; periksa ulang satuan/spesifikasi asli Kepwal sebelum finalisasi HPS.',
    ('Kota Bekasi', 'bilik bambu'): 'Catatan Audit QS v5.17.0.0: nominal sumber (Rp 110.000/m²) terindikasi harga per lembar/gulung; verifikasi satuan asli Kepwal sebelum finalisasi HPS.',
    ('Kabupaten Karawang', 'cutter baja beton'): 'Catatan Audit QS v5.17.0.0: tarif sewa mesin bar cutter listrik/hidrolik harian (berbeda kelas dengan alat manual pada Jurnal).',
    ('Kabupaten Karawang', 'bender baja beton'): 'Catatan Audit QS v5.17.0.0: tarif sewa mesin bar bender listrik harian (berbeda kelas dengan alat manual pada Jurnal).',
    ('Kabupaten Purwakarta', 'kayu kelas iii'): 'Catatan Audit QS v5.18.0.0: nominal sumber (Rp 6.772.900/m³) jauh di atas rata-rata pasar kayu kelas III (Rp 1,6–3,5 jt/m³); terindikasi kelas I/II atau salah kelompok pada SSH.',
    ('Kabupaten Kuningan', 'kuas'): 'Catatan Audit QS v5.18.0.0: nominal sumber (Rp 48.000/buah) di atas rata-rata pasar kuas standar; periksa ukuran/satuan paket asli pada SSH.',
}


def norm(s):
    s = str(s or '').replace('\n', ' ').lower().strip()
    s = re.sub(r'[^a-z0-9./"\']+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def norm_u(u):
    u = str(u or '').lower().strip().replace(' ', '')
    return {'bh': 'buah', 'pcs': 'buah', 'ltr': 'liter', 'lbr': 'lembar', 'btg': 'batang', 'm1': 'm', "m'": 'm'}.get(u, u)


def make_record_id(identity, ev_id):
    return hashlib.sha256(f'{identity}\0{ev_id}'.encode('utf-8')).hexdigest()[:24]


def main():
    inventory = json.load(open(REPORTS / 'inventaris-sumber-daya-harga.json', encoding='utf-8'))['resources']
    publication = json.load(open(OUT / 'regional-price-catalog.json', encoding='utf-8'))
    records = publication['records']

    inv_idx = collections.defaultdict(list)
    for r in inventory:
        if r['group'] == 'Bahan':
            inv_idx[(norm(r['name']), norm_u(r['unit']))].append(r)

    # Index existing records by (identity, region, subRegion)
    rec_by_key = {(r['identity'], r['region'], r['subRegion']): i for i, r in enumerate(records)}

    wb = openpyxl.load_workbook(SSH_XLSX, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = list(ws.iter_rows(values_only=True))[1:]

    stats = collections.Counter()
    new_source_rows = []
    replaced_old_ids = {}  # old_record_id -> new_record (in case any regionalReference pointed to old_record_id)

    for row_num, r in enumerate(rows, start=2):
        sub = str(r[5] or '').strip()
        if sub not in JABAR_15:
            continue
        u_key = norm(r[4])
        if u_key not in CURATED:
            continue
        aliases, exp_u, lo, hi, override_outlier = CURATED[u_key]
        if norm_u(r[6]) != exp_u:
            continue
        harga = r[7]
        if not isinstance(harga, (int, float)) or harga < lo or harga > hi:
            stats['rejected_outlier'] += 1
            continue
        harga_val = int(round(harga)) if float(harga).is_integer() else round(float(harga), 2)
        uraian_clean = str(r[4] or '').replace('\n', ' ').strip()
        sat_clean = str(r[6] or '').strip()
        kode_barang = str(r[3] or '').strip()
        id_ssh = str(r[2] or '').strip()
        locator = f'Sheet 1 baris {row_num} (ID {id_ssh})'

        for alias in aliases:
            for inv_r in inv_idx.get((alias, exp_u), []):
                ident = inv_r['identity']
                key = (ident, 'Jawa Barat', sub)
                ex_idx = rec_by_key.get(key)
                ex = records[ex_idx] if ex_idx is not None else None

                action = None
                if ex is None:
                    action = 'new'
                elif ex.get('regionalReference'):
                    action = 'replace_donor'
                elif ex.get('sourceYear', 0) < 2026:
                    action = 'upgrade_old'
                elif override_outlier and ex.get('price', 0) > hi:
                    action = 'fix_outlier'
                elif override_outlier and u_key == 'kuas cat tembok' and sub == 'Kota Bekasi' and ex.get('price', 0) >= 45000:
                    action = 'fix_outlier'
                elif override_outlier and u_key == 'engsel' and sub == 'Kabupaten Karawang' and ex.get('price', 0) >= 75000:
                    action = 'fix_outlier'
                else:
                    stats['kept_local_2026'] += 1
                    continue

                ev_id = f'ssh-jabar-2026:{row_num}:{sub}'
                evidence = {
                    'id': ev_id,
                    'sourceId': SOURCE_ID,
                    'sourceTitle': SOURCE_TITLE,
                    'sourceUrl': SOURCE_URL,
                    'sourceCode': kode_barang,
                    'locator': locator,
                    'page': row_num,
                    'name': uraian_clean,
                    'specification': sub,
                    'unit': sat_clean,
                    'sourcePrice': harga_val,
                    'sourceYear': 2026,
                    'region': 'Jawa Barat',
                    'subRegion': sub,
                    'sourceLocality': sub,
                    'group': 'Bahan',
                    'authority': 'regional-regulation',
                    'reviewed': True,
                    'tax': {'included': True, 'effectivePercent': 11},
                }
                rec_id = make_record_id(ident, ev_id)
                replaces = list(ex.get('replaces') or []) if ex else []
                if ex and (ex['id'] != rec_id or ex['price'] != harga_val):
                    if not any(x['id'] == ex['id'] and x['price'] == ex['price'] for x in replaces):
                        replaces.append({'id': ex['id'], 'price': ex['price']})

                source_text = (
                    f'{SOURCE_TITLE} · {locator} · Jawa Barat/{sub} · harga sumber Rp {harga_val} per {sat_clean}; '
                    f'tahun sumber 2026, basis 2026. {SOURCE_URL}'
                )[:2000]
                remarks = (
                    'Harga bruto sumber dipertahankan termasuk PPN efektif 11% tanpa pengurangan. '
                    'PPN kontrak RAB dihitung terpisah sesuai lingkup kontrak. '
                    'Harga standar/batas tertinggi sumber; tetap dapat diedit. '
                    'TKDN belum ditetapkan tanpa produk/sertifikat yang cocok.'
                )
                new_rec = {
                    'id': rec_id,
                    'replaces': replaces,
                    'identity': ident,
                    'name': inv_r['name'],
                    'group': 'Bahan',
                    'unit': inv_r['unit'],
                    'region': 'Jawa Barat',
                    'subRegion': sub,
                    'basisYear': 2026,
                    'priceKind': 'source-price',
                    'intendedUseYear': 2027,
                    'sourceYear': 2026,
                    'price': harga_val,
                    'status': 'verified',
                    'sourceText': source_text,
                    'remarks': remarks,
                    'evidence': evidence,
                    'escalation': None,
                    'matching': 'SSH Provinsi Jawa Barat 2026 per Kabupaten/Kota; nama, satuan, dan rentang kewajaran terverifikasi',
                    'duplicates': 1,
                }

                if ex_idx is not None:
                    replaced_old_ids[ex['id']] = new_rec
                    records[ex_idx] = new_rec
                else:
                    rec_by_key[key] = len(records)
                    records.append(new_rec)
                new_source_rows.append(evidence)
                stats[action] += 1

    # Apply QS-verified unit breakdowns (m3->buah, rol->m, gulung->kg, batang 12m->kg)
    for row_num, r in enumerate(rows, start=2):
        sub = str(r[5] or '').strip()
        if sub not in JABAR_15:
            continue
        u_key = norm(r[4])
        if u_key not in UNIT_BREAKDOWNS:
            continue
        harga = r[7]
        if not isinstance(harga, (int, float)):
            continue
        harga_src = int(round(harga)) if float(harga).is_integer() else round(float(harga), 2)
        uraian_clean = str(r[4] or '').replace('\n', ' ').strip()
        sat_clean = str(r[6] or '').strip()
        kode_barang = str(r[3] or '').strip()
        id_ssh = str(r[2] or '').strip()
        locator = f'Sheet 1 baris {row_num} (ID {id_ssh})'

        for target_names, target_u, factor, min_src, max_src, reason in UNIT_BREAKDOWNS[u_key]:
            if harga_src < min_src or harga_src > max_src:
                continue
            harga_conv = round(harga_src * factor, 2)
            for alias in target_names:
                for inv_r in inv_idx.get((alias, target_u), []):
                    ident = inv_r['identity']
                    key = (ident, 'Jawa Barat', sub)
                    ex_idx = rec_by_key.get(key)
                    ex = records[ex_idx] if ex_idx is not None else None
                    if ex is None:
                        action = 'breakdown_new'
                    elif ex.get('regionalReference'):
                        action = 'breakdown_replace_donor'
                    elif ex.get('sourceYear', 0) < 2026:
                        action = 'breakdown_upgrade_old'
                    else:
                        continue

                    ev_id = f'ssh-jabar-2026-conv:{row_num}:{sub}:{target_u}:{inv_r["name"]}'
                    evidence = {
                        'id': ev_id,
                        'sourceId': SOURCE_ID,
                        'sourceTitle': SOURCE_TITLE,
                        'sourceUrl': SOURCE_URL,
                        'sourceCode': kode_barang,
                        'locator': locator,
                        'page': row_num,
                        'name': uraian_clean,
                        'specification': sub,
                        'unit': sat_clean,
                        'matchUnit': inv_r['unit'],
                        'unitConversion': {'factor': factor, 'reason': reason},
                        'sourcePrice': harga_src,
                        'sourceYear': 2026,
                        'region': 'Jawa Barat',
                        'subRegion': sub,
                        'sourceLocality': sub,
                        'group': 'Bahan',
                        'authority': 'regional-regulation',
                        'reviewed': True,
                        'tax': {'included': True, 'effectivePercent': 11},
                    }
                    rec_id = make_record_id(ident, ev_id)
                    replaces = list(ex.get('replaces') or []) if ex else []
                    if ex and (ex['id'] != rec_id or ex['price'] != harga_conv):
                        if not any(x['id'] == ex['id'] and x['price'] == ex['price'] for x in replaces):
                            replaces.append({'id': ex['id'], 'price': ex['price']})

                    source_text = (
                        f'{SOURCE_TITLE} · {locator} · Jawa Barat/{sub} · harga sumber Rp {harga_src} per {sat_clean} '
                        f'({reason}); tahun sumber 2026, basis 2026. {SOURCE_URL}'
                    )[:2000]
                    remarks = (
                        f'{reason}. Harga bruto sumber dipertahankan termasuk PPN efektif 11% tanpa pengurangan. '
                        'PPN kontrak RAB dihitung terpisah sesuai lingkup kontrak. '
                        'Harga standar/batas tertinggi sumber; tetap dapat diedit. '
                        'TKDN belum ditetapkan tanpa produk/sertifikat yang cocok.'
                    )
                    new_rec = {
                        'id': rec_id,
                        'replaces': replaces,
                        'identity': ident,
                        'name': inv_r['name'],
                        'group': 'Bahan',
                        'unit': inv_r['unit'],
                        'region': 'Jawa Barat',
                        'subRegion': sub,
                        'basisYear': 2026,
                        'priceKind': 'estimate',
                        'intendedUseYear': 2027,
                        'sourceYear': 2026,
                        'price': harga_conv,
                        'status': 'verified',
                        'sourceText': source_text,
                        'remarks': remarks,
                        'evidence': evidence,
                        'escalation': None,
                        'matching': f'SSH Provinsi Jawa Barat 2026 ({reason})',
                        'duplicates': 1,
                    }
                    if ex_idx is not None:
                        replaced_old_ids[ex['id']] = new_rec
                        records[ex_idx] = new_rec
                    else:
                        rec_by_key[key] = len(records)
                        records.append(new_rec)
                    new_source_rows.append(evidence)
                    stats[action] += 1

    # Repair any remaining regionalReference records whose sourceRecordId was just upgraded
    ref_repointed = 0
    for r in records:
        ref = r.get('regionalReference')
        if ref and ref.get('sourceRecordId') in replaced_old_ids:
            src = replaced_old_ids[ref['sourceRecordId']]
            ref['sourceRecordId'] = src['id']
            r['price'] = src['price']
            r['sourceYear'] = src['sourceYear']
            r['evidence'] = src['evidence']
            r['escalation'] = None
            note = f"Estimasi harga {r['region']}/{r['subRegion']} dengan acuan {src['region']}/{src['subRegion']}; bukan survei harga setempat. Dipakai karena belum ada pasangan harga lokal yang sesuai. Disetujui pengguna 21 November 2026."
            r['sourceText'] = (note + ' ' + src['sourceText'])[:2000]
            r['remarks'] = note + ' ' + src['remarks']
            ref_repointed += 1

    # Add QS audit warning remarks on remaining known extreme-spread outliers and sync any dependent regionalReference
    audit_flagged = 0
    flagged_src_ids = {}
    for r in records:
        if r.get('regionalReference'):
            continue
        flag = AUDIT_FLAGS.get((r['subRegion'], norm(r['name'])))
        if flag and flag not in r.get('remarks', ''):
            r['remarks'] = (r.get('remarks', '').rstrip() + ' ' + flag).strip()
            flagged_src_ids[r['id']] = flag
            audit_flagged += 1
    for r in records:
        ref = r.get('regionalReference')
        if ref and ref.get('sourceRecordId') in flagged_src_ids:
            flag = flagged_src_ids[ref['sourceRecordId']]
            if flag not in r.get('remarks', ''):
                r['remarks'] = (r.get('remarks', '').rstrip() + ' ' + flag).strip()

    # Recompute publication summary
    by_region = {}
    for r in records:
        rk = f"{r['region']}/{r['subRegion']}"
        by_region[rk] = by_region.get(rk, 0) + 1
    publication['preparedOn'] = '2026-12-20'
    publication['summary']['verifiedPrices'] = len(records)
    publication['summary']['resourcesWithPrice'] = len({r['identity'] for r in records})
    publication['summary']['regionalReferences'] = sum(1 for r in records if r.get('regionalReference'))
    publication['summary']['byRegion'] = dict(sorted(by_region.items()))
    publication['records'] = records

    json.dump(publication, open(OUT / 'regional-price-catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    # Update price-source-register.json
    register = json.load(open(OUT / 'price-source-register.json', encoding='utf-8'))
    if not any(s.get('id') == SOURCE_ID for s in register['sources']):
        register['sources'].append({
            'id': SOURCE_ID,
            'title': SOURCE_TITLE,
            'url': SOURCE_URL,
            'type': 'xlsx',
            'region': 'Jawa Barat',
            'year': 2026,
            'status': 'Integrasi harga bruto 2026 per Kabupaten/Kota (terverifikasi rentang kewajaran QS)',
            'databaseRows': len(new_source_rows),
            'automaticPrices': sum(1 for r in records if r['evidence']['sourceId'] == SOURCE_ID),
        })
    else:
        for s in register['sources']:
            if s.get('id') == SOURCE_ID:
                s['databaseRows'] = len(new_source_rows)
                s['automaticPrices'] = sum(1 for r in records if r['evidence']['sourceId'] == SOURCE_ID)
    json.dump(register, open(OUT / 'price-source-register.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    # Update price-database.zip (SQLite) in place preserving existing source_prices & adding new source + refreshed prices table
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = pathlib.Path(tmp)
        with zipfile.ZipFile(OUT / 'price-database.zip', 'r') as zin:
            zin.extract('price-database.sqlite', tmp_path)
            readme_bytes = zin.read('README.txt')
        db_path = tmp_path / 'price-database.sqlite'
        db = sqlite3.connect(db_path)
        db.execute('PRAGMA foreign_keys=ON')

        # Insert new source document if absent
        db.execute(
            'INSERT OR IGNORE INTO sources VALUES(?,?,?,?)',
            (SOURCE_ID, SOURCE_TITLE, SOURCE_URL, 'xlsx'),
        )
        # Insert new source_prices rows
        for r in new_source_rows:
            rkey = hashlib.sha256(
                json.dumps(
                    [r['sourceId'], r['locator'], r['name'], r.get('specification'), r['unit'],
                     r['sourcePrice'], r.get('sourceYear'), r['region'], r['subRegion'],
                     r.get('matchUnit'), r.get('unitConversion'), r.get('matchNames')],
                    ensure_ascii=False, sort_keys=True
                ).encode('utf-8')
            ).hexdigest()[:24]
            extra = {k: v for k, v in r.items() if k not in [
                'sourceTitle', 'sourceUrl', 'id', 'sourceId', 'locator', 'page', 'name',
                'specification', 'unit', 'sourcePrice', 'sourceYear', 'region', 'subRegion',
                'sourceLocality', 'group', 'reviewed', 'tax', 'unitConversion'
            ]}
            db.execute(
                'INSERT OR REPLACE INTO source_prices VALUES(' + ','.join('?' * 18) + ')',
                (rkey, r['sourceId'], r['id'], r['locator'], r.get('page'), r['name'],
                 r.get('specification'), r['unit'], r['sourcePrice'], r.get('sourceYear'),
                 r['region'], r['subRegion'], r.get('sourceLocality'), r.get('group'),
                 int(bool(r.get('reviewed'))), json.dumps(r.get('tax'), ensure_ascii=False),
                 json.dumps(r.get('unitConversion'), ensure_ascii=False),
                 json.dumps(extra, ensure_ascii=False, separators=(',', ':'))),
            )

        # Refresh prices table cleanly from updated regional-price-catalog.json
        db.execute('DELETE FROM prices')
        for r in records:
            db.execute(
                'INSERT INTO prices VALUES(' + ','.join('?' * 14) + ')',
                (r['id'], r['identity'], r['region'], r['subRegion'], r['price'], r['basisYear'],
                 r['sourceYear'], r['priceKind'], r['evidence']['sourceId'], r['evidence']['locator'],
                 json.dumps(r['evidence'], ensure_ascii=False),
                 json.dumps(r['escalation'], ensure_ascii=False),
                 r['remarks'],
                 json.dumps(r.get('regionalReference'), ensure_ascii=False)),
            )

        source_docs_cnt = db.execute('SELECT COUNT(*) FROM sources').fetchone()[0]
        source_prices_cnt = db.execute('SELECT COUNT(*) FROM source_prices').fetchone()[0]
        resources_cnt = db.execute('SELECT COUNT(*) FROM resources').fetchone()[0]

        old_summary = json.load(open(OUT / 'price-database-summary.json', encoding='utf-8'))
        summary = dict(
            old_summary,
            preparedOn='2026-12-20',
            sourceDocuments=source_docs_cnt,
            sourcePriceRows=source_prices_cnt,
            resourceIdentities=resources_cnt,
            automaticPrices=len(records),
            regionalReferences=sum(1 for r in records if r.get('regionalReference')),
            pricedIdentities=len({r['identity'] for r in records}),
            byRegion=publication['summary']['byRegion'],
            byGroup=dict(collections.Counter(r['group'] for r in records)),
        )
        for k, v in summary.items():
            db.execute('INSERT OR REPLACE INTO metadata VALUES(?,?)', (k, json.dumps(v, ensure_ascii=False)))

        assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
        assert not db.execute('PRAGMA foreign_key_check').fetchall()
        db.commit()
        db.execute('VACUUM')
        db.close()

        json.dump(summary, open(OUT / 'price-database-summary.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        with zipfile.ZipFile(OUT / 'price-database.zip', 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
            for name, content in [
                ('price-database.sqlite', db_path.read_bytes()),
                ('README.txt', readme_bytes),
                ('summary.json', json.dumps(summary, ensure_ascii=False, indent=2).encode('utf-8')),
            ]:
                info = zipfile.ZipInfo(name, (2026, 12, 20, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                zout.writestr(info, content)

    # Regenerate CSV report
    with open(REPORTS / 'harga-terverifikasi-2026.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['Sumber daya', 'Kelompok', 'Satuan', 'Region', 'Sub Region', 'Harga acuan bruto sumber',
                    'Tahun basis', 'Dokumen sumber', 'Halaman/baris', 'Harga sumber', 'Satuan sumber', 'Catatan'])
        for r in records:
            w.writerow([r['name'], r['group'], r['unit'], r['region'], r['subRegion'], r['price'],
                        r['basisYear'], r['evidence']['sourceTitle'], r['evidence']['locator'],
                        r['evidence']['sourcePrice'], r['evidence']['unit'], r['remarks']])

    print(json.dumps({
        'stats': dict(stats),
        'ref_repointed': ref_repointed,
        'audit_flagged': audit_flagged,
        'total_records': len(records),
        'priced_identities': summary['pricedIdentities'],
        'regional_references': summary['regionalReferences'],
        'source_documents': source_docs_cnt,
    }, indent=2))


if __name__ == '__main__':
    main()
