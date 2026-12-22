# The HD view's textures: "python tools/hd_art/tex.py <out dir>" writes <layer>_c.jpg (colour) and <layer>_n.jpg (normal x, normal y,
# roughness), 512 px, tiling, in kit.py's layers, and glass.jpg, the stained glass. All procedural, original; needs numpy, scipy, Pillow.
import numpy as np, math, sys, random
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf
rng = np.random.default_rng(7); O = sys.argv[1] + '/'; N = 512
def noise(n, beta, ax=1, ay=1, lo=0):
    f = np.sqrt((np.fft.fftfreq(n)[:, None]*n*ay)**2+(np.fft.rfftfreq(n)[None]*n*ax)**2); f[0, 0] = 1; a = np.fft.rfft2(rng.normal(size=(n, n)))*f**-beta; a[f < lo] = 0; a[0, 0] = 0
    a = np.fft.irfft2(a, (n, n)); return a/a.std()
def save(name, a, q=80): Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).save(O+name+'.jpg', quality=q)
def mat(name, h, s, col, rough):
    x = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*s; y = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*s; k = 1/np.sqrt(x*x+y*y+1)
    save(name+'_n', np.stack([-x*k*.5+.5, y*k*.5+.5, np.clip(rough, .05, 1)], -1), 80); save(name+'_c', col)
def tint(v, a, b): v = np.clip(v, 0, 1)[..., None]; return np.array(a)*(1-v)+np.array(b)*v
W = lambda a, s: gf(a, s, mode='wrap')
b = noise(N, 1.5, lo=2); f = noise(N, .7); pits = np.clip(W(noise(N, .2), 1)*5-1.6, 0, 2); crack = np.exp(-(noise(N, 1.7, lo=3)/.02)**2)*np.clip(noise(N, 1.6)+.1, 0, 1)
stone = tint(.5+b*.17+f*.06-pits*.16-crack*.4, (.50, .49, .47), (1, .98, .94)); hs = b*.8+f*.26-pits*.9-crack*2.4; rs = np.clip(.74+f*.05-b*.06, .35, 1); mat('stone', hs, 1, stone, rs)
y, x = np.mgrid[:N, :N]
# wood: boards sawn through the rings, the grain bent round knots, its pores along it; turned to run along the texture's x, a piece's
# length in kit.py
def wood():
    r = np.random.default_rng(11); bend = noise(N, 2.0, ax=.7, ay=2.2, lo=1)*6; near = np.zeros((N, N)); push = np.zeros((N, N))
    for _ in range(3):
        kx, ky, s = r.uniform(0, N), r.uniform(0, N), r.uniform(6, 11); dx = (x-kx+N/2) % N-N/2; dy = ((y-ky+N/2) % N-N/2)*.42; q = np.sqrt(dx*dx+dy*dy)/s; near = np.maximum(near, np.exp(-q*q*1.4)); push += np.sign(dx)*s*1.5*np.exp(-q*q*.35)*np.tanh(np.abs(dx)/3)
    c = (x+bend+push)*2*math.pi/N; ring = c*17+1.5*np.sin(c*2)+1.1*np.sin(c*5); saw = (ring/(2*math.pi)) % 1; late = np.where(saw < .8, saw/.8, (1-saw)/.2)**2.2
    pore = np.clip(noise(N, .35, ax=.03, ay=1)-.9, 0, 2); streak = noise(N, .9, ax=.06, ay=1); return late, pore, streak, near
