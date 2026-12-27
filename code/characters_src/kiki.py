src = open(__file__.replace("kiki.py", "dul.py")).read()
core, layout = src.split("# ---------- susun lembar ----------")
# baju: overall + kaos bergaris
a = core.index("    for y in (-165,-105,-45):"); b = core.index("    s+='</g>'+P(torso,sw=16)")
core = core[:a] + '''    for y in (-190,-150,-110): s+=P(f"M-130,{y} L130,{y}",sw=18,stroke=STRIPE)
    s+=P("M-135,-105 L135,-105 L135,60 L-135,60Z",PANTS,10)+P("M-45,-145 h90 v45 h-90Z",PANTS,10)
    s+=P("M-45,-140 L-72,-215 M45,-140 L72,-215",sw=14)+''.join(f'<circle cx="{x}" cy="-128" r="9" fill="{SHOE}" stroke="{INK}" stroke-width="5"/>' for x in (-28,28))
''' + core[b:]
exec(core)

INK="#14121a"; SKIN="#ffc4a3"; SHADE="#ffc4a3"; BLUSH="#ff5d7a"; HAIR="#2a2340"; HL="#6a5b9a"
SHIRT="#ffffff"; STRIPE="#ff8a3d"; PANTS="#2fae6b"; SHOE="#ffd23f"; WHITE="#ffffff"; MOUTH="#4a1730"; TONGUE="#ff6f86"
RIBBON="#ff4766"; GOAT="#f6e7c8"; SPOT="#b9824f"; HORN="#8c6a55"
_P=P
def P(d,fill="none",sw=0,stroke=None,extra=""): return _P(d,fill,sw*.72,stroke or INK,extra)
def C(x,y,r,fill,sw=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="{sw}"/>'

def head_base():
    s=""
    for k in (-1,1):   # dua cepol + pita
        s+=C(k*185,-235,82,HAIR,12)+P(f"M{k*150},-280 q{k*35},-22 {k*68},5",sw=9,stroke=HL)
    for k in (-1,1):
        s+=f'<g transform="scale({k},1)">'+C(205,30,48,SKIN,12)+P("M192,12 l30,18 l-28,20",sw=10)+'</g>'
    head="M-200,-80 C-210,-245 210,-245 200,-80 L192,85 C180,200 90,235 0,235 C-90,235 -180,200 -192,85Z"
    s+=P(head,SKIN,13)
    for x in (-140,140): s+=C(x,70,32,BLUSH)
    s+=P("M-212,-40 C-240,-290 240,-290 212,-40 C190,-95 180,-135 150,-150 C110,-120 60,-135 45,-165 C10,-120 -60,-120 -85,-155 C-100,-125 -150,-120 -165,-140 C-190,-110 -195,-80 -212,-40Z",HAIR,13)
    s+=P("M-110,-215 q40,-28 85,-25 M20,-205 q35,-15 70,-2",sw=9,stroke=HL)
    s+=P("M0,-228 C-10,-295 45,-310 60,-280 C35,-285 25,-265 32,-228Z",HAIR,10)
    for k in (-1,1):
        s+=f'<g transform="translate({k*138},-178) rotate({k*40})">'+P("M0,0 L-55,-32 L-55,32Z M0,0 L55,-32 L55,32Z",RIBBON,11)+C(0,0,17,RIBBON,9)+'</g>'
    return s

def nose(): return P("M2,22 L8,62",sw=12)

_eye=eye
def eye(cx,side,e,uid):
    if e.get("style","open")!="open": return _eye(cx,side,e,uid)
    lx,ly=e.get("look",(0,0)); size=e.get("size",1); pr=e.get("pupil",19)
    lid=e.get("lid",.12); slant=e.get("slant",0)*side; low=e.get("low",0)
    x,y=cx+lx*22,-25+ly*18; out=""
    if size>1.1 or pr<12:
        out+=C(cx,-28,38*size,WHITE,8); r=max(6,pr*.8); out+=C(x,y,r,INK)
        if e.get("shine"): out+=C(x-r*.3,y-r*.35,r*.34,WHITE)
    else:
        ry=24*max(.18,1-max(lid-.1,0)*1.15-low)
        out+=f'<ellipse cx="{x}" cy="{y}" rx="{17+(pr-19)*.5}" ry="{ry}" fill="{INK}"/>'
        if pr>17: out+=C(x-5,y-ry*.35,5.5,WHITE)
    if lid>=.25 or abs(slant)>.3:
        yy=-56+lid*44; out+=P(f"M{cx-40},{yy+slant*20} L{cx+40},{yy-slant*20}",sw=13)
    if low>.2: out+=P(f"M{cx-32},0 q32,-16 64,0",sw=10)
    if e.get("tear"): out+=P(f"M{cx+side*18},0 C{cx+side*52},47 {cx+side*38},87 {cx+side*16},67 C{cx+side*4},50 {cx+side*10},24 {cx+side*18},0Z","#8fdcff",9)
    return out

def brow(cx,side,b):
    inner,outer,arch=b; xi,xo=cx-side*32,cx+side*36; y=-90
    return P(f"M{xo},{y+outer} Q{cx},{y+(inner+outer)/2-arch-8} {xi},{y+inner}",sw=15)

def bat(x,y,a):   # jaring kupu-kupu
    s=P("M-8,45 L-7,-222 L7,-222 L8,45Z","#c98a4b",11)
    s+=P("M-62,-225 C-55,-390 55,-390 62,-225Z","#dff4ff",9)+P("M-35,-230 l20,-105 M0,-230 v-125 M35,-230 l-20,-105 M-52,-270 h104 M-35,-315 h70",sw=5)
    s+=f'<ellipse cx="0" cy="-222" rx="64" ry="20" fill="none" stroke="{INK}" stroke-width="10"/>'
    return f'<g transform="translate({x},{y}) rotate({a})">{s}</g>'

def render(inner,vb,w,h):   # garis bersih tanpa tekstur
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str,vb))}" width="{w}" height="{h}">{inner}</svg>'
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA")

