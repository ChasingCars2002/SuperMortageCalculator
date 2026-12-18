// Annual inputs are percentage points. Mortgage APR is nominal, investment
// returns and appreciation are effective annual rates. Keep full precision
// until display to avoid accumulating rounding errors over 360 payments.
function project(s) {
  const down = s.price * s.down / 100;
  const loan = s.price - down;
  const rate = s.apr / 1200;
  const term = s.term * 12;
  const payment = rate ? loan * rate / -Math.expm1(-term * Math.log1p(rate)) : loan / term;
  const growth = (1 + s.returns / 100) ** (1 / 12);
  const purchaseFees = s.price * s.closing / 100;
  const upkeep = s.price * s.maintenance / 1200;
  const overhead = s.tax / 12 + s.insurance / 12 + s.hoa + upkeep;
  const pmi = loan * s.pmi / 1200;
  let balance = loan;
  let renter = down + purchaseFees;
  let owner = 0;
  let totalInterest = 0;
  let invested = renter;
  let first;
  const years = [];

  function snapshot(year) {
    const value = s.price * (1 + s.appreciation / 100) ** year;
    const sellingFees = value * s.sale / 100;
    const equity = value - sellingFees - balance;
    years.push({ year, value, sellingFees, balance, equity, owner, invested,
      totalInterest, buy: equity + owner, rent: renter });
  }
  snapshot(0);
  for (let month = 1; month <= s.years * 12; month++) {
    const rent = s.rent * (1 + s.rentGrowth / 100) ** Math.floor((month - 1) / 12);
    const insurance = balance > 0.8 * s.price ? pmi : 0;
    const interest = balance * rate;
    const installment = month <= term ? payment : 0;
    const cost = installment + overhead + insurance;
    const gap = cost - rent;
    if (month === 1) first = { payment, insurance, upkeep, cost, gap, down, purchaseFees };
    totalInterest += interest;
    balance = month >= term ? 0 : Math.max(0, balance + interest - installment);

    // Same initial funds and monthly budget. Whichever household spends
    // less invests the difference at month-end, including after payoff.
    renter = renter * growth + Math.max(gap, 0);
    owner = owner * growth + Math.max(-gap, 0);
    invested += Math.max(gap, 0);
    if (month % 12 === 0) snapshot(month / 12);
  }
  return { years, first, last: years.at(-1) };
}

if (typeof module !== "undefined") module.exports = { project };
