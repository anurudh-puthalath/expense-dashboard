import test from 'node:test';
import assert from 'node:assert/strict';
import { build, byCategory, counts, fixedFrom, groupOf, nextDue, serialToIso } from '../model.js';
import { sheetIdFrom } from '../sheet.js';

const ser = d => Date.parse(d + 'T00:00:00Z') / 864e5 + 25569;
// Transactions A:K and S:X
const main = (d, amt, who, cat, theirs = false, repaid = false) => [ser(d) + 0.9, '', amt, who, cat, '1234', 'Card', 'Bank', 'UPI', theirs, repaid];
const get = (main, extra, more = {}) => build({ main, extra, limit: 6000, fixed: 'Fixed bills not counted: Rent, Cook. Rows with a Bucket not counted.', ...more }, '2026-12-23');

test('dates keep their day, even late at night', () => assert.equal(serialToIso(ser('2026-12-05') + 0.99), '2026-12-05'));

test('fixed bills, buckets and transfers stay out of the limit', () => {
  const d = get([main('2026-12-01', 100, 'Shop', 'Food'), main('2026-12-02', 9000, 'Flat', 'Rent'), main('2026-12-03', 500, 'Bus', 'Transport'), main('2026-12-04', 700, 'Bank', 'Card bill payment')],
    [['', 100, 0], ['', 9000, 0], ['', 500, 0, '', 'Trip'], ['', 700, 0]]);
  assert.equal(d.rows.length, 3);
  assert.deepEqual(d.rows.filter(counts).map(r => r.amount), [100]);
});

test('reads the fixed bills line from Summary', () => {
  assert.deepEqual(fixedFrom('Fixed bills not counted: Rent, Utilities + recharge, Cook. Rows with a Bucket (Transactions col W) not counted. Uncategorised counts.'), ['Rent', 'Utilities + recharge', 'Cook']);
  assert.equal(fixedFrom(''), null);
  assert.equal(build({}, '2026-12-23').noFixed, true);
});

test('uses the share from the Sheet, and works it out when blank', () => {
  const d = get([main('2026-12-01', 400, 'A', 'Food'), main('2026-12-01', 400, 'B', 'Food'), main('2026-12-01', 400, 'C', 'Food', true)], [[4, 150, 250], [4], []]);
  assert.deepEqual(d.rows.map(r => [r.share, r.owed]), [[150, 250], [100, 300], [0, 400]]);
});

test('owed money is grouped by friend and split between names', () => {
  const d = get([main('2026-12-01', 300, 'Shop', 'Food'), main('2026-12-02', 5000, 'Loan', 'Self transfer', true), main('2026-12-03', 90, 'X', 'Food'), main('2026-12-04', 80, 'Y', 'Food', false, true)],
    [[3, 100, 200, '', '', 'Asha, Dev'], ['', 0, 5000, '', '', 'asha '], [2, 45, 45], [2, 40, 0, '', '', 'Dev']]);
  assert.deepEqual(d.friends.map(f => [f.who, f.total]), [['Asha', 5100], ['Dev', 100], ['', 45]]);
  assert.equal(d.rows.length, 3, 'the loan is owed money, not a spend');
});

test('rows that cannot be read are counted, empty rows are not', () => {
  const d = get([['yesterday', '', 50, 'X', 'Food'], [], main('2026-12-01', 'abc', 'Y', 'Food'), main('2026-12-01', 5, 'Z', 'Food')], []);
  assert.equal(d.unread, 2); assert.equal(d.rows.length, 1);
});

test('bank handles are cut from names', () => assert.equal(get([main('2026-12-01', 5, 'SHOP (ab-1@bank)', 'Food')], []).rows[0].merchant, 'SHOP'));

