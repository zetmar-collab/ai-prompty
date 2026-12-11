"""Read source workbooks without modifying them; normalize and deduplicate by body."""
import pathlib, re, json, hashlib, unicodedata
from collections import Counter
import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
items, seen, counts = [], {}, {}
def text(v): return str(v).strip().replace('\\n', '\n') if v is not None else ''
def add(title, body, category, description, tags, model, source):
    body = text(body)
    if not body: return
    key = re.sub(r'\s+', ' ', unicodedata.normalize('NFKC', body).lower()).translate(str.maketrans('„”“’', '\"\"\"\'' )).strip(' .')
    if key in seen:
        p = seen[key]
        if source not in p['sources']: p['sources'].append(source)
        if not p['description']: p['description'] = text(description)
        return
    p = dict(id='seed-'+hashlib.sha256(key.encode()).hexdigest()[:16], title=text(title) or body[:65], body=body, category=text(category) or 'Inne', description=text(description), tags=[t.strip() for t in re.split('[,;]',text(tags)) if t.strip()], model=text(model), sources=[source], createdAt='2026-12-11T00:00:00Z', own=False, versions=[])
    seen[key]=p; items.append(p)

for path in sorted(ROOT.glob('*.xlsx')):
    wb = openpyxl.load_workbook(path,read_only=True,data_only=True)
    count = 0
    for sheet in wb:
        rows = list(sheet.values)
        header = next((i for i,r in enumerate(rows[:10]) if any(text(x) in ['Polecenie','Prompt','Treść promptu'] for x in r)), None)
        if header is None: continue
        fields = [text(x) for x in rows[header]]
        for row in rows[header+1:]:
            d=dict(zip(fields,row))
            body=d.get('Polecenie') or d.get('Prompt') or d.get('Treść promptu')
            if not body: continue
            count+=1
            add(d.get('Nazwa / kod') or d.get('Nazwa promptu') or d.get('Tytuł promptu') or d.get('Nazwa'),body,d.get('Kategoria'),d.get('Do czego służy') or d.get('Opis / komentarz') or d.get('Komentarz'),d.get('Tagi'),d.get('Model ze źródła') or d.get('Model'),path.name+' / '+sheet.title)
    wb.close(); counts[path.name]=count
out=ROOT/'src'/'data'; out.mkdir(parents=True,exist_ok=True)
(out/'prompts.json').write_text(json.dumps(items,ensure_ascii=False,indent=2),encoding='utf-8')
report=dict(files=counts,inputRows=sum(counts.values()),uniquePrompts=len(items),duplicates=sum(counts.values())-len(items),categories=dict(Counter(p['category'] for p in items)))
(out/'import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
