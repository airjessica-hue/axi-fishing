# -*- coding: utf-8 -*-
"""入库校验：不过不许进 RAG 索引。"""
import json, glob, os, sys
REQ = ["id","type","name","claim","geo","source","confidence","ttl_days","status","version"]
TIERS = {"T1","T2","T3","T4"}
STATUS = {"draft","ok","stale","rejected","superseded"}
def main():
    facts=[]; bad=[]
    for f in glob.glob(os.path.join(os.path.dirname(__file__),'facts','*.json')):
        data=json.load(open(f))
        if not isinstance(data,list): bad.append(f"{f}: 顶层必须是数组"); continue
        facts += data
    ids=set()
    for x in facts:
        fid=x.get('id','?')
        for k in REQ:
            if k not in x or x[k] in (None,''): bad.append(f"{fid}: 缺 {k}")
        if fid in ids: bad.append(f"{fid}: id 重复")
        ids.add(fid)
        if x.get('status') not in STATUS: bad.append(f"{fid}: status 非法")
        c=x.get('confidence',0)
        if not (isinstance(c,(int,float)) and 0<=c<=1): bad.append(f"{fid}: confidence 0–1")
        if not isinstance(x.get('ttl_days'),int) or x.get('ttl_days',0)<=0: bad.append(f"{fid}: ttl_days 必须正整数")
        s=x.get('source',{})
        if s.get('tier') not in TIERS: bad.append(f"{fid}: source.tier 非法")
        if s.get('tier') in ('T1','T2') and not s.get('url'): bad.append(f"{fid}: T1/T2 必须有 url")
        if not s.get('title'): bad.append(f"{fid}: source.title 必填")
    print(f"事实 {len(facts)} 条，问题 {len(bad)} 个")
    for b in bad: print(" -",b)
    sys.exit(1 if bad else 0)
if __name__=='__main__': main()
