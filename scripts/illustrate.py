"""Draw the private field guide's local, scalable print illustrations. No remote assets."""
import math, random
from pathlib import Path
from xml.sax.saxutils import escape
OUT=Path(__file__).resolve().parents[1]/'public'
random.seed(32)
s=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 310" preserveAspectRatio="xMaxYMid slice">']
def put(v): s.append(v)
def path(d,fill='none',stroke='none',w=1,extra=''):
    put(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" {extra}/>')
def circ(x,y,r,col,extra=''):
    put(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{col}" {extra}/>')
def pts(p): return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in p)
put('''<defs><linearGradient id="sky" x2=".2" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#e3e6d9"/><stop offset=".75" stop-color="#eeead7"/><stop offset="1" stop-color="#d0d7be"/></linearGradient><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".12" stop-color="white" stop-opacity=".06"/><stop offset=".36" stop-color="white" stop-opacity=".72"/><stop offset=".52" stop-color="white"/></linearGradient><mask id="veil"><rect width="850" height="310" fill="url(#fade)"/></mask></defs><g mask="url(#veil)"><path fill="url(#sky)" d="M0 0h850v310H0z"/>''')
# Morning sun, light screenprint rings and sky marks
circ(576,81,32,'#d6ad73')
for i in range(190):
    a=random.uniform(0,6.28); r=32*math.sqrt(random.random())
    circ(round(576+r*math.cos(a),1),round(81+r*math.sin(a),1),random.choice([.3,.5,.8]),'#eee8ce','opacity=".48"')
for i in range(55):
    x=random.randrange(30,850);y=random.randrange(15,135);l=random.randrange(9,62)
    path(f'M{x} {y}q{l/2} -1 {l} 0','none','#a5b4a0',.6,'opacity=".4"')
# layered carved hills: irregular edges, following contour strokes and terraced hatch marks
def hill(tag,base,amp,stage,col,ink):
    def h(x):
        return base + amp*(.58*math.sin(x/105+stage)+.34*math.sin(x/60+stage*.3)+.13*math.sin(x/19+stage)+.04*math.sin(x/4.9+stage))
    ridge=[(x,h(x)+random.uniform(-1,1)) for x in range(-10,862,3)]
    d=pts(ridge)+' L860 311H-10Z'
    put(f'<defs><clipPath id="{tag}"><path d="{d}"/></clipPath></defs>')
    path(d,col)
    put(f'<g clip-path="url(#{tag})">')
    for i in range(230 if tag!='front' else 150):
        x=random.randrange(-10,850); offset=random.uniform(1,95); length=random.randrange(7,52)
        p=[(x+j,h(x+j)+offset+j*.085+math.sin(j/9)*1.1) for j in range(0,length,3)]
        path(pts(p),'none',ink,random.uniform(.35,.72),'opacity=".58"')
    put('</g>')
    return h
hill('distant',133,36,2.2,'#c6d0bd','#94a992')
hill('far',153,32,5,'#a6b9a3','#77967f')
mid=hill('mid',179,41,1.1,'#839f88','#577d68')
def tree(x,y,h,color):
    w=h*random.uniform(.19,.26); outline=[(x,y-h)]
    for side in [1,-1]:
        branches=[]
        for a in range(1,7):
            f=a/7
            branches += [(x+side*f*w*.37,y-h+h*f-h*.1),(x+side*f*w*(1+random.random()*.34),y-h+h*f),(x+side*f*w*.48,y-h+h*f-.3)]
        if side==1:outline+=branches+[(x+w*.08,y),(x-w*.08,y)]
        else:outline+=list(reversed(branches))
    path(pts(outline)+'Z',color)
for x in range(0,860,4):
    if math.sin(x*.039)+math.sin(x*.10)>-.55:
        y=mid(x)+random.uniform(2,8);tree(x+random.uniform(-3,3),y,random.uniform(5,15),'#6f8e77')
hill('valley',211,31,4.2,'#b5bfa1','#879975')
# Meandering pale river meandering into the valley, water etch
river='M520 184 C603 193 463 202 515 211 C549 217 644 213 633 223 C621 237 535 238 528 254 C522 275 637 273 699 310 L567 310 C543 296 457 281 471 258 C487 237 600 230 610 224 C617 219 532 222 505 215 C462 202 584 193 520 184Z'
path(river,'#e7e8d4')
put(f'<clipPath id="river"><path d="{river}"/></clipPath><g clip-path="url(#river)">')
for i in range(1600):
    x=random.randrange(465,700);y=random.randrange(184,311);l=random.randrange(3,23)
    path(f'M{x} {y}q{l/2} -1 {l} -1','none','#7d9c91',.65)
put('</g>')
# Right bank climbs the edge and holds a stand of dark pine
def bank(x):return 276-94/(1+math.exp(-(x-732)/42))+7*math.sin(x/27)
d=pts([(x,bank(x)) for x in range(484,857,4)])+'L860 311H484Z'
path(d,'#718b6e')
for x in range(695,850,4):
    tree(x,bank(x)+random.uniform(-1,8),random.randrange(8,27)*(1+(x-695)/210),'#607e65')
for i in range(570):
    x=random.randrange(501,850); y=random.uniform(bank(x)+4,329);l=random.randrange(3,24)
    path(f'M{x} {y:.1f}q{l*.55:.1f} -2 {l} -4','none','#4f705a',.7,'opacity=".65"')
# Near foreground peninsula, ink strata and wild grasses
def front(x):return 276+29*math.sin(x/143-2.25)+11*math.sin(x/62)
p=[(x,front(x)) for x in range(-5,865,3)]
path(pts(p)+'L860 311H-5Z','#526f59')
for j in range(950):
    x=random.randrange(0,850);y=random.uniform(front(x)+2,334);l=random.randrange(3,32)
    if y<310:path(f'M{x} {y:.1f}q{l*.4:.1f} 0 {l} -4','none',random.choice(['#364f43','#91a385','#adb59a']),.6,'opacity=".8"')
for j in range(240):
    x=random.randrange(120,850);y=front(x)+random.randrange(1,4)
    if math.sin(x*.11)>.05:path(f'M{x} {y:.1f}q0 -4 -3 -8m3 8q2 -6 4 -9','none','#526f59',.7)
for x,y,z in [(795,244,65),(816,245,91),(840,238,61),(738,251,39),(772,243,33),(257,274,26),(266,276,39),(276,278,28)]:
    tree(x,y,z,'#415f4f')
for x,y,k in [(514,61,1),(496,67,.7),(665,43,.8)]:
    path(f'M{x} {y}q{4*k} -1 {7*k} {3*k}q{3*k} -4 {7*k} -4','none','#667765',1.4,'stroke-linecap="round"')
put('</g></svg>')
(OUT/'art/river-valley.svg').write_text(''.join(s))
s=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140" fill="none" stroke="#657466" stroke-linecap="round" stroke-linejoin="round">']
for j,(x0,y0,dx,dy,parts) in enumerate([(43,135,19,-110,11),(43,126,-31,-71,8),(48,112,47,-67,8)]):
    path(f'M{x0} {y0}q{dx*.22} {dy*.6} {dx} {dy}','none','#7c8a6e',1.3)
    for i in range(1,parts):
        t=i/parts; x=x0+dx*(.5*t+.5*t*t);y=y0+dy*t;s1=1 if i%2 else -1; w=(11*(1-t)+6)*s1;h=14*(1-t)+8
        path(f'M{x:.1f} {y:.1f}q{w:.1f} -.5 {w*1.3:.1f} {-h:.1f}q{-w:.1f} 1 {-w*1.3:.1f} {h:.1f}z','#c0c6a8','#76836c',.8)
        path(f'M{x:.1f} {y:.1f}l{w*1.15:.1f} {-h*.85:.1f}','none','#859073',.6)
s.append('</svg>');(OUT/'art/sprig.svg').write_text(''.join(s))
# Small engraved contours for reset card
s=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 130">']
for i in range(16):
    path(f'M{64-i*5} 144 C{200-i*5} {99-i*2} {44-i*3} {86-i*3} {157-i*2} {55-i*3} S{207-i*2} {19-i*2} 245 {0-i*2}','none','#9aa994',.9)
s.append('</svg>');(OUT/'art/contours.svg').write_text(''.join(s))
