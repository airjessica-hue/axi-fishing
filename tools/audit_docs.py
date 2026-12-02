# -*- coding: utf-8 -*-
import re, pathlib, sys
root=pathlib.Path(__file__).resolve().parents[1]
master=root/'00_产品与规则/40_钓鱼体系总纲.md'
s=master.read_text()
bad=[]
for m in re.finditer(r'\[[^\]]+\]\(([^)]+)\)',s):
    t=m.group(1)
    if t.startswith('http') or t.startswith('#'): continue
    if not (master.parent/t).resolve().exists(): bad.append(t)
# outdated claims
for f in root.glob('00_产品与规则/*.md'):
    t=f.read_text()
    if '19/19' in t: bad.append(f'{f.name}: 19/19')
    if '首发 19 种' in t: bad.append(f'{f.name}: 首发19')
html=(root/'01_设计/demo_v9/阿汐有渔_Demo_v9_场景版.html').read_text()
for term in ['相对活性','活动适宜度','缺底层水温','直线','35km/h']:
    if term in html: bad.append(f'HTML: {term}')
print('自检问题:',len(bad))
for x in bad: print(' -',x)
sys.exit(1 if bad else 0)
