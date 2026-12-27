src = open(__file__.replace("galih.py", "dul.py")).read()
core, layout = src.split("# ---------- susun lembar ----------")
# jaket denim berkerah
a = core.index("    for y in (-165,-105,-45):"); b = core.index("    s+='</g>'+P(torso,sw=16)")
core = core[:a] + '''    s+=P("M-38,-225 L38,-225 L22,30 L-22,30Z",STRIPE,8)+P("M-72,-218 L-22,-228 L-14,-160 L-58,-168Z M72,-218 L22,-228 L14,-160 L58,-168Z",HL,8)
    s+=P("M-78,-118 h44 v34 h-44Z M34,-118 h44 v34 h-44Z M-22,-100 L-30,20 M22,-100 L30,20",sw=7)
''' + core[b:]
exec(core)

INK="#241a1a"; SKIN="#c98a66"; SHADE="#ad6f50"; BLUSH="#b9604c"; HAIR="#26242c"; HL="#6f8fae"
SHIRT="#4a6a8c"; STRIPE="#ece7dc"; PANTS="#8a7a5c"; SHOE="#f1ede4"; WHITE="#ece3da"; MOUTH="#431a1c"; TONGUE="#c4706a"; IRIS="#5c7a4a"; LIP="#a9604f"
_P=P
def P(d,fill="none",sw=0,stroke=None,extra=""): return _P(d,fill,sw*.45,stroke or INK,extra)

def head_base():
    s=""
    for k in (-1,1):
        s+=f'<g transform="scale({k},1)">'+P("M172,-55 C240,-80 248,45 180,82",SKIN,13)+P("M190,-35 C222,-40 220,25 192,40 M198,-5 q14,12 0,28",sw=9)+'</g>'
    head="M-180,-150 C-175,-270 175,-270 180,-150 C190,-20 180,90 130,165 C90,215 40,248 0,248 C-40,248 -90,215 -130,165 C-180,90 -190,-20 -180,-150Z"
    s+=P(head,SKIN,14)
    s+=f'<clipPath id="gh"><path d="{head}"/></clipPath><g clip-path="url(#gh)">'
    s+=P("M110,-190 C200,-40 180,130 40,260 L240,260 L240,-200Z",SHADE)+P("M-190,-175 Q0,-135 190,-175 L190,-290 L-190,-290Z",SHADE)
    s+=P("M-22,100 q22,16 46,0 l-8,18 q-16,10 -30,0Z",SHADE)+'</g>'
    s+=P(head,sw=14)
    # rambut disisir ke samping, samping tipis
    s+=P("M-184,-40 C-200,-130 -196,-190 -165,-225 L-145,-150 C-160,-120 -168,-85 -166,-45Z M184,-40 C200,-130 196,-190 165,-225 L150,-150 C165,-120 170,-85 166,-45Z",HAIR,9)
    s+=P("M-178,-160 C-215,-260 -150,-335 -45,-325 C-5,-395 140,-380 190,-300 C240,-290 250,-225 205,-190 C215,-220 195,-235 180,-232 C195,-205 190,-180 178,-160 C120,-215 30,-175 -35,-200 C-90,-165 -140,-190 -178,-160Z",HAIR,13)
    for d in ("M-120,-235 C-60,-320 60,-345 135,-318","M-75,-215 C-10,-265 90,-270 170,-255","M-150,-210 C-150,-255 -120,-290 -80,-300"):
        s+=P(d,sw=12,stroke=HL)
    s+='<circle cx="-207" cy="66" r="11" fill="#d9b23c" stroke="#241a1a" stroke-width="4"/>'
    s+=P("M112,120 l46,-26 l10,19 l-46,26Z",STRIPE,8)
    return s

def nose():
    return P("M14,-25 C16,20 26,48 36,70",sw=8,stroke=SHADE)+P("M-34,72 C-34,92 -12,92 -6,86 Q4,96 16,86 C24,94 44,90 40,70",sw=11)

