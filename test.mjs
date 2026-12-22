import assert from 'node:assert/strict';
import test from 'node:test';
import { diagnoseQboOl222 } from './cli.mjs';

test('passes clean QuickBooks .QBO with valid INTU.BID and escaped ampersands', () => {
	const qbo = `OFXHEADER:100\n<OFX><SIGNONMSGSRSV1><SONRS><INTU.BID>3000</SONRS></SIGNONMSGSRSV1><BANKMSGSRSV1><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261201<TRNAMT>-42.50<FITID>TXN001<NAME>AT&amp;T Wireless</STMTTRN></BANKMSGSRSV1></OFX>`;
	const res = diagnoseQboOl222(qbo);
	assert.equal(res.ol222Risk, false);
	assert.equal(res.transactionCount, 1);
	assert.equal(res.issues.length, 0);
});

test('flags BOM, unescaped &, smart quotes, missing INTU.BID, bad date, and missing FITID', () => {
	const broken = `\uFEFF<OFX><BANKMSGSRSV1><STMTTRN><DTPOSTED>12/01/2026<NAME>Smith & Sons \u201CCafe\u201D Very Long Payee Name Exceeding Limit</STMTTRN></BANKMSGSRSV1></OFX>`;
	const res = diagnoseQboOl222(broken);
	assert.equal(res.hasBom, true);
	assert.equal(res.rawAmpersands, 1);
	assert.equal(res.nonAsciiChars, 2);
	assert.equal(res.validIntuBid, false);
	assert.equal(res.badDateCount, 1);
	assert.equal(res.missingFitidCount, 1);
	assert.equal(res.oversizedNameCount, 1);
	assert.equal(res.ol222Risk, true);
});

test('rejects non-OFX text', () => {
	assert.throws(() => diagnoseQboOl222('Date,Amount\n2026-12-01,10.00'), /<OFX>/);
});
