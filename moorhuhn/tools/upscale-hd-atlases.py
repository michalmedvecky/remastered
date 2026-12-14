"""Offline Real-ESRGAN inference, no upload/API. BSD model attribution in vendor/."""
import argparse, hashlib, json, time
from pathlib import Path
import numpy as np
from PIL import Image
import torch
from vendor.srvgg_arch import SRVGGNetCompact

p=argparse.ArgumentParser();p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--start',type=int,default=0);p.add_argument('--end',type=int);a=p.parse_args()
root=a.root;layout=json.loads((root/'hd-source/atlas-layout.json').read_text());weights=root/'hd-source/model/realesr-general-x4v3.pth'
device=torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
model=SRVGGNetCompact(num_in_ch=3,num_out_ch=3,num_feat=64,num_conv=32,upscale=4,act_type='prelu')
checkpoint=torch.load(weights,map_location='cpu',weights_only=True);model.load_state_dict(checkpoint.get('params_ema',checkpoint.get('params',checkpoint)),strict=True)
model.eval().to(device);half=device.type=='mps'
if half:model.half()
print(json.dumps({'device':str(device),'half':half,'torch':torch.__version__,'modelSHA256':hashlib.sha256(weights.read_bytes()).hexdigest()}),flush=True)
records=[]
for i,row in enumerate(layout['atlases']):
 if i<a.start or (a.end is not None and i>=a.end):continue
 src=root/'hd-source/input'/row['name'];dst=root/'hd-source/generated'/row['name'];before=time.monotonic()
 if hashlib.sha256(src.read_bytes()).hexdigest()!=row['sha256']:raise RuntimeError('Source atlas changed')
 rgb=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)/255
 # Match the project's official RGB tensor convention. Inference is tiled with
 # 40 source-pixel overlap (> the 34-pixel convolution radius), then cropped.
 output=np.zeros((4096,4096,3),dtype=np.uint8)
 with torch.inference_mode():
  for y in range(0,1024,256):
   for x in range(0,1024,256):
    x0=max(0,x-40);y0=max(0,y-40);x1=min(1024,x+256+40);y1=min(1024,y+256+40)
    tensor=torch.from_numpy(rgb[y0:y1,x0:x1].transpose(2,0,1).copy()).unsqueeze(0).to(device)
    if half:tensor=tensor.half()
    result=model(tensor).float().clamp_(0,1).squeeze(0).permute(1,2,0).cpu().numpy()
    cropped=result[(y-y0)*4:(y-y0+256)*4,(x-x0)*4:(x-x0+256)*4]
    output[y*4:(y+256)*4,x*4:(x+256)*4]=np.rint(cropped*255).astype(np.uint8)
 Image.fromarray(output).save(dst,compress_level=6)
 record={'atlas':row['name'],'inputSHA256':row['sha256'],'outputSHA256':hashlib.sha256(dst.read_bytes()).hexdigest(),'width':4096,'height':4096,'seconds':round(time.monotonic()-before,2)};records.append(record)
 print(json.dumps(record),flush=True)
 (root/'hd-source'/f'inference-{a.start}.json').write_text(json.dumps({'model':'Real-ESRGAN realesr-general-x4v3','modelSHA256':hashlib.sha256(weights.read_bytes()).hexdigest(),'device':str(device),'torch':torch.__version__,'half':half,'scale':4,'tile':256,'overlap':40,'networkUploads':False,'atlases':records},indent=2)+'\n')
