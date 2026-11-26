"""Paint the original isometric campus miniatures at the game's native pixel scale.

Run with Python 3 and Pillow. World x and y use 16 units per tile; z is in pixels.
"""
from pathlib import Path
from math import cos, sin, pi
import json
import random
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/assets/academy/facilities"
INK = "#34394a"
SLATE = "#596274"
CREAM = "#fff0ca"
WALL = "#eacfa6"
SHADE = "#b79786"
BLUE = ("#94c4ce", "#638aa5", "#476783")
TEAL = ("#93c6b7", "#60948d", "#466e78")
RED = ("#ed9879", "#c67466", "#9d5e5d")
WOOD = ("#edbf87", "#c4966c", "#906e5e")
PINK = ("#f6b5b4", "#da929f", "#ac7287")
GOLD = ("#ffe1a1", "#e6ac65", "#b38662")
GLASS = "#87bbc7"


class Miniature:
    def __init__(self, width, height):
        self.w, self.h = width * 16, height * 16
        self.origin = self.h * 2 + 24, 100
        self.image = Image.new("RGBA", ((self.w + self.h) * 2 + 48, self.w + self.h + 126))
        self.draw = ImageDraw.Draw(self.image)

    def p(self, x, y, z=0):
        return round(self.origin[0] + 2 * (x - y)), round(self.origin[1] + x + y - z)

    def poly(self, pts, fill, edge=INK):
        pts = [self.p(*v) for v in pts]
        self.draw.polygon(pts, fill)
        if edge:
            self.draw.line(pts + [pts[0]], edge, width=1)

    def line(self, pts, color=INK, width=1):
        self.draw.line([self.p(*v) for v in pts], color, width=width)

    def plate(self, x, y, xx, yy, z, color, edge=INK):
        self.poly([(x,y,z),(xx,y,z),(xx,yy,z),(x,yy,z)], color, edge)

    def box(self, x, y, xx, yy, lo, hi, palette, edge=INK):
        top, front, side = palette
        self.poly([(x,yy,lo),(xx,yy,lo),(xx,yy,hi),(x,yy,hi)], front, edge)
        self.poly([(xx,yy,lo),(xx,y,lo),(xx,y,hi),(xx,yy,hi)], side, edge)
        self.plate(x,y,xx,yy,hi,top,edge)

    def disk(self, x, y, z, rx, ry, fill, edge=None):
        cx, cy = self.p(x,y,z)
        self.draw.ellipse([cx-rx,cy-ry,cx+rx,cy+ry],fill,edge)

    def panel(self, x, y, length, lo, hi, fill, side=False, edge=INK):
        end = (x, y + length) if side else (x + length, y)
        self.poly([(x,y,lo),(*end,lo),(*end,hi),(x,y,hi)], fill, edge)

    def window(self, x, y, length, lo, hi, side=False):
        self.panel(x,y,length,lo,hi,GLASS if not side else "#7094a9",side)
        dx,dy = (0,1) if side else (1,0)
        self.line([(x+dx*.7,y+dy*.7,hi-2),(x+dx*(length-.6),y+dy*(length-.6),hi-2)],"#cfebdf")
        self.line([(x+dx*length*.5,y+dy*length*.5,hi),(x+dx*length*.5,y+dy*length*.5,lo)],SLATE)
        self.line([(x,y,lo-1),(x+dx*length,y+dy*length,lo-1)],CREAM)

    def flag(self, x, y, bottom, tall, color):
        self.line([(x,y,bottom),(x,y,bottom+tall)],INK,2)
        self.line([(x,y,bottom+1),(x,y,bottom+tall)],CREAM)
        self.poly([(x,y,bottom+tall),(x+3,y,bottom+tall),(x+5,y,bottom+tall-1),
                   (x+2,y,bottom+tall-5),(x,y,bottom+tall-4)],color)

    def pad(self, color="#d7c9a5"):
        w,h = self.w,self.h
        self.plate(.5,.5,w-.5,h-.5,0,color,"#85856e")
        self.line([(.7,h-.6,0),(w-.6,h-.6,0),(w-.6,.6,0)],"#a19b83")

    def plant(self, x, y):
        self.box(x-1.4,y-1,x+1.4,y+1,0,2,RED)
        self.disk(x,y,4,3,3,"#588773",INK)
        self.disk(x-.45,y-.25,5,2,2,"#8baf75")

    def gable(self, x, y, xx, yy, hi, rise, palette):
        ridge=(y+yy)/2
        self.poly([(x,y,hi),(xx,y,hi),(xx,ridge,hi+rise),(x,ridge,hi+rise)],palette[1])
        self.poly([(xx,y,hi),(xx,ridge,hi+rise),(xx,yy,hi)],palette[2])
        self.poly([(x,ridge,hi+rise),(xx,ridge,hi+rise),(xx,yy,hi),(x,yy,hi)],palette[0])
        for k in range(2, int((xx-x)*1.4), 3):
            xx0=x+k/1.4
            self.line([(xx0,ridge+.5,hi+rise-1),(xx0,yy-.5,hi)],palette[1])
        self.line([(x,ridge,hi+rise),(xx,ridge,hi+rise)],CREAM)
        self.line([(x,yy,hi-1),(xx,yy,hi-1),(xx,y,hi-1)],INK,2)

    def awning(self, x, y, width, height, colors, stripes=5):
        for i in range(stripes):
            a,b = x+width*i/stripes, x+width*(i+1)/stripes
            c = colors[i%len(colors)]
            self.poly([(a,y,height),(b,y,height),(b,y+2,height-2),(a,y+2,height-2)],c,None)
            self.panel(a,y+2,b-a,height-5,height-2,c,edge=None)
        self.line([(x,y,height),(x+width,y,height),(x+width,y+2,height-2),(x+width,y+2,height-5)],INK)
        self.line([(x,y+2,height-5),(x+width,y+2,height-5)],INK)

    def clock(self,x,y,z):
        self.disk(x,y,z,5,5,CREAM,INK)
        u,v=self.p(x,y,z)
        self.draw.line([(u,v-3),(u,v),(u+2,v+1)],SLATE,1)

    def sign(self,x,y,z,kind):
        # Small custom marks kept legible even at phone zoom.
        u,v=self.p(x,y,z)
        if kind=="cross":
            self.draw.rectangle((u-2,v-5,u+1,v+4),"#d26463")
            self.draw.rectangle((u-5,v-2,u+4,v+1),"#d26463")
        if kind=="music":
            self.draw.line([(u-3,v+2),(u-3,v-4),(u+3,v-6),(u+3,v)],INK,2)
            for a,b in [(u-5,v+2),(u+1,v)]: self.draw.ellipse((a-1,b,a+2,b+2),INK)
        if kind=="ball":
            self.draw.ellipse((u-5,v-5,u+5,v+5),CREAM,INK)
            self.draw.arc((u-8,v-5,u-1,v+5),294,70,"#cc6b68")
            self.draw.arc((u+1,v-5,u+8,v+5),110,250,"#cc6b68")
        if kind=="trophy":
            self.draw.polygon([(u-4,v-5),(u+4,v-5),(u+3,v),(u,v+2),(u-3,v)],"#ffce71",INK)
            self.draw.line([(u,v+1),(u,v+4)],INK,2)
            self.draw.line([(u-3,v+4),(u+3,v+4)],GOLD[1],2)
        if kind=="book":
            self.draw.polygon([(u-6,v-4),(u-1,v-2),(u+5,v-5),(u+5,v+2),(u-1,v+5),(u-6,v+2)],CREAM,INK)
            self.draw.line([(u-1,v-2),(u-1,v+4)],SLATE)
        if kind=="steam":
            self.draw.pieslice((u-6,v-4,u+6,v+5),0,180,CREAM,INK)
            for i in [-2,2]: self.draw.line([(u+i,v-2),(u+i-1,v-4),(u+i,v-6)],CREAM)


