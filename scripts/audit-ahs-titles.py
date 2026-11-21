"""Reconcile every catalogue title with full source headings / PDF TOC cells.

Run without --apply to inspect the audit; --apply changes titles only.
PDF evidence and previous names are retained for review and safe migration.
"""
import argparse
import bisect
import collections
import csv
import hashlib
import importlib.util
import json
import re
import sys
from pathlib import Path

import fitz

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'public/data'
REPORTS = ROOT / 'public/reports'
CACHE = Path('/tmp/ahsp-title-toc-cache')
spec = importlib.util.spec_from_file_location('extract_ahs', ROOT / 'scripts/extract-ahs.py')
extract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extract)

def clean(value):
    return re.sub(r'\s+', ' ', value or '').strip()

def normcode(value):
    return re.sub(r'\s+', '', value).rstrip('.')

def table_label(text):
    return bool(re.match(r'^(?:No\.?\s|Harga(?:\s+Satuan)?(?:\s+Jumlah|$)|Jumlah(?:\s+Harga|$)|(?:Uraian|Kode|Satuan|Koefisien|PERKIRAAN|KOMPONEN)\b)', text, re.I))

def body_paragraph(text):
    return bool(re.match(r'^(?:Jenis\s*:|Lokasi\s*:|Tujuan\s*:|Semua tipe mutu|Diasumsikan|Pada dasarnya|Pintu air pada|Permasalahan lain|Jembatan Sementara merupakan|Sarana penunjang)', text, re.I))

def heading_title(stream, index, doc):
    page, first = stream[index]
    m = extract.HEAD[doc].match(first)
    lines = [m[2]]
    for p, line in stream[index + 1:]:
        if p != page or not line.strip() or extract.HEAD[doc].match(line):
            break
        # Match table labels as labels, not substrings such as 'No' in 'Nomor'.
        if table_label(clean(line)) or body_paragraph(clean(line)) or re.match(r'^\s*(?:[A-G]\.\s+(?:TENAGA|BAHAN|PERALATAN)|I\.\s+ASUMSI)', line, re.I):
            break
        if re.match(r'^\s*(?:Harga|Jumlah)(?:\s+(?:Satuan|Harga))?\s*$', line, re.I):
            break
        # A pipe diagram sits alongside these subtitles; its diameter label
        # is not part of the job heading.
        if line.strip().startswith('(tersumbat'):
            line = re.split(r'\s{3,}', line.strip())[0]
        lines.append(line.strip())
    return dict(title=clean(' '.join(lines)), page=page, code=m[1], lines=[first] + [x for x in lines[1:]], method='Judul tabel/analisis pada teks tata letak PDF')

def pdf_headings(doc, pages):
    """Read heading typography, excluding overlapping smaller table labels."""
    result = collections.defaultdict(list)
    with fitz.open(ROOT / f'public/documents/{doc}.pdf') as pdf:
        for n in sorted(pages):
            rows = collections.defaultdict(list)
            for block in pdf[n - 1].get_text('dict')['blocks']:
                for line in block.get('lines', []):
                    spans = [s for s in line['spans'] if s['text'].strip()]
                    if not spans:
                        continue
                    largest = max(spans, key=lambda s: s['size'])
                    y = round(largest['origin'][1])
                    rows[y].extend(spans)
            lines = []
            for y, spans in sorted(rows.items()):
                spans.sort(key=lambda s: s['bbox'][0])
                # Body titles are 12 pt bold. A nearby table can overlap their
                # baseline: remove its smaller labels before joining the title.
                bold = [s for s in spans if 'Bold' in s['font'] and s['size'] >= 11]
                if bold:
                    eligible = [s for s in spans if s in bold or re.fullmatch(r'[∅Øøφᴓ]', s['text'].strip()) or (s['size'] < 11 and re.fullmatch(r'[23²³]', s['text'].strip()))]
                    weight = sum(len(s['text'].strip()) for s in bold)
                    total = sum(len(s['text'].strip()) for s in spans if s['size'] >= 11)
                    is_heading = weight / max(total, 1) > .75
                    text = ''
                    previous = None
                    for s in eligible:
                        gap = s['bbox'][0] - previous['bbox'][2] if previous else 0
                        if previous and gap > 2 and not text.endswith(' '):
                            text += ' '
                        text += s['text']
                        previous = s
                    lines.append((y, clean(text), is_heading))
                else:
                    lines.append((y, '', False))
            for i, (y, text, bold) in enumerate(lines):
                m = extract.HEAD[doc].match(text)
                if not bold or not m:
                    continue
                parts = [m[2]]
                last_y = y
                for yy, continuation, valid in lines[i + 1:]:
                    if yy - last_y > 24 or not valid or table_label(continuation) or body_paragraph(continuation) or extract.HEAD[doc].match(continuation):
                        break
                    parts.append(continuation)
                    last_y = yy
                result[(n, normcode(m[1]))].append(dict(title=clean(' '.join(parts)), page=n, code=m[1],
                    lines=[text] + parts[1:], method='Judul tebal pada PDF, dipisahkan dari label tabel dan paragraf', y=y))
    return result

