"""第二批貼圖：木板、鏽漆鐵、清水模、花紋鋼板、烤漆、布料織紋、標牌圖集。掃描來源是 Poly Haven 的 CC0 材質（資料夾由環境變數 TEX_SRC 指定），木板與標牌由 gen/ 生圖加工"""
import os, numpy as np
from PIL import Image, ImageFilter
C=os.path.join(os.environ['TEX_SRC'],'');O='web/assets/tex/'
def save(a,n,q=84): Image.fromarray(np.uint8(np.clip(a,0,255))).save(O+n+'.webp',quality=q,method=6)
def nrm(h,k):                                     # 高度 → 法線（綠色朝圖上方）
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;l=np.sqrt(dx*dx+dy*dy+1);return np.dstack([-dx/l,dy/l,1/l])*127.5+127.5
def scan(src,dst,size,q=82):
    for a,b in (('diff','c'),('nor','n'),('arm','m')): Image.open(f'{C}{src}_{a}.jpg').convert('RGB').resize((size,size),Image.LANCZOS).save(f'{O}{dst}_{b}.webp',quality=q if b!='m' else 72,method=6)
scan('rusty_metal_04','steel',2048);scan('concrete_wall_008','form',2048);scan('metal_plate','tread',1024);scan('green_metal_rust','enamel',1024)
# 木板：上下接縫落在板縫；左右兩端都是釘子，鏡射就接得起來
w=Image.open('gen/wood2.jpg').convert('RGB');a=np.asarray(w).astype(float);l=a.mean(2);low=np.asarray(Image.fromarray(np.uint8(l)).filter(ImageFilter.GaussianBlur(90))).astype(float)
a*=(low.mean()/low)[...,None]**.7;g=a.mean(2);save(a,'plank_c',88)
fine=g-np.asarray(Image.fromarray(np.uint8(np.clip(g,0,255))).filter(ImageFilter.GaussianBlur(14))).astype(float);h=np.clip(fine,-60,40)
save(nrm(h,.055),'plank_n',88);ao=np.clip(255+np.minimum(fine+14,0)*3.2,60,255);save(np.dstack([ao,np.clip(222-h*.5,150,250),np.zeros_like(ao)]),'plank_m',76)
# 布料：斜紋織線＋防撕格＋細皺，512 一格 9 公分
n=512;y,x=np.mgrid[0:n,0:n];t=2*np.pi/n;wv=np.sin((x+y)*t*64)*.55+np.sin(x*t*128)*.25+np.sin(y*t*128)*.25;rip=np.maximum(np.cos(x*t*8)**40,np.cos(y*t*8)**40)*1.5
r=np.random.default_rng(4);f=np.fft.fftfreq(n)*n;k=np.hypot(*np.meshgrid(f,f));z=np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*np.exp(-(k/9)**2)));z/=z.std();hh=wv+rip+z*1.1
q=nrm(hh,.34);q[...,2]=np.clip(128+hh*26,0,255);save(q,'cloth',90)
# 標牌：白底去背，3×3
s=np.asarray(Image.open('gen/signs2.jpg').convert('RGB')).astype(float);al=np.clip((765-s.sum(2)-30)/60,0,1)
m=Image.fromarray(np.uint8((al>.5)*255)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(9));m=np.asarray(m).copy()
from PIL import ImageDraw
b=Image.fromarray(np.uint8(m>0)*255).convert('L')
b=Image.fromarray(np.pad(np.asarray(b),1)).copy();ImageDraw.floodfill(b,(0,0),128);mask=(np.asarray(b)[1:-1,1:-1]!=128)     # 從外面灌水，裡面的白字留著
save(np.dstack([s,mask*255]),'signs',88)
Image.open('gen/glass2.jpg').convert('L').resize((512,512),Image.LANCZOS).save(O+'pane.webp',quality=82,method=6)