BUILDINGS = {
    "classroom": (2,1,26,TEAL), "library": (2,1,24,RED), "cafeteria": (2,1,18,GOLD),
    "shower_room": (1,1,18,BLUE), "infirmary": (1,1,21,TEAL), "clubroom": (1,1,17,BLUE),
    "dormitory": (2,1,32,BLUE), "music_room": (1,1,24,RED), "video_room": (1,1,21,BLUE),
    "gym": (2,2,24,RED), "ramen_shop": (1,1,20,RED), "baseball_shop": (1,1,20,BLUE),
    "trophy_hall": (2,1,24,GOLD), "bakery_cafe": (1,1,18,PINK),
}


def schoolhouse(s, kind, hi, roof):
    w,h=s.w,s.h
    x,y,xx,yy=1.7,1.5,w-3,h-3
    s.pad()
    s.box(x-1,y-1,xx+1,yy+1,0,2,("#e9d8b8","#cbb899","#a49489"))
    s.box(x,y,xx,yy,2,hi,(CREAM,WALL,SHADE))
    s.panel(x,yy,xx-x,2,4,"#c08e77",edge=None)
    s.panel(xx,y,yy-y,2,4,"#a27e74",True,edge=None)
    xs = [x+2,x+9,x+16] if w>16 else [x+1]
    side_windows = [y+2,y+8,y+15,y+21] if h>16 else [y+2]
    for a in xs:
        s.window(a,yy,5,7,15)
        if hi>=25: s.window(a,yy,5,19,hi-2)
    for b in side_windows:
        s.window(xx,b,4.8,7,15,True)
        if hi>=25: s.window(xx,b,4.8,19,hi-2,True)
    s.panel(xx-4.5,yy,3.8,2,14,"#775e57")
    s.panel(xx-4,yy,2.5,8,12,GLASS,edge=None)
    s.line([(xx-1.2,yy,5),(xx-1.2,yy,7)],CREAM)
    s.box(xx-5.5,yy+.1,xx+.4,yy+1.6,0,2,("#dfc7a1","#c9a483","#b0907d"))
    if kind in ("classroom","shower_room","video_room","infirmary","trophy_hall"):
        s.box(x-.6,y-.6,xx+.6,yy+.6,hi,hi+2,roof)
        s.plate(x+.8,y+.8,xx-.8,yy-.8,hi+2,"#b5c6b9",roof[2])
    else:
        s.gable(x-.7,y-.7,xx+.7,yy+.7,hi+1,6 if w==16 else 8,roof)

    if kind=="classroom":
        s.box(xx-6,y+2,xx,y+8,hi+2,hi+12,(CREAM,"#f6e1b9","#b59c87"))
        s.gable(xx-6.5,y+1.5,xx+.5,y+8.5,hi+13,4,TEAL)
        s.clock(xx-3,y+8,hi+8)
        s.flag(x+2,y+2,hi+2,9,"#cd6e66")
        s.plant(x+1,yy+1.6)
    elif kind=="library":
        s.box(x+4,y+2,x+7,y+5,hi+4,hi+14,RED)
        s.box(x+3.5,y+1.5,x+7.5,y+5.5,hi+14,hi+16,WOOD)
        s.awning(x+14,yy,11,17,(TEAL[1],))
        s.sign(x+17,yy,18,"book")
        s.plant(x+1,yy+1.6)
    elif kind=="cafeteria":
        s.box(x+4,y+2,x+6,y+4,hi+5,hi+15,("#c2d5cc","#a3b3aa","#687d81"))
        s.awning(x+1,yy,xx-x-2,16,(RED[0],CREAM),8)
        s.panel(x+8,yy+2,6,12,17,TEAL[2])
        s.sign(x+11,yy+2,15,"steam")
    elif kind=="dormitory":
        s.box(x,yy,xx,yy+1,16,18,TEAL)
        s.line([(x,yy+1.8,21),(xx,yy+1.8,21)],INK)
        for i,c in enumerate([CREAM,BLUE[0],PINK[0],"#fff8e7"]):
            s.panel(x+2+i*5.5,yy+1.8,3.1,16,21,c)
        s.box(x+4,y+1,x+7,y+4,hi+5,hi+12,WOOD)
    elif kind=="shower_room":
        s.box(x+2,y+2,x+7,y+7,hi+2,hi+5,BLUE)
        s.box(x+1,y+1,x+8,y+8,hi+5,hi+11,("#cce0d9","#96b9bc","#70959f"))
        s.line([(xx-2,y+1,hi+8),(xx+1,y+1,hi+8),(xx+1,y+1,6)],CREAM,2)
        s.awning(x+1,yy,xx-x-2,14,(BLUE[1],BLUE[0]),4)
    elif kind=="infirmary":
        s.box(x+.5,y+3,xx-2,yy-1,hi+2,hi+9,(CREAM,"#fff3d3","#dfc6af"))
        s.sign((x+xx-1)/2,yy-1,hi+6,"cross")
        s.awning(x+1,yy,xx-x-2,15,(TEAL[0],CREAM),5)
        s.plant(x+.5,yy+1.3)
    elif kind=="clubroom":
        s.sign(x+5,yy,hi-1,"ball")
        for i in range(3):
            s.line([(x+.5+i*1.2,yy+1.5,2),(x+i*1.4+.5,yy+.4,11+i)],INK,2)
            s.line([(x+.5+i*1.2,yy+1.5,3),(x+i*1.4+.5,yy+.4,10+i)],WOOD[0])
        s.flag(xx-1,y+1,hi+4,10,RED[0])
    elif kind=="music_room":
        s.disk(x+5,yy,hi-4,6,6,"#eac487",INK)
        s.sign(x+5,yy,hi-4,"music")
        s.plant(x+.9,yy+1)
    elif kind=="video_room":
        s.panel(x+.7,yy,xx-x-1.4,10,19,"#404c63")
        for i in range(3):
            s.line([(x+2+i*2,yy,14+i%2),(x+3+i*2,yy,12+i%2)],"#98d4c3")
        s.line([(xx-2,y+2,hi+2),(xx-2,y+2,hi+12)],INK,2)
        s.disk(xx-2,y+2,hi+10,6,3,CREAM,INK)
    elif kind=="gym":
        s.awning(x+4,yy,xx-x-5,16,(BLUE[1],BLUE[0]),5)
        s.panel(x+8,yy,10,16,23,TEAL[2])
        u,v=s.p(x+13,yy,19)
        s.draw.line([(u-5,v-2),(u+5,v+2)],CREAM,2)
        for i in (-4,3): s.draw.line([(u+i,v+i//2-2),(u+i,v+i//2+2)],CREAM,2)
    elif kind=="trophy_hall":
        s.box(x+10,y+1,x+15,y+6,hi+2,hi+7,WOOD)
        s.sign(x+12,y+3,hi+12,"trophy")
        for a in (x+1,x+8,x+17,xx-1):
            s.box(a,yy,a+1.1,yy+1.2,2,hi-2,(CREAM,"#ffe4b6",SHADE))
        s.awning(x,yy,xx-x,hi-1,(GOLD[1],))
    elif kind=="ramen_shop":
        s.awning(x+.6,yy,xx-x-1,16,(RED[1],RED[0]),4)
        for i in range(3):
            s.panel(x+.8+i*3.3,yy+2,2.8,7,13,RED[2])
            s.line([(x+2+i*3.3,yy+2,9),(x+2+i*3.3,yy+2,11)],CREAM)
        s.disk(xx+1,yy,12,3,5,"#ed8969",INK)
        s.line([(xx+1,yy,16),(xx+1,yy,18)],INK)
    elif kind=="baseball_shop":
        s.awning(x+.5,yy,xx-x-1,16,(BLUE[1],CREAM),6)
        s.sign(x+6,yy,hi+1,"ball")
        s.line([(xx,yy+1.5,2),(xx+1,yy,12)],WOOD[2],3)
        s.line([(xx+1,yy+1,2),(xx-.5,yy,12)],GOLD[0],2)
    elif kind=="bakery_cafe":
        s.awning(x+.4,yy,xx-x-.6,15,(PINK[1],CREAM),6)
        s.disk(x+6,yy,hi+1,5,4,"#dc9a62",INK)
        u,v=s.p(x+6,yy,hi+1)
        for i in (-2,1): s.draw.line([(u+i,v-2),(u+i-1,v)],CREAM)
        s.plant(x,yy+1.5)


def net(s, x, y, xx, yy, height, full=True):
    """A partially transparent mesh in a vertical plane, with heavier posts."""
    length=max(abs(xx-x),abs(yy-y))
    def point(t,z):
        return (x+(xx-x)*t, y+(yy-y)*t, z)
    cross="#8ba59a"
    if full:
        for k in range(1,int(length/2)):
            t=2*k/length
            s.line([point(t,1),point(t,height)],cross)
        for z in range(4,height,4):
            s.line([point(0,z),point(1,z)],cross)
    for t in (0,1):
        s.line([point(t,1),point(t,height)],INK,2)
        s.line([point(t,2),point(t,height-1)],"#62948a")
    s.line([point(0,height),point(1,height)],INK,2)
    s.line([point(0,height+1),point(1,height+1)],"#a1c1aa")


def floodlight(s,x,y,high):
    s.line([(x-1.4,y,1),(x,y,high),(x+1.4,y,2)],INK,2)
    s.line([(x-.6,y,3),(x,y,high-2)],"#9eaca7")
    for z in range(5,high-1,5):
        s.line([(x-1,y,z-2),(x+1,y,z),(x-1,y,z+2)],SLATE)
    s.panel(x-2.5,y,5,high-1,high+4,SLATE)
    for i in range(3):
        s.disk(x-1.7+i*1.7,y,high+1,1,2,"#fff0bc")


def ground_patch(s,x,y,radius,color):
    pts=[(x+radius*cos(i*pi/12),y+radius*sin(i*pi/12),1) for i in range(24)]
    s.poly(pts,color,None)


def baseball_ground(s, stadium=False):
    w,h=s.w,s.h
    s.pad("#7fa976")
    # Mowing bands follow the playing field; all four bases are on the dirt.
    for i in range(2,int(w)-2,6):
        s.plate(i,.9,i+2.8,h-1,1,"#94b784",None)
    b=(w*.74,h*.74)
    size=min(w,h)*.42
    x,y=b
    s.poly([(x,y,2),(x-size*1.7,y,2),(x-size*1.55,y-size*.6,2),
            (x-size*1.2,y-size*1.22,2),(x-size*.55,y-size*1.55,2),
            (x,y-size*1.68,2)],"#cf9570",None)
    s.plate(x-size*.84,y-size*.84,x-size*.18,y-size*.18,2,"#96b87c",None)
    s.line([(x-size*1.7,y,2),(x,y,2),(x,y-size*1.68,2)],CREAM)
    for xx,yy in [(x,y),(x-size,y),(x-size,y-size),(x,y-size)]:
        s.plate(xx-.65,yy-.65,xx+.65,yy+.65,2,CREAM,None)
    s.disk(x-size*.53,y-size*.53,2,3,2,"#bf865f")
    if stadium:
        for i in range(3):
            a=1+i*1.4
            z=8-i*2
            s.box(1,a,w-3,a+1.1,0,z,BLUE)
            s.box(a,5,a+1.1,h-3,0,z,TEAL)
        for i in range(14):
            c=(RED[0],CREAM,TEAL[0],GOLD[0])[i%4]
            s.disk(3+i*2.7,1.5,8,1,1,c)
        s.box(8,2,18,4,9,16,("#546d72","#3b555e","#344554"))
        for i in range(5):
            s.disk(9+i*1.8,4,13,1,1,GOLD[0])
        s.flag(3,3,6,12,RED[0])
        floodlight(s,w-4,2,18)
        floodlight(s,2,h-4,17)
    else:
        net(s,1,3,1,h-3,10)
        s.box(w-7,h-4,w-2,h-2,1,4,WOOD)


def training(s,kind):
    w,h=s.w,s.h
    if kind in ("pro_stadium","infield_ground"):
        baseball_ground(s,kind=="pro_stadium")
        return
    if kind=="indoor_dome":
        s.pad()
        x0,x1,y0,y1=3,w-3,3,h-3
        s.box(x0,y0,x1,y1,1,8,(CREAM,"#b8cebd","#86aaa8"))
        # Barrel vault is faceted deliberately at this scale.
        arch=[(y0+(y1-y0)*(1-cos(i*pi/10))/2,8+21*sin(i*pi/10)) for i in range(11)]
        for i in range(len(arch)-1):
            a,za=arch[i]; b,zb=arch[i+1]
            palette=["#91afba","#b1c7c5","#c9d8c9","#e4e6ce","#f4ead1",
                     "#f2e3c4","#e5d8b8","#cfc8a9","#b3b9a7","#94a5a2"]
            s.poly([(x0,a,za),(x1,a,za),(x1,b,zb),(x0,b,zb)],palette[i],None)
        s.poly([(x1,a,z) for a,z in arch],"#c8cfc0")
        for xx in (x0,x0+5,x0+11,x0+17,x0+23,x1):
            s.line([(xx,a,z) for a,z in arch],"#789995")
        s.line([(x0,y1,8),(x1,y1,8)],TEAL[2],2)
        for i in range(4): s.window(x0+2+i*6,y1,4,3,7)
        s.box(x1-2,h*.4,x1+1,h*.68,0,10,BLUE)
        s.window(x1+1,h*.4+1,5,2,8,True)
        return
    s.pad("#cc9c79" if kind!="running_track" else "#d18c70")
    if kind!="running_track":
        sand=random.Random(31)
        for _ in range(int(w*h/12)):
            a,b=sand.uniform(1.5,w-1.5),sand.uniform(1.5,h-1.5)
            s.line([(a,b,.5),(a+.55,b,.5)],sand.choice(("#dbae83","#be9274","#e0b690")))
    if kind=="running_track":
        for y in (2.1,5.9,9.7,13.5): s.line([(1,y,1),(w-1,y,1)],CREAM)
        s.line([(4,2.2,1),(4,13.5,1)],CREAM,2)
        for yy in (4,8,12):
            s.box(5,yy,6.4,yy+1.2,1,2.5,BLUE)
        for j in range(2):
            x=17+j*8
            for yy in (6,10):
                s.line([(x,yy,2),(x,yy,7)],INK)
            s.line([(x,6,7),(x,10,7)],CREAM,2)
            s.line([(x,8,7),(x,9,7)],RED[1],2)
        return
    if kind=="tee_net":
        net(s,2,2,2,h-2,17)
        s.line([(9,9,1),(9,9,9)],INK,2)
        s.plate(8,8,10,10,1,CREAM,SLATE)
        s.disk(9,9,10,2,2,CREAM,INK)
        s.line([(11,12,2),(12,12,10)],WOOD[2],2)
        return
    if kind=="batting_cage":
        s.plate(3,3,w-3,h-3,1,"#96b283",None)
        net(s,2,2,w-2,2,18)
        net(s,2,2,2,h-2,18)
        s.box(5,5,8,8,1,5,BLUE)
        s.disk(8,7,7,3,3,"#697677",INK)
        s.plate(w-8,5,w-4,10,2,"#d5a978",None)
        s.line([(w-6,6,2),(w-6,8,2),(w-5,8,2)],CREAM)
        net(s,2,h-2,w-2,h-2,18,False)
        s.line([(w-2,2,18),(w-2,h-2,18)],INK,2)
        for a in range(5,int(w)-2,4):
            s.line([(a,2,18),(a,h-2,18)],"#a5b7a1")
        return
    net(s,2,2,2,h-2,15)
    s.panel(2.2,4,6,3,12,"#f1cf9b",True)
    s.panel(2.2,6,2.5,6,10,"#bc6f60",True)
    s.plate(6,4,9,h-4,1,"#93b884",None)
    ground_patch(s,w-8,h/2,4.2,"#b97e5b")
    s.plate(w-8,7,w-7,10,2,CREAM,None)
    for i in range(3): s.disk(10+i,12,2,1,1,CREAM)
    if kind=="radar_mound":
        x,y=w-4,h-4
        for d,e in ((1,1),(-1,1),(0,-1)):
            s.line([(x+d,y+e,0),(x,y,13)],SLATE,2)
        s.panel(x-3,y,6,12,20,"#3b5355")
        u,v=s.p(x,y,16)
        s.draw.line([(u-3,v),(u-1,v-2),(u-1,v+2)],GOLD[0])
        s.draw.rectangle((u+1,v-2,u+3,v+1),outline=GOLD[0])
    else:
        s.box(12,2,18,4,1,5,WOOD)


def decoration(s,kind):
    w,h=s.w,s.h
    if kind=="sakura_tree":
        rng=random.Random(21)
        ground_patch(s,8,8,6,"#86a574")
        s.box(7,7,9,9,0,16,WOOD)
        for x,y,z in [(5,7,22),(8,11,23),(11,5,21)]:
            s.line([(8,8,8),(x,y,z)],INK,3)
            s.line([(8,8,9),(x,y,z)],WOOD[1],2)
        # Cluster silhouettes build one crown; sparse blossom highlights read as petals.
        lobes=[(-9,-2,10,8),(2,-8,12,9),(13,-2,9,8),(-16,5,8,7),(-5,6,13,10),(8,6,12,9),(-1,0,12,9)]
        cx,cy=s.p(8,8,28)
        for u,v,a,b in lobes: s.draw.ellipse((cx+u-a,cy+v-b,cx+u+a,cy+v+b),"#b2798c",INK)
        for u,v,a,b in lobes: s.draw.ellipse((cx+u-a+1,cy+v-b+1,cx+u+a-1,cy+v+b-2),"#dd9aa7")
        for u,v,a,b in lobes:
            s.draw.ellipse((cx+u-a+1,cy+v-b+1,cx+u+a-4,cy+v+1),"#f2b6b7")
            for j in range(3):
                dx,dy=rng.randint(-5,4),rng.randint(-3,3)
                s.draw.line([(cx+u+dx,cy+v+dy),(cx+u+dx+2,cy+v+dy-1)],"#ffe0c9",2)
        for a,b in [(11,12),(5,12),(13,6),(7,9)]: s.disk(a,b,1,1,1,PINK[0])
    elif kind=="stone_path":
        s.plate(0,0,w,h,0,"#a4aa95","#969d87")
        for j in range(4):
            for i in range(-1,4):
                a=max(0,i*5.3+(j%2)*2.5+.45)
                b=min(w,i*5.3+(j%2)*2.5+4.8)
                if b<=a: continue
                y=j*4+.3
                s.plate(a,y,b,y+3.4,0,("#c7c8ae","#d9d5b8","#bdbea8")[(i+j)%3],None)
                s.line([(a,y+3.1,0),(a,y,0),(b,y,0)],"#e2dec5")
    elif kind=="bench":
        for x in (3,12):
            s.box(x,5,x+1,9,1,6,TEAL)
            s.line([(x,5,3),(x,5,12)],INK,2)
        for y in (5.5,7.2,8.9):
            s.box(2,y,14,y+.9,5,7,WOOD)
        for z in (9,12):
            s.panel(2,5,12,z-1,z+1,WOOD[0])
    elif kind=="night_lights":
        s.box(5,5,11,11,0,2,("#c3c6b2","#a5ada0","#909a94"))
        floodlight(s,8,8,31)
        for xx in (5,8,11): s.disk(xx,8,33,2,2,CREAM,INK)
    elif kind=="vending_machine":
        s.pad()
        s.box(4,4,11,11,1,24,RED)
        s.panel(4.6,11,6,10,22,CREAM)
        for z in (13,18):
            for i,c in enumerate(("#e39a68","#76aaa7","#7b8db0","#d78488")):
                s.panel(5+i*1.3,11,.8,z,z+2,c,edge=None)
        s.panel(5.4,11,3.7,3,5,SLATE)
        s.panel(11,6.2,2.4,11,14,SLATE,True)
        s.box(11,5,14,8,0,7,TEAL)
        s.disk(12.5,6.5,7,2,1,SLATE)
    elif kind=="fountain":
        s.disk(8,8,1,20,10,"#aaa897",INK)
        s.disk(8,8,3,20,10,"#e6d9bc",INK)
        s.disk(8,8,3,16,7,"#86bfbd","#789fa3")
        s.disk(8,8,6,6,3,"#b0b7a4",INK)
        s.box(7,7,9,9,5,14,("#efe1bc","#d4c6aa","#9c9e95"))
        s.disk(8,8,15,8,3,"#d9d4b5",INK)
        s.disk(8,8,20,3,4,"#a4b5a8",INK)
        u,v=s.p(8,8,5)
        for d in (-1,1):
            s.draw.line([(u+d*2,v-8),(u+d*5,v-11),(u+d*9,v-9),(u+d*13,v-1)],"#d2f0df")
            s.draw.line([(u+d*13,v),(u+d*14,v)],CREAM)


TRAINING = {"batting_cage":(2,1),"bullpen":(2,1),"infield_ground":(2,2),
            "running_track":(2,1),"indoor_dome":(2,2),"tee_net":(1,1),
            "radar_mound":(2,1),"pro_stadium":(3,2)}
DECOR = ["sakura_tree","bench","stone_path","night_lights","fountain","vending_machine"]


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    anchors={}
    for kind in (*BUILDINGS,*TRAINING,*DECOR):
        if kind in BUILDINGS:
            w,h,hi,roof=BUILDINGS[kind]
            s=Miniature(w,h)
            schoolhouse(s,kind,hi,roof)
        elif kind in TRAINING:
            s=Miniature(*TRAINING[kind])
            training(s,kind)
        else:
            s=Miniature(1,1)
            decoration(s,kind)
        left,top,right,bottom=s.image.getbbox()
        s.image.crop((left,top,right,bottom)).save(OUT / f"{kind}.png",optimize=True)
        anchors[kind]=[s.origin[0]-left,s.origin[1]-top]
    atlas=ROOT / "src/renderer/facilityAnchors.json"
    atlas.write_text(json.dumps(anchors,indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()
