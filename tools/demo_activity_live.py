# -*- coding: utf-8 -*-
"""用免费 API 实算鱼活动适宜度，验证 v0 模型输出。"""
import json, urllib.request, urllib.parse, datetime, sys
sys.path.insert(0,'tools')
from fish_activity_model import score, M

def get(url):
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
    with urllib.request.urlopen(req,timeout=25) as r: return json.loads(r.read().decode())

def weather(lat,lon):
    u=(f'https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}'
       '&hourly=temperature_2m,pressure_msl,wind_speed_10m,wind_direction_10m,precipitation'
       '&wind_speed_unit=ms&timezone=Asia%2FShanghai&forecast_days=2')
    return get(u)

def marine(lat,lon):
    u=(f'https://marine-api.open-meteo.com/v1/marine?latitude={lat}&longitude={lon}'
       '&hourly=wave_height,sea_level_height_msl,sea_surface_temperature'
       '&timezone=Asia%2FShanghai&forecast_days=2')
    try: return get(u)
    except Exception: return None

def now_index(times):
    now=datetime.datetime.now().strftime('%Y-%m-%dT%H:00')
    return times.index(now) if now in times else 0

def run(name,lat,lon,species):
    w=weather(lat,lon); m=marine(lat,lon); h=w['hourly']; ti=now_index(h['time'])
    sst=None; tide=None
    if m and m.get('hourly'):
        mh=m['hourly']; sv=mh.get('sea_level_height_msl',[])
        if ti<len(sv) and sv[ti] is not None:
            prev=sv[max(0,ti-1)]; tide='rising' if (prev is None or sv[ti]>=prev) else 'falling'
        ss=mh.get('sea_surface_temperature',[])
        if ti<len(ss) and ss[ti] is not None: sst=ss[ti]
    temp=h['temperature_2m'][ti]; pres=h['pressure_msl'][ti]; p6=h['pressure_msl'][max(0,ti-6)]
    hour=int(h['time'][ti][11:13])
    out={'地点':name,'时间':h['time'][ti],'气温':temp,'气压':pres,'6h变压':round(pres-p6,1),'海表温':sst,'潮汐':tide,'浪':(m['hourly']['wave_height'][ti] if m and m.get('hourly') else None)}
    print('\n==',name,h['time'][ti],'SST',sst,'tide',tide)
    for sp in species:
        if sst is None:
            print(f"  {M['species'][sp]['name']}: 水温缺，不算"); continue
        s,f,_=score(sp,sst,None,hour,tide,pres-p6)
        print(f"  {M['species'][sp]['name']}: {s}  {f}")
    return out

if __name__=='__main__':
    run('三亚近海',18.25,109.5,['black_seabream','chinese_seabass','large_yellow_croaker'])
    run('青岛近海',36.06,120.38,['black_seabream','chinese_seabass'])
    run('舟山近海',29.98,122.2,['black_seabream','large_yellow_croaker'])


def cnemc_province(area):
    import re
    body=urllib.parse.urlencode({'action':'getRealDatas','AreaID':area,'RiverID':'','MNName':'','PageIndex':1,'PageSize':20}).encode()
    req=urllib.request.Request('https://szzdjc.cnemc.cn:8070/GJZ/Ajax/Publish.ashx',data=body,headers={'Referer':'https://szzdjc.cnemc.cn:8070/GJZ/Business/Publish/RealDatas.html','User-Agent':'Mozilla/5.0'})
    with urllib.request.urlopen(req,timeout=20) as r: j=json.loads(r.read().decode())
    for x in j.get('tbody',[]):
        cl=lambda v: re.sub(r'<[^>]+>','',str(v))
        try: t=float(cl(x[5])); do=float(cl(x[7]))
        except: continue
        return {'station':cl(x[2]),'time':cl(x[3]),'temp':t,'do':do}
    return None

def fresh_demo():
    w=weather(39.9,116.4); h=w['hourly']; ti=now_index(h['time'])
    st=cnemc_province('110000')
    if not st: print('无站数据'); return
    pres=h['pressure_msl'][ti]; p6=h['pressure_msl'][max(0,ti-6)]; hour=int(h['time'][ti][11:13])
    print(f"\n== 北京国控站示例 {st['station']} {st['time']} 水温 {st['temp']} DO {st['do']}")
    for sp in ['crucian_carp','common_carp']:
        s,f,_=score(sp,st['temp'],st['do'],hour,None,pres-p6)
        print(f"  {M['species'][sp]['name']}: {s}  {f}")

if __name__=='__main__':
    fresh_demo()
