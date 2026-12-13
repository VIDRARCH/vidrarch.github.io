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
