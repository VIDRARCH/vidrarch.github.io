# Data Lens · implementation record

Ricardo Frontera · VIDRARCH Engineering Lab

## Origin and scope

The brief referenced [GCHQ’s CyberChef](https://gchq.github.io/CyberChef/) as an example of composing browser transformations. The public interface and documentation were reviewed to understand that idea. This project includes no CyberChef source, branding, icons, examples, recipes, documentation text, or bundled dependencies. This is an independent project without endorsement or affiliation.

The implementation uses the VIDRARCH palette and task-oriented navigation, native text codecs, Web Crypto and the browser DOM. No private application files are bundled. The standalone advanced application is data-lens.html. Simple task pages share lens/tools.js and run directly in the page. The offline download serializes the initial interface before case data is entered. Plans persist only a bounded list of allowlisted transformation names. Data is never encoded into share links.

## Limits

Use synthetic or non-sensitive UTF-8 text. Identifier masking is heuristic and resets on each run. JSON parsing follows JavaScript number precision and duplicate-key handling. No claim of forensic preservation or complete anonymization is made. Time input should have an explicit offset. Hashing covers editor text after newline normalization.

## Maintenance

Run node check.cjs, python lens-test.py and python lab-test.py with Node 22+ and Playwright Chromium. If editing the inline script, recalculate its SHA-256 CSP digest over the exact UTF-8 text between the script tags. Keep scripts and fonts local. Before adding external code or assets, record the source, version, license and notices and review the terms before distribution.

Reusable code is covered by [LICENSE-CODE](LICENSE-CODE). Branding remains subject to [TRADEMARKS.md](TRADEMARKS.md). The reference project maintains its own [license](https://github.com/gchq/CyberChef/blob/master/LICENSE).

## Universal toolkit

Choose a task in [the directory](https://vidrarch.github.io/lens/) or [open the advanced workspace](https://vidrarch.github.io/data-lens.html). The workspace runs without third-party scripts. The directory and portfolio links require a connection. To work disconnected, download the offline copy from the workspace.

Search 166 operations with Ctrl/Cmd K in Transform. Run tool replaces the sequence. Add step appends to it. Load demo replaces the current source. Reorder with drag or arrow buttons, select a step for its intermediate result and run the full sequence with Ctrl/Cmd Enter. Share only step names via a link or a plan file. Opening a shared link runs built-in sample data. An incompatible step may need a different input.

Text is limited to 256 KiB per stage and 12 steps. Diff compares by line position. JSON to YAML uses the JSON-compatible flow subset of YAML 1.2. XML structure output omits node type details. Numbers and unit conversions use floating-point arithmetic. Treat CSVs as text, as spreadsheet software can evaluate formulas.

Events accepts UTF-8 CSV, TSV, JSON or JSON Lines up to 2 MiB, 10,000 records, 256 fields and 180,000 cells. Check the mapping. Arrays and deeply nested fields are omitted. Repeats compare retained scalar values. Verify hashes original file bytes up to 64 MiB. Images accept JPEG, PNG and WebP up to 12 MiB and 30 megapixels, subject to browser limits. Redrawing a single frame discards original EXIF data. Inspect the image itself before sharing.

Use public or synthetic examples. No saved cases or input history. Changing tasks clears inputs. Idle and page exit cleanup are best effort. Browser suspension, clipboard, extensions and local downloads are outside Lens control. No secure erasure guarantee.
