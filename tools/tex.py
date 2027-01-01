"""生圖原稿 → 網頁貼圖：貼花圖集（彈孔、血、海報）、草、迷彩"""
import numpy as np
from PIL import Image, ImageFilter
G='gen/';O='web/assets/tex/'
def cells(f):
    im=Image.open(G+f).convert('RGB');w=im.width//2;return [im.crop((x*w,y*w,x*w+w,y*w+w)).resize((512,512),Image.LANCZOS) for y in (0,1) for x in (0,1)]
A=np.zeros((1536,2048,4),np.uint8);yy,xx=np.mgrid[0:512,0:512]
for i,c in enumerate(cells('holes.jpg')):
    a=np.asarray(c).astype(float);l=a.mean(2);m=np.abs(l-np.median(l))/40;bl=np.asarray(Image.fromarray(np.uint8(np.clip(m,0,1)*255)).filter(ImageFilter.GaussianBlur(5))).astype(float)/255;ys,xs=np.nonzero(l<45);cx,cy=xs.mean(),ys.mean();r=np.hypot(xx-cx,yy-cy);al=np.clip(bl*2.6,0,1)*np.clip((235-r)/70,0,1);al=np.maximum(al,np.clip((95-r)/25,0,1)*np.clip(bl*4,0,1));A[0:512,i*512:i*512+512,:3]=a;A[0:512,i*512:i*512+512,3]=al*255
for i,c in enumerate(cells('blood.jpg')):
    a=np.asarray(c).astype(float);al=np.clip((255-a[...,1])/150,0,1);al[(np.minimum(xx,511-xx)<5)|(np.minimum(yy,511-yy)<5)]=0;d=np.clip(a[...,0]/190,0.25,1);A[512:1024,i*512:i*512+512,0]=np.clip(120*d,0,255);A[512:1024,i*512:i*512+512,1]=6*d;A[512:1024,i*512:i*512+512,2]=5*d;A[512:1024,i*512:i*512+512,3]=al*255
for i,c in enumerate(cells('posters.jpg')):
    a=np.asarray(c).astype(float);k=np.asarray(c.filter(ImageFilter.MedianFilter(5))).max(2).astype(float);A[1024:,i*512:i*512+512,:3]=a;A[1024:,i*512:i*512+512,3]=np.clip((k-16)/18,0,1)*255
Image.fromarray(A).save(O+'decals.webp',quality=86,method=6)
im=np.asarray(Image.open(G+'grass.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(float);al=np.clip((im.max(2)-14)/46,0,1);c=im/np.maximum(al,.35)[...,None];bg=np.array([120,100,62.]);c=np.where(al[...,None]<.1,bg,np.clip(c,0,255));Image.fromarray(np.dstack([np.uint8(c),np.uint8(al*255)])).save(O+'grass.webp',quality=84,method=6)
Image.open(G+'camo.jpg').convert('RGB').resize((1024,1024)).save(O+'camo.webp',quality=86,method=6)
Image.open(G+'menu.jpg').convert('RGB').save(O+'menu.webp',quality=82,method=6)