test('bills roll forward', () => {
  assert.equal(nextDue('2026-01-31', 'Monthly', '2026-02-10'), '2026-02-28');
  assert.equal(nextDue('2026-01-31', 'Monthly', '2026-03-01'), '2026-03-31');
  assert.equal(nextDue('2026-12-05', 'Monthly', '2026-12-23'), '2027-01-05');
  assert.equal(nextDue('2026-12-23', 'Monthly', '2026-12-23'), '2026-12-23');
  assert.equal(nextDue('2026-01-10', 'Yearly', '2026-12-23'), '2027-01-10');
  assert.equal(nextDue('2026-01-10', 'Once', '2026-12-23'), '');
  const d = get([], [], { bills: [['Rent', 10, ser('2027-01-04'), 'Monthly'], ['SIP', 20, '', 'Monthly'], ['Heading']] });
  assert.equal(d.bills.length, 1); assert.equal(d.undated, 1);
});

test('each month keeps its own limit, and a blank month carries the last one forward', () => {
  const m = ['2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01'].map(ser);
  const d = get([], [], { limits: [['Category', ...m], ['Overall limit', 6000, 7000], ['Left to assign', -1100, -100, -100, -100], ['Food', 4600, '', 5000], ['Fun', '', 600], ['Transport']] });
  assert.deepEqual(['2026-11', '2026-12', '2027-01', '2027-03', '2028-01'].map(d.limitOf), [6000, 6000, 7000, 7000, 7000]);
  assert.deepEqual(d.capsOf('2027-01'), { Food: 4600, Fun: 600 });
  assert.deepEqual(d.capsOf('2027-03'), { Food: 5000, Fun: 600 });
  assert.equal(get([], []).limitOf('2026-12'), 6000, 'without a Limits tab it uses the Summary limit');
});

test('missing tabs and blank goals do not break it', () => {
  const d = get([], []); assert.deepEqual([d.capsOf('2026-12'), d.bills, d.goals], [{}, [], []]);
  assert.equal(get([], [], { goals: [['Fund', 100, '', '']] }).goals[0].have, null);
});

test('reads the Sheet id from a link', () => {
  const id = 'a'.repeat(44);
  assert.equal(sheetIdFrom(`https://docs.google.com/spreadsheets/d/${id}/edit?gid=0`), id);
  assert.equal(sheetIdFrom('https://example.com'), '');
});

test('every spend is in one group, and the groups add up to the total', () => {
  const d = get([main('2026-12-01', 100, 'Shop', 'Food'), main('2026-12-02', 9000, 'Flat', 'Rent'), main('2026-12-03', 500, 'Hotel', 'Rent')], [[], [], ['', 500, 0, '', 'Trip']]);
  assert.deepEqual(d.rows.map(groupOf), ['day', 'fixed', 'one']);
  assert.ok(d.rows.every(r => counts(r) === (groupOf(r) === 'day')));
});

test('bills marked as paid elsewhere show in the months they fall in', () => {
  const d = get([], [], { bills: [['Fund', 5, ser('2027-01-04'), 'Monthly', 'Yes'], ['Cover', 9, ser('2027-01-11'), 'Yearly', true], ['Rent', 10, ser('2027-01-04'), 'Monthly', ''], ['Undated', 7, '', 'Monthly', 'yes']] });
  assert.deepEqual(d.awayIn('2026-12').map(b => b.name), ['Fund', 'Undated']);
  assert.deepEqual(d.awayIn('2027-01').map(b => b.name), ['Fund', 'Cover', 'Undated']);
  assert.deepEqual(get([], []).awayIn('2026-12'), []);
});

test('the pie covers every category in the month and adds up', () => {
  const d = get([main('2026-12-01', 100, 'A', 'Food'), main('2026-12-02', 900, 'B', 'Rent'), main('2026-12-03', 200, 'C', 'Food'), main('2026-12-04', 60, 'D', 'Fun', true), main('2026-11-04', 70, 'E', 'Fun')], []);
  const p = byCategory(d.rows, '2026-12');
  assert.deepEqual(p.list.map(x => [x.name, x.amount]), [['Rent', 900], ['Food', 300]], 'a friend\'s spend is not yours');
  assert.equal(p.total, 1200); assert.equal(p.list.reduce((t, x) => t + x.part, 0), 1);
  assert.deepEqual(byCategory(d.rows, '2026-10'), { total: 0, list: [] });
});