# ---------- Jarot si kambing (kaki di 0,0) ----------
def goat(mood="netral",pose="berdiri",shadow=True):
    s='<ellipse cx="20" cy="4" rx="200" ry="18" fill="#000" opacity=".2"/>' if shadow else ""
    sit=pose=="duduk"; lie=pose=="tidur"
    s+=P("M150,-200 q55,-55 30,-90 q-40,20 -55,70Z",GOAT,12)
    if lie: body="M-90,-10 C-130,-150 180,-170 185,-10Z"
    elif sit: body="M-60,-230 C40,-240 180,-120 170,-10 L-40,-10Z"
    else:
        body="M-90,-235 C-20,-260 150,-255 165,-175 C175,-100 100,-90 -70,-105Z"
        for x,dx in ((-60,-8),(-10,6),(90,-6),(130,10)):
            if pose=="lompat": dx=-55 if x<30 else 55
            s+=P(f"M{x},-120 L{x+dx},-18",sw=42)+P(f"M{x},-120 L{x+dx},-18",sw=20,stroke=GOAT)+P(f"M{x+dx-20},-20 h40 l6,22 h-52Z",HORN,10)
    s+=P(body,GOAT,13)
    for x,y,r in ((40,-190,26),(110,-140,18),(70,-105,12)):
        if not lie: s+=C(x,y,r,SPOT)
    if lie or sit:
        s+=C(90,-70,26,SPOT)+P("M-70,-12 h60 M-15,-12 h60",sw=36)+P("M-70,-12 h60 M-15,-12 h60",sw=16,stroke=HORN)
    hy=-105 if lie else -290
    h=""
    for k in (-1,1):
        h+=f'<g transform="scale({k},1)">'+P("M28,-85 C30,-160 75,-175 100,-145 C70,-150 62,-125 66,-75Z",HORN,11)+P("M70,-45 C130,-65 165,0 150,40 C110,35 80,5 68,-10Z",GOAT,12)+'</g>'
    h+=P("M-82,-55 C-75,-110 75,-110 82,-55 L58,55 C45,100 -45,100 -58,55Z",GOAT,13)
    h+=P("M-18,92 q4,45 22,55 q4,-28 20,-52Z",GOAT,10)
    h+=f'<ellipse cx="0" cy="52" rx="48" ry="34" fill="#ffd9c4" stroke="{INK}" stroke-width="8"/>'+C(-17,43,6,INK)+C(17,43,6,INK)
    for k in (-1,1):
        x=k*34
        if mood in("senang","tidur"): h+=P(f"M{x-17},-25 q17,{-22 if mood=='senang' else 18} 34,0",sw=11)
        elif mood=="kaget": h+=C(x,-30,25,WHITE,8)+C(x,-30,7,INK)
        else:
            h+=C(x,-28,21,"#ffd23f",8)+P(f"M{x-12},-28 h24",sw=10)
            if mood=="marah": h+=P(f"M{x+k*25},-68 L{x-k*20},-48",sw=12)
            if mood=="malas": h+=P(f"M{x-23},-32 h46",sw=11)
    if mood=="kaget": h+=C(0,77,13,MOUTH,7)
    elif mood=="senang": h+=P("M-26,66 q26,38 52,0Z",MOUTH,8)
    elif mood=="marah": h+=P("M-24,80 q24,-18 48,0",sw=9)
    elif mood=="mengunyah": h+=P("M-24,70 q24,14 48,-4",sw=9)+P("M20,70 q40,-5 62,22 q-30,6 -62,-22Z","#4fbf5a",7)
    else: h+=P("M-20,73 h40",sw=9)
    s+=f'<g transform="translate({-105},{hy})">'+P("M-50,70 Q0,100 50,70 L55,100 Q0,130 -55,100Z",RIBBON,10)+C(0,128,17,SHOE,8)+h+'</g>'
    return s

