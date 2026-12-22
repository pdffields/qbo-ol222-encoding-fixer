#!/usr/bin/env node
/**
 * qbo-ol222-encoding-fixer
 * Zero-dependency MIT CLI to diagnose QuickBooks Desktop OL-222 and OL-221 import failures
 * in .QBO / .OFX Web Connect files: detects unescaped SGML ampersands (&), non-ASCII bytes
 * (smart quotes, em-dashes, BOMs), missing/invalid <INTU.BID>, malformed <DTPOSTED> dates,
 * and missing <FITID> transaction identifiers.
 *
 * Web companion (fix QuickBooks OL-222 errors & download repaired .QBO locally in browser RAM):
 * https://www.pdffields.com/fix-quickbooks-ol-222-error
 */

import fs from 'node:fs';
import path from 'node:path';

export const MAX_QBO_BYTES = 25 * 1024 * 1024;

export function diagnoseQboOl222(content) {
	if (typeof content !== 'string') throw new Error('Input must be a UTF-8 string.');
	if (Buffer.byteLength(content, 'utf8') > MAX_QBO_BYTES) {
		throw new Error('Input exceeds 25 MB limit.');
	}
	if (!/<OFX\b/i.test(content)) {
		throw new Error('Invalid QBO/OFX: <OFX> root tag not found.');
	}

	const hasBom = content.charCodeAt(0) === 0xfeff;
	const rawAmpersands = (content.match(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g) || []).length;
	const nonAsciiChars = (content.match(/[^\x09\x0a\x0d\x20-\x7e]/g) || []).length - (hasBom ? 1 : 0);
	const intuBidMatch = /<INTU\.BID>([^<\r\n]+)/i.exec(content);
	const intuBid = intuBidMatch ? intuBidMatch[1].trim() : null;
	const validIntuBid = Boolean(intuBid && /^\d{1,10}$/.test(intuBid) && intuBid !== '0');

	const stmtTrns = content.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi) || [];
	let badDateCount = 0;
	let missingFitidCount = 0;
	let oversizedNameCount = 0;

	for (const block of stmtTrns) {
		const dt = /<DTPOSTED>([^<\r\n]+)/i.exec(block);
		if (!dt || !/^\d{8}(?:\d{6})?(?:\.\d{3})?(?:\[[^\]]+\])?$/.test(dt[1].trim())) {
			badDateCount++;
		}
		const fitid = /<FITID>([^<\r\n]+)/i.exec(block);
		if (!fitid || fitid[1].trim().length === 0) {
			missingFitidCount++;
		}
		const name = /<NAME>([^<\r\n]+)/i.exec(block);
		if (name && name[1].trim().length > 32) {
			oversizedNameCount++;
		}
	}

	const issues = [];
	if (hasBom) issues.push('UTF-8 BOM (0xEF 0xBB 0xBF) at byte 0 can break legacy QuickBooks Desktop OL-222 parsers.');
	if (rawAmpersands > 0) issues.push(`${rawAmpersands} unescaped ampersand (&) character(s) found (primary cause of OL-222).`);
	if (nonAsciiChars > 0) issues.push(`${nonAsciiChars} non-ASCII character(s) found (e.g., smart quotes or accents rejected by Windows-1252 SGML parser).`);
	if (!validIntuBid) issues.push(`Missing or invalid <INTU.BID> bank identifier (${intuBid ?? 'missing'}); causes OL-221 / OL-226.`);
	if (badDateCount > 0) issues.push(`${badDateCount} transaction(s) have malformed <DTPOSTED> values (must begin with YYYYMMDD).`);
	if (missingFitidCount > 0) issues.push(`${missingFitidCount} transaction(s) are missing a unique <FITID>.`);
	if (oversizedNameCount > 0) issues.push(`${oversizedNameCount} <NAME> field(s) exceed the 32-character QuickBooks OFX limit.`);

	return {
		transactionCount: stmtTrns.length,
		hasBom,
		rawAmpersands,
		nonAsciiChars: Math.max(0, nonAsciiChars),
		intuBid,
		validIntuBid,
		badDateCount,
		missingFitidCount,
		oversizedNameCount,
		ol222Risk: hasBom || rawAmpersands > 0 || nonAsciiChars > 0 || !validIntuBid || badDateCount > 0,
		issues
	};
}

function runCli(argv) {
	const args = argv.slice(2);
	if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
		console.log(`qbo-ol222-encoding-fixer v1.0.0
Diagnose QuickBooks Desktop OL-222 and OL-221 import errors in .QBO / .OFX files.

Usage:
  node cli.mjs <statement.qbo> [--json]

Web companion (repair OL-222 errors & download clean .QBO locally in browser RAM):
  https://www.pdffields.com/fix-quickbooks-ol-222-error`);
		process.exit(0);
	}
	const jsonOut = args.includes('--json');
	const filePath = args.find((a) => !a.startsWith('-'));
	if (!filePath) {
		console.error('Error: missing input .QBO/.OFX path.');
		process.exit(1);
	}
	const report = diagnoseQboOl222(fs.readFileSync(path.resolve(filePath), 'utf8'));
	if (jsonOut) {
		console.log(JSON.stringify(report, null, 2));
		process.exit(report.ol222Risk ? 2 : 0);
	}
	console.log(`File:         ${path.basename(filePath)} (${report.transactionCount} transaction(s))`);
	console.log(`INTU.BID:     ${report.intuBid ?? 'MISSING'} (valid=${report.validIntuBid})`);
	console.log(`Encoding:     BOM=${report.hasBom} | rawAmpersands=${report.rawAmpersands} | nonAscii=${report.nonAsciiChars}`);
	console.log(`Transactions: badDates=${report.badDateCount} | missingFitid=${report.missingFitidCount} | longNames=${report.oversizedNameCount}`);
	if (report.issues.length > 0) {
		console.log('Issues found:');
		for (const i of report.issues) console.log(`  - ${i}`);
	} else {
		console.log('Status:       CLEAN (zero OL-222 / OL-221 triggers detected)');
	}
}

if (import.meta.url === `file://${process.argv[1]}`) {
	runCli(process.argv);
}
