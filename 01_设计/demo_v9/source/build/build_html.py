import os
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
r=lambda p:open(os.path.join(W,p),encoding='utf-8').read()
h=r('demo/index.template.html')
for k,p in [('CSS','demo/styles.css'),('ASSETS','build/assets.js'),('DATA','build/data.js'),('ICONS','demo/icons.js'),('WX','demo/weather.js'),('APP','demo/app.js')]:
    h=h.replace(f'/*__{k}__*/',r(p).replace('</script>','<\\/script>'))
os.makedirs(f'{W}/deliver',exist_ok=True)
open(f'{W}/deliver/阿汐有渔_Demo_v7_汐光.html','w',encoding='utf-8').write(h)
print(len(h.encode())/1024,'KB')
# board
h=r('demo/board.template.html'); wx=r('demo/weather.js'); i=wx.index('const RAMPS='); ramps=wx[i:wx.index('};',i)+2].replace('const RAMPS=','window.RAMPS_BOARD=')
for k,v in [('CSS',r('demo/styles.css')),('ASSETS',r('build/assets.js')),('ICONS',r('demo/icons.js')),('WXR',ramps)]: h=h.replace(f'/*__{k}__*/',v)
open(f'{W}/deliver/阿汐有渔_UI设计标准_v3_汐光_可视化.html','w',encoding='utf-8').write(h)
