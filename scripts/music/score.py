"""青春全垒打 · ten original, loopable instrumental cues.
Bars contain eight eighth-note positions. '-' sustains, '.' rests.
1 is the tonic, 8 its octave, 9 a b c d e continue the same scale.
Uppercase section letters introduce a new arrangement of the same motif.
"""
from pathlib import Path
import random, json, sys

# name, tempo, key relative to C, sections, melody instruments, harmony instrument
tracks = {
 'title': ('盛夏的约定',124,2,'abAcBCA',[0,26,48],25),
 'campus': ('晴空下的训练场',106,0,'abAcbA',[24,4,73],25),
 'camp': ('汗水与梦想',136,4,'abABcACB',[27,0,29],27),
 'match': ('向甲子园进发',148,-2,'aAbBcABC',[56,57,61],25),
 'rival': ('命运的对手',146,0,'abAcBCAB',[29,48,30],30),
 'clutch': ('九局下半',132,2,'abcAbCB',[45,60,48],0),
 'date': ('心跳的距离',92,3,'abcBA',[4,24,11],24),
 'story': ('没有说出口的话',78,0,'abCA',[0,40,0],0),
 'victory': ('我们是冠军',118,-2,'aBcbCA',[60,56,48],0),
 'graduation': ('毕业那一天',83,2,'abcBA',[0,73,48],24),
}
# Chords: numbers are diatonic degrees. I=I/3, V=V/7, E=V of vi, S=sus4.
# The title and graduation share a rising third and a descending answer.
scores = {
'title': [
('1 V 6 3 4 I 2 5','3--5589- 7--5.32- 3--56-83 7---5--- 6--5.431 3--2.15- 2--346-8 7--9.5--'),
('4 5 3 6 2 5 1 1','6-88.98- 7--59--- a-97.53- 6--38--- 9--8654- 5-79.87- 8----53- 2-3-.5--'),
('6 4 1 5 6 4 2 5','3--23-6- 4---.345 8--75-3- 2----.23 6--78-9- a--89-8- 6-54.2-4 5---.25-')],
'campus': [
('1 6 2 5 3 6 2 5','.35-6-.5 3---.321 2-4-.64- 5--2.1-- .35-7-.5 6--35-3- 2--432.1 2---.0--'),
('4 5 I 6 4 5 1 1','6--8.65- 5--72-5- .3-58-75 6---3--- 4-64.32- 2--53-2- 1----.35 8-5-.3--'),
('2 3 4 1 2 E 6 5','2---4-6- 7---.35- 6-.48-6- 5---3--- .24-6-9- 7--53--- 6-3-2-1- 2---.5--')],
'camp': [
('1 4 6 5 1 4 2 5','5-5-.358 6--58-6- 3-3-.356 7--2.32- 5-5-.358 9-86.54- 6--432-4 5--7.9--'),
('6 5 4 1 2 3 4 5','3--56-65 2-25.75- .4686-.4 3---5--- 4--68-96 7-5-3--2 1-46.8-6 7--9.5--'),
('4 1 5 6 4 1 2 5','8---6-4- 3-5-8--- 9--87-.5 6---.35- 4-65.48- a--958-5 6-.49-86 5-52.5--')],
'match': [
('1 5 1 4 1 6 2 5','5.558--3 2-57.5-- 3.358-5- 6---4.46 8-8-5-3- 6.656-3- 4-64.2-4 5---.25-'),
('4 5 3 6 4 5 1 1','6-68.6-4 7.579--- a--97-5- 6--38--- 6.486-5- 5.579-7- 8-53.5-8 8---....'),
('6 3 4 1 2 6 2 5','3---.356 7-55.3-- 4--56.68 5---.3-5 6-64.9-- 8-65.3-- 2-46.8-6 5.55.7-9')],
'rival': [
('6 4 5 3 6 4 2 E','6-.36-78 6-43.4-- 5-.25-79 7-53.2-- 3--68-9- a-86.4-- 9-86.42- 3---.53-'),
('4 5 6 6 4 5 3 E','8--9a-8- 9-75.25- 6--78-93 6----.35 4--68-6- 7-59.75- 3--57-9- 7--53---'),
('6 5 4 3 2 3 4 E','a---.98- 7---.75- 6-.54-6- 3----.23 4--69-86 7--53-5- 6-8-a-98 7-.53---')],
'clutch': [
('6 6 4 5 6 6 4 E','3..36--- .3.38-76 4..46--- .5.57-52 3..36--7 8---9-8- 6--54-2- 3---....'),
('2 6 5 E 2 6 4 5','2--46--- 3--68-6- 7--59--- 7---.5-3 4--69--- 8-65.3-- 4-46.8-6 7-75.2--'),
('6 4 1 5 6 4 2 E','6-78.3-6 4--68--- a---.98- 7--59-7- 6-78.9-a b--a8-6- 9--86-4- 3---.53-')],
'date': [
('1 3 4 5 I 6 2 5','.3-52-3- 7---.53- 4--6.8-6 5---.2-- 3-5-.78- 6---.31- 2--4.324 2---.0--'),
('4 3 2 6 4 5 1 1','6--5.48- 7--5.3-- .24-6-43 3---1--- 4-6-.8-6 7--29-7- 8---.5-3 1---....'),
('6 3 4 1 2 E 6 5','3-6-8--- 7--5.32- 1-4-.6-4 3---.1-- 2-49.8-6 7---.53- 6--5.32- 2---.5--')],
'story': [
('4 5 3 6 2 5 1 1','.1-34--6 5---.2-5 7--53--- 6---.31- 2--46-4- 2-5-.32- 1----.0- 1---....'),
('6 3 4 1 2 3 4 5','3---.56- 7--5.3-- 4-68.6-4 3----.12 4---.6-8 7--53-5- 6-58.6-4 5---.2--'),
('4 5 3 6 4 5 6 5','8--9a--- 9--87-5- 7-9-.a-7 8----.36 6-5-4-1- 2--59-7- 8---6-3- 2---.5--')],
'victory': [
('1 5 6 4 1 5 4 5','1-35.5-8 7---.5-2 3-56.8-6 4----.46 8--58-9- 7--5.25- 6-48.6-4 5---.55-'),
('4 5 1 6 4 5 1 1','8--68--a 9--57-9- a-98.5-3 6---8--- b--a8-6- 7-59.7-5 8----.35 8---....'),
('6 3 4 1 2 6 4 5','6---.3-6 7---.35- 6--58--- 5---.321 2-46.9-8 6---.35- 4-68.a-8 9---.7--')],
'graduation': [
('1 V 6 3 4 I 2 5','3--5589- 7---.32- 3--56-83 7---5--- 6--5.431 3---.15- 2--346-3 2---.0--'),
('4 5 3 6 2 5 1 1','1-34.5-6 5---.25- 3--57-9- 8---.6-3 4-68.6-4 5--72--- 1----35- 8---....'),
('6 3 4 1 2 3 4 5','6---.38- 7---.53- 4--68-9- a---.98- 9-86.42- 3--57-5- 6---.4-1 2---.5--')]
}

