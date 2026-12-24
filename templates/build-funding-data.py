#!/usr/bin/env python3
"""Build Funding Intelligence snapshots; only replace successful, validated datasets."""
import argparse, concurrent.futures as futures, datetime as dt, gzip, hashlib, html, json, os, pathlib, re, ssl, tempfile, time, urllib.request, zipfile, xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'funding/data'
GRANTS='https://api.grants.gov/v1/api/search2'
EXTRACT='https://www.grants.gov/xml-extract'
USA='https://api.usaspending.gov/api/v2/search/'
CTX=ssl.create_default_context(cafile=os.environ.get('CODEX_PROXY_CERT'))
SCOPES=('place_of_performance','recipient_location')
STATES=dict(zip('01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split(),'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()))
def request(url,body=None):
    for i in range(3):
        try:
            req=urllib.request.Request(url,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json','User-Agent':'AdvancedBytes-FundingIntelligence/1.0','Accept':'application/json, */*'})
            with urllib.request.urlopen(req,context=CTX,timeout=150) as r: return r.read()
        except Exception:
            if i==2: raise
            time.sleep(2**i)
def post(url,body): return json.loads(request(url,body))
def digest(data): return hashlib.sha256(data).hexdigest()
def write(name,value,compressed=True):
    raw=json.dumps(value,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    if compressed: raw=gzip.compress(raw,mtime=0)
    path=OUT/name; tmp=path.with_suffix(path.suffix+'.tmp'); tmp.write_bytes(raw); tmp.replace(path)
    return {'file':name,'sha256':digest(raw),'bytes':len(raw)}
def date(s):
    if not s: return None
    for fmt in ('%m%d%Y','%m/%d/%Y','%Y-%m-%d'):
        try: return dt.datetime.strptime(s,fmt).date().isoformat()
        except ValueError: pass
    return None
def clean(s): return re.sub(r'\s+',' ',re.sub(r'<[^>]*>',' ',html.unescape(s or ''))).strip()
def number(s):
    if not s: return None
    try:
        n=int(s.replace(',',''))
        return n if n>=0 else None
    except ValueError: return None
def extract_records(path,ids):
    rows={}
    with zipfile.ZipFile(path) as z:
        names=[n for n in z.namelist() if n.lower().endswith('.xml')]
        assert len(names)==1, names
        with z.open(names[0]) as f:
            iterator=ET.iterparse(f,events=('start','end')); _,root=next(iterator)
            for event,e in iterator:
                tag=e.tag.split('}')[-1]
                if event!='end' or not tag.startswith(('OpportunitySynopsisDetail','OpportunityForecastDetail')): continue
                fields={}
                for child in e:
                    fields.setdefault(child.tag.split('}')[-1],[]).append(child.text or '')
                get=lambda k:fields.get(k,[''])[0]
                oid=get('OpportunityID')
                if oid in ids:
                    kind='forecasted' if 'Forecast' in tag else 'posted'
                    if kind==ids[oid].get('oppStatus'):
                        rows[oid]={
                            'categories':fields.get('CategoryOfFundingActivity',[]),'applicants':fields.get('EligibleApplicants',[]),
                            'instruments':fields.get('FundingInstrumentType',[]),'alns':fields.get('CFDANumbers',[]),
                            'eligibility':clean(get('AdditionalInformationOnEligibility')),'description':clean(get('Description')),
                            'categoryExplanation':clean(get('CategoryExplanation')),'opportunityCategory':get('OpportunityCategory'),
                            'floor':number(get('AwardFloor')),'ceiling':number(get('AwardCeiling')),
                            'total':number(get('EstimatedTotalProgramFunding')),'expectedAwards':number(get('ExpectedNumberOfAwards')),
                            'match':get('CostSharingOrMatchingRequirement') or None,'updated':date(get('LastUpdatedDate') or get('CreatedDate')),
                            'estimatedPost':date(get('EstimatedSynopsisPostDate')),'estimatedClose':date(get('EstimatedSynopsisCloseDate')),
                            'closeExplanation':clean(get('EstimatedSynopsisCloseDateExplanation') or get('CloseDateExplanation')),
                            'estimatedAward':date(get('EstimatedAwardDate')),'archive':date(get('ArchiveDate'))
                        }
                root.clear()
    return rows
def grant_page(offset):
    obj=post(GRANTS,{'rows':250,'oppStatuses':'posted|forecasted','startRecordNum':offset})
    assert obj.get('errorcode')==0,obj.get('msg')
    result=obj['data']; assert result.get('startRecord')==offset
    return result
def grants(zip_path=None):
    first=grant_page(0); count=first['hitCount']; assert count>100
    with futures.ThreadPoolExecutor(max_workers=4) as pool:
        pages=[first]+list(pool.map(grant_page,range(250,count,250)))
    assert all(p['hitCount']==count for p in pages),'Search count changed during pagination; retry'
    hits={str(h['id']):h for p in pages for h in p['oppHits']}
    assert len(hits)==count,(len(hits),count)
    page=request(EXTRACT).decode(errors='replace')
    urls=sorted(set(re.findall(r'https://[^"\s<>]+/GrantsDBExtract\d{8}v2\.zip',page)))
    assert urls,'No published v2 extract URL'
    url=urls[-1]; release=re.search(r'Extract(\d{8})v2',url)[1]
    release=dt.datetime.strptime(release,'%Y%m%d').date().isoformat()
    with tempfile.TemporaryDirectory() as temp:
        path=pathlib.Path(zip_path) if zip_path else pathlib.Path(temp)/'extract.zip'
        if not zip_path: path.write_bytes(request(url))
        sha=digest(path.read_bytes()); details=extract_records(path,hits)
    assert len(details)/count>.90,(len(details),count)
    records=[]
    for oid,h in hits.items():
        d=details.get(oid,{})
        records.append(dict(d,id=oid,number=clean(h.get('number')),title=clean(h.get('title')),agencyCode=h.get('agencyCode'),agency=clean(h.get('agencyName') or h.get('agency')),status=h['oppStatus'],posted=date(h.get('openDate')),close=date(h.get('closeDate')),alns=d.get('alns') or h.get('alnist') or h.get('cfdaList') or [],detail=oid in details))
    assert all(r['status'] in ('posted','forecasted') and r['title'] for r in records)
    result={'retrieved':dt.datetime.now(dt.timezone.utc).isoformat(),'extractDate':release,'extractUrl':url,'extractSha256':sha,'searchUrl':GRANTS,'count':count,'detailCount':len(details),'records':sorted(records,key=lambda r:r['id'])}
    print('Grants',count,'matched detail',len(details),'release',release,flush=True)
    write('opportunities.json.gz',result)
def filters(year,scope):
    return {'time_period':[{'start_date':f'{year-1}-10-01','end_date':f'{year}-09-30'}],'award_type_codes':['02','03','04','05','F001','F002']}
def historical_job(job):
    year,scope,layer=job; flt=filters(year,scope)
    if layer=='national':
        # Use same domestic scope for national history, not sum of county geography.
        flt['place_of_performance_locations' if scope=='place_of_performance' else 'recipient_locations']=[{'country':'USA'}]
        result=post(USA+'spending_over_time/',{'group':'fiscal_year','spending_level':'transactions','filters':flt})
        rows=result['results']; assert len(rows)==1,(job,rows)
        data={'00000':rows[0]['aggregated_amount']}
    else:
        result=post(USA+'spending_by_geography/',{'scope':scope,'geo_layer':layer,'spending_level':'transactions','filters':flt})
        assert result['scope']==scope and result['geo_layer']==layer
        data={}
        for row in result['results']:
            code=str(row['shape_code'])
            if layer=='state':
                if code in STATES: code=code+'000'
                elif code in STATES.values(): code=next(k for k,v in STATES.items() if v==code)+'000'
                else: continue
            if re.fullmatch(r'\d{5}',code):
                assert code not in data,code
                data[code]=row['aggregated_amount']
        assert len(data)> (40 if layer=='state' else 2500),(job,len(data))
    assert all(isinstance(v,(int,float)) for v in data.values())
    print(job,len(data),flush=True)
    return year,scope,layer,data
def history():
    today=dt.datetime.now(dt.timezone.utc).date()
    last=today.year if today.month>=10 else today.year-1
    years=list(range(last-4,last+1))
    jobs=[(y,s,l) for y in years for s in SCOPES for l in ('state','county','national')]
    with futures.ThreadPoolExecutor(max_workers=4) as pool: results=list(pool.map(historical_job,jobs))
    catalog={r['id'] for r in json.load(gzip.open(ROOT/'economic/data/manifest.json.gz'))['catalog']}
    records={s:{} for s in SCOPES}; unmatched={}
    for y,s,l,data in results:
        unmatched[f'{y}/{s}/{l}']=len(set(data)-catalog)
        for code,amount in data.items():
            if code in catalog: records[s].setdefault(code,{})[str(y)]=amount
    print('Coverage', {s:len(v) for s,v in records.items()},flush=True)
    write('history.json.gz',{'retrieved':dt.datetime.now(dt.timezone.utc).isoformat(),'years':years,'awardTypeCodes':['02','03','04','05','F001','F002'],'metric':'net prime grant and cooperative agreement transaction obligations (nominal USD)','source':USA,'unmatched':unmatched,'records':records})
def programs():
    base='https://api.usaspending.gov/api/v2/references/assistance_listing/'
    groups=[r for r in json.loads(request(base)) if re.fullmatch(r'\d{2}',r['code'])]
    def group(g):
        code=g['code']; page=1; rows=[]
        while True:
            d=json.loads(request(f'{base}{code}/?limit=100&page={page}'))
            rows.extend(d['results'])
            if not d['page_metadata']['hasNext']: break
            page+=1
        assert len(rows)==g['count'],(code,len(rows),g['count'])
        return rows
    with futures.ThreadPoolExecutor(max_workers=5) as pool: result=list(pool.map(group,groups))
    rows={r['code']:r['description'] for group_rows in result for r in group_rows if re.fullmatch(r'\d{2}\.[A-Z0-9]{3}',r['code'])}
    assert len(rows)>2000,len(rows)
    write('programs.json.gz',{'retrieved':dt.datetime.now(dt.timezone.utc).isoformat(),'source':base,'count':len(rows),'programs':rows})
    print('USAspending ALN reference',len(rows),flush=True)
def main():
    parser=argparse.ArgumentParser(); parser.add_argument('mode',choices=['grants','history','programs','all']); parser.add_argument('--zip'); args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    if args.mode in ('grants','all'): grants(args.zip)
    if args.mode in ('history','all'): history()
    if args.mode in ('programs','all'): programs()
if __name__=='__main__': main()
