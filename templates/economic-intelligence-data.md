# Economic Intelligence v1.0 | Data and validation record
Snapshot: December 24, 2026. No external APIs are called at runtime. No API keys, accounts, vendor libraries, or paid hosting are required.

## Release and coverage
- ACS 2020–2024 five-year estimates, table-based Summary File released January 2026. Census lists 2021–2025 five-year estimates as planned for January 2027. Catalog: 3,144 county/county-equivalent records for the 50 states and DC (including Connecticut planning regions), 51 states/DC, and 1 U.S. record. Puerto Rico and Island Areas are not included in v1.
- 2023 County Business Patterns (June 26, 2025); Census states 2024 is not yet scheduled. County totals match 3,142 catalog areas; two absent totals: Kalawao County, HI and King County, TX. Includes U.S. and state all-legal-form totals, and 20 published sector categories, including unclassified.
- 2025 BEA county GDP and personal income, released December 2, 2026; includes 2020–2025 observations from the same revised release. 3,091 county records have exact-match published 2025 real GDP; 53 do not. BEA aggregates some county equivalents (e.g. independent cities); do not allocate these values or conflate them with ACS geographies. State and U.S. rows are source-provided.
- The files do not imply common observation years, equal denominators, or identical geographical definitions. No synthetic or imputed observations. Exact FIPS joins use five digits with leading zeros; state IDs use state FIPS + 000 and U.S. uses 00000. ACS geography IDs use summary levels 010, 040, 050 and component 00.

## Source dictionary
| Source | Fields | Interpretation |
|---|---|---|
| ACS B01003 | E001/M001 | Total population, estimate/MOE |
| ACS B19013 | E001/M001 | Median household income (2024 inflation-adjusted dollars) |
| ACS B25064 | E001/M001 | Median gross monthly rent |
| ACS B25077 | E001/M001 | Median owner-occupied housing value |
| ACS B17001 | E001/E002 and corresponding MOEs | Poverty universe and below poverty level |
| ACS B23025 | E003/E005 and corresponding MOEs | Civilian labor force and unemployed |
| ACS B15003 | E001/E022–E025 and corresponding MOEs | Persons age 25+; bachelor, master, professional, doctorate |
| CBP | FIPSTATE, FIPSCTY, NAICS, LFO, EST, EMP, AP, EMP_NF, AP_NF | Total ------ and NAICS 2-digit sector rows; state/U.S. LFO '-' all legal forms. AP in $1,000. The 31/44/48 sector codes represent combined sectors. |
| BEA CAGDP1 | GeoFIPS, LineCode 1 and 3, years 2020–2025 | Real GDP in thousands of chained 2017 dollars and nominal GDP in $1,000 |
| BEA CAINC1 | GeoFIPS, LineCode 1–3, years 2020–2025 | Personal income in $1,000, population, per capita personal income in dollars |

ACS estimates preserve published 90% MOEs for direct observations, with negative sentinel codes as null. No derived MOEs are calculated. CBP flagged magnitudes are kept for G/H/J only and labels exposed; no publication/suppression flag is interpreted as zero. BEA nonnumeric markers are null. The source manifest contains exact URLs and SHA-256 checksums for all 13 downloaded files.

## Calculation definitions
- Poverty rate = below-poverty estimate / poverty universe × 100.
- Unemployment = unemployed / civilian labor force × 100 (ACS multi-year estimate, not current monthly unemployment).
- Bachelor's or higher = sum of four attainment categories / age 25+ universe × 100.
- Payroll per covered employee = annual payroll dollars / March 12 week covered employment; approximate ratio, not compensation rate.
- Location quotient = local sector employment / local total employment divided by U.S. sector employment / U.S. total employment. Missing values or nonpositive denominator yield null.
- Real GDP growth = (end-year real GDP / start-year real GDP − 1) × 100. Chained dollars are not summed across industries.
- Comparison deltas are selected minus benchmark; rates in percentage points, other values in original units. No price-level adjustments. Opportunity explorer ranks published sector concentration, not investment suitability.

## Reproduction and licensing
The script `python templates/build-economic-data.py --cache /path/to/raw --output economic/data` downloads official Census and BEA bulk files without credentials and generates six GZIP region bundles and a manifest. BEA's URLs are rolling: preserve the dated raw downloads and verify their digests against the bundled manifest for reproducibility. A future release requires an explicit version update rather than silently overwriting data.
- Census [open data](https://www.census.gov/about/policies/open-gov.html) and [citation policy](https://www.census.gov/about/policies/citation.html): data are available for public reuse with attribution.
- BEA [reuse policy](https://www.bea.gov/about/policies-and-information/linking): public-domain content unless stated otherwise; cite BEA and do not imply endorsement.
- [ACS summary file](https://www.census.gov/programs-surveys/acs/data/summary-file.html), [ACS release updates](https://www.census.gov/programs-surveys/acs/news/updates/2026.html), [CBP 2023](https://www.census.gov/data/datasets/2023/econ/cbp/2023-cbp.html), [CBP methodology](https://www.census.gov/programs-surveys/cbp/technical-documentation/methodology.html), [BEA 2025 release](https://www.bea.gov/news/2026/gdp-county-and-personal-income-county-2025).

## Validation
Run `node templates/test-economic.cjs` to verify catalog counts, known Cameron County inputs, data units, missing-value behavior, growth, LQ, attainment, and interactive search, benchmark, filter, reset and export actions against a DOM adapter using real compressed data. Browser visual/keyboard/print QA remains necessary before production. The existing GitHub Actions workflow validates the generated Jekyll build and creates a downloadable preview.