def toc_cells(doc, pages):
    path = ROOT / f'public/documents/{doc}.pdf'
    fingerprint = hashlib.sha256(path.read_bytes()).hexdigest()
    cached = CACHE / f'{doc}-{fingerprint}.json'
    if cached.exists():
        return json.loads(cached.read_text())
    rows = []
    with fitz.open(path) as pdf:
        for n in sorted(pages):
            page = pdf[n - 1]
            for table in page.find_tables().tables:
                for row_index, row in enumerate(table.extract()):
                    # PDF merged cells can appear as 15 columns; retain the
                    # actual populated cells instead of slicing title text.
                    values = [clean(v) for v in row if v is not None]
                    if not any(re.fullmatch('Normatif|Informatif', v, re.I) for v in values):
                        continue
                    ci = 1 if doc == 'iv' else 0
                    ti = 2 if doc in ('iv', 'v') else 1
                    if len(values) <= ti or not values[ci] or not values[ti]:
                        continue
                    rows.append(dict(code=normcode(values[ci]), title=values[ti], page=n,
                                     row=row_index + 1, cells=values, bbox=table.rows[row_index].bbox,
                                     method='Sel uraian utuh pada daftar isi PDF'))
            print(f'TOC {doc} {n}', flush=True)
    CACHE.mkdir(exist_ok=True)
    cached.write_text(json.dumps(rows, ensure_ascii=False))
    return rows

