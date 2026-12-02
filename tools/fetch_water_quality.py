# -*- coding: utf-8 -*-
"""拉取国家地表水水质自动监测实时数据（公开页面接口）。
注意：数据未经审核，仅供演示/校验；商用需确认授权。"""
import urllib.request, urllib.parse, json, re, pathlib, argparse, datetime
URL='https://szzdjc.cnemc.cn:8070/GJZ/Ajax/Publish.ashx'
def clean(x): return re.sub(r'<[^>]+>','',str(x)).strip()
def fetch(page=1,size=20):
    body=urllib.parse.urlencode({'action':'getRealDatas','AreaID':'','RiverID':'','MNName':'','PageIndex':page,'PageSize':size}).encode()
    req=urllib.request.Request(URL,data=body,headers={'Referer':'https://szzdjc.cnemc.cn:8070/GJZ/Business/Publish/RealDatas.html','X-Requested-With':'XMLHttpRequest','User-Agent':'Mozilla/5.0'})
    with urllib.request.urlopen(req,timeout=20) as r: j=json.loads(r.read().decode('utf-8'))
    rows=[]
    for x in j.get('tbody',[]):
        rows.append({'province':clean(x[0]),'basin':clean(x[1]),'station':clean(x[2]),'time':clean(x[3]),'level':clean(x[4]),'temp':clean(x[5]),'ph':clean(x[6]),'do':clean(x[7]),'cond':clean(x[8]),'turb':clean(x[9])})
    return {'fetched_at':datetime.datetime.now().astimezone().isoformat(timespec='seconds'),'total':j.get('total'),'records':j.get('records'),'rows':rows}
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--size',type=int,default=20); p.add_argument('--out',default='05_知识库/water_quality_snapshot.json')
    a=p.parse_args(); d=fetch(1,a.size)
    out=pathlib.Path(a.out); out.write_text(json.dumps(d,ensure_ascii=False,indent=2))
    print('total',d['total'],'records',d['records'],'rows',len(d['rows']))
    for r in d['rows'][:5]: print(r['province'],r['station'],r['time'],r['temp'],'C','DO',r['do'])
