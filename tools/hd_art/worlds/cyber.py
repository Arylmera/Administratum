from kit import *
def body(h, w=8):
    def f():
        with ext(tint=1/4): lathe('leather', [(w, 0), (w*.9, h*.5), (w*.7, h*.72)], 20)
        with ext(tint=2/4, part=(1, 0, 0, 0)): lathe('smooth', [(2, h*.72), (5, h*.8), (4, h*.95), (1, h)], 20)
    return f
def tower():
    box('metal', -50, 50, -50, 50, 0, 239, '#26304a')
    with ext(e=.4): box('smooth', -30, 30, 50, 51, 40, 200, '#ff4fa0')
def desk(): box('metal', 0, 64, 2, 22, 0, 18, '#3a3f55')
MODELS = {'scribe': (body(42), (900, 200)), 'scribe_sit': (body(38), (900, 200)), 'adept': (body(28, 6), (900, 200)), 'watch': (body(44), (900, 200)), 'MAGOS': (body(56, 11), (900, 200)), 'desk': (desk, (200, 50)), 'TOWER_0': (tower, (200, 60)), 'TOWER_1': (tower, (200, 60)), 'TOWER_2': (tower, (200, 60))}