late, pore, streak, near = (a.T for a in wood()); w = -late*.5-pore*.5+streak*.12-near*.6
mat('wood', w, 1.2, tint(.82-late*.22-pore*.2+streak*.07-near*.62, (.34, .27, .22), (1, .95, .87)), np.clip(.42+late*.12+pore*.12, .25, 1))
# metal: brushed one way, scratched every way, a patina gathered in the low spots
im = Image.new('L', (N*2, N*2), 0); d = ImageDraw.Draw(im); q = random.Random(9)
for _ in range(150): a = q.uniform(0, 6.3); l = q.uniform(20, 150); u, v = q.uniform(0, 2*N), q.uniform(0, 2*N); [d.line((u+i, v+j, u+i+l*math.cos(a), v+j+l*math.sin(a)), fill=q.randint(60, 230), width=1) for i in (0, -2*N, 2*N) for j in (0, -2*N, 2*N)]
scr = np.asarray(im.resize((N, N), Image.LANCZOS))/255.; b = noise(N, 1.5, lo=2); s = noise(N, .55, ax=.02, ay=1); dent = W(noise(N, .4), 16); dent /= dent.std(); pat = np.clip(b*.5+dent*.25-.35, 0, 1)
mat('metal', dent*.45+s*.05-scr*.9, .5, tint(.86+s*.018+dent*.05+scr*.35-pat*.42, (.44, .38, .31), (1, .99, .97)), np.clip(.25+pat*.4+s*.02+scr*.12, .12, .9))
k = 2*math.pi/N; twill = np.abs(((x*96+y*96)/N) % 1-.5)*2; thread = np.sin(x*k*64)*.5+np.sin(y*k*64)*.5; b = noise(N, 1.4); slub = noise(N, .5, ax=.05)*.5+noise(N, .5, ay=.05)*.5
mat('cloth', twill*.45+thread*.2+slub*.2+b*.4, .5, tint(.66+(twill-.5)*.12+slub*.06+b*.10, (.46, .46, .47), (1, 1, 1)), np.clip(.9-twill*.08+b*.03, .6, 1))
b = noise(N, 1.3); f = noise(N, .5); mat('leather', b*.35+W(f, .9)*1.0-np.clip(np.abs(W(noise(N, .6), 2.2))*-9+.5, 0, 1)*.5, .5, tint(.55+b*.2, (.5, .5, .5), (1, 1, 1)), np.clip(.55+b*.08, .3, .9))
b = noise(N, 1.4); mat('smooth', b*.2, .3, tint(.7+b*.12, (.62, .6, .56), (1, 1, 1)), np.clip(.46+b*.06, .2, .9))
# the walls' blocks (four courses, a bond of half a block) and the floor's flags, mortar sunk between them
def blocks(rows, cols, joint, dressed, jitter, seed):
    r = np.random.default_rng(seed); d = np.full((N, N), 9e9); ident = np.zeros((N, N), int); H = N/rows
    for i in range(rows):
        e = (np.arange(cols)+(.5 if i % 2 else 0)+r.uniform(-jitter, jitter, cols))*N/cols; yy = (y-i*H) % N; inrow = yy < H
        for j in range(cols):
            a, c = e[j], e[(j+1) % cols]+(N if j == cols-1 else 0); xx = (x-a) % N; m = inrow & (xx < c-a); dd = np.minimum.reduce([xx, c-a-xx, yy, H-yy]); d[m] = dd[m]; ident[m] = i*cols+j
    chip = np.clip(noise(N, 1.1, lo=4)-.7, 0, 2)*4+np.clip(noise(N, .8, lo=9), -1, 1)*.7; d = np.where(d > joint, np.maximum(d-chip*np.exp(-np.clip(d-joint, 0, 99)/9), joint*.8), d); e = np.clip((d-joint)/dressed, 0, 1); lift = r.normal(0, 1, rows*cols)[ident]; return e*e*(3-2*e), lift, d < joint
def slabs(name, rows, cols, joint, dressed, jitter, seed, polish):
    e, lift, gap = blocks(rows, cols, joint, dressed, jitter, seed); n = noise(N, 1.2, lo=2); col = stone*(1+.09*lift+.03*n)[..., None]*(.55+.45*e)[..., None]; col[gap] *= .42
    mat(name, e*3.6+hs*.45+lift*.12, .95, col, np.where(gap, .95, np.clip(rs-polish+.05*n, .22, 1)))
slabs('block', 5, 3, 2.4, 6, .08, 3, 0); slabs('flag', 4, 4, 2, 4, .05, 5, .30)
# parchment: a 2 x 2 atlas of written sheets, glyphs of no script
P = N; b = noise(P, 1.6); e = noise(P, .8); im = Image.fromarray((np.clip(tint(.62+b*.16+e*.03, (.62, .50, .32), (.98, .92, .76)), 0, 1)*255).astype(np.uint8)); d = ImageDraw.Draw(im); r = random.Random(3)
def glyph(x, y, s, c, w):
    q = [(x+r.random()*s*.7, y+r.random()*s) for _ in range(r.randint(2, 4))]; d.line(q, fill=c, width=w)
    if r.random() < .5: d.line([(x+s*.2, y), (x+s*.2, y+s)], fill=c, width=w)
