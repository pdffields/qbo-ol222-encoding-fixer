# qbo-ol222-encoding-fixer

Zero-dependency Node.js (`>=18`) MIT CLI to diagnose QuickBooks Desktop **OL-222** and **OL-221** import errors in `.QBO` and `.OFX` Web Connect files. Detects UTF-8 BOMs, unescaped SGML ampersands (`&`), non-ASCII smart quotes, missing or zero `<INTU.BID>` bank IDs, malformed `<DTPOSTED>` timestamps, missing `<FITID>` tags, and `<NAME>` values over 32 characters.

Need to repair QuickBooks OL-222 errors automatically and download a valid `.QBO` file locally in your browser with zero uploads? Use the web companion at **[pdffields.com/fix-quickbooks-ol-222-error](https://www.pdffields.com/fix-quickbooks-ol-222-error)**.

## Quick Start

```bash
node cli.mjs statement.qbo
node cli.mjs statement.qbo --json
```

## Run Tests

```bash
npm test
```

## License

MIT License - Copyright (c) 2026 [PDFFields](https://www.pdffields.com)
