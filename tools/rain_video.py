# 디지털 레인 반복 영상 렌더러: 24초에 정확히 한 바퀴 → 끊김 없이 반복. 흑백(밝기)으로 만들고 색은 CSS로 입힌다.
import numpy as np, subprocess, sys, random
from PIL import Image, ImageDraw, ImageFont
OUT=sys.argv[1]
W,H,CELL,FPS,T=1920,1080,28,30,24
N=FPS*T
COLS, ROWS = W//CELL+1, H//CELL+1
GL='ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEFZ:.=*+-<>'
ft=ImageFont.truetype("/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc",22, index=0)
masks=[]
for ch in GL:
    im=Image.new('L',(CELL,CELL),0); d=ImageDraw.Draw(im)
    bb=d.textbbox((0,0),ch,font=ft); w=bb[2]-bb[0]
    d.text(((CELL-w)//2-bb[0],1),ch,font=ft,fill=255)
    masks.append(np.asarray(im,dtype=np.float32)/255)
masks=np.stack(masks)
rnd=random.Random(7)
cols=[]
for c in range(COLS):
    L=rnd.randint(12,26); g=rnd.randint(4,40); C=ROWS+L+g
    cols.append(dict(L=L,C=C,v=C/T,ph=rnd.uniform(0,C)))
PER=[1,2,3,4,6,8,12]
cellP=np.array([[rnd.choice(PER) for r in range(ROWS)] for c in range(COLS)])
cellO=np.array([[rnd.uniform(0,12) for r in range(ROWS)] for c in range(COLS)])
seed=np.array([[rnd.randrange(1<<30) for r in range(ROWS)] for c in range(COLS)])
def glyph(c,r,t):
    P=cellP[c,r]; idx=int((t+cellO[c,r])//P) % (T//P)
    return (seed[c,r]*2654435761 + idx*40503) % len(GL)
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','gray','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
  '-c:v','libx264','-preset','slow','-crf','26','-pix_fmt','yuv420p','-tune','animation','-movflags','+faststart','-an',OUT],stdin=subprocess.PIPE)
for f in range(N):
    t=f/FPS
    fr=np.zeros((ROWS*CELL,COLS*CELL),np.float32)
    for c,s in enumerate(cols):
        h=(s['ph']+s['v']*t)%s['C']
        top=max(0,int(np.floor(h-s['L']))); bot=min(ROWS-1,int(np.ceil(h)))
        for r in range(top,bot+1):
            d=h-r
            if d<-1 or d>s['L']: continue
            a=1+d if d<0 else 1-d/s['L']
            if a<=0.02: continue
            lvl=0.72*a + (0.28*a*(1-max(0,d)/1.5) if d<1.5 else 0)   # 꼬리 72%, 머리는 100%까지
            blk=fr[r*CELL:(r+1)*CELL, c*CELL:(c+1)*CELL]
            np.maximum(blk, masks[glyph(c,r,t)]*lvl, out=blk)
    ff.stdin.write((fr[:H,:W]*255).clip(0,255).astype(np.uint8).tobytes())
ff.stdin.close(); ff.wait()
print('done')
