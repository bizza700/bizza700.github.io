#!/usr/bin/env python3
"""Fetch official public assistance listings in CI. Never print the request URL/key."""
import argparse
import datetime as dt
import gzip
import json
import os
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
ENDPOINT = 'https://api.sam.gov/assistance-listings/v1/search'
SNAPSHOT = ROOT / 'funding/data/sam-listings.json.gz'
PROGRESS = ROOT / '.github/funding-sam-progress.json.gz'
ALN = re.compile(r'^\d{2}\.[A-Z0-9]{3}$')

class SamError(Exception):
    """Only safe, predefined messages are returned to logs."""
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def timestamp():
    return dt.datetime.now(dt.timezone.utc).isoformat()

def obj(v):
    return v if isinstance(v, dict) else {}

def text(v):
    return v.strip() if isinstance(v, str) else ''

def labels(v):
    return [{'code': text(x.get('code')), 'name': text(x.get('name'))}
            for x in v if isinstance(x, dict)] if isinstance(v, list) else []

def normalize(row):
    row = obj(row)
    aln = text(row.get('assistanceListingId')).upper()
    status = text(row.get('status')).capitalize()
    title = text(row.get('title'))
    if not ALN.fullmatch(aln) or status not in ('Active', 'Inactive') or not title:
        raise SamError('Unexpected SAM.gov listing identifier, title or status; snapshot not replaced.')
    org = obj(row.get('federalOrganization'))
    overview = obj(row.get('overview'))
    criteria = obj(row.get('criteriaForApplying'))
    applicant = obj(criteria.get('applicant'))
    beneficiary = obj(criteria.get('beneficiary'))
    application = obj(row.get('assistanceApplication'))
    financial = obj(row.get('financialInformation'))
    match = obj(obj(row.get('compliance')).get('formulaAndMatching'))
    matching = obj(match.get('matching'))
    types = {x['code']: x for r in financial.get('obligations') or []
             for x in labels([obj(r).get('assistanceType')]) if x['code']}
    documentation = obj(criteria.get('documentation')).get('description')
    return {'aln': aln, 'title': title, 'status': status,
            'version': text(row.get('version')), 'published': text(row.get('publishedDate')),
            'department': text(org.get('department')), 'agency': text(org.get('agency')),
            'objective': text(overview.get('objective')), 'description': text(overview.get('assistanceListingDescription')),
            'applicantTypes': labels(applicant.get('types')), 'applicantDescription': text(applicant.get('description')),
            'beneficiaryTypes': labels(beneficiary.get('types')), 'beneficiaryDescription': text(beneficiary.get('description')),
            'usage': text(obj(criteria.get('assistanceUsage')).get('description')),
            'restrictions': text(obj(criteria.get('assistanceRestriction')).get('description')),
            'documentation': [text(x) for x in documentation if text(x)] if isinstance(documentation, list) else [text(documentation)] if text(documentation) else [],
            'assistanceTypes': list(types.values()),
            'matching': text(matching.get('description')), 'matchingPercent': text(matching.get('percent')),
            'matchingFlag': obj(match.get('types')).get('matching') if isinstance(obj(match.get('types')).get('matching'), bool) else None,
            'deadlines': text(obj(application.get('deadlines')).get('description')),
            'application': text(obj(application.get('applicationProcedure')).get('description')),
            'publishedFiscalYear': row.get('fiscalYear') if isinstance(row.get('fiscalYear'), int) else None}

ACCEPT_MODES = ('application/json, */*', '*/*', 'application/json;charset=UTF-8', None)

