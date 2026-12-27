src = open(__file__.replace("bayu.py", "dul.py")).read()
core, layout = src.split("# ---------- susun lembar ----------")
# hoodie: kantong dan tali
a = core.index("    for y in (-165,-105,-45):"); b = core.index("    s+='</g>'+P(torso,sw=16)")
core = core[:a] + '''    s+=P("M-62,-75 L62,-75 L82,-5 L-82,-5Z",STRIPE,10)+P("M-22,-205 q-8,45 -2,80 M22,-205 q8,45 2,80",sw=7,stroke=WHITE)
    s+=P("M-60,-215 Q0,-160 60,-215",STRIPE,10)
''' + core[b:]
exec(core)

INK="#161214"; SKIN="#f2b476"; SHADE="#f2b476"; BLUSH="#ef6a55"; HAIR="#5a3426"; HL="#94604a"
SHIRT="#e8a327"; STRIPE="#c9861a"; PANTS="#4d6b45"; SHOE="#d9503f"; WHITE="#fffdf7"; MOUTH="#3d1418"; TONGUE="#e96a68"; PHONE="#3f7fb5"
_P=P
def P(d,fill="none",sw=0,stroke=None,extra=""): return _P(d,fill,sw*.7,stroke or INK,extra)
def C(x,y,r,fill,sw=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="{sw}"/>'

CLOUD=[(-205,-70,82),(-220,-185,92),(-155,-275,95),(-50,-305,100),(70,-300,100),(170,-260,92),(225,-170,90),(210,-60,80),(0,-210,170)]
def head_base():
    s="".join(C(x,y,r,HAIR,24) for x,y,r in CLOUD)+"".join(C(x,y,r,HAIR) for x,y,r in CLOUD)
    for k in (-1,1):
        s+=f'<g transform="scale({k},1)">'+C(210,25,46,SKIN,10)+P("M195,12 q32,0 24,32 M205,24 l18,4",sw=9)+'</g>'
    head="M-210,-30 C-215,-215 215,-215 210,-30 C205,150 115,235 0,235 C-115,235 -205,150 -210,-30Z"
    s+=P(head,SKIN,12)
    for x in (-145,145): s+=C(x,78,50,BLUSH)
    # poni keriting
    f=[(-165,-158,48),(-95,-196,54),(-20,-210,56),(58,-202,54),(128,-174,50),(178,-128,38)]
    s+="".join(C(x,y,r,HAIR,20) for x,y,r in f)+"".join(C(x,y,r,HAIR) for x,y,r in f)
    for x,y in ((-190,-235),(-90,-320),(40,-345),(160,-285),(-70,-190),(75,-200),(225,-190),(-235,-130)):
        s+=P(f"M{x-24},{y+8} q22,-32 48,-6 q-2,20 -20,14",sw=8,stroke=HL)
    # headphone
    s+=P("M-245,-10 C-300,-440 300,-440 245,-10",sw=34)+P("M-245,-10 C-300,-440 300,-440 245,-10",sw=16,stroke=PHONE)
    for k in (-1,1):
        s+=f'<g transform="translate({k*238},15) scale({k},1)">'+P("M-22,-62 C40,-72 48,62 -22,66 C-40,30 -40,-30 -22,-62Z",PHONE,12)+P("M8,-30 q14,30 0,62",sw=8,stroke=WHITE)+'</g>'
    return s

def nose(): return P("M-24,48 C-18,24 18,24 24,48",sw=13)

_eye=eye
def eye(cx,side,e,uid):
    if e.get("style","open")!="open": return _eye(cx,side,e,uid)
    f=dict(e); f["size"]=e.get("size",1)*1.18; f["pupil"]=e.get("pupil",19)*1.45
    f.setdefault("lid",.03)
    if e.get("lid",.12)==.12: f["lid"]=.02
    out=_eye(cx,side,f,uid)
    if f["lid"]<.3: out+=P(f"M{cx+side*55},{-55} l{side*22},-12 M{cx+side*60},{-35} l{side*24},0",sw=9)
    return out

def bat(x,y,a):   # raket nyamuk
    s=P("M-10,45 L-10,-110 L10,-110 L10,45Z",PHONE,11)+C(0,0,8,SHOE,6)
    s+=f'<ellipse cx="0" cy="-200" rx="68" ry="92" fill="#f4f8ff" stroke="{INK}" stroke-width="12"/>'
    s+=P("M-30,-280 v160 M0,-290 v178 M30,-280 v160 M-62,-235 h124 M-66,-200 h132 M-62,-165 h124",sw=5)
    return f'<g transform="translate({x},{y}) rotate({a})">{s}</g>'

layout=(layout
 .replace("noise()*1.1","noise()*.45").replace('a[...,:3]=np.clip(a[...,:3]+g[...,None],0,255)',
          'a[...,:3]=np.clip(a[...,:3]+(g+(rng.random((H,W))>.93)*26)[...,None],0,255)')
 .replace('"DUL"','"BAYU"')
 .replace("Penasaran, sok tahu, gampang panik","Pelamun, suka musik, kagetnya lebay")
 .replace('("Bayangan",SHADE),','')
 .replace('("Rambut",HAIR),("Kilau",HL),("Baju",SHIRT),("Garis baju",STRIPE),("Celana",PANTS),("Sepatu",SHOE)',
          '("Rambut",HAIR),("Kilau",HL),("Hoodie",SHIRT),("Kantong",STRIPE),("Celana",PANTS),("Sepatu",SHOE),("Headphone",PHONE)')
 .replace("jambul kuas, kepala melebar ke bawah, hidung panjang,\\nbintik pipi, gigi depan renggang, baju bergaris, sepatu kuning.",
          "rambut awan cokelat, headphone biru, mata bulat besar,\\npipi merona bulat, hoodie mustard, sepatu merah.")
 .replace("mengayun pemukul","berburu nyamuk")
 .replace("fill=HAIR)","fill=PHONE)",1)
 .replace("bat(235,-22,95)","bat(130,-22,95)").replace("(-460,-1010,920,1050)","(-540,-1010,1080,1050)").replace("(-480,-1010,980,1050)","(-540,-1010,1080,1050)")
 .replace("model_sheet_dul.png","model_sheet_bayu.png"))
layout=(layout.replace("(-290,-410,580,690)","(-345,-440,690,740)").replace("(-300,-420,600,700),760,887","(-345,-445,690,750),760,826")
 .replace("(-540,-1010,1080,1050)","(-610,-1020,1180,1060)"))
exec(layout)
