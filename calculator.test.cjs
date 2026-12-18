const { test } = require("node:test");
const assert = require("node:assert/strict");
const { project } = require("./static/calculator.js");
const { localEstimate } = require("./static/cagr-data.js");

const base = {
  price: 120000, down: 0, apr: 0, term: 10, tax: 0, insurance: 0,
  maintenance: 0, hoa: 0, pmi: 0, closing: 0, sale: 0, appreciation: 0,
  rent: 800, rentGrowth: 0, returns: 0, years: 5
};
function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.01, actual + " vs " + expected);
}

test("the renter invests the positive monthly gap, the owner builds equity", () => {
  const { first, last } = project(base);
  assert.equal(first.gap, 200);
  assert.equal(last.buy, 60000);
  assert.equal(last.balance, 60000);
  assert.equal(last.rent, 12000);
});

test("mortgage payment and balance follow standard amortization", () => {
  const { first, years, last } = project({...base, price:500000, down:20, apr:6.5, term:30, years:30});
  close(first.payment, 2528.27);
  const r = .065 / 12;
  close(years[20].balance, first.payment * (1 - (1 + r) ** -120) / r);
  assert.equal(last.balance, 0);
  close(last.totalInterest, 360 * first.payment - 400000);
});

test("initial cash is equal and gains use effective annual rates", () => {
  const { years, last } = project({...base, down: 20, closing:2, sale:5, returns:8, appreciation:4});
  assert.equal(years[0].rent, 26400);
  assert.equal(years[0].buy, 18000);
  close(last.rent, 26400 * 1.08 ** 5);
  close(last.buy, 120000 * 1.04 ** 5 * .95 - 48000);
});

test("investments compound before each new deposit", () => {
  const { last } = project({...base, returns: 10});
  close(last.rent, 200 * (1.1 ** 5 - 1) / (1.1 ** (1/12) - 1));
});

test("rent growth and payoff can reverse which household saves", () => {
  const { years, last } = project({...base, rentGrowth: 50, years: 11});
  close(years[1].rent, 2400);
  close(years[2].rent, 2400);
  close(years[2].owner, 2400);
  close(last.owner - years[10].owner, 12 * 800 * 1.5 ** 10);
});

test("PMI stops at 80% LTV and other costs continue after payoff", () => {
  const { first, years, last } = project({...base, pmi:1, insurance:1200,
    tax:1200, maintenance:1, hoa:100, years:11});
  assert.equal(first.cost, 1500);
  close(years[2].rent, 700 * 24);
  close(years[3].rent - years[2].rent, 600 * 12);
  close(last.owner, 400 * 12);
});

test("all-cash purchase, negative market returns and falling home prices", () => {
  const { first, last } = project({...base, down:100, rent:0, returns:-10, appreciation:-5});
  assert.equal(first.payment, 0);
  close(last.rent, 120000 * .9 ** 5);
  close(last.buy, 120000 * .95 ** 5);
});

test("ZIP rates distinguish exact, nearby, and fallback estimates", () => {
  const nearby = { "78799": ["Austin, TX", "78701"] };
  assert.equal(localEstimate("78701", nearby).percent, 6.2);
  assert.equal(localEstimate("02108", nearby).percent, 5.7);
  assert.equal(localEstimate("78799", nearby).source, "78701");
  assert.equal(localEstimate("00000", nearby).source, undefined);
  assert.equal(localEstimate("00000", nearby).percent, 4);
});