def fetch_page(key, size, page, accept_mode=0):
    params = {'api_key': key, 'status': 'ALL', 'pageSize': size}
    if page is not None:
        params['pageNumber'] = page
    try:
        headers = {'Content-Type': 'application/json', 'User-Agent': 'AdvancedBytes-FundingIntelligence/1.1'}
        if ACCEPT_MODES[accept_mode] is not None:
            headers['Accept'] = ACCEPT_MODES[accept_mode]
        req = urllib.request.Request(ENDPOINT + '?' + urllib.parse.urlencode(params), headers=headers)
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=120) as response:
            data = json.load(response)
    except urllib.error.HTTPError as exc:
        # Classify an error without emitting any raw response, headers, URL or credentials.
        media = (exc.headers.get('Content-Type') or '').lower()
        try:
            body = exc.read(8192).decode('utf-8', errors='replace').lower()
        except Exception:
            body = ''
        kind = ('JSON error' if 'json' in media else 'HTML error' if 'html' in media else 'other error response')
        if 'accept header' in body or 'acceptable representation' in body:
            kind += '; media-type negotiation'
            hints = [m for m in ('application/json', 'application/zip', 'application/problem+json', 'text/html', 'text/plain', 'application/xml', '*/*') if m in body]
            if hints:
                kind += '; media types named: ' + ', '.join(hints)
        elif 'api key' in body or 'api_key' in body:
            kind += '; API key-related response'
        elif 'pagesize' in body or 'page size' in body:
            kind += '; page-size-related response'
        elif 'rate limit' in body or 'quota' in body:
            kind += '; quota-related response'
        elif 'access denied' in body or 'request rejected' in body or 'forbidden' in body:
            kind += '; access restriction'
        raise SamError(f'SAM.gov HTTP {exc.code} ({kind}); check API access or quota.', exc.code) from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        raise SamError('SAM.gov response unavailable or invalid; retry in a later run.') from None
    if not isinstance(data, dict):
        raise SamError('Unexpected SAM.gov response object.')
    return data

def read(path, default=None):
    if not path.exists():
        return default
    with gzip.open(path, 'rt', encoding='utf-8') as file:
        return json.load(file)

def write(path, value, key):
    raw = json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    if key and (key in raw or urllib.parse.quote(key, safe='') in raw):
        raise SamError('Credential safety check failed; refusing to write snapshot.')
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(gzip.compress(raw.encode(), mtime=0))
    tmp.replace(path)

def page_data(data, expected=None):
    vals = [data.get(k) for k in ('totalRecords', 'totalPages', 'pageNumber', 'pageSize')]
    if any(type(v) is not int for v in vals):
        raise SamError('Unexpected SAM.gov pagination metadata.')
    count, pages, number, size = vals
    rows = data.get('assistanceListingsData')
    if count <= 0 or pages <= 0 or size <= 0 or not isinstance(rows, list) or not rows or len(rows) > size:
        raise SamError('SAM.gov page is empty or inconsistent.')
    if expected is not None and number != expected:
        raise SamError('SAM.gov returned an unexpected page number.')
    if expected is None and number not in (0, 1):
        raise SamError('SAM.gov returned an unsupported first-page index.')
    if pages != (count + size - 1) // size:
        raise SamError('SAM.gov page count does not reconcile with total records.')
    return count, pages, number, size, [normalize(r) for r in rows]

