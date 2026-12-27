import io, math
import numpy as np, cv2, cairosvg
from PIL import Image, ImageDraw, ImageFont

INK="#17110f"; SKIN="#d98a52"; SHADE="#bd6a38"; BLUSH="#c9472f"; HAIR="#1f3550"; HL="#5f86a8"
SHIRT="#1f8a80"; STRIPE="#f2e3bd"; PANTS="#53406b"; SHOE="#e3a62f"; WHITE="#fbf0d2"; MOUTH="#2a0f12"; TONGUE="#d9605a"

def P(d,fill="none",sw=0,stroke=INK,extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke if sw else "none"}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'

# ---------- kepala (pusat 0,0) ----------
HEAD="M-150,-215 C-60,-245 70,-240 145,-210 C170,-110 195,20 232,115 C262,200 170,245 0,248 C-175,250 -262,205 -235,118 C-198,20 -175,-110 -150,-215 Z"

def head_base():
    s=""
    for k in (-1,1):   # telinga kecil
        s+=f'<g transform="scale({k},1)">'+P("M188,0 C248,-28 266,50 207,70",SKIN,15)+P("M213,12 C238,8 236,40 217,44",sw=8)+'</g>'
    s+=P(HEAD,SKIN,18)
    s+=P("M150,-190 C172,-80 190,20 220,110 C240,185 185,222 90,232 C190,190 195,130 175,60 C155,-30 150,-110 150,-190 Z",SHADE)
    for k in (-1,1):   # arsir pipi
        for i in range(5):
            x=k*(115+i*17); s+=P(f"M{x},{92} l{-14},{34}",sw=7,stroke=BLUSH)
    for x,y in ((-128,62),(-103,72),(-140,84),(112,66),(136,76),(100,82)):
        s+=f'<circle cx="{x}" cy="{y}" r="4.5" fill="#8a4522"/>'
    # rambut: jambul seperti kuas
    s+=P("M-160,-165 C-190,-235 -110,-278 -40,-268 C-55,-315 -5,-372 95,-385 C55,-355 52,-330 62,-318 C90,-345 130,-348 170,-335 C125,-318 108,-295 105,-268 C165,-255 185,-210 162,-162 L128,-192 L112,-158 L78,-200 L52,-170 L20,-205 L-18,-172 L-45,-206 L-86,-168 L-108,-202 Z",HAIR,17)
    for d in ("M-120,-232 C-90,-252 -60,-255 -35,-250","M5,-300 C20,-330 40,-350 62,-360","M90,-245 C118,-240 135,-228 145,-212"):
        s+=P(d,sw=9,stroke=HL)
    return s

def nose():
    return P("M-6,-2 C-22,45 -48,82 -12,92 C10,98 30,88 34,74",SHADE,13)+P("M-8,82 l10,-3",sw=8)

