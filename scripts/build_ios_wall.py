# iOS 6 테마 바탕: 잔잔한 물결 (직접 합성, 사진 아님)
# 실행: python3 scripts/build_ios_wall.py  → assets/ios/wall-desk.jpg(가로), wall-phone.jpg(세로)
import sys
import numpy as np
from PIL import Image, ImageFilter
def build(W,H,out,tw=0.14):
  global n
  rng=np.random.default_rng(3)
  TH,TW=1400,1400
  def aniso(sy,sx,amp):
      small=rng.standard_normal((TH//sy,TW//sx)).astype('float32')
      return np.asarray(Image.fromarray(small,mode='F').resize((TW,TH),Image.BICUBIC))*amp
  n=aniso(2,30,1)+aniso(6,80,.7)+aniso(1,12,.15); n/=n.std()
  y=np.linspace(0,1,H)[:,None]*np.ones((1,W)); x=np.linspace(-.5,.5,W)[None,:]*np.ones((H,1))
  d=0.12+y
  t=(1/0.12-1/d)/(1/0.12-1/1.12)*(TH-2)
  u=(x*TW*tw/d+TW/2)%(TW-2)
  t0=t.astype(int);u0=u.astype(int);ft=t-t0;fu=u-u0
  h=(n[t0,u0]*(1-ft)*(1-fu)+n[t0+1,u0]*ft*(1-fu)+n[t0,u0+1]*(1-ft)*fu+n[t0+1,u0+1]*ft*fu)
  slope=np.gradient(h,axis=0)*(d*3.4)
  yy=y[...,None]
  base=np.array([190,201,212])*(1-yy)**2+np.array([104,124,148])*2*yy*(1-yy)+np.array([44,66,96])*yy**2
  s=np.clip(slope,-1.2,1.2)[...,None]
  col=base+np.where(s>0, s*np.array([52,54,56]), s*np.array([34,36,38]))*(0.45+0.7*yy)
  f=np.exp(-y[...,None]*12); col=col*(1-0.3*f)+np.array([214,221,229])*0.3*f
  Image.fromarray(np.clip(col,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.3)).save(out,quality=88)

import os
os.makedirs('assets/ios', exist_ok=True)
build(780,1688,'assets/ios/wall-phone.jpg')
build(1920,1200,'assets/ios/wall-desk.jpg',0.3)
