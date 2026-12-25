"""Offline contract tests, synthetic records only. Never publish test fixtures."""
import importlib.util
import contextlib
import io
import pathlib
import tempfile
import unittest

root = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('sam', root/'templates/refresh-sam-listings.py')
sam = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sam)
KEY = 'test-credential-do-not-persist'
NOW = '2026-12-25T00:00:00+00:00'
NEXT = '2026-12-26T00:00:00+00:00'

def row(i):
    return {'assistanceListingId': f'{i//1000:02d}.{i%1000:03d}', 'title': f'Synthetic {i}',
            'status': 'Active' if i%2 else 'Inactive', 'version': '3.0',
            'overview': {'objective': 'Synthetic objective'},
            'criteriaForApplying': {'applicant': {'types': [{'code':'ET24030','name':'School District Government'}], 'description':'Synthetic requirement'}},
            'compliance': {'formulaAndMatching': {'types': {'matching': True}, 'matching': {'description':'Synthetic match'}}}}

def response(size, page, start=1, count=1100):
    n = start if page is None else page
    return {'totalRecords':count,'totalPages':(count+size-1)//size,'pageNumber':n,'pageSize':size,
            'assistanceListingsData':[row(i) for i in range((n-start)*size,min((n-start+1)*size,count))]}

class RefreshTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.snap=pathlib.Path(self.temp.name)/'snapshot.gz'
        self.progress=pathlib.Path(self.temp.name)/'progress.gz'
    def tearDown(self): self.temp.cleanup()
    def call(self, fetch, budget=8, date=NOW):
        with contextlib.redirect_stdout(io.StringIO()):
            return sam.refresh(KEY,self.snap,self.progress,budget,fetch,lambda:date)
    def test_complete_and_daily_cap(self):
        requests=[]
        def fetch(key,size,page):
            self.assertEqual(key,KEY);requests.append((size,page))
            return response(size,page,0)
        self.assertEqual(self.call(fetch),'complete')
        self.assertEqual(requests,[(1000,None),(1000,1)])
        data=sam.read(self.snap)
        self.assertEqual(data['count'],1100);self.assertEqual(data['activeCount'],550)
        self.assertEqual(data['listings']['00.001']['applicantDescription'],'Synthetic requirement')
        self.assertNotIn(KEY, str(data));self.assertNotIn(KEY,str(sam.read(self.progress)))
        self.assertEqual(self.call(fetch),'complete');self.assertEqual(len(requests),2)
    def test_fallback_and_resume(self):
        def fetch(key,size,page):
            if size>100:raise sam.SamError('bad size',400)
            return response(size,page)
        self.assertEqual(self.call(fetch,8),'pending')
        self.assertFalse(self.snap.exists())
        self.assertEqual(sam.read(self.progress)['batch']['done'],7)
        self.assertEqual(self.call(fetch,8),'pending')
        self.assertEqual(self.call(fetch,8,NEXT),'complete')
        self.assertEqual(sam.read(self.snap)['count'],1100)
    def test_quota_preserves_snapshot(self):
        self.call(lambda k,s,p:response(s,p))
        old=self.snap.read_bytes()
        def quota(*args):raise sam.SamError('quota',429)
        self.assertEqual(self.call(quota,date=NEXT),'quota')
        self.assertEqual(self.snap.read_bytes(),old)
    def test_duplicate_and_schema_rejected(self):
        def duplicate(key,size,page):
            out=response(size,page)
            if page:out['assistanceListingsData'][0]=row(0)
            return out
        self.assertEqual(self.call(duplicate),'restart');self.assertFalse(self.snap.exists())
        with self.assertRaises(sam.SamError):sam.page_data({'totalRecords':1})
    def test_auth_failure(self):
        def denied(*args):raise sam.SamError('unauthorized',401)
        with self.assertRaises(sam.SamError):self.call(denied)
        self.assertFalse(self.snap.exists())
    def test_credential_guard(self):
        with self.assertRaises(sam.SamError):sam.write(self.snap,{'x':KEY},KEY)
        self.assertFalse(self.snap.exists())
if __name__=='__main__': unittest.main()