def eye(cx,side,e,uid):
    st=e.get("style","open"); rx,ry=48*e.get("size",1),40*e.get("size",1); cy=-35
    if st=="arc":   return P(f"M{cx-42},{cy+12} Q{cx},{cy-36} {cx+42},{cy+12}",sw=14)
    if st=="closed":return P(f"M{cx-42},{cy} Q{cx},{cy+30} {cx+42},{cy}",sw=13)+P(f"M{cx+side*32},{cy+12} l{side*16},14",sw=8)
    if st=="squeeze":
        d=-side; return P(f"M{cx-36*d},{cy-28} L{cx+32*d},{cy} L{cx-36*d},{cy+28}",sw=14)
    if st=="cross": return P(f"M{cx-28},{cy-28} l56,56 M{cx+28},{cy-28} l-56,56",sw=14)
    if st=="spiral":
        pts=" ".join(f"{cx+(3+a*2.1)*math.cos(a):.1f},{cy+(3+a*2.1)*math.sin(a):.1f}" for a in np.arange(0,17,.3))
        return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{WHITE}" stroke="{INK}" stroke-width="11"/><polyline points="{pts}" fill="none" stroke="{INK}" stroke-width="7"/>'
    lx,ly=e.get("look",(0,0)); pr=e.get("pupil",19)
    lid=e.get("lid",0.12); slant=e.get("slant",0)*side   # slant>0: ujung dalam turun
    low=e.get("low",0)
    top=cy-ry+2*ry*lid; yl=top+slant*22; yr=top-slant*22
    bot=cy+ry-2*ry*low
    clip=f'<clipPath id="{uid}"><path d="M{cx-rx-20},{yl} L{cx+rx+20},{yr} L{cx+rx+20},{bot} Q{cx},{bot-low*40} {cx-rx-20},{bot} Z"/></clipPath>'
    g=f'<g clip-path="url(#{uid})"><ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{WHITE}" stroke="{INK}" stroke-width="12"/>'
    px,py=cx+lx*22,cy+ly*17
    if st=="heart":
        g+=P(f"M{px},{py+24} C{px-42},{py-6} {px-16},{py-36} {px},{py-12} C{px+16},{py-36} {px+42},{py-6} {px},{py+24}Z",BLUSH,6)
    else:
        g+=f'<circle cx="{px}" cy="{py}" r="{pr}" fill="{INK}"/>'
        if pr>9: g+=f'<circle cx="{px-pr*.3}" cy="{py-pr*.35}" r="{pr*.28}" fill="{WHITE}"/>'
        if e.get("shine"): g+=f'<circle cx="{px+pr*.35}" cy="{py+pr*.3}" r="{pr*.2}" fill="{WHITE}"/>'
    g+="</g>"
    out=clip+g
    if lid>0.02: out+=P(f"M{cx-rx-6},{yl} L{cx+rx+6},{yr}",sw=14)
    if low>0.05: out+=P(f"M{cx-rx},{bot} Q{cx},{bot-low*40} {cx+rx},{bot}",sw=9)
    if e.get("tear"):
        out+=P(f"M{cx+side*22},{cy+38} C{cx+side*55},{cy+90} {cx+side*40},{cy+125} {cx+side*20},{cy+105} C{cx+side*8},{cy+88} {cx+side*15},{cy+62} {cx+side*22},{cy+38}Z","#8fd0e8",7)
    return out

def brow(cx,side,b):
    inner,outer,arch=b   # offset y ujung dalam, ujung luar, lengkung
    xi,xo=cx-side*40,cx+side*50
    y=-105
    return P(f"M{xo},{y+outer} Q{cx},{y+(inner+outer)/2-arch-14} {xi},{y+inner} Q{cx},{y+(inner+outer)/2-arch+10} {xo},{y+outer}Z",INK,9)

