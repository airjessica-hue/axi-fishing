# 从两个 agent 的数据包生成 demo 用的精简数据 data.js
import json, sqlite3, collections, re, os
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P2=f'{W}/src/axi_product_package_v2/axi_product_package_v2'
H1=f'{W}/src/axi_handoff_v1/axi_handoff_v1'
spots=json.load(open(f'{P2}/data/spots.json'))['spots']


tk=json.load(open(f'{P2}/data/contribution_tasks.json'))
water=json.load(open(f'{H1}/cache/map_water.json'))
grade={x['id']:x for x in json.load(open(f'{H1}/candidates/p1_internal_grading.json'))['items']}
db=sqlite3.connect(f'{P2}/data/axi_product.sqlite'); db.row_factory=sqlite3.Row
conf=[dict(r) for r in db.execute('select * from conflicts')]
zones=[dict(r) for r in db.execute('select * from zones')]
ev=[dict(r) for r in db.execute('select * from evidence')]
STY={}
sc=collections.Counter()
out_s=[]
for s in spots:
    st=s['styles'] if isinstance(s['styles'],list) else s['styles'].split(',')
    for x in st: sc[x]+=1
    w=water.get(s['id'],{})
    nm=w.get('z15',{}).get('nearest_m')
    out_s.append(dict(i=s['id'],c=s['city'],n=s['name'],la=round(s['lat'],5),lo=round(s['lon'],5),m=1 if s['marine'] else 0,
        st=st,cp={'official_allowed':'O','community_practiced':'C','banned_redline':'B'}[s['compliance']],
        bm=s['banned_months'],pm=s['peak_months'],f=s['fish'],no=s['note'],src=s['source'],
        wv=w.get('verdict',''),wd=None if nm is None else round(nm),g=grade.get(s['id'],{}).get('grade','')))
print(sc)
alltasks=tk['tasks']+tk['backlog']
out_t=[]
for n,t in enumerate(alltasks):
    if not t['task_id']: t['task_id']='B%04d'%n
    out_t.append(dict(id=t['task_id'],ty=t['type'][:2],tier=t.get('tier','P2'),c=t['city'],k=t['target']['kind'],tid=t['target']['id'],tn=t['target']['name'],
        q=t['question'],op=t['options'],pts=t['reward_points'],pr=t['priority'],note=t.get('note',''),ctx=t['context'],q_in='queue' if t in tk['tasks'] else 'backlog'))
out_z=[]
for z in zones:
    ids=z['evidence_ids'] if isinstance(z['evidence_ids'],list) else json.loads(z['evidence_ids'] or '[]')
    out_z.append(dict(i=z['zone_id'],c=z['city'],n=z['name'],wb=z['water_body'],zt=z['zone_type'],gt=z['geometry_type'],la=z['lat'],lo=z['lon'],r=z['radius_m'],
        bank=z['bank'],st=z['styles'] if isinstance(z['styles'],list) else json.loads(z['styles'] or '[]'),fee=z['fee'],acc=z['access'],s=z['status'],cf=z['confidence'],ev=ids,note=z['note']))
out_e=[dict(i=e['evidence_id'],z=e['zone_id'],p=e['platform'],u=e['url'],ft=e['full_text'],x=e['excerpt'],cl=e['claims'] if isinstance(e['claims'],list) else json.loads(e['claims'] or '[]'),rl=e['reliability']) for e in ev]
for c in conf:
    c['side_a']=json.loads(c['side_a']); c['side_b']=json.loads(c['side_b'])
# 南岸嘴：任务书中的“可钓性冲突”（UGC 可钓 vs 高德暂停开放）——数据层在 type=location 下，demo 按任务书补充 side_b 说明
for c in conf:
    if c['subject_id']=='z_wh_naz': c['side_b']={'claim':'高德地图标注「暂停开放」','source':'高德 POI','note':'与钓友说法相反'}
data=dict(spots=out_s,zones=out_z,evidence=out_e,conflicts=conf,tasks=out_t,
          meta=dict(generated='2026-11-28',spots=len(out_s),zones=len(out_z),evidence=len(out_e),conflicts=len(conf),tasks=len(out_t),queue=len(tk['tasks']),backlog=len(tk['backlog']),cities=len({s['c'] for s in out_s})))
js='window.AXI_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';'
open(f'{W}/build/data.js','w').write(js)
print(len(js.encode())/1024,'KB', data['meta'])
g=json.load(open(f'{W}/src/阿汐有渔_产品设计与Demo全套交付包/03_技术架构与专家知识库/top10_fishing_grids.json'))
g=g if isinstance(g,list) else next(v for v in g.values() if isinstance(v,list))
data['grids']=[{k:x.get(k) for k in ['grid_id','name','region','lat','lon','marine','styles','peak_season','wind_wave_redline','tide_window','tackle_core','target_fish','status']} for x in g]
js='window.AXI_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';'
open(f'{W}/build/data.js','w').write(js); print('grids',len(data['grids']))
