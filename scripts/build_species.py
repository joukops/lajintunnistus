"""Rakentaa data/species.json lajilistasta (lajilista.csv) ja diasarjojen tuntomerkeistä (hints.py)."""
import csv, json, re, sys, os, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hints import HINTS
from features import FEATURES, SEX
GROUP = {"Linnut":"linnut","Nisäkkäät":"nisakkaat","Matelijat ja sammakkoeläimet":"matelijat",
 "Kalat ja ympyräsuiset":"kalat","Niveljalkaiset":"hyonteiset","Kasvit":"kasvit","Sammalet":"sammalet",
 "Sienet":"sienet","Jäkälät":"jakalat"}
def slug(s):
    s = unicodedata.normalize("NFKD", s.lower()).encode("ascii","ignore").decode()
    return re.sub(r"[^a-z0-9]+","-",s).strip("-")
def lookup(sci):
    s = sci.split("(")[0].split("/")[0]
    s = s.replace(" spp.","").replace(" s.l.","").strip()
    return s
def feats(name):
    h = HINTS.get(name,"")
    parts = [p.strip().rstrip(".") for p in re.split(r"(?<=[.!?])\s+|\s*;\s*", h) if p.strip()]
    for f in FEATURES.get(name, []):
        if f.rstrip(".") not in parts: parts.append(f.rstrip("."))
    return parts
here = os.path.dirname(os.path.abspath(__file__))
out, seen = [], set()
for r in csv.DictReader(open(os.path.join(here,"lajilista.csv"), encoding="utf-8")):
    t = r["tunnistus"]
    modes = ["kuva"] if t != "vain ääni" else []
    if "ääni" in t: modes.append("aani")
    if "jäljet" in t: modes.append("jalki")
    sid = slug(r["suomi"].split("(")[0])
    while sid in seen: sid += "-2"
    seen.add(sid)
    huom = r["huom"]
    tox = 3 if "tappavan" in huom else 2 if huom=="myrkyllinen" else 1 if "lievästi" in huom else 0
    out.append({"id":sid,"fi":r["suomi"],"sci":r["tieteellinen"],"q":lookup(r["tieteellinen"]),
      "g":GROUP[r["ryhma"]],"sub":r["alaryhma"],"rank":r["taso"],"modes":modes,"src":r["lahde"],
      "note":huom,"hint":HINTS.get(r["suomi"],""),"tox":tox,"course":True,
      "features":feats(r["suomi"])})
    if r["suomi"] in SEX: out[-1]["sex"] = SEX[r["suomi"]]
miss = [h for h in HINTS if h not in {o["fi"] for o in out}]
if miss: print("hint keys not matched:", miss)
names = {o["fi"] for o in out}
for d,n in ((FEATURES,"feature"),(SEX,"sex")):
    m = [k for k in d if k not in names]
    if m: print(n, "keys not matched:", m)
json.dump(out, open(os.path.join(here,"..","data","species.json"),"w",encoding="utf-8"), ensure_ascii=False, separators=(",",":"))
print(len(out), "species;", sum(1 for o in out if o["hint"]), "with hints;", sum(1 for o in out if o["features"]), "with features;", sum(1 for o in out if o.get("sex")), "with sex info")