def mouth(m,uid):
    k=m[0]; y=150
    teeth=lambda x,y0,w,h: f'<rect x="{x}" y="{y0}" width="{w}" height="{h}" rx="6" fill="{WHITE}" stroke="{INK}" stroke-width="6"/>'
    def open_(d,up=True,tongue=True,ty=195,low_teeth=False):
        s=P(d,MOUTH)+f'<clipPath id="{uid}m"><path d="{d}"/></clipPath><g clip-path="url(#{uid}m)">'
        if tongue: s+=f'<ellipse cx="8" cy="{ty}" rx="55" ry="28" fill="{TONGUE}"/>'
        if up: s+=teeth(-34,up,31,34)+teeth(9,up,31,34)
        if low_teeth: s+=teeth(-60,low_teeth,120,30)
        return s+"</g>"+P(d,sw=13)
    if k=="line":  return P(f"M-55,{y} Q0,{y+m[1]} 55,{y}",sw=13)+P(f"M-66,{y-8} l10,14 M66,{y-8} l-10,14",sw=7)
    if k=="smirk": return P(f"M-55,{y+10} Q20,{y+20} 72,{y-20}",sw=13)+P(f"M62,{y-35} q22,8 20,30",sw=8)
    if k=="wavy":  return P(f"M-65,{y+5} q18,-22 36,0 t36,0 t36,0 t30,-4",sw=12)
    if k=="smile": return open_(f"M-85,{y-18} Q0,{y+5} 85,{y-18} C65,{y+80} -65,{y+80} -85,{y-18}Z",up=125,ty=y+55)
    if k=="laugh": return open_(f"M-105,{y-30} Q0,{y-8} 105,{y-30} C95,{y+110} -95,{y+110} -105,{y-30}Z",up=111,ty=y+72)
    if k=="scream":return open_(f"M-55,{y-42} C-10,{y-70} 70,{y-48} 68,{y+10} C85,{y+100} -85,{y+100} -68,{y+10} C-75,{y-15} -70,{y-35} -55,{y-42}Z",up=92,ty=y+68)
    if k=="o":     r=m[1]; return open_(f"M0,{y-r*1.15} C{r*1.3},{y-r*1.15} {r*1.3},{y+r*1.15} 0,{y+r*1.15} C{-r*1.3},{y+r*1.15} {-r*1.3},{y-r*1.15} 0,{y-r*1.15}Z",up=False,tongue=r>24,ty=y+r)
    if k=="frown": return P(f"M-58,{y+22} Q0,{y-28} 58,{y+22}",sw=13)
    if k=="cry":   return open_(f"M-85,{y+35} C-70,{y-45} 70,{y-45} 85,{y+35} Q0,{y+5} -85,{y+35}Z",up=False,ty=y+30)
    if k=="grit":
        d=f"M-82,{y-24} Q0,{y-8} 82,{y-24} Q95,{y+10} 76,{y+34} Q0,{y+14} -76,{y+34} Q-95,{y+10} -82,{y-24}Z"
        return P(d,WHITE,13)+P(f"M-84,{y+5} Q0,{y+4} 84,{y+5} M-42,{y-15} v36 M0,{y-10} v32 M42,{y-15} v36",sw=6)
    if k=="tongue":return P(f"M-20,{y+8} C-30,{y+80} 45,{y+82} 38,{y+6}",TONGUE,11)+P(f"M10,{y+25} v28",sw=6)+P(f"M-60,{y-5} Q0,{y+25} 62,{y-5}",sw=13)
    if k=="A":     return open_(f"M-62,{y-22} Q0,{y-34} 62,{y-22} C68,{y+75} -68,{y+75} -62,{y-22}Z",up=119,ty=y+52)
    if k=="E":     return open_(f"M-72,{y-12} Q0,{y-20} 72,{y-12} C55,{y+45} -55,{y+45} -72,{y-12}Z",up=128,ty=y+36)
    if k=="EE":    return mouth(("grit",),uid)
    if k=="U":     return f'<ellipse cx="0" cy="{y}" rx="30" ry="27" fill="{SHADE}" stroke="{INK}" stroke-width="12"/><ellipse cx="0" cy="{y}" rx="11" ry="9" fill="{MOUTH}"/>'
    if k=="TH":    return open_(f"M-60,{y-10} Q0,{y-18} 60,{y-10} C45,{y+42} -45,{y+42} -60,{y-10}Z",up=130,tongue=False)+P(f"M-24,{y+4} C-22,{y+36} 24,{y+36} 26,{y+4}Z",TONGUE,8)
    if k=="FV":    return P(f"M-55,{y+20} Q0,{y+42} 55,{y+20}",sw=12)+teeth(-34,y-4,31,32)+teeth(9,y-4,31,32)+P(f"M-62,{y-4} Q0,{y-14} 62,{y-4}",sw=12)
    if k=="MBP":   return P(f"M-48,{y} L48,{y}",sw=16)+P(f"M-28,{y+25} q28,10 56,0",sw=8)

def E(**k): return k
def face(uid,eyes=E(),brows=(0,0,8),m=("line",6),right=None,rbrow=None,mark=None):
    s=head_base()
    s+=eye(-82,-1,eyes,uid+"l")+eye(88,1,right if right is not None else eyes,uid+"r")
    s+=brow(-82,-1,brows)+brow(88,1,rbrow or brows)
    s+=mouth(m,uid)+nose()
    if mark=="sweat": s+=P("M185,-135 C215,-80 222,-50 195,-45 C168,-50 165,-80 185,-135Z","#8fd0e8",9)
    if mark=="blush":
        for x in (-148,148): s+=f'<ellipse cx="{x}" cy="90" rx="52" ry="30" fill="{BLUSH}" opacity=".6"/>'
    if mark=="vein":  s+=P("M130,-170 q25,10 22,35 M178,-150 q-25,5 -30,30 M135,-118 q20,-15 45,0",sw=11,stroke=BLUSH)
    if mark=="gloom":
        for x in (-110,-80,-50,50,80,110): s+=P(f"M{x},-165 v42",sw=7,stroke=HAIR)
    return s

