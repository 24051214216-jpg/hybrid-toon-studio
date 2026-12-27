src = open(__file__.replace("tari.py", "dul.py")).read()
core, layout = src.split("# ---------- susun lembar ----------")
# kardigan + kaos + kancing
a = core.index("    for y in (-165,-105,-45):"); b = core.index("    s+='</g>'+P(torso,sw=16)")
core = core[:a] + '''    s+=P("M-34,-225 L34,-225 L18,30 L-18,30Z",STRIPE,9)+''.join(f'<circle cx="34" cy="{y}" r="8" fill="{WHITE}" stroke="{INK}" stroke-width="5"/>' for y in (-140,-90,-40))
    s+=P("M-88,-65 h48 v36 q-24,14 -48,0Z",STRIPE,8)
''' + core[b:]
exec(core)

INK="#2b1a1e"; SKIN="#b8673f"; SHADE="#9d5233"; BLUSH="#e4625c"; HAIR="#8d6aa8"; HL="#c3a6d6"
SHIRT="#6f9e8f"; STRIPE="#f3d98b"; PANTS="#3f4a6b"; SHOE="#e2786a"; WHITE="#fbeae4"; MOUTH="#4a151c"; TONGUE="#e2787a"; PIN="#f2b93b"
_P=P
def P(d,fill="none",sw=0,stroke=None,extra=""): return _P(d,fill,sw*.6,stroke or INK,extra)
def C(x,y,r,fill,sw=0): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="{sw*.6}"/>'

def head_base():
    s=""
    # sanggul tusuk kuas
    s+=f'<g transform="translate(75,-285) rotate(38)">'+P("M-10,-150 L-10,120 L10,120 L10,-150Z",PIN,11)+P("M-16,-150 h32 v-22 h-32Z","#cfd3da",10)+P("M-16,-172 C-28,-225 0,-235 4,-262 C30,-220 28,-200 16,-172Z","#e4625c",10)+'</g>'
    s+=C(30,-285,88,HAIR,16)+P("M-25,-300 q35,-55 100,-20 M-10,-260 q45,-30 85,8",sw=10,stroke=HL)
    # rambut belakang bob
    s+=P("M-215,-100 C-290,60 -250,190 -300,225 C-220,245 -165,215 -150,150 L150,150 C165,215 220,245 300,225 C250,190 290,60 215,-100 C170,-300 -170,-300 -215,-100Z",HAIR,15)
    for k in (-1,1):
        s+=f'<g transform="scale({k},1)">'+C(218,20,54,SKIN,14)+P("M205,4 q35,-6 30,34 M212,22 l20,6",sw=10)+'</g>'
    s+=C(-236,84,14,PIN,9)+P("M222,66 a30,30 0 1 0 34,42 a22,22 0 1 1 -34,-42Z",PIN,9)
    head="M-205,-70 C-210,-240 210,-240 205,-70 C215,120 120,232 0,232 C-120,232 -215,120 -205,-70Z"
    s+=P(head,SKIN,14)
    for x in (-132,132): s+=f'<ellipse cx="{x}" cy="78" rx="62" ry="44" fill="{BLUSH}" opacity=".75"/>'
    # poni menyamping
    s+=P("M-222,30 C-265,-190 -110,-282 40,-268 C190,-262 258,-140 222,35 C195,-15 190,-65 172,-105 C150,-95 125,-110 112,-160 C45,-135 -55,-125 -140,-150 C-150,-85 -180,-60 -190,-20 C-202,-10 -212,10 -222,30Z",HAIR,15)
    for d in ("M-170,-160 q55,-75 150,-78","M-105,-135 q70,-10 130,-60","M95,-228 q70,25 95,88"):
        s+=P(d,sw=17,stroke=HL)
    for x,y,a in ((138,-152,-20),(162,-122,-20)):
        s+=f'<g transform="translate({x},{y}) rotate({a})">'+P("M-34,-9 h68 v18 h-68Z",PIN,9)+'</g>'
    return s

def nose(): return P("M-10,58 q10,9 22,0",sw=13)

_eye=eye
def eye(cx,side,e,uid):
    if e.get("style","open")!="open": return _eye(cx,side,e,uid)
    f=dict(e); lid=e.get("lid",.12)
    f["lid"]=.36 if lid==.12 else lid; f["pupil"]=e.get("pupil",19)*1.5; f["size"]=e.get("size",1)*1.08
    if e.get("size",1)>1.1 or e.get("pupil",19)<12: f["lid"]=lid
    out=_eye(cx,side,f,uid)
    top=-35-40*f["size"]+80*f["size"]*f["lid"]; slant=e.get("slant",0)*side
    out+=P(f"M{cx+side*40},{top-slant*18} q{side*26},-2 {side*34},-26 q{-side*4},30 {-side*24},42Z",INK,8)
    return out

def brow(cx,side,b):   # alis gumpalan
    inner,outer,arch=b
    ang=math.degrees(math.atan2((inner-outer)*-side,86))
    return f'<g transform="translate({cx},{-86+(inner+outer)/2-arch*.4}) rotate({ang})">'+P("M-44,8 C-46,-30 46,-30 44,8 C25,20 -25,20 -44,8Z",HAIR,11)+'</g>'

def bat(x,y,a):   # rol cat
    s=P("M-10,45 L-10,-120 L10,-120 L10,45Z",PIN,11)+P("M0,-120 L0,-150 L95,-165 L95,-205",sw=16)
    s+=P("M-85,-245 h180 v78 h-180Z","#e4625c",13)+P("M-60,-167 v30 M-25,-167 v55 M40,-167 v22",sw=17,stroke="#e4625c")
    return f'<g transform="translate({x},{y}) rotate({a})">{s}</g>'

layout=(layout
 .replace("noise()*1.1","noise()*.8")
 .replace('"DUL"','"TARI"')
 .replace("Penasaran, sok tahu, gampang panik","Cuek, sarkas, jago gambar")
 .replace('("Rambut",HAIR),("Kilau",HL),("Baju",SHIRT),("Garis baju",STRIPE),("Celana",PANTS),("Sepatu",SHOE)',
          '("Rambut",HAIR),("Kilau",HL),("Kardigan",SHIRT),("Kaos",STRIPE),("Celana",PANTS),("Sepatu",SHOE)')
 .replace("jambul kuas, kepala melebar ke bawah, hidung panjang,\\nbintik pipi, gigi depan renggang, baju bergaris, sepatu kuning.",
          "bob ungu, sanggul ditusuk kuas, alis gumpalan, mata sayu,\\nanting bulan dan bulat, kardigan hijau, jepit kuning.")
 .replace("mengayun pemukul","mengecat tembok")
 .replace("fill=HAIR)",'fill="#6b4d86")',1)
 .replace("(-290,-410,580,690)","(-355,-480,710,760)").replace("(-300,-420,600,700),760,887","(-355,-485,710,770),760,824")
 .replace("(-460,-1010,920,1050)","(-600,-1040,1180,1080)").replace("(-480,-1010,980,1050)","(-600,-1040,1180,1080)")
 .replace("(-400,-1010,800,1050)","(-440,-1100,880,1140)").replace("(-340,-990,680,1020),700,1052","(-360,-1040,720,1070),700,1040")
 .replace("bat(235,-22,95)","bat(110,-22,95)")
 .replace("model_sheet_dul.png","model_sheet_tari.png"))
exec(layout)