for q in range(4):
    ox, oy = (q % 2)*256, (q//2)*256; d.rectangle((ox+18, oy+16, ox+62, oy+60), fill=(126, 26, 18)); [glyph(ox+24, oy+22, 32, (222, 178, 90), 4) for _ in range(2)]; yy = oy+20
    while yy < oy+232:
        xx = ox+(74 if yy < oy+66 else 20)
        while xx < ox+226: [glyph(xx+k*6, yy, 8, (52, 36, 24), 1) for k in range(r.randint(2, 7))]; xx += r.randint(20, 48)
        yy += 14 if r.random() > .13 else 24
    d.ellipse((ox+200, oy+214, ox+228, oy+242), fill=(136, 20, 14))
im.save(O+'parch_c.jpg', quality=88); h = b*.3+e*.2; gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*.35; gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*.35; save('parch_n', np.stack([-gx*.5+.5, gy*.5+.5, np.full_like(h, .82)], -1), 90)
# the stained glass: an original figure, a hooded clerk before a cog of rays, a skull at its foot
w, h = 384, 1100; K = 960/w; ids = Image.new('L', (w, h), 0); d = ImageDraw.Draw(ids); X = lambda u, v: (w*(.5+u), h*(1-v))
col = {0: (20, 52, 120), 1: (196, 140, 30), 2: (150, 14, 12), 3: (92, 6, 10), 4: (226, 206, 150), 5: (24, 110, 104), 6: (12, 14, 20), 7: (230, 96, 20), 8: (66, 120, 190)}
def poly(i, p, mir=False):
    d.polygon([X(*q) for q in p], fill=i)
    if mir: d.polygon([X(-u, v) for u, v in p], fill=i)
def disc(i, u, v, r): c = X(u, v); d.ellipse((c[0]-r*w, c[1]-r*w, c[0]+r*w, c[1]+r*w), fill=i)
def cog(i, u, v, r, t=12): c = X(u, v); d.polygon([(c[0]+q*r*w*math.cos(2*math.pi*(k+a)/t), c[1]+q*r*w*math.sin(2*math.pi*(k+a)/t)) for k in range(t) for a, q in ((0, .82), (.4, .82), (.5, 1), (.9, 1))], fill=i)
for k in range(24): a = math.pi*(k/12); c = X(0, .62); d.polygon([c, (c[0]+1500*math.cos(a), c[1]+1500*math.sin(a)), (c[0]+1500*math.cos(a+.13), c[1]+1500*math.sin(a+.13))], fill=8)
cog(1, 0, .62, .36, 16); disc(7, 0, .62, .27); poly(2, [(0, .58), (.2, .555), (.3, .45), (.34, .12), (0, .12)], True); poly(3, [(0, .5), (.08, .48), (.12, .12), (0, .12)], True); poly(3, [(.2, .55), (.3, .45), (.37, .30), (.26, .31), (.19, .44)], True)
poly(4, [(-.06, .5), (.06, .5), (.07, .16), (-.07, .16)]); poly(2, [(0, .71), (.09, .69), (.15, .635), (.13, .58), (0, .56)], True); poly(6, [(0, .675), (.065, .66), (.09, .62), (.06, .58), (0, .572)], True); disc(5, -.036, .625, .02); disc(5, .036, .625, .02)
for s in (-1, 1): cog(1, s*.3, .85, .1, 10); disc(2, s*.3, .85, .05)
poly(5, [(-.5, 0), (.5, 0), (.5, .11), (-.5, .11)]); disc(4, 0, .06, .11); poly(4, [(-.06, .045), (.06, .045), (.05, .018), (-.05, .018)]); disc(6, -.045, .062, .03); disc(6, .045, .062, .03)
I = np.array(ids); yy, xx = np.mgrid[:h, :w]; b1 = (xx < 24) | (xx > w-24) | (yy > h-20); I[b1] = 1; n = 420; pts = rng.uniform((0, 0), (w, h), (n, 2))
for _ in range(3): q = rng.uniform((0, 0), (w, h), (40000, 2)); i = cKDTree(pts).query(q)[1]; c = np.bincount(i, minlength=n); pts = np.stack([np.bincount(i, q[:, k], n)/np.maximum(c, 1) for k in (0, 1)], 1)
dd, ii = cKDTree(pts).query(np.stack([xx.ravel(), yy.ravel()], 1), k=2); lead = ((dd[:, 1]-dd[:, 0]) < 3).reshape(h, w); cell = ii[:, 0].reshape(h, w); cell[b1] = 1000+(yy//32)[b1]; lead[b1] = ((yy % 32) < 3)[b1]; I[b1 & ((yy//32) % 2 == 0)] = 2
ed = np.zeros((h, w), bool)
for ax in (0, 1): ed |= np.roll(I, 1, ax) != I
ed = gf(ed.astype(float), 1.1) > .14; br = rng.uniform(.55, 1.35, 2000); hue = rng.normal(0, .05, (2000, 3)); g = np.array([col[k] for k in range(9)])[I]/255.; n2 = gf(rng.normal(size=(h, w)), 7); n2 /= n2.std()
g = np.clip(g*(br[cell]*(1+.13*n2))[..., None]+hue[cell]*.6, 0, 1); g[lead | ed] = (.004, .004, .006); save('glass', g, 90)
import hashlib, json, sys as _s; json.dump({'sources': hashlib.sha256(open(__file__, 'rb').read().replace(b'\r', b'')).hexdigest()}, open(_s.argv[1] + '/textures.json', 'w')) # ui/hdview.test.mjs compares
print('textures ok')
