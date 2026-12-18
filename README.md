# Super Mortgage Calculator

Compare buying a home with renting and investing the difference in an S&P 500 fund. The interactive calculator runs entirely in the browser. Share links store the scenario in the URL fragment. Only the theme preference persists in local storage.

## Run the site

Serve the repository root with `python -m http.server 5000 --bind 127.0.0.1` for local development. For a static deployment, serve `index.html` and `static/` together. No build step, API key or external data request is needed. The GitHub Pages workflow deploys on pushes to `main`.

Run the browser model tests with `node --test calculator.test.cjs` using Node 20 or later.

## How the comparison works

- Both households start with the down payment plus purchase fees. The renter invests that entire amount. The buyer pays the fees and takes a fixed-rate mortgage for the remaining home price.
- Each month, the household with lower costs invests the difference at month-end. Costs include principal and interest, property tax, insurance, maintenance, HOA and applicable PMI. PMI ends at 80% of the original value. After payoff the other ownership expenses continue. Rent rises once a year.
- Home value and investments grow at user-adjustable effective annual rates. Investment growth compounds monthly. The chart compares net sale proceeds plus the owner's investments with the renter's portfolio. Sale proceeds subtract both outstanding debt and selling fees.
- Figures are nominal and pre-tax. The model excludes tax deductions, investment fees, moving costs, renter’s insurance and volatility. Growth assumptions are illustrative.

## ZIP estimates

The original `static/cagr-data.js` provides 260 illustrative estimates based on 2020–2025 metro trends. These are approximate, not observed ZIP-level returns. Nearby areas use the nearest covered ZIP centroid within about 15 miles in the same state. The UI identifies proxy ZIPs, labels the 4% fallback, and allows overrides. The combined lookup covers 4,225 ZIPs.

To refresh the nearby lookup, extract the `zipcodes@8.0.0` npm package outside the checkout, then run the following from the repository root.

```bash
node scripts/nearby.cjs /absolute/path/to/package/lib/codes.js > static/nearby.js
```

The ZIP location data and DM Sans font licenses are included in `static/`.

## Python tools

Flask serves the same calculator page. The existing Python CLI and POST endpoint at `/api/calculate` retain their original reference model, with separate appreciation assumptions, fixed PMI and rent steps every three years. The figures below apply to that CLI demo.

## Quick Start

```bash
pip install -r requirements.txt
python app.py
```

Then open **http://localhost:5000** in your browser.

## Run Tests

```bash
python -m unittest test_calculator.py -v
```

## CLI Demo (no server)

```bash
python super_mortgage_calculator.py
```

Runs the reference test case: $500k home, 20% down, 6.5%, $2,000/mo rent.

## Reference Output (test case)

| Metric | Value |
|--------|-------|
| Monthly PITI | $3,403.27 |
| Total Interest (30yr) | $510,179.81 |
| Home Value in 30yr (ZIP 78701) | $2,954,143.05 |
| SPY Portfolio at 30yr | $4,432,807.28 |
