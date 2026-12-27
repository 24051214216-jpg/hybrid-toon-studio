src = open(__file__.replace("sari.py", "dul.py")).read()
core, layout = src.split("# ---------- susun lembar ----------")

# --- badan: kebaya + celemek ---
a = core.index("    for y in (-165,-105,-45):"); b = core.index("    s+='</g>'+P(torso,sw=16)")
core = core[:a] + '''    s+=P("M-135,-90 Q0,-70 135,-90 L135,60 L-135,60Z",STRIPE,9)+P("M-34,-58 h68 v34 q-34,18 -68,0Z",SHOE,7)
    s+=P("M-52,-215 L0,-135 L52,-215",sw=9)+''.join(f'<circle cx="0" cy="{y}" r="7" fill="{SHOE}"/>' for y in (-125,-105))
''' + core[b:]
exec(core)

INK="#43202a"; SKIN="#e89a64"; SHADE="#cf7448"; BLUSH="#e0563c"; HAIR="#3b2226"; HL="#8a5560"
SHIRT="#c94f62"; STRIPE="#e9b44c"; PANTS="#4f5d8c"; SHOE="#7a3b4a"; WHITE="#fdf1d6"; MOUTH="#4a1c24"; TONGUE="#e8766a"
SCARF="#6f8f6a"; SCARF2="#55715a"

_P=P
def P(d,fill="none",sw=0,stroke=None,extra=""):
    return _P(d,fill,sw*.62,stroke or INK,extra)

def head_base():
    s=P("M-205,-120 C-300,-40 -285,120 -215,150 L-150,60Z",HAIR,12)+P("M205,-120 C300,-40 285,120 215,150 L150,60Z",HAIR,12)
    for k in (-1,1):
        s+=f'<g transform="scale({k},1)">'+P("M195,10 C262,-22 272,85 205,88",SKIN,14)+f'<circle cx="232" cy="104" r="17" fill="{STRIPE}" stroke="{INK}" stroke-width="7"/></g>'
    head="M-212,-90 C-215,-225 215,-225 212,-90 C225,110 150,240 0,240 C-150,240 -225,110 -212,-90Z"
    s+=P(head,SKIN,15)+f'<clipPath id="hd"><path d="{head}"/></clipPath><g clip-path="url(#hd)"><path d="M120,-200 C190,-60 210,120 60,250 L260,250 L260,-200Z" fill="{SHADE}" opacity=".75"/><path d="M-230,-150 Q0,-95 230,-150 L230,-250 L-230,-250Z" fill="{SHADE}"/></g>'
    for x in (-138,138): s+=f'<ellipse cx="{x}" cy="62" rx="50" ry="36" fill="{BLUSH}" opacity=".7"/>'
    # kerudung ikat dengan simpul
    s+=P("M-20,-300 C-90,-390 -160,-350 -100,-285Z",SCARF2,13)+P("M20,-300 C80,-400 170,-355 105,-285Z",SCARF2,13)
    s+=P("M-232,-108 C-240,-355 240,-355 232,-108 C120,-178 -120,-178 -232,-108Z",SCARF,15)
    s+=P("M-35,-305 q35,-32 70,0 q-35,30 -70,0Z",SCARF,11)
    for x,y in ((-150,-230),(-60,-200),(55,-255),(140,-205),(-15,-265)):
        s+=f'<circle cx="{x}" cy="{y}" r="13" fill="{WHITE}" opacity=".8"/>'
    return s

def nose():
    return f'<ellipse cx="2" cy="55" rx="34" ry="44" fill="{BLUSH}" opacity=".75"/>'+P("M2,5 C8,45 40,78 30,92 L2,96",sw=11)

_eye=eye
def eye(cx,side,e,uid):
    if e.get("style","open")!="open": return _eye(cx,side,e,uid)
    lx,ly=e.get("look",(0,0)); size=e.get("size",1); pr=e.get("pupil",19)
    lid=e.get("lid",.12); slant=e.get("slant",0)*side; low=e.get("low",0)
    x,y=cx+lx*24,-30+ly*20
    wide=size>1.1 or pr<12
    out=""
    if wide:
        out+=f'<circle cx="{cx}" cy="-32" r="{42*size}" fill="{WHITE}" stroke="{INK}" stroke-width="7"/>'
        r=max(6,pr*.75)
        out+=f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}"/>'
        if e.get("shine"): out+=f'<circle cx="{x-r*.3}" cy="{y-r*.35}" r="{r*.33}" fill="{WHITE}"/>'
    else:
        ry=28*max(.16,1-max(lid-.1,0)*1.15-low); rx=15+(pr-19)*.5
        out+=f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{INK}"/>'
        if e.get("shine") or pr>22: out+=f'<circle cx="{x-5}" cy="{y-ry*.35}" r="6" fill="{WHITE}"/>'
    if lid>=.25 or abs(slant)>.3:
        yy=-66+lid*48
        out+=P(f"M{cx-46},{yy+slant*20} L{cx+46},{yy-slant*20}",sw=13)
    if low>.2: out+=P(f"M{cx-36},{-6} q36,-18 72,0",sw=10)
    if e.get("tear"):
        out+=P(f"M{cx+side*18},-2 C{cx+side*52},45 {cx+side*38},85 {cx+side*16},65 C{cx+side*4},48 {cx+side*10},22 {cx+side*18},-2Z","#9ed4de",9)
    return out

def brow(cx,side,b):
    inner,outer,arch=b
    xi,xo=cx-side*48,cx+side*58
    y=-92
    return P(f"M{xo},{y+outer*.9} C{cx+side*40},{y+outer-44-arch} {cx-side*30},{y+inner-44-arch} {xi},{y+inner*.9} Q{cx},{y+(inner+outer)/2-10} {xo},{y+outer*.9}Z",HAIR,10)

def bat(x,y,a):
    s=P("M-10,45 L-8,-120 L8,-120 L10,45Z","#c99a5b",12)+P("M-15,-118 L15,-118 L15,-96 L-15,-96Z",SHIRT,10)
    for i in range(-7,8):
        s+=P(f"M{i*2},-118 L{i*13},{-285+abs(i)*5}",sw=9,stroke="#8a6232")
    return f'<g transform="translate({x},{y}) rotate({a})">{s}</g>'

layout=(layout
 .replace('"DUL"','"MBOK SARI"')
 .replace("Penasaran, sok tahu, gampang panik","Penjual jamu: galak, perhatian, hafal gosip sekampung")
 .replace('("Rambut",HAIR),("Kilau",HL),("Baju",SHIRT),("Garis baju",STRIPE),("Celana",PANTS),("Sepatu",SHOE)',
          '("Rambut",HAIR),("Kerudung",SCARF),("Kebaya",SHIRT),("Celemek",STRIPE),("Celana",PANTS),("Sandal",SHOE)')
 .replace("jambul kuas, kepala melebar ke bawah, hidung panjang,\\nbintik pipi, gigi depan renggang, baju bergaris, sepatu kuning.",
          "kerudung ikat hijau berbintik, anting bulat, alis tebal,\\nmata titik, pipi merah, kebaya merah, celemek kuning.")
 .replace("mengayun pemukul","menyapu sampai terpeleset")
 .replace("fill=HAIR)","fill=SHIRT)",1)
 .replace("model_sheet_dul.png","model_sheet_mbok_sari.png"))
exec(layout)
