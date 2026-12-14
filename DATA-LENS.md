# Lens · Browser tools

[Choose a tool](https://vidrarch.github.io/lens/) · [Advanced workspace](https://vidrarch.github.io/lens/workspace/)

## Design

Lens is an independent VIDRARCH project. [GCHQ’s CyberChef](https://gchq.github.io/CyberChef/) inspired the idea of composing transformations in a browser. Lens uses its own interface, examples and implementation. There is no affiliation or endorsement.

The standalone advanced application is lens/workspace/index.html. Simple task pages share lens/tools.js and run directly in the page. The offline download serializes the initial interface before input is entered. Plans persist only a bounded list of allowlisted transformation names. Data is never encoded into share links.

## Limits

Use synthetic or non-sensitive UTF-8 text. Identifier masking is heuristic and resets on each run. JSON parsing follows JavaScript number precision and duplicate-key handling. No claim of forensic preservation or complete anonymization is made. Time input should have an explicit offset. Hashing covers editor text after newline normalization.

## Maintenance

Run node check.cjs, python lens-test.py and python lab-test.py with Node 22+ and Playwright Chromium. If editing the inline script, recalculate its SHA-256 CSP digest over the exact UTF-8 text between the script tags. Keep scripts and fonts local. Before adding external code or assets, record the source, version, license and notices and review the terms before distribution.

Reusable code is covered by [LICENSE-CODE](LICENSE-CODE). Branding remains subject to [TRADEMARKS.md](TRADEMARKS.md). 

## Universal toolkit

Choose a task in [the directory](https://vidrarch.github.io/lens/) or [open the advanced workspace](https://vidrarch.github.io/lens/workspace/). The workspace runs without third-party scripts. The directory and portfolio links require a connection. To work disconnected, download the offline copy from the workspace.

Search 166 operations with Ctrl/Cmd K. In Run one mode, select an operation or press Enter to replace the workflow. Choose Add steps to build a sequence, or drag an operation into the workflow. Pick a ready-made workflow to apply several steps at once. Select a step to preview its output. Live preview runs after edits up to 64 KiB. For larger input or manual mode use Ctrl/Cmd Enter. Shared links contain step names and open with sample data.

Text is limited to 256 KiB per stage and 12 steps. Diff compares by line position. JSON to YAML uses the JSON-compatible flow subset of YAML 1.2. XML structure output omits node type details. Numbers and unit conversions use floating-point arithmetic. Treat CSVs as text, as spreadsheet software can evaluate formulas.

Events accepts UTF-8 CSV, TSV, JSON or JSON Lines up to 2 MiB, 10,000 records, 256 fields and 180,000 cells. Check the mapping. Arrays and deeply nested fields are omitted. Repeats compare retained scalar values. Verify hashes original file bytes up to 64 MiB. Images accept JPEG, PNG and WebP up to 12 MiB and 30 megapixels, subject to browser limits. Redrawing a single frame discards original EXIF data. Inspect the image itself before sharing.

Use public or synthetic examples. No saved cases or input history. Changing tasks clears inputs. Idle and page exit cleanup are best effort. Browser suspension, clipboard, extensions and local downloads are outside Lens control. No secure erasure guarantee.
