# Advanced Bytes Intelligence Lab | Application design standard

Status: development review. Version 1.0.

## Brand and product principles

- Parent brand: Advanced Bytes. Initiative: Intelligence Lab. Tagline: Public Data. Practical Intelligence.
- Use the approved corporate logo (`assets/icons/AB_logo.png`), the corporate black/gold palette (`--color-gold: #DDAF64`), and Montserrat on the corporate shell. Do not invent a replacement logo or force all analytical workspaces into the corporate dark theme.
- Free public access; no mandatory account or unnecessary personal information. Build around a decision or task. Keep consulting invitations nonintrusive.
- The catalog is `/intelligence-lab/`; the former `/pages/solutions.html` routes there. Preserve existing product URLs.

## Frontend architecture

- Use Jekyll front matter with `layout: default`, title, description, author and stable permalink. The layout owns the corporate logo, header, primary navigation, footer, consent and site SEO. Do not duplicate them or nest a second main landmark.
- Put new tools in their own directory (e.g. `economic/`), with `index.html`, scoped CSS, a deferred versioned JavaScript entry and `data/` where applicable. Use Liquid `relative_url` for site links and assets; use relative public dataset URLs inside the app.
- Keep tool-specific navigation visible on desktop and mobile. Provide a labeled link to Intelligence Lab; maintain a clear current section. If navigation is sticky, account for the corporate header height and set anchor offsets. Do not restructure a working tool solely to standardize visuals.
- Scope app styles to its wrapper (e.g. `.economic-tool`), including CSS variables, cards and form elements; use the existing shared corporate stylesheet for the shell. `assets/css/intelligence-lab.css` supplies reusable catalog styling.
- Use accessible labels, keyboard-operable searchable filters for long lists, visible focus, responsive layouts, text equivalents for charts, and readable loading, empty and error states. Do not use color alone to communicate status.
- Provide reset, compare, export or print actions only where useful and functional. Use meaningful headings, clear units, data vintage and contextual notes. Test narrow screens and ensure wide tables scroll locally.

## Data and operational standard

- Use authoritative public sources only. Verify license, redistribution, attribution, API limitations, source vintage, geographic/temporal coverage and refresh cadence. No exposed keys or private records.
- Prefer scheduled offline extraction and compact static data bundles for GitHub Pages. Record dataset versions, join keys, transformations, source flags and limitations; treat missing or suppressed records as unavailable, not zero. Identify dates, geography, units and projections separately.
- Maintain reproducible ingestion and versioned datasets; link a Sources & methodology section and relevant Insights article.
- Catalog additions should have an accurate title, description, working launch link, access status and a related insight when available. Planned products have no launch link.

## Release checklist

1. Work from the current published baseline on development; never assume deployment is authorized.
2. Verify Jekyll build, internal links, metadata and preserved corporate header/footer.
3. Test desktop and mobile layouts, keyboard filters, anchor navigation, loading/empty/error behavior, meaningful exports and downloaded data.
4. Verify data counts, sample values, joins, interpretation, license and refresh notes. Document limitations and test results; avoid fabricated demo values on public pages.
5. Present preview and changes for approval before merging or deployment. Preserve previously published URLs and functioning tools.

## Reference implementation

`workforce/index.html` is the first published solution. Its existing dashboard CSS, JavaScript, filter controls, source notes and data bundles remain independent from the catalog. Use `templates/intelligence-tool-template.html` as a starting point for future applications; replace placeholders and implement controls before publishing.
