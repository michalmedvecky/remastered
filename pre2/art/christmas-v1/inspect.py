"""Read generated PNGs without changing pixels; write atlas metadata."""
from pathlib import Path
import hashlib, json
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent
names = {
 'hero':['idle-0','idle-1','run-0','run-1','run-2','run-3','jump','fall','crouch','attack-windup','attack-swing','attack-recover','attack-down','attack-up','hurt','victory'],
 'cast':['child-idle','child-walk-0','child-walk-1','child-happy','deer-idle','deer-walk-0','deer-walk-1','deer-happy','snowman-idle','snowman-wave','snowman-hop','snowman-happy'],
 'kneeling':['kneel-0','kneel-1'],
 'items':['gift-red','gift-green','gift-blue','candy','gingerbread','cookie','bell','bauble','key','globe','stocking','star'],
}
def cuts(projection, count):
    result = [0]
    for k in range(1, count):
        middle = round(len(projection)*k/count)
        radius = round(len(projection)/count*.20)
        lo, hi = middle-radius, middle+radius
        section = projection[lo:hi]
        candidates = np.flatnonzero(section == section.min()) + lo
        result.append(int(candidates[np.argmin(abs(candidates-middle))]))
    return result + [len(projection)]

manifest = {'version':1, 'cheat':'VANOCE', 'integratedIntoGame':True,
    'facing':'right', 'mirrorForLeft':True, 'atlases':{},
    'notes':['Preparatory artwork; not a replacement for native sprites.idx.',
             'Use constant pixelsPerUnit per atlas; do not normalize each pose height.',
             'Animation timing and foot pivots require gameplay review before integration.']}
report = {}
for name, ids in names.items():
    path = root / (name+'.png')
    im = Image.open(path)
    assert im.mode == 'RGBA'
    alpha = np.asarray(im)[:,:,3]
    solid = alpha >= 32
    columns=2 if name=='kneeling' else 4
    rows = len(ids)//columns
    ys = cuts(solid.sum(axis=1), rows)
    frames, loads = {}, []
    for row in range(rows):
        y0,y1 = ys[row:row+2]
        xs = cuts(solid[y0:y1].sum(axis=0), columns)
        for col in range(columns):
            x0,x1 = xs[col:col+2]
            yy,xx = np.nonzero(alpha[y0:y1,x0:x1]>=8)
            assert len(xx)>100
            bx,by = x0+int(xx.min()), y0+int(yy.min())
            w,h = int(xx.max()-xx.min()+1), int(yy.max()-yy.min()+1)
            frames[ids[row*columns+col]] = {'rect':[bx,by,w,h], 'pivot':[w/2,h], 'cell':[x0,y0,x1-x0,y1-y0]}
            if col: loads.append(int(solid[y0:y1,x0].sum()))
        if row: loads.append(int(solid[y0].sum()))
    assert max(loads)==0, (name,loads)
    ppu = frames[ids[0]]['rect'][3] / (36 if name.startswith('hero') else 28 if name=='cast' else 22 if name=='kneeling' else 14)
    manifest['atlases'][name] = {'file':path.name,'width':im.width,'height':im.height,'frames':frames,'pixelsPerUnit':ppu,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    report[name] = {'size':list(im.size),'mode':im.mode,'frames':len(ids),'transparentPixels':int((alpha==0).sum()),'alphaRange':[int(alpha.min()),int(alpha.max())],'maxSolidPixelsOnCuts':max(loads)}
manifest['animations'] = {}
bg=root/'background.png'
im=Image.open(bg)
manifest['background']={'file':'background.png','width':im.width,'height':im.height,'sha256':hashlib.sha256(bg.read_bytes()).hexdigest()}
manifest['notes']=['Generated Christmas artwork with alpha; native collision geometry remains authoritative.']

(root/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
(root/'inspection.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