def refresh(key, snapshot=SNAPSHOT, progress=PROGRESS, budget=8, fetch=fetch_page, now=timestamp):
    day = now()[:10]
    state = read(progress, {}) or {}
    if state.get('day') != day:
        state['day'], state['requests'] = day, 0
    batch = state.get('batch')
    # A newly configured client negotiation strategy can retry the preferred size
    # but must retain the current day's request count.
    if not batch and state.get('clientVersion') != 2:
        state.update(clientVersion=2, size=1000, acceptMode=0)
    if state.get('completeDay') == day and not batch:
        print('SAM.gov complete snapshot already refreshed today.')
        return 'complete'
    if batch and (dt.date.fromisoformat(day) - dt.date.fromisoformat(batch['started'][:10])).days > 14:
        batch = None
    while state.get('requests', 0) < budget:
        size = batch['size'] if batch else state.get('size', 1000)
        page = batch['first'] + batch['done'] if batch else None
        state['requests'] = state.get('requests', 0) + 1
        state['batch'] = batch
        write(progress, state, key)
        try:
            data = fetch(key, size, page, state.get('acceptMode', 0)) if fetch is fetch_page else fetch(key, size, page)
        except SamError as exc:
            if exc.status == 406 and not batch and fetch is fetch_page and state.get('acceptMode', 0) + 1 < len(ACCEPT_MODES):
                print(str(exc) + ' Retrying with another standard Accept header.')
                state['acceptMode'] = state.get('acceptMode', 0) + 1
                write(progress, state, key)
                continue
            if exc.status == 400 and not batch and size > 100:
                state['size'] = 100
                write(progress, state, key)
                continue
            if exc.status == 429:
                print('SAM.gov quota reached; retained staged progress and last complete snapshot.')
                return 'quota'
            raise
        count, pages, number, size, rows = page_data(data, page)
        if batch:
            if (count, pages, size) != (batch['count'], batch['pages'], batch['size']):
                state['batch'] = None
                write(progress, state, key)
                print('SAM.gov catalog changed during pagination; will restart next run.')
                return 'restart'
        else:
            batch = {'started': now(), 'count': count, 'pages': pages, 'first': number,
                     'size': size, 'done': 0, 'rows': {}}
        for row in rows:
            if row['aln'] in batch['rows']:
                state['batch'] = None
                write(progress, state, key)
                print('Duplicate SAM.gov ALN across pages; will restart next run.')
                return 'restart'
            batch['rows'][row['aln']] = row
        batch['done'] += 1
        state['batch'], state['size'] = batch, size
        if batch['done'] == pages:
            if len(batch['rows']) != count:
                state['batch'] = None
                write(progress, state, key)
                raise SamError('SAM.gov listing count does not reconcile; snapshot not replaced.')
            records = batch['rows']
            previous = read(snapshot, {}) or {}
            # Refuse unexpectedly truncated national snapshots.
            if count < 1000 or (previous.get('count', 0) and count < previous['count'] * .8):
                state['batch'] = None
                write(progress, state, key)
                raise SamError('SAM.gov national coverage unexpectedly low; snapshot not replaced.')
            active = sum(r['status'] == 'Active' for r in records.values())
            write(snapshot, {'source': ENDPOINT, 'retrieved': now(), 'started': batch['started'],
                             'statusFilter': 'All', 'count': count, 'activeCount': active,
                             'inactiveCount': count-active, 'pages': pages, 'pageSize': size,
                             'listings': dict(sorted(records.items()))}, key)
            state['batch'] = None
            state['completeDay'] = day
            write(progress, state, key)
            print(f'SAM.gov authenticated; complete snapshot: {count} ALNs, {active} active, {count-active} inactive, {pages} pages.')
            return 'complete'
        write(progress, state, key)
        print(f'SAM.gov authenticated; staged {batch["done"]}/{pages} pages, {len(batch["rows"])}/{count} listings.')
    print('SAM.gov daily request budget reached; staged progress retained, last complete snapshot unchanged.')
    return 'pending'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--budget', type=int, default=8)
    args = parser.parse_args()
    key = os.environ.get('SAM_GOV_API_KEY', '').strip()
    if not key:
        print('SAM_GOV_API_KEY is not configured for this workflow.', file=sys.stderr)
        return 1
    if not 1 <= args.budget <= 100:
        print('Invalid SAM.gov request budget.', file=sys.stderr)
        return 1
    try:
        refresh(key, budget=args.budget)
        return 0
    except SamError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    except Exception:
        # Do not expose third-party request URLs, bodies, or exception details.
        print('SAM.gov refresh failed during validation or storage. Last complete snapshot retained.', file=sys.stderr)
        return 1

if __name__ == '__main__':
    sys.exit(main())
