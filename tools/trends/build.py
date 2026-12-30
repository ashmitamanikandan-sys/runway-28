"""Turns weeks/*.json into the PDFs Runway 28 opens. No research happens here.
   python3 build.py [site/trends folder]
Makes one PDF per week, a 2-week one and a monthly one, and writes index.json."""
import json, sys, os, glob, re
from xml.sax.saxutils import escape
from datetime import date
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak, Table, TableStyle, KeepTogether, Flowable
from reportlab.lib.styles import ParagraphStyle as PS
from reportlab.lib.colors import HexColor as H
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../site/trends'); os.makedirs(OUT, exist_ok=True)
for n in ('U', 'A4', 'A6'): pdfmetrics.registerFont(TTFont(n, f'{HERE}/fonts/{n}.ttf'))
pdfmetrics.registerFontFamily('A4', normal='A4', bold='A6', italic='A4', boldItalic='A6')
W, HT, M = 600, 800, 50; BG, INK, SOFT, GOLD, LINE = H('#0b0b13'), H('#f8f4ea'), H('#bdb5a5'), H('#ffc45c'), H('#33323d')
st = lambda n, **k: PS(n, **{**dict(fontName='A4', fontSize=12.5, leading=18.5, textColor=INK), **k})
BODY, SMALL, SOFTP = st('b'), st('s', fontSize=10.5, leading=15, textColor=SOFT), st('p', textColor=SOFT)
H1, H2, H3, LAB = st('h1', fontName='U', fontSize=30, leading=37), st('h2', fontName='U', fontSize=19, leading=25, spaceAfter=8), st('h3', fontName='A6', fontSize=14.5, leading=20), st('l', fontName='A6', fontSize=11, leading=16, textColor=GOLD)
CROWD = ['Hardly anyone', 'A few', 'Busy', 'Crowded', 'Packed']; VERDICT = {'dig': 'Worth digging into', 'angle': 'Only with a different angle', 'watch': 'Just watch it for now'}; ORDER = ['dig', 'angle', 'watch']
def clean(t):
    t = str(t).replace('₹', 'Rs ').replace('→', 'to').replace('\u2014', ', ').replace('\u2011', '-'); return escape(re.sub(r'\s+', ' ', t).strip())
def link(s): return f'<a href="{escape(s["u"], {chr(34): "&quot;"})}" color="#ffc45c">{clean(s["t"])}</a>'
def links(L): return Paragraph('Read: ' + ',  '.join(link(s) for s in L), SMALL)
class Dots(Flowable):
    def __init__(s, n): s.n = n; s.width, s.height = 74, 12
    def draw(s):
        for i in range(5): s.canv.setFillColor(GOLD if i < s.n else LINE); s.canv.circle(5 + i * 14, 4, 4.6, fill=1, stroke=0)
def nice(d, y=False): x = date.fromisoformat(d); return f'{x.day} {x.strftime("%B")}' + (f' {x.year}' if y else '')
def check(w, f):
    need = lambda c, m: c or sys.exit(f'{f}: {m}'); need(re.fullmatch(r'\d{4}-\d\d-\d\d', w['id']) and w['id'] == w['to'], 'id must be the last day, same as "to"'); need(w['from'] <= w['to'], 'dates are the wrong way round'); need(2 <= len(w['asks']) <= 6, 'needs 2 to 6 asks'); need(1 <= len(w['markets']) <= 4, 'needs 1 to 4 markets')
    for a in w['asks']: need(a['title'] and a['what'] and a['src'], 'an ask needs title, what and src')
    for m in w['markets']: need(1 <= m['crowd'] <= 5 and m['verdict'] in VERDICT and m['players'] and m['src'], f'check crowd, verdict, players and src in {m.get("name")}'); need(all(m[k] for k in ('name', 'need', 'who', 'pays', 'why_now', 'gap', 'angle')), f'something is empty in {m.get("name")}')
    for s in [s for q in w['asks'] + w['markets'] for s in q['src']]: need(re.match(r'https?://', s['u']) and s['t'], 'every source needs a title and a full link')
def merge(L):
    """Newest first. The same market or ask seen in two weeks is kept once, in its newest form."""
    seen, o = set(), dict(id=L[0]['id'], to=L[0]['to'], **{'from': L[-1]['from']}, line=L[0]['line'], asks=[], markets=[], terms={})
    for w in L:
        for k in ('asks', 'markets'):
            for q in w[k]:
                key = k + re.sub(r'\W', '', (q.get('key') or q.get('name') or q['title']).lower())
                if key not in seen: seen.add(key); o[k].append(q)
        for t, v in w.get('terms', {}).items(): o['terms'].setdefault(t, v)
    o['markets'].sort(key=lambda m: (ORDER.index(m['verdict']), m['crowd'])); n = len(L); o['asks'] = o['asks'][:{1: 6, 2: 7}.get(n, 9)]; o['markets'] = o['markets'][:{1: 4, 2: 5}.get(n, 7)]; return o