GOATV=(-320,-520,640,570)
layout=(layout
 .replace('"DUL"','"KIKI & JAROT"')
 .replace("Penasaran, sok tahu, gampang panik","Kiki: ceria, keras kepala, banyak akal. Jarot: kambing malas yang suka makan apa saja")
 .replace('("Rambut",HAIR),("Kilau",HL),("Baju",SHIRT),("Garis baju",STRIPE),("Celana",PANTS),("Sepatu",SHOE)',
          '("Rambut",HAIR),("Pita",RIBBON),("Garis baju",STRIPE),("Overall",PANTS),("Sepatu",SHOE),("Jarot",GOAT)')
 .replace("jambul kuas, kepala melebar ke bawah, hidung panjang,\\nbintik pipi, gigi depan renggang, baju bergaris, sepatu kuning.",
          "dua cepol berpita merah, sehelai rambut mencuat, pipi bulat,\\nkaos bergaris oranye, overall hijau, sepatu kuning.")
 .replace("mengayun pemukul","menangkap kupu-kupu")
 .replace("d.rectangle([0,0,W,240],fill=HAIR)",'d.rectangle([0,0,W,240],fill="#1677d2")')
 .replace("model_sheet_dul.png","model_sheet_kiki_jarot.png")
 .replace('img.crop((0,0,W,y+20))','''title("Jarot: ekspresi"); grid([(m.capitalize(),lambda u,m=m:goat(m)) for m in ("netral","senang","malas","marah","kaget","mengunyah")],6,400,GOATV)
title("Jarot: pose"); grid([("Berdiri",lambda u:goat()),("Duduk",lambda u:goat("malas","duduk")),("Lompat",lambda u:'<g transform="translate(20,-20) rotate(6) scale(.93)">'+goat("senang","lompat",False)+'</g>'),("Tidur",lambda u:goat("tidur","tidur"))],4,520,GOATV)
def duo(u,k,g,tail=""): return '<g transform="translate(-200,0)">'+body(u,fk(u,k))+'</g><g transform="translate(260,0)">'+goat(g)+'</g>'+tail
title("Kiki dan Jarot (skala bersama)"); grid([("Akur",lambda u:duo(u,"Senang","senang")),("Jarot makan lagi",lambda u:duo(u,"Marah","mengunyah")),("Sama-sama kaget",lambda u:duo(u,"Syok","kaget"))],3,760,(-520,-1010,1040,1050))
img.crop((0,0,W,y+20))'''))
a=layout.index("def render("); b=layout.index('F="/usr/share')
layout=layout[:a]+layout[b:]   # pakai render bersih di atas
layout=layout.replace('("Bayangan",SHADE),','').replace("(-460,-1010,920,1050)","(-560,-1010,1080,1050)").replace("(-480,-1010,980,1050)","(-560,-1010,1080,1050)")
layout=layout.replace('bat(235,-22,95)','bat(150,-22,95)')
exec(layout.replace("(W,10800)","(W,13000)"))
