"""Series 100 touch plate. Run Blender in background with --python tools/blender/touch100.py -- ui/kit/parts"""
import os
here = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(here, 'parts.py')).read().split('\nALL = dict(')[0], 'parts.py', 'exec'))
s = clear()
camera(s, 48, 106, 4)
def rounded(name, x, y, w, h, z, r, mat):
    bevel = min(.28, r / 2)
    mesh = loft([(w, h, r, z), (w, h, r, z + .32), (w - bevel*2, h - bevel*2, r - bevel, z + .55)])
    add(s, name, mesh, mat, (x,y,0), smooth=False)
phenolic = material('bakelite', (.032, .019, .014), .28)
gold = material('brass', (.83,.48,.125), .34,.84)
rounded('base',0,0,46,104,0,3,phenolic)
for side in [-1,1]:
    rounded('rail',side*18,0,2,84,.55,.8,gold)
    for row in range(12):
        rounded('finger',side*2, (row*2 + (side+1)/2 - 11.5)*3.45, 32, 2.25,.55,.8,gold)
    screw(s,(0,side*47,.55),.5*side)
write_png(OUT+'/touch100.png',plain(shoot(s,'contact')))