O=E(); WIDE=E(lid=0,size=1.18,pupil=11); HALF=E(lid=.5); SHINE=E(size=1.15,lid=0,pupil=28,shine=True)
EXPR=[
 ("Netral",{}),
 ("Senyum",E(eyes=E(lid=.12,low=.18),brows=(-6,-4,14),m=("smile",))),
 ("Senang",E(eyes=E(style="arc"),brows=(-20,-12,22),m=("laugh",))),
 ("Ngakak",E(eyes=E(style="squeeze"),brows=(-14,-10,18),m=("laugh",),mark="blush")),
 ("Marah",E(eyes=E(lid=.3,slant=1,pupil=14),brows=(32,-24,0),m=("grit",),mark="vein")),
 ("Teriak",E(eyes=E(lid=.18,slant=.8,pupil=11),brows=(28,-28,0),m=("scream",))),
 ("Sedih",E(eyes=E(lid=.3,slant=-.8,look=(0,.6)),brows=(-30,14,0),m=("frown",))),
 ("Nangis",E(eyes=E(style="squeeze",tear=True),brows=(-32,16,0),m=("cry",))),
 ("Kaget",E(eyes=WIDE,brows=(-36,-36,16),m=("o",42))),
 ("Syok",E(eyes=E(lid=0,size=1.28,pupil=6),brows=(-46,-40,10),m=("scream",),mark="sweat")),
 ("Takut",E(eyes=E(lid=0,size=1.1,pupil=9,look=(.4,0)),brows=(-34,8,4),m=("grit",),mark="gloom")),
 ("Cemas",E(eyes=E(lid=.1,pupil=15,look=(-.6,.2)),brows=(-28,10,0),m=("wavy",),mark="sweat")),
 ("Canggung",E(eyes=E(lid=.25,look=(1,0),pupil=13),brows=(-20,6,4),m=("grit",),mark="sweat")),
 ("Malu",E(eyes=E(lid=.3,look=(-.7,.8)),brows=(-22,6,4),m=("wavy",),mark="blush")),
 ("Kecewa",E(eyes=E(lid=.55,slant=-.5,look=(0,.8)),brows=(-14,12,0),m=("frown",))),
 ("Lega",E(eyes=E(style="closed"),brows=(-18,0,12),m=("o",18))),
 ("Ngambek",E(eyes=E(lid=.5,slant=.7,look=(-1,0)),brows=(24,-8,0),m=("frown",))),
 ("Berpikir",E(eyes=E(lid=.15,look=(.8,-.9)),brows=(4,2,6),rbrow=(-30,-36,20),m=("o",14))),
 ("Curiga",E(eyes=E(lid=.55,look=(1,0)),right=E(lid=.3,look=(1,0)),brows=(22,0,0),rbrow=(-26,-30,18),m=("smirk",))),
 ("Sombong",E(eyes=HALF,brows=(8,-12,6),rbrow=(-20,-28,18),m=("smirk",))),
 ("Terpesona",E(eyes=SHINE,brows=(-30,-22,24),m=("smile",),mark="blush")),
 ("Jatuh cinta",E(eyes=E(style="heart",lid=0,size=1.15),brows=(-26,-18,22),m=("smile",))),
 ("Ngantuk",E(eyes=E(lid=.72,look=(0,.7)),brows=(-4,8,4),m=("o",26))),
 ("Pusing",E(eyes=E(style="spiral"),brows=(-20,10,0),m=("wavy",))),
 ("KO",E(eyes=E(style="cross"),brows=(-18,6,0),m=("tongue",))),
]
VIS=[("A",("A",)),("E",("E",)),("I / EE",("EE",)),("O",("o",36)),("U",("U",)),("Th / L",("TH",)),("F / V",("FV",)),("M / B / P",("MBP",))]
EYES=[("Terbuka",O),("Lirik kiri",E(look=(-1,0))),("Lirik kanan",E(look=(1,0))),("Lihat atas",E(look=(0,-1))),("Lihat bawah",E(look=(0,1),lid=.3)),("Lebar",WIDE),
 ("Setengah",HALF),("Sayu",E(lid=.7)),("Kedip",E(style="closed")),("Girang",E(style="arc")),("Terpejam kuat",E(style="squeeze")),("Berbinar",SHINE),
 ("Tajam",E(lid=.35,slant=1)),("Memelas",E(lid=.3,slant=-1,shine=True,pupil=25)),("Menyipit",E(lid=.35,low=.35)),("Berair",E(tear=True,shine=True,pupil=26)),("Hati",E(style="heart",lid=0,size=1.15)),("Spiral",E(style="spiral"))]
