# Community Intelligence v1.0 | Data and validation record

Snapshot: December 24, 2026. Static, public county-level data; no runtime external data requests, API credentials, personal data, paid APIs, or backend service. The user interface is at `/community/`.

## Release, licensing and coverage

- **U.S. Census ACS 2020–2024, five-year detailed tables**, released January 29, 2026. New table-based summary files use the same vintage and geographic catalog as Economic Intelligence. All fifteen supplemental tables match all 3,196 catalog IDs (3,144 county/county equivalents, 51 state/DC, U.S.). Counts include Connecticut planning regions; Puerto Rico and Island Areas excluded, consistent with the shared catalog. Estimates are five-year estimates, not date-specific counts.
- **CDC PLACES county GIS-friendly 2025 release** (dataset `i46a-9kgh`, public-domain metadata; selected crude model-based prevalence estimates and 95% confidence intervals, 2023 BRFSS inputs). Source file contains 3,143 distinct county codes; all match the ACS county catalog by exact FIPS. Seven selected health measures have numerical observations for 2,956 counties, six selected social-needs measures for 2,299 counties. Missing source fields remain null. County codes are never inferred, and source-published state/U.S. PLACES estimates are not included. No geography-weighted approximations are made.
- **Shared BEA CAINC1, December 2, 2026 release**, nominal per capita personal income for 2025 and historical population 2020–2025. Exact shared geographic matches only. **Shared Census 2023 CBP**, educational services (NAICS 61) and health care and social assistance (NAICS 62) covered employer establishment counts. Counts exclude nonemployers and most government employment; not counts of schools, facilities or clinicians.
- Source data are public: [Census ACS summary file](https://www.census.gov/programs-surveys/acs/data/summary-file.2024.html), [release notice](https://www.census.gov/programs-surveys/acs/news/updates.html), [Census citation policy](https://www.census.gov/about/policies/citation.html), [CDC PLACES county GIS-friendly release](https://data.cdc.gov/500-Cities-Places/PLACES-County-Data-GIS-Friendly-Format-2025-releas/i46a-9kgh), [CDC dataset metadata](https://data.cdc.gov/api/views/i46a-9kgh.json), [BEA reuse policy](https://www.bea.gov/about/policies-and-information/linking), [CBP 2023](https://www.census.gov/data/datasets/2023/econ/cbp/2023-cbp.html). Independent product; no federal endorsement.

## Variable and geography dictionary

| ACS table | Selected fields and usage |
|---|---|
| B01001 | 001 total; 003–025 male age bands and 027–049 female age bands. Sum age groups <18, 18–64, 65+ and divide by total. |
| B01002 | 001 median age, in years. |
| B03002 | 001 total; 003–009 non-Hispanic mutually exclusive race categories, 012 Hispanic/Latino any race. Divide by total. |
| B07003 | 001 population age 1+; 004 same home, 007 moved within county, 010 moved from another county within state, 013 moved from another state, 016 moved from abroad. Recent arrivals = sum 010/013/016 ÷ 001. Not net migration. |
| B11001 | 001 households, 002 family households, 008 householders living alone. |
| B25002 | 001 housing units, 002 occupied, 003 vacant. |
| B25003 | 001 occupied housing units, 002 owner occupied, 003 renter occupied. |
| B25070 | Rent households: 001 total, 007–010 30%+ of income, 010 50%+; 011 not computed. Denominator 001−011. |
| B25091 | Owner households: 001 total; 008–011 and 019–022 30%+ of income, 012/023 not computed. Denominator 001−012−023. |
| B25014 | 001 occupied units; 005–007 and 011–013 >1 occupant per room. |
| B14001 | 001 age 3+; 002 enrolled; 003 preschool; 004–007 kindergarten through grade 12; 008–009 college/graduate. |
| B15003 | 001 persons 25+; 002–016 less than HS diploma; 017–018 HS/equivalent; 019–021 some college/associate; 022–025 bachelor's+. |
| B08201 | 001 households, 002 no vehicle available. |
| B28002 | 001 households, 004 broadband of any type, 013 no internet access. No broadband = 001−004. Subscription is not availability. |
| C18108 | 001 civilian noninstitutionalized population; 003/004/007/008/011/012 disability. |
| Shared ACS | B01003 total population; B19013 median household income; B17001 poverty universe/poor; B23025 civilian labor force/unemployed; B25064 gross rent; B25077 owner housing value. |
| PLACES | ACCESS2 (uninsured adults 18–64), BPHIGH, DIABETES, GHLTH, MHLTH, CHECKUP, DISABILITY, FOODINSECU, HOUSINSECU, LACKTRPT, SHUTUTILITY, LONELINESS, FOODSTAMP. Except ACCESS2, adults 18+. Source crude prevalence and 95% CI only. |

The ACS fields are sourced from table-based Summary File E/M columns, with identifiers verified against 2024 ACS detailed table variable metadata. All estimates are nonnegative numeric values or null; negative sentinel codes and unavailable values become null. Direct ACS estimates display published 90% MOE when numeric. Derived sums and rates do not calculate MOEs. Guard denominator >0 and require complete input cells. CDC percentages preserve source 95% CI and published precision; model-based crude prevalence comparisons can reflect age composition. All percentages use their stated denominator. No ACS racial/ethnic or age composition indicator is used in scoring.

## Needs model

National (county-only) indicator midrank percentiles: sort published numeric values, ties share average rank; use 0–100 scale; a sole observation is 50. Reverse median household income, so lower income corresponds to higher relative need. No rankings for state or U.S. rows. For each domain, average all required indicator percentiles; any missing input makes the domain missing.

| Domain | Active indicators | Balanced raw weight |
|---|---|---:|
| Economic security | Poverty, unemployment, median household income reversed | 25 |
| Housing affordability | Rent burden, owner burden, overcrowding | 25 |
| Educational attainment | Less than high school diploma | 20 |
| Health and care access | Uninsured age 18–64, fair/poor health, frequent mental distress | 15 |
| Transportation and digital access | No vehicle, no broadband subscription | 15 |
| Basic needs (limited CDC coverage) | Adult food insecurity, utility threat | 0 |

Additional presets are illustrative; users can customize all six raw weights (0–100). Normalize by their positive total. Overall score requires all positively weighted domains and is their normalized weighted mean; coverage is available active weight divided by active weight total. All-zero weights and incomplete active domains return no score. Defaults produce 2,954 of 3,144 numeric county scores. Optional social-needs domain has narrower coverage, so the balanced preset excludes it initially. Score is a relative screening measure, not validated policy, eligibility, grant ranking or resource allocation. No protected characteristics of residents are scored. Benchmarks compare source-provided values, not averages of counties.

## Reproduction

Run from repository root:

```sh
python templates/build-community-data.py --cache /path/to/raw --economic economic/data --output community/data
node .github/tests/community.test.cjs
```

The build script downloads verified source files via HTTPS, filters to the exact Economic Intelligence FIPS catalog, writes compact gzip region bundles and a manifest. Manifest records exact source URLs and SHA-256 hashes, field IDs, coverage, limitations, and checksum of the shared manifest. Keep source files for deterministic reproduction; rolling hosted endpoints require preserving the downloaded snapshot. The script intentionally does not rewrite the shared Economic Intelligence data. New releases require explicit review and updated version/vintage metadata. All files required at runtime are served by GitHub Pages.

Deferred: FCC availability, USDA food-store proximity, HUD CHAS eligibility-specific housing needs, CDC/ATSDR SVI, and additional population-estimate components. They require separate validated joins or analysis; ACS subscription and PLACES food insecurity are not labeled as infrastructure or geographic food access. Geographic mobility is residential movement reported by current residents rather than a migration balance.

## Validation and review

The repository test verifies exact IDs, catalog/hash parity, example county inputs, 95% CI and 90% MOE, all-county demographic/attainment shares, valid percentages, tie ranks, missing values, normalized coverage and scores, and CSV escaping. The real-data DOM adapter also validates initialization, searching, presets, comparison and reset. Browser smoke test validates loaded real data, desktop sticky toolbar/anchor, search and empty state, presets and weight controls, comparisons, filtered exports, reset, narrow viewport, print and load-retry behavior. The Jekyll CI workflow validates the complete site and uploads a build preview on development. No merge or deployment is part of this change.
