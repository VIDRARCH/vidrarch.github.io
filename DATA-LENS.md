# Data Lens · implementation record

Ricardo Frontera · VIDRARCH Engineering Lab

## Origin and scope

The brief referenced [GCHQ’s CyberChef](https://gchq.github.io/CyberChef/) as an example of composing browser transformations. The public interface and documentation were reviewed to understand that idea. This project includes no CyberChef source, branding, icons, examples, recipes, documentation text, or bundled dependencies. This is an independent project without endorsement or affiliation.

The implementation uses the VIDRARCH palette and task-oriented navigation, native text codecs, Web Crypto and the browser DOM. No private application files are bundled. The complete application is data-lens.html. The offline download serializes the initial interface before case data is entered. Plans persist only a bounded list of allowlisted transformation names. Data is never encoded into share links.

## Limits

Use synthetic or non-sensitive UTF-8 text. Identifier masking is heuristic and resets on each run. JSON parsing follows JavaScript number precision and duplicate-key handling. No claim of forensic preservation or complete anonymization is made. Time input should have an explicit offset. Hashing covers editor text after newline normalization.

## Maintenance

Run node check.cjs, python lens-test.py and python lab-test.py with Node 22+ and Playwright Chromium. If editing the inline script, recalculate its SHA-256 CSP digest over the exact UTF-8 text between the script tags. Keep scripts and fonts local. Before adding external code or assets, record the source, version, license and notices and review the terms before distribution.

Reusable code is covered by [LICENSE-CODE](LICENSE-CODE). Branding remains subject to [TRADEMARKS.md](TRADEMARKS.md). The reference project maintains its own [license](https://github.com/gchq/CyberChef/blob/master/LICENSE).

## Event explorer · 2026–27

[Open the explorer](https://vidrarch.github.io/data-lens.html#events). Start with the Entra example. Select Failure, choose an account in Frequent values, then change All outcomes back on to see nearby successful events for that account. Select the record number to compare normalized time with the source timestamp. Reset filters to restore the full set. Try the other samples to see how field mapping changes.

UTF-8 CSV and TSV need a header. JSON supports object arrays, individual records, common results/value/records wrappers and JSON Lines. Maximum 2 MiB, 10,000 rows, 256 columns and 180,000 cells. Nested objects expand one level. Arrays and deeper objects are omitted. Repeats compare retained scalar fields, so records with different omitted data may appear identical. Quote large IDs. Confirm the mapping and result semantics for each source. Failure counts describe recorded outcomes only. Time buckets cover the filtered selection. Invalid or ambiguous timestamps remain visible in the table.

Verify uses original file bytes up to 64 MiB. Compare against an independently obtained checksum. Text transforms use a separate 256 KiB editor. No accounts, saved cases, uploads or result downloads. Switching tasks drops current input and output. Clear all also resets the plan. Inactivity and page exit trigger best-effort cleanup. Browser suspension can delay timers. This is no guarantee of secure erasure. Keep workplace material out of both hosted and offline copies. Only use public or synthetic examples.

### Design references

- [Microsoft sign-in fields](https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/signinlogs)
- [Defender device events](https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-deviceevents-table)
- [OpenRefine facets](https://openrefine.org/docs/manual/facets)
- [Splunk exports](https://help.splunk.com/en/splunk-enterprise/search/search-manual/9.4/export-search-results/export-data-using-splunk-web)
