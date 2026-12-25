# Advanced Bytes Funding Intelligence v1.0 data and release notes

Initial source validation: December 24, 2026. No credentials or paid APIs required by the public tool. Development review only, pending production approval.

## Sources and transformation

| Source | Release / retrieval | Fields, coverage and treatment |
|---|---|---|
| [Grants.gov XML v2](https://www.grants.gov/xml-extract) and [Search2](https://www.grants.gov/api/common/search2) | Daily XML extract December 24, 2026; search retrieved December 24, 2026 23:29 UTC | Search pages contain 1,351 unique source-listed posted / forecasted records (803 posted, 548 forecasted); exact ID and record-type joins match 1,351 XML detail records. Store title, opportunity number, agency code/name, ALN, applicant and funding activity/instrument codes, floor, ceiling, estimated total, matching, description, posted/due/estimated dates, and eligibility terms. Source-listed does not mean presently accepting applications. Two procurement-only listings are excluded in the default assistance explorer; multi-instrument listings may include procurement. $0 does not establish a usable ceiling. Forecast dates are not final. |
| [USAspending advanced search](https://api.usaspending.gov/docs/endpoints) | Retrieved December 24, 2026 23:34 UTC | Five completed federal fiscal years FY 2022–2026. Prime grant/cooperative net transaction obligations, including negative deobligations, in nominal USD. [Award-type reference](https://api.usaspending.gov/api/v2/references/award_types/) includes legacy 02, 03, 04, 05 and newer F001, F002; all six included. Two distinct location bases: reported place of performance and recipient location. The state and county aggregation endpoint is queried separately for each year and each location basis. National domestic totals use the corresponding country=USA transaction filter. They can include territories and locations without county assignments. |
| [USAspending assistance listing reference](https://api.usaspending.gov/api/v2/references/assistance_listing/) | Retrieved December 24, 2026 23:37 UTC | 4,249 distinct valid ALNs and source descriptions, joined exactly by normalized published ALN to current Grants.gov opportunities. Includes historical codes and titles, not an official current listing-status determination. |
| [SAM.gov Assistance Listings](https://sam.gov/search/?index=al) / [API](https://open.gsa.gov/api/assistance-listings-api/) | Documentation verified December 24, 2026 | Bulk API requires a SAM account and personal/system API key. No key provided. Full SAM eligibility and current listing status are not replicated. Direct source link and ALN lookup index are provided. |
| [Census ACS](https://www.census.gov/programs-surveys/acs) via Economic Intelligence | 2020–2024 five-year estimates, existing shared dataset | Reuse existing 3,196 geography catalog (3,144 county and equivalents, 51 states/DC, U.S.). B01003 population, B19013 median household income, B17001 poverty, B23025 civilian unemployment, B15003 bachelor's or higher. Source estimates; derived ratios do not include derived margins of error. |

Publicly downloadable federal government information is reused with source attribution. No claim of government endorsement. Full notice, source definitions and any applicable third-party terms remain controlling. No contact-field harvesting or private source datasets. Data bundles contain only public source records; no credentials in browser or repository.

## Geographic coverage and methodology

Exact five-digit FIPS join to the shared economic geography catalog; state USPS code maps to two-digit FIPS + `000`; national key `00000`. For FY 2026, place-of-performance amounts match 3,130 of 3,144 county equivalents; recipient-location amounts match 3,086. All 51 state/DC and source national totals are available. Missing/changed boundary/unmatched codes are not treated as zero or assigned to another location. Both location bases are reported separately; they are not additive. Latest completed FY is subject to revised reporting. Monthly and current partial years are not projected.

Example validation: FY 2026 Hidalgo County, Texas (48215), place-of-performance obligation snapshot = $386,569,858.67. Verify against `spending_over_time` using the same six award codes, dates and location. The exact sample matched a separate source time-series request. Current recipient type filter values use the source website’s snake_case keys (e.g. local_government) rather than display labels; tested against live geographic totals. A live query can return revised amounts. Live recipient / agency / program detail is limited to the first 20 results by net transaction obligations; award-record rows show full award value, not annual spending. Live requests are user-initiated and provide status, retry, and source links if unavailable.

## Eligibility and scoring

The selected county supplies geographic and socioeconomic context; it does NOT filter the national grant catalog by presumed geographic eligibility. User must verify geography and other mandatory restrictions from the full notice. Applicant code mismatch, known geographic ineligibility, a failed mandatory check or a posted deadline in the past block the score. Other/unknown applicant codes require verification. Opportunity category match, stated positive floor/ceiling, user-reviewed community need and readiness supply other factor values. Default weights 30/25/20/15/5/5. Unknown factors are excluded and the known weight is disclosed; total weights must be 100. A score is an alignment heuristic, never eligibility confirmation or award probability.

## Refresh

`python3 templates/build-funding-data.py grants|history|programs|all` reproduces data. Extract metadata, counts and source URLs are embedded in bundles. The script fails on truncated pagination, anomalous detail coverage or geographic counts. Previous validated files remain when retrieval fails. Workflow manual runs operate on development before production approval; scheduled runs start only when workflow is on default branch. Daily grants, Monday weekly history/program names. The automation commits only validated data bundles and requests GitHub Pages rebuild on the default branch after the release has been approved. No production changes authorized as part of v1.0 development. GitHub environment permissions and Pages rebuild must be verified when publishing.

Initial gzip SHA-256:
- opportunities.json.gz: 3499531fb510c7afc63aa42e0fe1c7c66eb934300c7107679e8a8157187d5aab
- history.json.gz: 88a704398b6bfd41d37d23cc80abe0377a4e67e6942083d35e34e625c6d159ab
- programs.json.gz: 9e2dc3c1cd32647eda95aefb5b0ffcdb06d60ae5150307c18b2dd389a69f4e8d

## Validation

- JS syntax and Node model/data tests: snapshot uniqueness, county joins, source program names, fiscal year and location filters, new grant types, eligibility blocking/unknown weights, forecast calendar and CSV escaping.
- Chromium browser tests: shared sticky nav, county/FIPS search, recipient vs performance scope, matching opportunities, selected notice, score blocking and weight validation, mock live request contract, program search, all eight CSV downloads, live-state invalidation, responsive overflow and page errors. Local browser preview resolves relative URLs using the actual shared header/footer and CSS. Full Jekyll build and browser tests on generated site are included in repository CI.
- API live responses verified directly for search2, daily XML, USAspending snapshots and detailed endpoints; browser tests use mocked detail responses for repeatability only, not production data. Source error shows an explicit unavailable state; never silently substituted.

Deferred: full SAM.gov catalog (requires private server-side key), private foundations and state programs; additional candidate federal sources (USDA RD, EDA, FAC) are not represented as integrated datasets. Shared community and education/workforce links provide context rather than inferring individual eligibility. No data claims beyond verified sources.


## v1.1 guided funding workflow (independent of SAM.gov)

The existing Grants.gov, USAspending and ACS datasets remain unchanged. The shared
browser profile consists of organization type, funding activity, optional requested
amount and project keywords, and geographic FIPS. The selected county or state
is used only for historical/context data and explicitly user-reviewed geographic
eligibility, never as an inferred geographic eligibility filter for federal notices.
Profile and shortlist persistence is opt-in and stored on the local device only.

The preliminary matcher excludes known conflicting applicant categories (unless a
source code indicates unrestricted/other applicants), requested amounts outside
published positive bounds, procurement-only records and past published/estimated
closing dates. It ranks explicit listed applicant (4 points, unrestricted 2),
activity match (3), fraction of keyword terms present (up to 3), and known award
bounds (1). These are ordering weights, not probabilities. Missing details remain
unknown, and no results are described as confirmed eligible. The full advanced
explorer remains available independently. The eligibility screen includes user
verification of matching funds, registrations, application status and other
requirements. A negative mandatory response blocks scoring; missing responses
keep the gate incomplete. Saved shortlist, matching evidence, selected geography,
source vintages and reviewed opportunity program records appear in strategic CSV
and printable reports.

v1.1 uses Grants.gov, USAspending and ACS only; the program index links reference program titles and notices by exact ALN. Current SAM.gov status and program-level restrictions are not verified in v1.1. The app requires no SAM.gov request, key, or snapshot. The inactive status filter is hidden. Core refreshes and release checks do not depend on SAM.gov.

## v1.2 official SAM.gov Assistance Listings (development only)

- Endpoint: https://api.sam.gov/assistance-listings/v1/search
- API and data dictionary: https://open.gsa.gov/api/assistance-listings-api/
- Authentication: `SAM_GOV_API_KEY` is passed from GitHub Actions Secrets as an
  environment variable only to the Python refresh process. No key in the website,
  filenames, snapshot or request logs. Requests reject redirects; only sanitized
  status/error messages are emitted.
- Scope: status=All, active and inactive records, exact ALN as key. The snapshot
  retains public listing title, status, version, publication date, agency, objective,
  applicant/beneficiary types and descriptions, use/restriction text, documentation,
  assistance types, matching, deadline and application text. It intentionally
  excludes contact details and unneeded response fields. The program record and
  specific grant notice remain distinct.
- Pagination: start with API default page number, honor 0- or 1-based response
  index, then request contiguous pages. Try documented 1,000 page size; fall back
  to 100 on an initial HTTP 400. On HTTP 406, retry standard Accept header negotiation without logging the response body. GSA documentation gives a 10 daily request limit
  for non-federal personal keys without a role, 1,000 for users with roles/federal
  users. Default budget is eight requests per UTC day, persisted in a GitHub-only
  checkpoint under `.github/`, with rate-limit and response validation. The public
  snapshot is written atomically only after all pages reconcile; it rejects
  duplicate ALNs, unexpected schema/status and anomalously low national counts.
  A changing catalog can require starting the refresh again; staged retrieval
  does not guarantee point-in-time API consistency. Do not delete prior snapshot
  during a failed or incomplete refresh.
- Join: exact ALN only between SAM.gov, USAspending reference and Grants.gov notices.
  The union retains unmatched records, explicitly marking SAM status unknown.
  Historical obligations still come from USAspending, with selected geography,
  location basis and ALN filter; no SAM aggregate is presented as local funding.
- Snapshot: `funding/data/sam-listings.json.gz`, only generated by a completed
  real retrieval. No sample or fabricated records are shipped. The UI falls back
  to reference data while unavailable. Metadata includes actual retrieval time,
  start time, total, active/inactive counts and pagination.
- Refresh separation: `.github/workflows/refresh-funding.yml` runs only the
  v1.1 Grants.gov and USAspending source refreshes, daily and weekly after
  production approval. The dedicated `.github/workflows/refresh-funding-sam.yml`
  is development-only and manually dispatched. The existing quota-aware
  development run can be retried on later UTC days to complete the initial
  staged retrieval. No additional SAM requests or Pages rebuilds are initiated
  by the v1.1 workflow. A successful complete snapshot and exact ALN overlap
  validation are required for v1.2 review, not v1.1.
- Activation: the v1.1 page deliberately sets `data-sam-catalog="disabled"`;
  the Jekyll build excludes the official gzip file, even if the development
  retrieval has completed. To activate v1.2 after a separate approval, validate
  the real complete catalog, enable the page feature flag, remove the Jekyll
  exclusion, verify the official-data UI and export, and review the independent
  refresh scheduling and credentials before production release.


### Validation

`node .github/tests/funding.test.cjs --core` validates the existing compressed snapshots,
preliminary matching, eligibility gates and exact joined program IDs without reading
SAM data or its checkpoint. The same test without `--core` also validates staged
SAM progress and the complete official snapshot when present. `python3 .github/tests/sam-refresh.test.py` uses synthetic
in-memory responses for pagination, fallback page size, resumable quotas,
authentication failure, duplicates and secret guard. Browser tests verify guided
profile, persistence, shortlist, eligibility, cross-navigation, USAspending response
success/failure (mocked), exports, sticky navigation and mobile overflow, and
assert zero SAM snapshot requests in v1.1. Run the browser test separately with
`FUNDING_SAM_PREVIEW=1` to test the optional v1.2 catalog via an intercepted synthetic
fixture; this flag is never available to public site users.
The CI build artifact is the approval preview; production remains unchanged.