def main():
    args = argparse.ArgumentParser()
    args.add_argument('--apply', action='store_true')
    options = args.parse_args()
    catalog = json.loads((DATA / 'ahs-catalog.json').read_text())
    inventory = json.loads((DATA / 'ahs-inventory.json').read_text())
    previous_path = DATA / 'ahs-title-corrections.json'
    previous = json.loads(previous_path.read_text())['entries'] if previous_path.exists() else {}
    audit = []
    corrections = {}
    for doc in ('iv', 'v', 'vi'):
        pages = json.loads((DATA / f'{doc}.json').read_text())
        stream = [(p, line) for p, text in enumerate(pages, 1) for line in text.splitlines()]
        starts = [i for i, (_, line) in enumerate(stream) if extract.A.match(line)]
        heads = [i for i, (_, line) in enumerate(stream) if extract.HEAD[doc].match(line)]
        full_heads = {i: heading_title(stream, i, doc) for i in heads}
        toc = toc_cells(doc, {r['page'] for r in inventory[doc]})
        inventory_pages = {r['page'] for r in toc}
        body_heads = pdf_headings(doc, {r['page'] for r in full_heads.values()} - inventory_pages) if doc != 'iv' else collections.defaultdict(list)
        toc_map = collections.defaultdict(list)
        for row in toc:
            toc_map[(row['page'], row['code'])].append(row)
        for a in (a for a in catalog if a['docId'] == doc):
            source = None
            if a.get('tableOrdinal'):
                pos = starts[a['tableOrdinal'] - 1]
                h = bisect.bisect_left(heads, pos) - 1
                if h >= 0 and normcode(full_heads[heads[h]]['code']) == normcode(a['code']):
                    source = full_heads[heads[h]]
                    candidates = body_heads[(source['page'], normcode(a['code']))]
                    if len(candidates) == 1 and doc != 'iv':
                        source = dict(candidates[0], layoutTitle=source['title'])
            elif a['page'] not in inventory_pages:
                matches = [r for r in full_heads.values() if r['page'] == a['page'] and normcode(r['code']) == normcode(a['code'])]
                if len(matches) == 1:
                    source = matches[0]
                    candidates = body_heads[(source['page'], normcode(a['code']))]
                    if len(candidates) == 1 and doc != 'iv':
                        source = dict(candidates[0], layoutTitle=source['title'])
            if source is None:
                matches = toc_map[(a['page'], normcode(a['code']))]
                # Repeated codes are kept as separate variants in inventory order.
                if ':toc-variant:' in a['id']:
                    index = int(a['id'].rsplit(':', 1)[1]) - 1
                    record = inventory[doc][index]
                    offset = sum(r['page'] == record['page'] and r['code'] == record['code'] for r in inventory[doc][:index])
                    if not matches:
                        # The final digit of long codes wraps into a new line
                        # in the original layout-text inventory. PDF cells keep it.
                        matches = [r for r in toc if r['page'] == a['page'] and re.fullmatch(re.escape(normcode(a['code'])) + r'\d', r['code'])]
                    if len(matches) > offset:
                        source = matches[offset]
                elif len(matches) == 1:
                    source = matches[0]
                elif matches and len({r['title'] for r in matches}) == 1:
                    source = matches[0]
            # These tables use captions / a payment code instead of a normal
            # heading. Locate the literal caption, never infer from the previous
            # unrelated section heading.
            special = {
                'iv:table:1513:1218': (1513, r'Tabel A\.11\.A\.6 Koefisien AHSP (Pemasangan Pintu Air)'),
                'iv:table:1654:1271': (1654, r'TM\.10\.4\.a\s+(.+)'),
                'iv:table:1654:1272': (1654, r'TM\.10\.4\.b\s+(.+)'),
                'v:2.1.(1)': (47, r'B\.1\s+(.+)'),
            }.get(a['id'])
            if special:
                p, pattern = special
                matches = [(line, re.fullmatch(pattern, line.strip())) for line in pages[p - 1].splitlines()]
                line, match = next((line, m) for line, m in matches if m)
                source = dict(title=clean(match[1]), page=p, lines=[line], method='Judul/caption tabel khusus pada PDF')
            before = previous.get(a['id'], {}).get('before', a['title'])
            title = source['title'] if source else a['title']
            status = 'Dilengkapi dari sumber' if title != before else 'Sesuai judul sumber'
            if not source:
                status = 'Perlu pemeriksaan sumber'
            issues = []
            if len(title) > 1000 or re.search(r'JUMLAH HARGA|PERKIRAAN KUANTITAS|No\.? Uraian|Normatif|Informatif', title, re.I):
                issues.append('Periksa batas judul/kolom')
            without_footnotes = re.sub(r'\*+\)', '', title)
            if title.count('(') != title.count(')') and without_footnotes.count('(') != without_footnotes.count(')'):
                issues.append('Tanda kurung mengikuti naskah PDF sumber')
            if source and title != before:
                corrections[a['id']] = dict(before=before, title=title, docId=doc, code=a['code'], page=a['page'], evidence=source)
            audit.append(dict(id=a['id'], docId=doc, code=a['code'], page=a['page'], before=before, title=title,
                              status=status, issues=issues, evidence=source))
            if options.apply and source:
                if a['title'] != title:
                    a['previousTitles'] = list(dict.fromkeys(a.get('previousTitles', []) + [a['title']]))
                a['title'] = title
    summary = dict(total=len(audit), corrected=len(corrections), statuses=dict(collections.Counter(a['status'] for a in audit)),
                   byDocument={d:dict(total=sum(a['docId'] == d for a in audit), corrected=sum(c['docId'] == d for c in corrections.values())) for d in ('iv', 'v', 'vi')})
    documents = [dict(docId=d, pdf=f'documents/{d}.pdf', sha256=hashlib.sha256((ROOT / f'public/documents/{d}.pdf').read_bytes()).hexdigest()) for d in ('iv', 'v', 'vi')]
    report = dict(schemaVersion=1, documents=documents, summary=summary, entries=audit)
    REPORTS.mkdir(exist_ok=True)
    (REPORTS / 'audit-nama-pekerjaan-ahsp.json').write_text(json.dumps(report, ensure_ascii=False, indent=2))
    with (REPORTS / 'audit-nama-pekerjaan-ahsp.csv').open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f, delimiter=';')
        writer.writerow(['ID', 'Lampiran', 'Kode', 'Halaman analisis', 'Nama sebelumnya', 'Nama lengkap', 'Status', 'Halaman judul', 'Catatan'])
        for a in audit:
            writer.writerow([a['id'], a['docId'], a['code'], a['page'], a['before'], a['title'], a['status'], (a['evidence'] or {}).get('page', ''), ' | '.join(a['issues'])])
    if options.apply:
        (DATA / 'ahs-catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')))
        previous_path.write_text(json.dumps(dict(schemaVersion=1, documents=documents, summary=summary, entries=corrections), ensure_ascii=False, separators=(',', ':')))
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)

if __name__ == '__main__':
    main()
