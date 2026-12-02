# -*- coding: utf-8 -*-
"""Fish activity suitability v0. Not catch probability."""
import json, argparse, pathlib, sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
M=json.load(open(ROOT/'05_知识库/fish_activity_model.json'))

def clamp(x,a=0,b=1): return max(a,min(b,x))
def temp_resp(t,sp):
    th=sp['temp']; lo,hi=th['opt']; mn,mx=th['min'],th['max']
    if t<=mn or t>=mx: return 0.0
    if lo<=t<=hi: return 1.0
    if t<lo: return clamp((t-mn)/(lo-mn))
    return clamp((mx-t)/(mx-hi))
def do_resp(d):
    if d is None: return None
    if d<=2: return 0.02
    if d<5: return clamp((d-2)/3*0.55)
    if d<7: return 0.55+clamp((d-5)/2)*0.45
    return 1.0
def light_resp(h):
    h=h%24
    if 5<=h<8 or 17<=h<20: return 1.0
    if 8<=h<17: return 0.62
    return 0.38
def tide_resp(stage):
    if stage in ('rising','falling'): return 0.85
    if stage in ('high','low'): return 0.45
    return 0.6
def pressure_resp(dp):
    if dp is None: return None
    if 1<=dp<=3: return 1.0
    if dp>3: return 0.65
    if dp>=-1: return 0.7
    if dp>=-2.5: return 0.4
    return 0.25
def score(sp_key, temp, do=None, hour=None, tide_stage=None, dp=None):
    sp=M['species'][sp_key]; sea=sp['water']=='sea'
    w=dict(M['weights']['sea' if sea else 'fresh'])
    f={}
    f['temp']=temp_resp(temp,sp)
    f['do']=do_resp(do)
    f['light']=light_resp(hour if hour is not None else 12)
    f['pressure']=pressure_resp(dp)
    f['tide']=tide_resp(tide_stage) if sea else None
    # drop unavailable factors and renormalize
    avail={k:v for k,v in f.items() if v is not None and k in w}
    total_w=sum(w[k] for k in avail)
    s=sum(w[k]*avail[k] for k in avail)/total_w*100
    return round(s,1), {k:(None if v is None else round(v,2)) for k,v in f.items()}, round(total_w,2)
def score_v2(sp_key, temp, do=None, hour=None, tide_stage=None, dp=None):
    """v0.2: 温度作为限制因子，而不是可被其他因子抵消的加项。"""
    sp=M['species'][sp_key]; sea=sp['water']=='sea'
    w=dict(M['weights']['sea' if sea else 'fresh'])
    tr=temp_resp(temp,sp)
    dr=do_resp(do)
    lr=light_resp(hour if hour is not None else 12)
    pr=pressure_resp(dp)
    tid=tide_resp(tide_stage) if sea else None
    # 只把光照/潮汐/气压作为“修正项”；温度/溶氧做限制
    parts=[(w['light'],lr),(w['pressure'],pr)]
    if sea: parts.append((w['tide'],tid))
    ow=sum(x[0] for x in parts); other=sum(a*b for a,b in parts)/ow if ow else 1
    lim=tr
    if dr is not None: lim=min(lim,0.4+0.6*dr)
    return round(100*lim*(0.55+0.45*other),1)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('species',nargs='?',default='black_seabream')
    p.add_argument('--temp',type=float,default=26)
    p.add_argument('--do',type=float,default=6.5)
    p.add_argument('--hour',type=int,default=6)
    p.add_argument('--tide',default='rising')
    p.add_argument('--dp',type=float,default=1.2)
    a=p.parse_args()
    s,f,w=score(a.species,a.temp,a.do,a.hour,a.tide,a.dp)
    print(json.dumps({'species':M['species'][a.species]['name'],'score':s,'factors':f,'weight_used':w},ensure_ascii=False,indent=2))
    if not (0<=s<=100): sys.exit(1)