MOUTHS=[("Datar",("line",6)),("Senyum kecil",("line",36)),("Senyum lebar",("smile",)),("Tawa",("laugh",)),("Miring",("smirk",)),("Cemberut",("frown",)),("Gigi rapat",("grit",)),("Bergelombang",("wavy",)),("Jerit",("scream",)),("Tangis",("cry",)),("Melongo",("o",42)),("Melet",("tongue",))]

# ---------- badan penuh (kaki di 0,0) ----------
def limb(pts,w,col,ink=14):
    d=f"M{pts[0][0]},{pts[0][1]} "+" ".join(f"L{x},{y}" for x,y in pts[1:])
    return P(d,sw=w+ink*2)+P(d,sw=w,stroke=col)
def hand(p,open_=False):
    x,y=p
    s=""
    if open_:
        for a in (-60,-20,20,60): s+=limb([(x,y),(x+42*math.sin(math.radians(a)),y-42*math.cos(math.radians(a)))],14,SKIN,9)
    return s+f'<circle cx="{x}" cy="{y}" r="27" fill="{SKIN}" stroke="{INK}" stroke-width="13"/>'
def shoe(p,d):
    x,y=p
    return f'<g transform="translate({x},{y}) scale({d},1)">'+P("M-35,-30 C10,-45 25,-20 70,-12 C100,0 95,28 60,28 L-35,28 C-55,15 -52,-15 -35,-30Z",SHOE,14)+P("M-42,14 L84,14",sw=7,stroke=WHITE)+P("M0,-22 l18,16 M18,-30 l18,16",sw=7)+'</g>'

def body(uid,fc,hip=(0,-250),neck=(0,-465),aL=((-115,-355),(-105,-260)),aR=((115,-355),(105,-260)),lL=((-52,-135),(-62,-28)),lR=((52,-135),(62,-28)),tilt=0,oh=(False,False),prop="",shadow=True):
    hx,hy=hip; nx,ny=neck
    ang=math.degrees(math.atan2(nx-hx,hy-ny)); ln=math.hypot(nx-hx,hy-ny)
    def T(x,y):  # titik bahu mengikuti badan
        a=math.radians(ang); yy=y*ln/215
        return (hx+x*math.cos(a)-yy*math.sin(a), hy+x*math.sin(a)+yy*math.cos(a))
    s='<ellipse cx="0" cy="4" rx="170" ry="20" fill="#000" opacity=".18"/>' if shadow else ""
    for side,leg,x in ((-1,lL,-42),(1,lR,42)):
        s+=limb([(hx+x,hy),leg[0],leg[1]],40,PANTS)+shoe(leg[1],side)
    torso="M-72,-215 C-30,-232 30,-232 72,-215 C92,-140 105,-50 98,8 C40,28 -40,28 -98,8 C-105,-50 -92,-140 -72,-215Z"
    s+=f'<g transform="translate({hx},{hy}) rotate({ang}) scale(1,{ln/215})">'+P(torso,SHIRT)+f'<clipPath id="{uid}t"><path d="{torso}"/></clipPath><g clip-path="url(#{uid}t)">'
    for y in (-165,-105,-45): s+=P(f"M-130,{y} Q0,{y+18} 130,{y}",sw=24,stroke=STRIPE)
    s+='</g>'+P(torso,sw=16)+'</g>'
    hands=""
    for side,arm,o in ((-1,aL,oh[0]),(1,aR,oh[1])):
        sh=T(side*68,-185)
        s+=limb([sh,arm[0],arm[1]],28,SKIN)+limb([sh,((sh[0]+arm[0][0])/2,(sh[1]+arm[0][1])/2)],48,SHIRT)
        hands+=hand(arm[1],o)
    s+=f'<g transform="translate({nx},{ny}) rotate({tilt}) scale(.82) translate(0,-215)">{fc}</g>'
    return s+prop+hands

def bat(x,y,a):
    return f'<g transform="translate({x},{y}) rotate({a}) scale(1.45)">'+P("M-9,35 L-13,-70 C-35,-240 35,-240 13,-70 L9,35Z","#e0b274",13)+P("M-20,38 L20,38",sw=16)+'</g>'