def make(w, title, path):
    def page(c, d):
        c.saveState(); c.setFillColor(BG); c.rect(0, 0, W, HT, fill=1, stroke=0); c.setFont('A4', 9.5); c.setFillColor(SOFT); c.drawString(M, 26, f'{title}, {nice(w["from"])} to {nice(w["to"], 1)}'); c.drawRightString(W - M, 26, str(d.page)); c.restoreState()
    doc = BaseDocTemplate(path, pagesize=(W, HT), title=f'{title}, {nice(w["from"])} to {nice(w["to"], 1)}', author='Runway 28', leftMargin=M, rightMargin=M, topMargin=46, bottomMargin=50); doc.addPageTemplates(PageTemplate(frames=[Frame(M, 50, W - 2 * M, HT - 96, 0, 0, 0, 0)], onPage=page)); tw = W - 2 * M
    S = [Paragraph(title, H1), Paragraph(f'{nice(w["from"])} to {nice(w["to"], 1)}', SOFTP), Spacer(1, 18), Paragraph(clean(w['line']), st('lead', fontSize=15.5, leading=23)), Spacer(1, 24), Paragraph('Markets in this issue', H2)]
    rows = [[Paragraph(clean(m['name']), H3), Dots(m['crowd']), Paragraph(CROWD[m['crowd'] - 1], SMALL), Paragraph(VERDICT[m['verdict']], SMALL)] for m in w['markets']]
    S += [Table(rows, colWidths=[tw - 306, 82, 92, 132], style=TableStyle([('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('LINEBELOW', (0, 0), (-1, -2), .7, LINE), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 8), ('TOPPADDING', (0, 0), (-1, -1), 9), ('BOTTOMPADDING', (0, 0), (-1, -1), 9)])), Spacer(1, 8), Paragraph('The dots show how crowded a market is.', SMALL), Spacer(1, 26), Paragraph('What the world is asking for', H2)]
    for a in w['asks']: S.append(KeepTogether([Paragraph(clean(a['title']), H3)] + ([Paragraph('Asked by ' + clean(a['by']), LAB)] if a.get('by') else []) + [Paragraph(clean(a['what']), BODY), links(a['src']), Spacer(1, 15)]))
    for m in w['markets']:
        S += [PageBreak(), Paragraph(clean(m['name']), st('mh', fontName='U', fontSize=23, leading=30)), Spacer(1, 6), Paragraph(clean(m['need']), st('n', fontSize=14, leading=21)), Spacer(1, 14)]
        f = [('Who needs it', m['who']), ('Who pays', m['pays']), ('Why now', m['why_now'])]; T = [[Paragraph(a, LAB), Paragraph(clean(b), BODY)] for a, b in f] + [[Paragraph('How crowded', LAB), [Dots(m['crowd']), Spacer(1, 3), Paragraph(f'{CROWD[m["crowd"] - 1]}. {clean(m.get("crowd_note", ""))}', BODY)]]]
        S += [Table(T, colWidths=[96, tw - 96], style=TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LINEABOVE', (0, 0), (-1, -1), .7, LINE), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 8), ('BOTTOMPADDING', (0, 0), (-1, -1), 9)])), Spacer(1, 12), Paragraph('Already out there', H3), Spacer(1, 3)]
        S += [Paragraph(f'<b>{clean(p["n"])}</b>: {clean(p["does"])}' + (f' <font color="#bdb5a5">Complaint: {clean(p["gripe"])}</font>' if p.get('gripe') else ''), st('pl', spaceAfter=5)) for p in m['players']]
        S += [Spacer(1, 9), KeepTogether([Table([[[Paragraph('Possible loophole', LAB), Paragraph(clean(m['gap']), BODY), Spacer(1, 8), Paragraph('A different way in', LAB), Paragraph(clean(m['angle']), BODY)]]], colWidths=[tw], style=TableStyle([('BACKGROUND', (0, 0), (-1, -1), H('#191924')), ('ROUNDEDCORNERS', [10] * 4), ('LEFTPADDING', (0, 0), (-1, -1), 16), ('RIGHTPADDING', (0, 0), (-1, -1), 16), ('TOPPADDING', (0, 0), (-1, -1), 13), ('BOTTOMPADDING', (0, 0), (-1, -1), 15)])), Spacer(1, 10), Paragraph(f'<b>{VERDICT[m["verdict"]]}.</b> Another product may already fix this, so check before you fall for it.', SOFTP), links(m['src'])])]
    if w['terms']: S += [Spacer(1, 24), KeepTogether([Paragraph('Words in one line', H2)] + [Paragraph(f'<b>{clean(k)}</b>: {clean(v)}', st('t', spaceAfter=4)) for k, v in w['terms'].items()])]
    doc.build(S)
def main():
    F = sorted(glob.glob(HERE + '/weeks/*.json'), reverse=True); L = [json.load(open(f)) for f in F]
    for w, f in zip(L, F): check(w, os.path.basename(f))
    ix = {'weeks': [], 'files': {}}
    for w in L[:26]:
        n = f'week-{w["id"]}.pdf'
        if not os.path.exists(f'{OUT}/{n}') or w is L[0]: make(merge([w]), 'Weekly trends', f'{OUT}/{n}')
        ix['weeks'].append({'id': w['id'], 'from': w['from'], 'to': w['to'], 'file': 'trends/' + n})
    if L: ix['files']['week'] = ix['weeks'][0]['file']
    for k, n, t in (('two', 2, '2-week trends'), ('month', 4, 'Monthly trends')):
        if len(L) >= 2 and (k == 'two' or len(L) >= 3): p = f'{k}-{L[0]["id"]}.pdf'; make(merge(L[:n]), t, f'{OUT}/{p}'); ix['files'][k] = 'trends/' + p
    keep = {os.path.basename(x) for x in [w['file'] for w in ix['weeks']] + list(ix['files'].values())}
    for f in glob.glob(OUT + '/*.pdf'):
        if os.path.basename(f) not in keep: os.remove(f)
    json.dump(ix, open(OUT + '/index.json', 'w'), indent=1); print('made', len(keep), 'PDFs from', len(L), 'weeks')
main()