_eye=eye
def eye(cx,side,e,uid):
    if e.get("style","open")!="open": return _eye(cx,side,e,uid)
    lx,ly=e.get("look",(0,0)); size=e.get("size",1); pr=e.get("pupil",19)
    lid=e.get("lid",.12); slant=e.get("slant",0)*side; low=e.get("low",0); cy=-35
    rx,ry=50*size,34*size
    top=cy-ry*1.0+max(lid-.12,0)*ry*1.9; bot=cy+ry*(.82-low*1.5)
    yl,yr=top+slant*18, top-slant*18
    d=f"M{cx-rx},{cy+4} C{cx-rx*.6},{yl} {cx+rx*.6},{yr} {cx+rx},{cy+4} C{cx+rx*.6},{bot+8} {cx-rx*.6},{bot+8} {cx-rx},{cy+4}Z"
    x,y=cx+lx*20,cy+ly*13; ir=min(25,pr*1.25)
    s=f'<clipPath id="{uid}"><path d="{d}"/></clipPath>'+P(d,WHITE)+f'<g clip-path="url(#{uid})"><circle cx="{x}" cy="{y}" r="{ir}" fill="{IRIS}" stroke="{INK}" stroke-width="4"/><circle cx="{x}" cy="{y}" r="{ir*.45}" fill="{INK}"/><circle cx="{x-ir*.35}" cy="{y-ir*.4}" r="{ir*(.32 if e.get("shine") else .2)}" fill="#fff"/></g>'
    s+=P(d,sw=8)+P(f"M{cx-rx-4},{cy+4} C{cx-rx*.6},{yl} {cx+rx*.6},{yr} {cx+rx+4},{cy+4}",sw=20)
    if lid<.3: s+=P(f"M{cx-rx*.7},{top-16} Q{cx},{top-30} {cx+rx*.7},{top-16}",sw=6)
    if e.get("tear"): s+=P(f"M{cx+side*18},0 C{cx+side*50},47 {cx+side*36},87 {cx+side*16},67 C{cx+side*4},50 {cx+side*10},24 {cx+side*18},0Z","#9fd6e8",9)
    return s

def brow(cx,side,b):
    inner,outer,arch=b; xi,xo=cx-side*48,cx+side*52; y=-104
    return P(f"M{xi},{y+inner-12} Q{cx+side*5},{y+(inner+outer)/2-arch-22} {xo},{y+outer} Q{cx},{y+(inner+outer)/2-arch+6} {xi},{y+inner+12}Z",HAIR,7)

_mouth=mouth
def mouth(m,uid):
    s=_mouth(m,uid)
    if m[0] in ("line","smirk","frown","MBP","wavy"):   # bibir bawah
        s=f'<path d="M-42,166 Q0,206 42,166 Q0,180 -42,166Z" fill="{LIP}" opacity=".75"/>'+s
    return s

def bat(x,y,a):   # sandal jepit
    s=P("M-42,-20 C-75,-90 -65,-215 0,-220 C65,-215 75,-90 42,-20 C30,35 -30,35 -42,-20Z","#3f9d8f",12)
    s+=P("M-52,-105 Q-5,-130 0,-165 Q5,-130 52,-105",sw=30,stroke="#e0654f")
    return f'<g transform="translate({x},{y}) rotate({a})">{s}</g>'

layout=(layout
 .replace("noise()*1.1","noise()*.5").replace("*7+cv2","*3+cv2").replace("(0,0),2)*14","(0,0),2)*5")
 .replace('"DUL"','"GALIH"')
 .replace("Penasaran, sok tahu, gampang panik","Kalem, teliti, tapi takut kecoa")
 .replace('("Rambut",HAIR),("Kilau",HL),("Baju",SHIRT),("Garis baju",STRIPE),("Celana",PANTS),("Sepatu",SHOE)',
          '("Rambut",HAIR),("Kilau",HL),("Jaket",SHIRT),("Kaos",STRIPE),("Celana",PANTS),("Iris",IRIS)')
 .replace("jambul kuas, kepala melebar ke bawah, hidung panjang,\\nbintik pipi, gigi depan renggang, baju bergaris, sepatu kuning.",
          "rambut sisir samping, wajah lonjong, iris hijau,\\nplester di pipi, satu anting, jaket denim.")
 .replace("mengayun pemukul","mengusir kecoa dengan sandal")
 .replace("fill=HAIR)","fill=SHIRT)",1)
 .replace("(-290,-410,580,690)","(-330,-430,660,720)").replace("(-300,-420,600,700),760,887","(-330,-440,660,730),760,840")
 .replace("(-460,-1010,920,1050)","(-540,-1010,1080,1050)").replace("(-480,-1010,980,1050)","(-540,-1010,1080,1050)")
 .replace("bat(235,-22,95)","bat(150,-30,95)")
 .replace("model_sheet_dul.png","model_sheet_galih.png"))
exec(layout)