fk=lambda u,n: face(u,**dict(EXPR)[n])
POSES=[
 ("Berdiri",lambda u:body(u,fk(u,"Netral"))),
 ("Melambai",lambda u:body(u,fk(u,"Senang"),aR=((190,-430),(235,-545)),oh=(False,True),tilt=7)),
 ("Sorak",lambda u:body(u,fk(u,"Ngakak"),aL=((-200,-440),(-250,-555)),aR=((200,-440),(250,-555)),oh=(True,True),lL=((-100,-150),(-85,-60)),lR=((100,-150),(85,-60)))),
 ("Berkacak pinggang",lambda u:body(u,fk(u,"Sombong"),aL=((-170,-340),(-82,-270)),aR=((170,-340),(82,-270)),tilt=-6)),
 ("Menunjuk",lambda u:body(u,fk(u,"Curiga"),aR=((170,-390),(270,-410)),tilt=5)),
 ("Lesu",lambda u:body(u,fk(u,"Kecewa"),neck=(22,-435),aL=((-85,-310),(-65,-190)),aR=((125,-310),(120,-185)),tilt=14)),
 ("Kaget",lambda u:body(u,fk(u,"Syok"),hip=(-15,-275),neck=(-45,-485),aL=((-210,-390),(-260,-470)),aR=((150,-420),(215,-505)),lL=((-135,-190),(-145,-75)),lR=((100,-180),(150,-85)),oh=(True,True),tilt=-9)),
 ("Mengendap",lambda u:body(u,fk(u,"Cemas"),hip=(-20,-190),neck=(25,-390),aL=((-60,-260),(45,-300)),aR=((150,-270),(185,-345)),lL=((-140,-150),(-90,-28)),lR=((110,-150),(75,-28)),tilt=8)),
]
def swing(u,expr,hip,neck,hnd,elb,ba,legs,tilt=0,extra=""):
    return body(u,fk(u,expr),hip=hip,neck=neck,aL=(elb[0],hnd),aR=(elb[1],(hnd[0]+18,hnd[1]+22)),lL=legs[0],lR=legs[1],tilt=tilt,prop=bat(hnd[0],hnd[1],ba)+extra)
STAND=(((-105,-130),(-115,-28)),((105,-130),(115,-28)))
ACT=[
 ("1. Siap",lambda u:swing(u,"Netral",(0,-225),(10,-440),(115,-370),((-35,-310),(175,-320)),35,STAND)),
 ("2. Ancang-ancang",lambda u:swing(u,"Marah",(30,-215),(60,-420),(170,-430),((30,-360),(220,-350)),70,STAND,6)),
 ("3. Ayun",lambda u:swing(u,"Teriak",(-10,-220),(-20,-435),(-150,-390),((-170,-320),(0,-320)),-95,STAND,-6,P("M200,-430 C90,-250 -200,-230 -390,-420",sw=11,stroke="#777"))),
 ("4. Kebablasan",lambda u:swing(u,"Kaget",(-40,-235),(-90,-440),(-185,-455),((-200,-350),(-40,-370)),-140,(((-130,-140),(-130,-28)),((60,-160),(175,-95))),-14)),
 ("5. Hilang imbang",lambda u:body(u,fk(u,"Syok"),hip=(30,-230),neck=(-75,-415),aL=((-210,-480),(-250,-570)),aR=((60,-520),(100,-610)),lL=((-20,-110),(-50,-28)),lR=((165,-240),(245,-170)),oh=(True,True),tilt=-28,prop=bat(-250,-680,-205))),
 ("6. Jatuh",lambda u:body(u,fk(u,"Pusing"),hip=(30,-60),neck=(-160,-130),aL=((-240,-40),(-300,-25)),aR=((-70,-45),(10,-30)),lL=((140,-170),(225,-90)),lR=((170,-50),(270,-35)),tilt=-30,prop=bat(235,-22,95),shadow=True)),
]

# ---------- susun lembar ----------
def render(inner,vb,w,h):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str,vb))}" width="{w}" height="{h}">{inner}</svg>'
    im=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA")
    a=np.array(im); H,W=a.shape[:2]; rng=np.random.default_rng(7)
    def noise(): 
        n=cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),3.5); return n/n.std()
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    a=cv2.remap(a,xx+noise()*1.1,yy+noise()*1.1,cv2.INTER_LINEAR)   # tepi tinta kasar
    g=rng.standard_normal((H,W)).astype(np.float32)*7+cv2.GaussianBlur(rng.standard_normal((H,W)).astype(np.float32),(0,0),2)*14
    a[...,:3]=np.clip(a[...,:3]+g[...,None],0,255)
    return Image.fromarray(a)