# root, close-position chord, bass relative to C2
chords={
'1':(0,[0,4,7,14],0),'I':(0,[0,4,7,12],4),'2':(2,[2,5,9,12],2),
'3':(4,[4,7,11,14],4),'4':(5,[5,9,12,16],5),'5':(7,[-1,2,7,14],-5),
'V':(7,[-1,2,7,14],-1),'6':(9,[0,4,9,12],-3),'E':(4,[4,8,11,14],4)}
scale=[-1,0,2,4,5,7,9,11,12,14,16,17,19,21,23]
def compose(key):
    name,bpm,tr,order,leads,guitar=tracks[key]
    rng=random.Random(991+list(tracks).index(key))
    rock=key in ('camp','rival','title')
    stadium=key in ('victory','match')
    pulse=key=='clutch'
    calm=key in ('graduation','story','date')
    gentle=key in ('campus','date')
    length=len(order)*32
    beat=60/bpm
    # Program, level, pan, reverb send
    voices=[(p,106 if p in (0,4,24,45) else 89,62+i*3,52) for i,p in enumerate(leads)]
    voices += [(guitar,78,34,32),(0,84,83,42),(48,72,60,50),(32 if gentle else 33,99,64,12),
               (61 if stadium else 42 if pulse else 29 if rock else 45,70,91,34),
               (46 if calm else 11,70,74,52),(0,89,64,20),(47,85,67,30),(49,64,40,65)]
    events=[]
    def note(ch,t,p,d,v,loose=.009):
        t=max(0,t*beat+rng.uniform(-loose,loose))
        vel=min(124,max(12,round(v+rng.uniform(-4,4))))
        events.append((round(t,5),ch,p,vel))
        events.append((round(t+d*beat,5),ch,p,0))
    for part,letter in enumerate(order):
        ix=ord(letter.lower())-97
        harmony,line=scores[key][ix]
        bars=line.split(); seq=harmony.split()
        assert len(bars)==len(seq)==8 and all(len(b)==8 for b in bars),(key,line)
        big=letter.isupper()
        first=not part
        last=part==len(order)-1
        rest=ix==2 and not big
        singer=ix if not big else (2 if ix==1 else 0 if ix==2 else 1)
        if key=='graduation' and last: singer=0
        if key=='story' and big: singer=1
        for j,(symbol,melody) in enumerate(zip(seq,bars)):
            root,tones,bass=chords[symbol]
            pos=32*part+4*j
            base=48+tr
            bass+=36+tr
            if bass<30:bass+=12
            chord=[base+x for x in tones]
            quiet=(rest and j<4) or (first and j<4 and (calm or key in ('title','victory','clutch')))
            stop=last and j==7
            build=1 if big else .86 if not quiet else .72
            # Breath, note length, phrase accents and a second voice on climaxes
            for k,c in enumerate(melody):
                if c in '.-':continue
                n=1
                while k+n<8 and melody[k+n]=='-':n+=1
                pitch=60+tr+scale[int(c,16)]
                if symbol=='E' and pitch%12==(7+tr)%12:pitch+=1
                t=pos+k*.5+(.052 if gentle and k%2 else 0)
                vel=(81 if calm else 94)+(7 if big else 0)+(4 if k%4==0 else -4)
                dur=n*.5*(.98 if calm or n>1 else .78 if stadium else .88)
                if k+n==8:dur-=.04
                note(singer,t,pitch,dur,vel)
                if big and n>=2 and (j>=4 or last):
                    note(8 if calm or gentle else 4,t+.018,pitch+(12 if calm or gentle else -12),dur*.92,62)
                if stadium and n>=2 and (j%2==0 or big):
                    third=max(x+z for x in chord[:3] for z in (-12,0,12) if x+z<=pitch-3)
                    note(7,t+.02,third,dur*.9,77)
            # acoustic guitar, piano, ostinato and wide string harmony
            if calm or quiet or pulse:
                pattern=([0,2,1,3,2,1,3,2] if j%2==0 else [0,1,2,3,1,2,3,1])
                for k,a in enumerate(pattern):
                    if stop and k>3 or quiet and k in (3,6) or calm and k==7 and j%2:continue
                    note(3,pos+.5*k,chord[a],.40 if pulse else 1.35 if a==0 else .89,(65 if k%4==0 else 52)+(9 if pulse else 0))
            elif rock or stadium or gentle:
                hits=[(0,.68),(1.5,.32),(2,.37),(2.5,.34),(3.5,.35)] if rock else [(0,.6),(1,.26),(2.5,.32),(3,.47)] if gentle else [(1,.32),(3,.36)]
                for k,(off,d) in enumerate(hits):
                    if stop and off>1 or j%2==0 and k==3 and not big:continue
                    for h,p in enumerate(chord[:3]):
                        note(3,pos+off+h*.017,p,d,(69 if k==0 else 57)+5*big)
                if rock and (big or key=='rival'):
                    for off in ([0,1.5,2.5] if j%2==0 else [0,1,2,3.5]):
                        if stop and off:continue
                        for p in (bass+12,bass+19):note(7,pos+off,p,.72 if not off else .35,72)
            if not pulse and (not quiet or calm):
                for k in ([0,2.5] if not calm else [0]):
                    for i,p in enumerate(chord[:3]):
                        note(4,pos+k+i*.021,p+(12 if k and j%2 else 0),1.35 if k else 2.25,54 if calm else 63)
            if big or (j>=4 and not gentle) or key in ('graduation','story','victory'):
                for h,p in enumerate(chord[:3]):
                    note(5,pos+.024*h,p+(12 if h==0 and big else 0),3.93,(43 if quiet else 68 if big else 56))
                if j%2==1 and big: note(11,pos,chord[1]+12,3.6,52)
            if (calm or gentle) and j%2==1 and not stop:
                for k in range(3): note(8,pos+2.5+k*.5,chord[[2,1,0][k]]+12,.81,51+k*3)
            if pulse:
                for k in range(16 if big else 8):
                    note(7,pos+k*(.25 if big else .5),chord[0 if k%4!=3 else 1]-(12 if k%2 else 0),.19,77 if k%4==0 else 56)
            # bass guitar walks into the next downbeat
            nxt=chords[seq[(j+1)%8]][2]+36+tr
            if nxt<30:nxt+=12
            bp=[(0,3.72,0)] if quiet or stop else [(0,1.8,0),(2,1.4,7)] if calm else [(0,1.24,0),(1.5,.44,12),(2,.83,7),(3,.66,0)] if gentle else [(0,.88,0),(1,.44,0),(1.5,.42,7),(2,.87,0),(3,.41,12),(3.5,.43,7)]
            for off,d,a in bp:
                pitch=bass+a
                if off>=3 and j%2 and not calm:pitch=nxt+(1 if nxt<bass else -1)
                note(6,pos+off,pitch,d,round((69 if calm else 88)*build)+5)
            if stop:continue
            if (big or stadium or rock) and j==0 and not quiet:note(9,pos,49,1.9,77)
            if (j in (3,7) or j==0) and (pulse or key=='victory'):
                note(10,pos,bass+12,1.2,82)
            if quiet or calm and not big and not gentle:continue
            if calm and key!='date':
                if j%2==0:note(9,pos,36,.4,49)
                if j%2:note(9,pos+2,37,.15,47)
                continue
            for k in range(8):
                if j==7 and k>=5:continue
                t=pos+k*.5+(.05 if gentle and k%2 else 0)
                if k in ([0,3,5] if gentle else [0,3,4,6] if rock and j%2 else [0,4,5] if not stadium else [0,4]):
                    note(9,t,36,.26,round(103*build),.003)
                if k in (2,6):
                    note(9,t+.012,37 if gentle else 38,.24,round((76 if gentle else 104)*build))
                if stadium and k in (1,5):note(9,t+.25,38,.14,43)
                if not gentle or k%2 or big:
                    note(9,t,51 if big and j>3 else 46 if k==7 and j%2 else 42,.23,round((64 if k%2==0 else 45)*build))
            if j==7:
                for k,p in enumerate([38,38,47,45,43,41] if not gentle else [37,42,37]):
                    note(9,pos+2.5+k*(.5 if gentle else .25),p,.22,(64 if not gentle else 45)+k*5)
    return dict(name=name,voices=voices,duration=length*beat,events=sorted(events),bpm=bpm)

if __name__=='__main__':
    target=Path(sys.argv[1])
    for key in tracks:
        song=compose(key)
        (target/(key+'.json')).write_text(json.dumps(song,ensure_ascii=False),encoding='utf8')
        print(key,round(song['duration'],2),len(song['events'])//2)

