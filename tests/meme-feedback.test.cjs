const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const core = html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0];
const { applyJobPayment, receiptForGig, humanReceiptText } =
  new Function(core + '; return {applyJobPayment, receiptForGig, humanReceiptText};')();

// Exactly once across duplicate submit and simulated save/reload.
let state = { day: 1, energy: 100, wallet: 12.5, stats: { gigs: 0, earned: 0 }, receipts: [] };
let gig = { id: 'job:d1:create-a-meme', name: 'Create a meme', cost: 20, done: false };
const receipt = applyJobPayment(state, gig, 1.09);
assert(receipt, 'first payment succeeds');
assert.strictEqual(state.wallet, 13.59);
assert.strictEqual(state.energy, 80);
assert.strictEqual(applyJobPayment(state, gig, 1.09), null, 'duplicate submit does not pay');
const reloaded = JSON.parse(JSON.stringify(state));
assert.strictEqual(receiptForGig(reloaded, { name: 'Create a meme', cost: 20, done: false }).id, receipt.id);
assert.strictEqual(applyJobPayment(reloaded, { name: 'Create a meme', cost: 20, done: false }, 1.09), null);
assert.strictEqual(reloaded.wallet, 13.59, 'reload does not pay twice');

// Human feedback, no raw receipt id exposed.
const text = humanReceiptText(receipt);
assert(text.includes('Paid: Create a meme +1.09 Cash, -20% energy.'));
assert(text.includes('Wallet: 13.59 Cash.'));
assert(text.includes('Receipt saved for Day 1.'));
assert(!text.includes(receipt.id), 'raw receipt id stays out of player feedback');

// Persistent inline success + duplicate guard wiring.
for (const marker of [
  'Meme submitted',
  'dataset.memeSuccess="true"',
  'dataset.receiptStatus = "paid"',
  'draft.submitting=true',
  'submit.disabled=true',
  '{deferReopen:true}',
  'Submitting again will not pay twice.',
  'No second payout for the same gig.',
]) assert(html.includes(marker), marker);
assert(!html.includes('toast("Receipt " + receipt.id'), 'old raw-id toast removed');
assert(!html.includes('closeModal();completeGig(gig,1,{day:S.day,jobId:gig.id'), 'meme success no longer closes before feedback');

console.log('meme-feedback.test.cjs: all assertions passed');
