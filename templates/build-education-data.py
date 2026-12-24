"""Build immutable public aggregate/directory snapshots. Run with Python, openpyxl and lxml."""
import argparse,csv,gzip,hashlib,io,json,re,zipfile,urllib.request,collections
from pathlib import Path
from openpyxl import load_workbook
from lxml import html
p=argparse.ArgumentParser();p.add_argument('--cache',type=Path,required=True);p.add_argument('--output',type=Path,default=Path('education/data'));a=p.parse_args();a.cache.mkdir(parents=True,exist_ok=True);a.output.mkdir(parents=True,exist_ok=True)
base='https://nces.ed.gov/ipeds/datacenter/data/'
urls={'HD2024.zip':base+'HD2024.zip','C2024_A.zip':base+'C2024_A.zip','GR2023.zip':base+'GR2023.zip','cdict.zip':base+'C2024_A_Dict.zip','grdict.zip':base+'GR2023_Dict.zip','crosswalk.xlsx':'https://nces.ed.gov/ipeds/cipcode/Files/CIP2020_SOC2018_Crosswalk.xlsx','sch.zip':'https://nces.ed.gov/ccd/Data/zip/ccd_sch_029_2425_w_0a_051425.zip','lea.zip':'https://nces.ed.gov/ccd/Data/zip/ccd_lea_029_2425_w_0a_051425.zip','pss.zip':'https://nces.ed.gov/surveys/pss/zip/pss2324_pu_csv.zip','finance.txt':'https://www2.census.gov/programs-surveys/school-finances/tables/2023/secondary-education-finance/elsec23t.txt','acgr.html':'https://nces.ed.gov/programs/digest/d23/tables/dt23_219.46.asp','pss-layout.pdf':'https://nces.ed.gov/surveys/pss/pdf/layout2023_24.pdf','schdoc.zip':'https://nces.ed.gov/ccd/Data/zip/2024-25_Sch_Documentation_prelim.zip','finance-doc.docx':'https://www2.census.gov/programs-surveys/school-finances/tables/2023/secondary-education-finance/school23doc.docx'}
for name,url in urls.items():
 if not (a.cache/name).exists(): urllib.request.urlretrieve(url,a.cache/name)
def rows(name):
 with zipfile.ZipFile(a.cache/name) as z:
  with z.open(next(n for n in z.namelist() if n.lower().endswith('.csv'))) as f:
   yield from csv.DictReader(io.TextIOWrapper(f,encoding='utf-8-sig',errors='strict'))
def n(x):
 try:
  v=int(x);return v if v>=0 else None
 except (ValueError,TypeError):return None
def write(name,obj):
 data=json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode();(a.output/name).write_bytes(gzip.compress(data,mtime=0))
catalog=json.load(gzip.open('economic/data/manifest.json.gz'))['catalog']
states={r['id'][:2]:r['name'] for r in catalog if r['id']!='00000' and r['id'].endswith('000')}
county={r['id'] for r in catalog if not r['id'].endswith('000')}
data={s:dict(schools=[],districts=[],private=[],colleges=[],finance=[],programs={},acgr=[]) for s in states}
def append(s,k,v):
 if s in data:data[s][k].append(v)
for r in rows('sch.zip'):
 if r['UPDATED_STATUS'] in {'1','3','4','5','8'}:
  append(r['FIPST'],'schools',[r['NCESSCH'],r['SCH_NAME'],r['LCITY'],r['LEAID'],r['LEVEL'],r['CHARTER_TEXT']])
for r in rows('lea.zip'):
 if r['UPDATED_STATUS'] in {'1','3','4','5','8'}:
  append(r['FIPST'],'districts',[r['LEAID'],r['LEA_NAME'],r['LCITY'],r['LEA_TYPE_TEXT'],n(r['OPERATIONAL_SCHOOLS'])])
for r in rows('pss.zip'):
 s=r['PSTANSI'].zfill(2);f=s+r['PCNTY'].zfill(3) if r['PCNTY24']==r['PCNTY'].zfill(3)+s else ''
 append(s,'private',[r['PPIN'],r['PINST'],r['PL_CIT'] or r['PCITY']+' (mailing)',f if f in county and f.startswith(s) else None,n(r['NUMSTUDS'])])
