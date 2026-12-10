import json, os, re, sys, time
from piper_tts import PiperVoice
from piper_tts.config import SynthesisConfig
import lameenc
root,model=sys.argv[1:3]
steps=json.loads(re.search(r'window.PRUMO_ROTEIRO_REAL=(.*?);window.PRUMO_CAPITULOS_REAL=',open(os.path.join(root,'frontend/sites-gerados/demonstracoes/prumo-qa/jogador.js'),encoding='utf8').read()).group(1))
out=os.path.join(root,'frontend/sites-gerados/demonstracoes/prumo-qa/midia/narracao-cadu')
os.makedirs(out,exist_ok=True)
v=PiperVoice.load(model)
cfg=SynthesisConfig(length_scale=.86, noise_scale=.7, noise_w_scale=.85,sentence_silence=.12)
def hash_text(t):
 b=t.encode('utf-16-le');h=0x811c9dc5
 for i in range(0,len(b),2):h=((h^(b[i]|b[i+1]<<8))*0x01000193)&0xffffffff
 return format(h,'08x')
t0=time.monotonic()
for i,p in enumerate(steps,1):
 t=p['texto'];f=os.path.join(out,hash_text(t)+'.mp3')
 if not os.path.exists(f):
  enc=None; data=b''
  for c in v.synthesize(t.replace('Prumo QA','Prumo Q A').replace('IDE','I D E'),syn_config=cfg):
   if enc is None:
    enc=lameenc.Encoder();enc.set_bit_rate(48);enc.set_in_sample_rate(c.sample_rate);enc.set_channels(1);enc.set_quality(2)
   data+=enc.encode(c.audio_int16_bytes)
  if enc is None:raise RuntimeError('no audio')
  with open(f+'.tmp','wb') as h:h.write(data+enc.flush())
  os.replace(f+'.tmp',f)
 if i==1 or i%20==0:print(i,len(steps),round(time.monotonic()-t0,1),flush=True)
print('DONE',len(steps),flush=True)
