"""從 CC0 錄音（資料夾由環境變數 SFX_SRC 指定）剪出遊戲音效 → web/assets/sfx/*.mp3。python3 tools/sfx.py；來源見 docs/ASSETS.md"""
import numpy as np, subprocess, zipfile, tempfile, os
R=os.path.join(os.environ['SFX_SRC'],''); O=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'web/assets/sfx/'); os.makedirs(O,exist_ok=True); SR=44100; T=tempfile.mkdtemp(); rg=np.random.default_rng(3)
def load(f, ss=0, d=None):
    if ':' in f: z,n=f.split(':'); p=os.path.join(T,n); zf=zipfile.ZipFile(R+z); open(p,'wb').write(zf.read(next(x for x in zf.namelist() if x.endswith(n)))); f=p
    else: f=R+f
    b=subprocess.run(['ffmpeg','-v','error','-ss',str(ss),*(['-t',str(d)] if d else []),'-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,stdin=subprocess.DEVNULL).stdout; return np.frombuffer(b,np.float32).copy()
def cut(f, on, d, pre=.012, fade=.35):
    x=load(f,max(0,on-.06),d+.12); k=np.argmax(np.abs(x)>np.abs(x[:int(.25*SR)]).max()*.3); x=x[max(0,k-int(pre*SR)):][:int(d*SR)]; n=int(d*fade*SR); x[-n:]*=np.linspace(1,0,n)[:len(x[-n:])]**2; return x
def filt(x, lo=None, hi=None): F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); g=np.ones(len(f)); g=g/(1+(f/hi)**4) if hi else g; g=g*((f/lo)**4/(1+(f/lo)**4)) if lo else g; return np.fft.irfft(F*g,len(x)).astype(np.float32)
def mix(*L): n=max(len(x)+int(o*SR) for x,o,g in L); y=np.zeros(n,np.float32); [y.__setitem__(slice(int(o*SR),int(o*SR)+len(x)), y[int(o*SR):int(o*SR)+len(x)]+x*g) for x,o,g in L]; return y
nz=lambda d: rg.normal(size=int(d*SR)).astype(np.float32); env=lambda d,k: np.exp(-np.arange(int(d*SR))/SR*k).astype(np.float32)
norm=lambda x,p=.9: x/np.abs(x).max()*p
def put(n, x, p=.9, br='96k', drive=0):
    x=norm(x); x=np.tanh(x*drive)/np.tanh(drive) if drive else x; x=norm(x,p); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a',br,O+n+'.mp3'],input=x.astype(np.float32).tobytes())
G='firearm/'; thump=lambda d=.35,f=52: (np.sin(2*np.pi*np.cumsum(f+90*np.exp(-np.arange(int(d*SR))/SR*38))/SR)*env(d,11)).astype(np.float32)
crack=lambda: filt(nz(.03)*env(.03,160),1800)
def shot(n, L, body=.55, f=60, snap=.35, drive=2.2, d=1.5, br='112k'): put(n,mix(*[(norm(cut(G+a+'.wav',o,d)),.0008*i,1-.38*i) for i,(a,o) in enumerate(L)],(thump(.32,f),0,body),(norm(crack()),0,snap)),drive=drive,br=br)
for i,(a,b) in enumerate([(1.13,.75),(6.1,5.37)]): shot(f'bolt{i+1}',[('Mosin_Nagant_M_26P',a),('Tikka_W_24P',b)],.85,44,.5,2.8,2.4,'128k')
for i,(a,b) in enumerate([(2.61,.86),(8.01,4.25),(12.78,.95)]): shot(f'rifle{i+1}',[('SKS_U_19P',a),('Savage_10_.300_Blackout_T_17P' if i<2 else 'Savage_10_.300_Blackout_T_27P',b)],.70,54,.45,2.5,1.9)
for i,(a,f) in enumerate([(.35,'AK-47_C_31P'),(4.41,'AK-47_C_31P'),(.64,'AK-47_C_36P')]): shot(f'ak{i+1}',[(f,a)],.62,64,.40,2.4,1.15)
for i,(a,f) in enumerate([(.54,'AR-15_D_24P'),(3.91,'AR-15_D_24P'),(.70,'AR-15_D_32P')]): shot(f'car{i+1}',[(f,a)],.48,78,.50,2.3,1.0)
for i,(a,f) in enumerate([(1.14,'PPSh_P_22P'),(.96,'PPSh_P_30P'),(4.38,'PPSh_P_30P')]): shot(f'smg{i+1}',[(f,a)],.45,92,.40,2.0,.8)
for i,(a,b) in enumerate([(.9,.78),(7.05,4.57)]): shot(f'sg{i+1}',[('Model_12_K_17P',a),('Mossberg_N_26P',b)],.95,42,.35,2.8,2.0,'128k')
shot('pistol',[('Carl_Gustav_M45_G_24P',.18)],.42,84,.40,2.0,1.0); shot('magnum',[('1917_B_16P',.6),('Marlin_336_I_17P',.62)],.80,58,.45,2.6,1.6)
X='usc/GOLD_TAPE_33_Explosions_and_War/G33-'
def boom(n, f, o, f2, o2): put(n,mix((norm(filt(cut(X+f,o,3.2,fade=.6),28,9000)),0,1),(norm(filt(cut(X+f2,o2,2.6,fade=.6),40,6000)),.01,.55),(norm(thump(.9,30)),0,1.0),(norm(filt(nz(.05)*env(.05,70),700)),0,.6),(norm(load(rk+'falling_01.ogg')[:int(1.4*SR)]),.55,.16),(norm(load(rk+'falling_03.ogg')[:int(1.4*SR)]),.95,.12)),drive=3.0,br='128k')
put('esniper',cut(G+'Arisaka_E_18P.wav',.38,2.2),drive=1.6)
B='usc/SSE_Library_GUNS/GUNMech_'; put('bolt',load(B+'Cocking_bolt_action_rifle_indoors.flac',2.27,1.2),.8); put('clip',load(B+'Loading_a_clip_into_a_rifle.flac',1.25,1.1),.7); put('magin',load(B+'Loading_a_clip_into_a_rifle.flac',4.5,.6),.8); put('empty',load(B+'Cock_and_fire_empty_rifle_many_takes.flac',.8,.35),.7); put('rack',load(B+'Cocking_a_rifle_indoors.flac',.28,.95),.7)
Z='oga_sfx100b/sfx_100_v2.zip:sfx100v2_'; [put(f'step{i+1}',mix((filt(load(Z+f'footstep_0{i%2+1}.ogg'),60,5200),0,1),(filt(nz(.16)*env(.16,34)*np.clip(rg.random(int(.16*SR))*3-2.2,0,1),900,7000),.02,1.2+i*.2)),.6) for i in range(4)]
rk='oga_breaking/sfx_breaking_and_falling.zip:bfh1_rock_'; boom('boom1','03-Grenades_Exploding.flac',4.74,'16-Explosion_with_Metallic_Debris.flac',3.11); boom('boom2','15-Five_Loud_Bursts.flac',8.28,'16-Explosion_with_Metallic_Debris.flac',3.11); put('land',load(Z+'hit_01.ogg'),.7); put('body',mix((filt(load(Z+'hit_02.ogg'),30,1400),0,1),(filt(load(Z+'hit_03.ogg'),60,2600),.17,.6)),.8)
wet=lambda d,k,lo,hi: filt(nz(d)*env(d,k)*(np.clip(np.interp(np.arange(int(d*SR)),np.arange(0,int(d*SR),260),rg.random(int(d*SR)//260+1)),.15,1)),lo,hi)
put('flesh1',mix((norm(thump(.16,95)),0,.9),(norm(wet(.22,26,300,3800)),.0,.9),(norm(wet(.30,15,900,5200)),.03,.35)),drive=1.6); put('flesh2',mix((norm(thump(.16,80)),0,.9),(norm(wet(.24,22,250,3200)),.0,.9)),drive=1.6)
put('head',mix((norm(load('oga_metalimpact/clink3.wav')),0,.50),(norm(load('oga_metalimpact/bing1.wav')[:int(.5*SR)]),.0,.22),(norm(filt(load('oga_breaking/sfx_breaking_and_falling.zip:bfh1_wood_breaking_01.ogg')[:int(.25*SR)],300,5200)),.004,.65),(norm(thump(.24,58)),0,1.1),(norm(wet(.42,11,380,5600)),.012,.9),(norm(wet(.55,8,700,4200)),.10,.35)),drive=2.3,br='128k')
put('splat',mix((norm(wet(.5,9,260,4600)),0,1),(norm(filt(load('oga_breaking/sfx_breaking_and_falling.zip:bfh1_wood_breaking_01.ogg')[:int(.3*SR)],500,6500)),.0,.7),(norm(thump(.2,70)),0,.8)),drive=2.2)
put('pin',mix((norm(load('oga_metalimpact/clink3.wav')[:int(.35*SR)]),0,.6),(filt(load('oga_metalwood/100-CC0-wood-metal-SFX.zip:tools_03.ogg')[:int(.14*SR)],900,8000),.05,.9)),.5)
put('shell',load(B+'Loading_shotgun_indoors.flac',0,.5),.6)
put('helmet',load('oga_metalwood/100-CC0-wood-metal-SFX.zip:metal_falling_01.ogg')[:int(1.4*SR)],.5)
put('stone1',mix((norm(load(rk+'hit_01.ogg')[:int(.7*SR)]),0,1),(norm(filt(nz(.05)*env(.05,90),1500)),0,.7),(norm(load(rk+'falling_01.ogg')[:int(1.0*SR)]),.08,.35)),.8); put('stone2',mix((norm(load(rk+'breaking_01.ogg')[:int(.7*SR)]),0,1),(norm(filt(nz(.05)*env(.05,90),1500)),0,.7),(norm(load(rk+'falling_03.ogg')[:int(1.0*SR)]),.08,.35)),.8); put('dirt',mix((norm(filt(nz(.25)*env(.25,24),80,1800)),0,1),(norm(filt(nz(.4)*env(.4,14),900,5000)),.03,.25)),.7); put('wood',load('oga_metalwood/100-CC0-wood-metal-SFX.zip:wood_hit_03.ogg')[:int(.6*SR)],.8); put('metal',load('oga_metalwood/100-CC0-wood-metal-SFX.zip:metal_hit_02.ogg')[:int(.9*SR)],.8)
def whiz(f0,f1,d): t=np.arange(int(d*SR))/SR; c=np.exp(-((t-.03)/.012)**2); s=np.sin(2*np.pi*np.cumsum(f0+(f1-f0)*t/d)/SR)*np.exp(-t*13)*.35; return norm(filt(nz(d)*c,1800))*1.0+s.astype(np.float32)*.5+norm(filt(nz(d)*np.exp(-t*16).astype(np.float32),2500,9000))*.35
put('whiz1',whiz(3200,1100,.32),.7); put('whiz2',whiz(2700,800,.36),.7); put('whiz3',whiz(3900,1500,.28),.7)
f='usc/SSE_Library_BULLETS/BLLTRico_Rifle_ricochets.flac'; x=load(f,0,40); e=np.abs(x[:len(x)//441*441].reshape(-1,441)).max(1); on=[]; last=-200
for i,v in enumerate(e):
    if v>e.max()*.3 and i-last>70: on.append(i/100)
    if v>e.max()*.3: last=i
print('跳彈',on[:12]); [put(f'rico{i+1}',cut(f,o,1.3,fade=.6),.6) for i,o in enumerate(on[1:4])]
put('zoom',mix((filt(load('oga_metalwood/100-CC0-wood-metal-SFX.zip:tools_03.ogg')[:int(.14*SR)],700,8000),0,1),(norm(filt(nz(.07)*env(.07,60),2400)),0,.25)),.5); put('heart',mix((thump(.2,48),0,1),(thump(.2,42),.19,.7)),.8); t=np.arange(int(.5*SR))/SR; put('breath',filt(nz(.8)*np.sin(np.pi*np.arange(int(.8*SR))/SR/.8).astype(np.float32)**2,500,2600),.4); put('gasp',filt(nz(.55)*(np.minimum(t.repeat(1)[0:1].sum()+np.arange(int(.55*SR))/SR/.05,1)*np.exp(-np.arange(int(.55*SR))/SR*6)).astype(np.float32),600,3800),.5)
put('kill',mix((norm(np.sin(2*np.pi*1180*t)*np.exp(-t*24)+.5*np.sin(2*np.pi*1770*t)*np.exp(-t*30)).astype(np.float32),0,.5),(thump(.14,120),0,.5)),.55); put('hkill',mix((norm((np.sin(2*np.pi*1568*t)+.6*np.sin(2*np.pi*2352*t)+.3*np.sin(2*np.pi*3136*t))*np.exp(-t*15)).astype(np.float32),0,.55),(thump(.16,130),0,.6)),.6)
w=load('usc/Red_Library_Nature_Wind/'+sorted(os.listdir(R+'usc/Red_Library_Nature_Wind'))[0],4,26); war=filt(load('usc/GOLD_TAPE_33_Explosions_and_War/'+sorted(os.listdir(R+'usc/GOLD_TAPE_33_Explosions_and_War'))[0],2,26),40,900); fr=load('usc/Red_Library_Fire/R30-09-Fires_Burns_Wood_and_Metal_Crackling.flac',3,9)
def loop(x,f=2.0): n=int(f*SR); a=x[:-n].copy(); k=np.linspace(0,1,n,dtype=np.float32); a[:n]=a[:n]*np.sqrt(k)+x[-n:]*np.sqrt(1-k); return a
L=min(len(w),len(war)); put('amb',loop(norm(filt(w,70,3500))[:L]*.8+norm(war)[:L]*.30),.6,'80k'); put('fire',loop(fr,1.0),.6,'64k'); print(len(os.listdir(O)),'檔', sum(os.path.getsize(O+f) for f in os.listdir(O))//1024,'KB')