F="/usr/share/fonts/truetype/google-fonts/Poppins-"
font=lambda s,b=False: ImageFont.truetype(F+("Bold" if b else "Regular")+".ttf",s)
W,M=2400,70
img=Image.new("RGB",(W,10800),(239,230,211)); d=ImageDraw.Draw(img); y=0
def title(t):
    global y
    d.rectangle([M,y+8,M+16,y+52],fill=SHIRT); d.text((M+36,y),t,font=font(40,True),fill=INK); y+=80
def grid(items,cols,ch,vb):
    global y
    cw=(W-2*M-20*(cols-1))//cols
    for n,(label,fn) in enumerate(items):
        x=M+(cw+20)*(n%cols); yy=y+(ch+20)*(n//cols)
        d.rounded_rectangle([x,yy,x+cw,yy+ch],22,fill=(252,246,231),outline=(196,180,155),width=2)
        sp=render(fn(f"c{n}"),vb,cw-16,ch-66); img.paste(sp,(x+8,yy+8),sp)
        d.text((x+cw/2,yy+ch-30),label,font=font(28),fill=INK,anchor="mm")
    y+=((len(items)+cols-1)//cols)*(ch+20)+40

d.rectangle([0,0,W,240],fill=HAIR); d.rectangle([0,240,W,258],fill=SHOE)
d.text((M,30),"DUL",font=font(120,True),fill=WHITE); d.text((M+6,178),"Penasaran, sok tahu, gampang panik",font=font(34),fill=WHITE)
d.text((W-M,90),"MODEL SHEET",font=font(52,True),fill=WHITE,anchor="ra"); y=300
title("Karakter utama")
top=y
for box in ((M,top,M+900,top+1080),(M+920,top,W-M,top+1080)):
    d.rounded_rectangle(box,22,fill=(252,246,231),outline=(196,180,155),width=2)
sp=render(body("main",fk("main","Senyum")),(-340,-990,680,1020),700,1052); img.paste(sp,(M+100,top+14),sp)
sp=render(face("big",**dict(EXPR)["Curiga"]),(-300,-420,600,700),760,887); img.paste(sp,(M+940,top+20),sp)
x=M+940+790
d.text((x,top+40),"Warna",font=font(34,True),fill=INK)
for i,(n,c) in enumerate((("Kulit",SKIN),("Bayangan",SHADE),("Rambut",HAIR),("Kilau",HL),("Baju",SHIRT),("Garis baju",STRIPE),("Celana",PANTS),("Sepatu",SHOE),("Tinta",INK))):
    yy=top+100+i*94
    d.rounded_rectangle([x,yy,x+78,yy+78],14,fill=c,outline=INK,width=3)
    d.text((x+96,yy+6),n,font=font(26,True),fill=INK); d.text((x+96,yy+42),c.upper(),font=font(23),fill=(110,95,85))
d.text((M+960,top+1010),"Ciri tetap: jambul kuas, kepala melebar ke bawah, hidung panjang,\nbintik pipi, gigi depan renggang, baju bergaris, sepatu kuning.",font=font(27),fill=INK)
y=top+1130
FV=(-290,-410,580,690)
title(f"Ekspresi ({len(EXPR)})"); grid([(n,lambda u,k=k:face(u,**k)) for n,k in EXPR],5,500,FV)
title("Bentuk mulut untuk bicara"); grid([(n,lambda u,m=m:face(u,m=m)) for n,m in VIS],4,520,FV)
title(f"Pustaka mata ({len(EYES)})"); grid([(n,lambda u,e=e:eye(-82,-1,e,u+"l")+eye(88,1,e,u+"r")) for n,e in EYES],6,250,(-170,-105,350,150))
title(f"Pustaka mulut ({len(MOUTHS)})"); grid([(n,lambda u,m=m:f'<rect x="-140" y="60" width="280" height="200" rx="40" fill="{SKIN}"/>'+mouth(m,u)) for n,m in MOUTHS],6,280,(-150,55,300,210))
title("Pose"); grid(POSES,4,740,(-400,-1010,800,1050))
title("Urutan gerak: mengayun pemukul (pose kunci)"); grid(ACT,3,800,(-480,-1010,980,1050))
img.crop((0,0,W,y+20)).save("model_sheet_dul.png"); print(y+20)