with open(a.cache/'finance.txt',encoding='utf-8-sig') as f:
 for r in csv.DictReader(f):
  if re.fullmatch(r'\d{7}',r['NCESID']) and r['NCESID'].startswith(r['FIPST']):
   append(r['FIPST'],'finance',[r['NCESID'],r['NAME'],n(r['ENROLL']),n(r['PPCSTOT']),n(r['PPITOTAL']),n(r['TOTALREV']),n(r['TCURSPND']),n(r['TFEDREV']),n(r['TSTREV']),n(r['TLOCREV'])])
grad=collections.defaultdict(dict)
for r in rows('GR2023.zip'):
 if r['SECTION'] in ('1','4') and r['CHRTSTAT'] in ('12','13'):
  grad[r['UNITID']][r['CHRTSTAT']]=n(r['GRTOTLT'])
institutions={}
for r in rows('HD2024.zip'):
 s=r['FIPS'].zfill(2)
 if s not in states or r['CYACTIVE']!='1':continue
 uid=r['UNITID'];f=r['COUNTYCD'].zfill(5);f=f if f in county and f.startswith(s) else None
 g=grad[uid];den=g.get('12');num=g.get('13')
 if not den or num is None or num>den:den=num=None
 row=[uid,r['INSTNM'],r['CITY'],f,n(r['CONTROL']),n(r['ICLEVEL']),den,num]
 institutions[uid]=s;append(s,'colleges',row)
cw={};soc={}
w=load_workbook(a.cache/'crosswalk.xlsx',read_only=True)
for cip,title,code,label in list(w['CIP-SOC'].values)[1:]:
 if not cip or not code or code=='99-9999':continue
 cw.setdefault(cip,[title,[]])[1].append(code);soc[code]=label
for v in cw.values():v[1]=sorted(set(v[1]))
# First majors only. Exclude all-program total and zero/non-numeric counts; award totals are not unique people.
awards=collections.Counter(); unmatched=collections.Counter()
for r in rows('C2024_A.zip'):
 s=institutions.get(r['UNITID']);cip=r['CIPCODE'];v=n(r['CTOTALT']);aw=n(r['AWLEVEL'])
 if not s or r['MAJORNUM']!='1' or cip=='99.0000' or not v or aw not in {2,3,4,5,6,7,8,17,18,19,20,21}:continue
 if not re.fullmatch(r'\d\d\.\d{4}',cip):continue
 awards[s]+=v
 if cip not in cw:unmatched[s]+=v
 d=data[s]['programs'].setdefault(cip,{});d[str(aw)]=d.get(str(aw),0)+v
# ACGR national and state rows: first 15 cells contain 11 annual all-student rates and four footnote cells.
t=html.parse(str(a.cache/'acgr.html')).xpath('//table[caption]')[0]
names={v.lower():k for k,v in states.items()};names['united states']='US';us=[]
for row in t.xpath('.//tr'):
 hs=row.xpath('./th');cells=row.xpath('./td')
 if not hs or len(cells)<15:continue
 label=' '.join(''.join(hs[0].xpath('./text()')).split()).lower();s=names.get(label)
 if not s:continue
 vals=[cells[i].text_content().strip() for i in [0,2,4,5,6,7,8,9,10,12,14]]
 vals=[int(v) if v.isdigit() and int(v)<=100 else None for v in vals]
 if s=='US':us=vals
 else:data[s]['acgr']=vals
assert len(us)==11 and sum(bool(x['acgr']) for x in data.values())==51
assert len(cw)>1000 and len(institutions)>5000
counts={};keys=['schools','districts','private','colleges','finance','programs']
for s,d in data.items():
 for k in keys[:-1]:
  ids=[r[0] for r in d[k]]
  assert len(ids)==len(set(ids)),(s,k)
 d['awards']=awards[s];d['unmatchedAwards']=unmatched[s]
 counts[s]={k:len(d[k]) for k in keys};counts[s]['collegeCountyUnmatched']=sum(r[3] is None for r in d['colleges']);counts[s]['privateCountyUnmatched']=sum(r[3] is None for r in d['private'])
 write('state-'+s+'.json.gz',d)
write('crosswalk.json.gz',{'cip':cw,'soc':soc})
manifest={'version':'1.0','snapshot':'2026-12-24','states':states,'counts':counts,'usAcgr':us,'sources':{name:{'url':url,'sha256':hashlib.sha256((a.cache/name).read_bytes()).hexdigest()} for name,url in urls.items()}}
(a.output/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print({k:sum(c[k] for c in counts.values()) for k in [*keys,'collegeCountyUnmatched','privateCountyUnmatched']});print('CIP codes',len(cw),'SOC',len(soc),'awards',sum(awards.values()),'unmapped',sum(unmatched.values()))
