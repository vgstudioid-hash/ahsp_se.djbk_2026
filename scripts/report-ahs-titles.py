"""Printable before/after review of source-backed AHSP title corrections."""
import json
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, LongTable, TableStyle

ROOT = Path(__file__).resolve().parents[1]
report = json.loads((ROOT / 'public/reports/audit-nama-pekerjaan-ahsp.json').read_text())
out = ROOT / 'public/reports/audit-nama-pekerjaan-ahsp.pdf'
pdfmetrics.registerFont(TTFont('Review', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('ReviewBold', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
styles = {name: ParagraphStyle(name, fontName='ReviewBold' if name == 'heading' else 'Review', fontSize=size, leading=size * 1.4, textColor=colors.HexColor('#1f3b2f')) for name, size in [('heading', 17), ('body', 9), ('cell', 7)]}
def para(text, style='cell'):
    return Paragraph(escape(str(text)), styles[style])
summary = report['summary']
story = [para('Pemeriksaan Nama Pekerjaan AHSP', 'heading'), Spacer(1, 8),
         para(f"SE DJBK No. 47 Tahun 2026 · Lampiran IV, V, VI · Pemeriksaan 21 November 2026. Seluruh {summary['total']:,} entri katalog dicocokkan dengan judul analisis atau sel uraian daftar isi pada PDF sumber; {summary['corrected']:,} nama dilengkapi/dikoreksi.", 'body'), Spacer(1, 6),
         para('Laporan ini memuat perubahan nama saja. Halaman sumber menggunakan nomor halaman berkas PDF, bukan nomor halaman tercetak. Kode, komponen, koefisien, satuan hasil, dan harga tidak diubah. Judul pekerjaan yang sudah diedit pengguna dipertahankan. Daftar seluruh entri dan bukti ekstraksi tersedia dalam CSV/JSON pendamping.', 'body'), Spacer(1, 10)]
rows = [[para(x) for x in ['No.', 'Lampiran / kode', 'Nama sebelumnya', 'Nama lengkap sesuai sumber', 'Hal. PDF']]]
for a in report['entries']:
    if a['before'] == a['title']:
        continue
    rows.append([para(len(rows)), para(a['docId'].upper() + ' / ' + a['code']), para(a['before']), para(a['title']), para(a['evidence']['page'])])
table = LongTable(rows, colWidths=[28, 96, 302, 302, 54], repeatRows=1, hAlign='LEFT')
table.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#dfe6d8')), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('GRID', (0, 0), (-1, -1), .3, colors.HexColor('#c5cebf')), ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)]))
story.append(table)
def footer(canvas, doc):
    canvas.setFont('Review', 7)
    canvas.drawString(30, 17, 'Audit nama pekerjaan AHSP · Sumber: dokumen resmi dalam pustaka aplikasi')
    canvas.drawRightString(812, 17, str(doc.page))
SimpleDocTemplate(str(out), pagesize=landscape(A4), leftMargin=30, rightMargin=30, topMargin=25, bottomMargin=30, title='Audit Nama Pekerjaan AHSP 2026', author='RAB Studio').build(story, onFirstPage=footer, onLaterPages=footer)
print(out)
