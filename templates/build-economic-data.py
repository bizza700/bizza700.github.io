#!/usr/bin/env python3
"""Rebuild public economic snapshot from pinned bulk releases; no API credentials."""
import argparse,csv,gzip,hashlib,io,json,pathlib,re,urllib.request,zipfile
from collections import Counter
P=argparse.ArgumentParser()
P.add_argument('--cache',type=pathlib.Path,default=pathlib.Path('economic-source-cache'))
P.add_argument('--output',type=pathlib.Path,default=pathlib.Path('economic/data'))
A=P.parse_args(); A.cache.mkdir(parents=True,exist_ok=True); A.output.mkdir(parents=True,exist_ok=True)
ACS='https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/'
CBP='https://www2.census.gov/programs-surveys/cbp/datasets/2023/'
BEA='https://apps.bea.gov/regional/zip/'
tables={'b01003':[1],'b19013':[1],'b25064':[1],'b25077':[1],'b17001':[1,2],'b23025':[3,5],'b15003':[1,22,23,24,25]}
urls={'geos.txt':ACS+'documentation/Geos20245YR.txt',**{t+'.dat':ACS+'data/5YRData/acsdt5y2024-'+t+'.dat' for t in tables},**{f:CBP+f for f in ['cbp23co.zip','cbp23st.zip','cbp23us.zip']},**{f:BEA+f for f in ['CAGDP1.zip','CAINC1.zip']}}
for name,url in urls.items():
 p=A.cache/name
 if not p.exists():
  print('Download',name,flush=True)
  with urllib.request.urlopen(url,timeout=180) as src,p.with_suffix('.part').open('wb') as dst:
   while b:=src.read(1<<20): dst.write(b)
  p.with_suffix('.part').rename(p)
def val(x):
 try:
  n=int(x);return n if n>=0 else None
 except (ValueError,TypeError):return None
def fips(g):
 if g=='0100000US':return '00000'
 if re.fullmatch(r'0400000US\d{2}',g) and int(g[-2:])<57:return g[-2:]+'000'
 if re.fullmatch(r'0500000US\d{5}',g) and int(g[-5:-3])<57:return g[-5:]
 return None
rows={}
with (A.cache/'geos.txt').open(encoding='utf-8-sig',errors='replace') as f:
 for r in csv.DictReader(f,delimiter='|'):
  k=fips(r['GEO_ID'])
  if k:rows[k]={'n':r['NAME'],'a':{},'b':{},'i':{}}
for t,indices in tables.items():
 with (A.cache/(t+'.dat')).open(encoding='utf-8-sig') as f:
  reader=csv.DictReader(f,delimiter='|')
  for r in reader:
   k=fips(r['GEO_ID'])
   if k in rows:
    for i in indices:
     key=t.upper()+f'_{i:03}'
     rows[k]['a'][key]=[val(r[t.upper()+f'_E{i:03}']),val(r[t.upper()+f'_M{i:03}'])]
years=list(range(2020,2026))
for filename,lines in [('CAGDP1.zip',{'1':'real','3':'gdp'}),('CAINC1.zip',{'1':'income','2':'pop','3':'pcpi'})]:
 with zipfile.ZipFile(A.cache/filename) as z:
  name=next(n for n in z.namelist() if 'ALL_AREAS' in n and n.endswith('.csv'))
  assert name.endswith('_2025.csv'),name
  for r in csv.DictReader(io.TextIOWrapper(z.open(name),encoding='latin1')):
   k=r['GeoFIPS'].strip().strip('"'); line=lines.get(r['LineCode'])
   if k in rows and line:rows[k]['b'][line]=[val(r[str(y)]) for y in years]
sectors=['11','21','22','23','31','42','44','48','51','52','53','54','55','56','61','62','71','72','81','99']
for filename,kind in [('cbp23us.zip','us'),('cbp23st.zip','state'),('cbp23co.zip','county')]:
 with zipfile.ZipFile(A.cache/filename) as z:
  for r in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]),encoding='latin1')):
   code=r['naics']
   if code!='------' and code not in {s+'----' for s in sectors}:continue
   if r.get('lfo','-')!='-':continue
   k='00000' if kind=='us' else r['fipstate']+('000' if kind=='state' else r['fipscty'])
   if k not in rows:continue
   def flagged(field):
    return val(r[field]) if r[field+'_nf'] in ('G','H','J') else None
   rows[k]['i']['all' if code=='------' else code[:2]]=[val(r['est']),flagged('emp'),flagged('ap'),r['emp_nf'],r['ap_nf']]
assert len(rows)>3100 and '00000' in rows and '48061' in rows
assert all(rows[k]['a'].get('B01003_001',[None])[0] is not None for k in rows)
groups={}
for k,r in sorted(rows.items()):
 groups.setdefault(k[0],{})[k]=r
catalog=[{'id':k,'name':r['n'],'coverage':[bool(r['a']),bool(r['i'].get('all')),bool(r['b'].get('real') and r['b']['real'][-1]!=None)]} for k,r in sorted(rows.items())]
for state,g in groups.items():
 (A.output/('region-'+state+'.json.gz')).write_bytes(gzip.compress(json.dumps(g,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))
manifest={'years':years,'vintages':{'acs':'2020–2024','cbp':'2023','bea':'2025'},'catalog':catalog,'sources':{n:{'url':u,'sha256':hashlib.file_digest((A.cache/n).open('rb'),'sha256').hexdigest()} for n,u in urls.items()}}
(A.output/'manifest.json.gz').write_bytes(gzip.compress(json.dumps(manifest,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))
county=[r for k,r in rows.items() if k[-3:]!='000']
print('Counties',len(county),'ACS',sum(bool(r['a']) for r in county),'CBP',sum('all' in r['i'] for r in county),'BEA 2025 GDP',sum(bool(r['b'].get('real') and r['b']['real'][-1]!=None) for r in county))
print('Cameron',rows['48061'])
