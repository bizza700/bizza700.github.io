"""Join 2024-25 NCES EDGE school/agency location county codes to the CCD snapshot.
Run from site root: python templates/build-education-geography.py --cache /path/to/raw
"""
import argparse, collections, csv, gzip, hashlib, io, json, pathlib, urllib.request, zipfile

p=argparse.ArgumentParser();p.add_argument('--cache',required=True,type=pathlib.Path);a=p.parse_args()
a.cache.mkdir(parents=True,exist_ok=True)
base='https://nces.ed.gov/programs/edge/data/'
out=pathlib.Path('education/data')
manifest=json.loads((out/'manifest.json').read_text())
with gzip.open('economic/data/manifest.json.gz','rt') as f:catalog={x['id'] for x in json.load(f)['catalog'] if not x['id'].endswith('000')}

def read(kind,filename,idx,length,idlength):
    target=a.cache/filename
    url=base+('EDGE_GEOCODE_PUBLICSCH_2425.zip' if kind=='schools' else 'EDGE_GEOCODE_PUBLICLEA_2425.zip')
    if not target.exists():urllib.request.urlretrieve(url,target)
    result={};seen={}
    with zipfile.ZipFile(target) as z:
        member=next(x for x in z.namelist() if x.lower().endswith('.txt'))
        with z.open(member) as raw:
            for row in csv.reader(io.TextIOWrapper(raw,encoding='utf-8-sig',errors='strict'),delimiter='|'):
                if len(row)!=length or len(row[0])!=idlength or not row[0].isdigit():raise ValueError(f'Unexpected {kind} row: {row[:4]}')
                id=row[0];county=row[idx]
                if id in seen and seen[id]!=county:raise ValueError(f'Conflicting {kind} county for {id}')
                seen[id]=county
                if county in catalog:result[id]=county
    return result,{'url':url,'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'member':member,'source_records':len(seen)}

sch,sm=read('schools','edge-sch.zip',9,23,12)
lea,lm=read('districts','edge-lea.zip',8,34,7)
# Compact nationwide county index; exact CCD IDs, valid catalog FIPS, state-compatible locations only.
counts={};schools={};districts={}
for state in manifest['states']:
    with gzip.open(out/f'state-{state}.json.gz','rt') as f:data=json.load(f)
    n={}
    for kind,source,dest in [('schools',sch,schools),('districts',lea,districts)]:
        for row in data[kind]:
            code=source.get(row[0])
            if code and code.startswith(state):dest[row[0]]=code
        n[kind]={'matched':sum(row[0] in dest for row in data[kind]),'total':len(data[kind])}
    counts[state]=n
payload={'version':'2024-25','schools':schools,'districts':districts,'counts':counts,'sources':{'schools':sm,'districts':lm}}
with open(out/'edge-counties-2425.json.gz','wb') as f:
    with gzip.GzipFile(fileobj=f,mode='wb',mtime=0,filename='') as g:g.write(json.dumps(payload,separators=(',',':'),sort_keys=True).encode())
print('Source records',sm['source_records'],lm['source_records'])
print('Matched records',len(schools),len(districts))
print('Texas',counts['48'],'Cameron County',sum(x=='48061' for x in schools.values()),sum(x=='48061' for x in districts.values()))
