#!/usr/bin/env python3
"""Build Community Intelligence v1 static supplement from official public releases.
Requires the pinned Economic Intelligence catalog (not a new geographic crosswalk).
Download cache is not committed. Uses only validated HTTPS, no API key.
"""
import argparse,csv,gzip,hashlib,json,math,pathlib,re,urllib.parse,urllib.request
from concurrent.futures import ThreadPoolExecutor
P=argparse.ArgumentParser()
P.add_argument('--cache',type=pathlib.Path,default=pathlib.Path('community-source-cache'))
P.add_argument('--economic',type=pathlib.Path,default=pathlib.Path('economic/data'))
P.add_argument('--output',type=pathlib.Path,default=pathlib.Path('community/data'))
A=P.parse_args();A.cache.mkdir(parents=True,exist_ok=True);A.output.mkdir(parents=True,exist_ok=True)
ACS='https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/'
tables={
 'B01001':[1,*range(3,26),*range(27,50)],
 'B01002':[1],'B03002':[1,3,4,5,6,7,8,9,12],'B07003':[1,4,7,10,13,16],
 'B11001':[1,2,8],'B25002':[1,2,3],'B25003':[1,2,3],
 'B25070':[1,7,8,9,10,11],'B25091':[1,8,9,10,11,12,19,20,21,22,23],
 'B25014':[1,5,6,7,11,12,13],'B14001':[1,2,3,4,5,6,7,8,9],
 'B15003':[1,*range(2,26)],'B08201':[1,2],'B28002':[1,4,13],
 'C18108':[1,3,4,7,8,11,12]
}
# Crude prevalence / 95% CI, all 2023 BRFSS input in 2025 release.
places=['access2','bphigh','diabetes','ghlth','mhlth','checkup','disability','foodinsecu','housinsecu','lacktrpt','shututility','loneliness','foodstamp']
columns=['countyfips']+[f'{m}_{s}' for m in places for s in ('crudeprev','crude95ci')]
cdc='https://data.cdc.gov/resource/i46a-9kgh.csv?'+urllib.parse.urlencode({'$limit':20000,'$select':','.join(columns),'$order':'countyfips'})
def read_gz(p):
 with gzip.open(p,'rt',encoding='utf-8') as f:return json.load(f)
catalog=read_gz(A.economic/'manifest.json.gz')['catalog']
rows={r['id']:{'a':{},'p':{}} for r in catalog}
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def download(name,url):
 p=A.cache/name
 if not p.exists():
  print('Downloading',name,flush=True)
  temp=p.with_suffix(p.suffix+'.part')
  with urllib.request.urlopen(url,timeout=180) as src,temp.open('wb') as dst:
   while b:=src.read(1<<20):dst.write(b)
  temp.replace(p)
 return p
def intvalue(v):
 try:
  n=int(v);return n if n>=0 else None
 except (ValueError,TypeError):return None
def number(v):
 try:
  n=float(v);return n if math.isfinite(n) and 0<=n<=100 else None
 except (ValueError,TypeError):return None
def fips(g):
 if g=='0100000US':return '00000'
 if re.fullmatch(r'0400000US\d{2}',g):return g[-2:]+'000'
 if re.fullmatch(r'0500000US\d{5}',g):return g[-5:]
 return None
def acs_table(item):
 t,inds=item;name=t.lower()+'.dat';url=ACS+'acsdt5y2024-'+t.lower()+'.dat';p=download(name,url)
 data={}
 with p.open(encoding='utf-8-sig') as f:
  rd=csv.DictReader(f,delimiter='|')
  required={'GEO_ID',*[f'{t}_{s}{i:03}' for i in inds for s in ('E','M')]}
  assert required<=set(rd.fieldnames or []),f'Missing columns {t}'
  for r in rd:
   k=fips(r['GEO_ID'])
   if k in rows:
    assert k not in data,(t,k)
    # Some numeric estimates (median age) are decimal values.
    d={}
    for i in inds:
     e,m=r[f'{t}_E{i:03}'],r[f'{t}_M{i:03}']
     def numeric(s):
      try:
       v=float(s)
       return (int(v) if v.is_integer() else v) if math.isfinite(v) and v>=0 else None
      except (ValueError,TypeError):return None
     d[f'{t}_{i:03}']=[numeric(e),numeric(m)]
    data[k]=d
 assert len(data)>3100,t
 print(t,len(data),p.stat().st_size,flush=True)
 return name,{'url':url,'sha256':digest(p),'matched_geographies':len(data),'fields':list(next(iter(data.values())))},data
sources={}
with ThreadPoolExecutor(max_workers=6) as pool:
 for name,meta,data in pool.map(acs_table,tables.items()):
  sources[name]=meta
  for k,d in data.items():rows[k]['a'].update(d)
p=download('places2025.csv',cdc);matched=set();unmatched=set()
with p.open(encoding='utf-8-sig',newline='') as f:
 reader=csv.DictReader(f)
 assert set(columns)<=set(reader.fieldnames or []),reader.fieldnames
 for r in reader:
  k=r['countyfips'].zfill(5)
  if k not in rows or k.endswith('000'):
   unmatched.add(k);continue
  for m in places:
   v=number(r[m+'_crudeprev'])
   if v is None:continue
   ci=re.findall(r'\d+(?:\.\d+)?',r[m+'_crude95ci'] or '')
   lo,hi=(map(number,ci) if len(ci)==2 else (None,None))
   if lo is not None and hi is not None:assert lo<=v<=hi,(k,m,v,lo,hi)
   value=[v,lo,hi]
   if m in rows[k]['p']:assert rows[k]['p'][m]==value,(k,m,'conflicting estimates')
   rows[k]['p'][m]=value;matched.add(k)
assert len(matched)>2900,len(matched)
sources['places2025.csv']={'url':cdc,'sha256':digest(p),'matched_counties':len(matched),'unmatched_fips':sorted(unmatched),'fields':columns,'release':'2025; 2023 BRFSS inputs for selected measures'}
county=[k for k in rows if not k.endswith('000')]
coverage={m:sum(m in rows[k]['p'] for k in county) for m in places}
print('PLACES',len(matched),'unmatched',len(unmatched),'coverage',coverage,flush=True)
assert all(n>2900 for m,n in coverage.items() if m in places[:7]),coverage
assert all(n>2200 for m,n in coverage.items() if m in places[7:]),coverage
for region in '012345':
 group={k:r for k,r in sorted(rows.items()) if k.startswith(region)}
 out=A.output/f'region-{region}.json.gz'
 out.write_bytes(gzip.compress(json.dumps(group,separators=(',',':'),allow_nan=False).encode(),mtime=0))
manifest={'version':'1.0','snapshot':'2026-12-24','vintages':{'acs':'2020–2024','places':'2025 release; 2023 BRFSS model-based estimates'},'geographies':len(rows),'counties':len(county),'economic_catalog_sha256':digest(A.economic/'manifest.json.gz'),'sources':sources,'places_coverage':coverage,'limitations':['Exact FIPS match only; no replacement for absent data.','ACS negative sentinels are null; no derived margins of error.','CDC PLACES crude adult estimates and 95% confidence intervals; not direct local survey observations.','No state or US PLACES estimates are created.']}
(A.output/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
print('Snapshot:',len(rows),'geographies;',len(county),'counties. Cameron:',rows['48061'],flush=True)
