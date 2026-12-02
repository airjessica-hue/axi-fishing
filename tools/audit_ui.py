# -*- coding: utf-8 -*-
import re, sys, pathlib
p=pathlib.Path(__file__).resolve().parents[1]/'01_设计/demo_v9/阿汐有渔_Demo_v9_场景版.html'
s=p.read_text()
bad=[]
emo=re.findall(r'[\U0001F300-\U0001FAFF\u2600-\u27BF]',s)
if emo: bad.append(f'emoji {len(emo)} 个: {set(emo)}')
if re.search(r'\},\s*,',s): bad.append('数组出现双逗号 }, ,')
tail=s[s.find('</html>')+7:].strip()
if tail and not tail.startswith('<'):
    bad.append('</html> 之后还有非 HTML 内容（CSS 可能写错位置）')
for n in re.findall(r'(?<!\$\{FISH\.length\})(\d{2}) 种',s):
    if n in ('19','20','29','36'): bad.append(f'硬编码种类数: {n} 种')
print('检查',p.name)
if bad:
    for b in bad: print(' -',b)
    sys.exit(1)
print('通过：无 emoji / 无双逗号 / 无 CSS 越界')
