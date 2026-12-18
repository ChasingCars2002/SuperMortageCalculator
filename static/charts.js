const compact = new Intl.NumberFormat("en-US", {
  notation: "compact", style: "currency", currency: "USD", maximumFractionDigits: 2
});

function drawChart(years) {
  const svg = document.getElementById("chart");
  const tooltip = document.getElementById("tooltip");
  tooltip.hidden = true;
  const { width, height } = svg.getBoundingClientRect();
  const values = years.flatMap(y => [y.buy, y.rent]);
  const peak = Math.max(1, ...values);
  const floor = Math.min(0, ...values);
  const raw = (peak - floor) / 5;
  const scale = 10 ** Math.floor(Math.log10(raw));
  const step = scale * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * scale >= raw);
  const min = Math.floor(floor / step) * step;
  const max = Math.ceil(peak / step) * step;
  const left = width < 400 ? 54 : 65;
  const right = width - 15;
  const bottom = height - 35;
  const x = i => left + (right - left) * i / (years.length - 1);
  const y = value => bottom - (bottom - 14) * (value - min) / (max - min);
  const lines = [];
  for (let tick = min; tick <= max + step / 10; tick += step) {
    const pos = y(tick);
    lines.push(`<path d="M${left} ${pos}H${right}" stroke="#dce5e3" stroke-width="1" stroke-dasharray="${tick ? "4 5" : "none"}"/>
      <text x="${left - 11}" y="${pos + 4}" text-anchor="end">${compact.format(tick)}</text>`);
  }
  const interval = (years.length - 1) / 5;
  for (const {year} of years) {
    if (year % interval && year !== years.length - 1) continue;
    if (year && year !== years.length - 1 && x(year) > right - 46) continue;
    lines.push(`<text x="${x(year)}" y="${bottom + 25}" text-anchor="middle">${year ? "Yr " + year : "Today"}</text>`);
  }
  const colors = ["buy", "rent"];
  for (const key of colors) {
    const color = "var(--" + key + ")";
    const path = "M" + years.map(d => x(d.year) + " " + y(d[key])).join("L");
    const end = y(years.at(-1)[key]);
    lines.push(`<defs><linearGradient id="${key}Fade" x2="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".15"/>
        <stop offset="1" stop-color="${color}" stop-opacity=".01"/>
      </linearGradient></defs>
      <path d="${path}V${bottom}H${left}Z" fill="url(#${key}Fade)"/>
      <path d="${path}" stroke="${color}" stroke-width="3.25"/>
      <circle cx="${right}" cy="${end}" r="9" fill="${color}" opacity=".14"/>
      <circle cx="${right}" cy="${end}" r="5.4" fill="${color}" stroke="#fff" stroke-width="2"/>`);
  }
  svg.innerHTML = lines.join("") + `<g visibility="hidden">
    <path d="M0 14V${bottom}" stroke="#657d80" stroke-width="1" stroke-dasharray="3 4"/>
    <circle r="5" fill="var(--buy)" stroke="white"/><circle r="5" fill="var(--rent)" stroke="white"/>
    </g>`;
  const focus = svg.lastElementChild;
  function hover(event) {
    const offset = event.clientX - svg.getBoundingClientRect().left;
    const index = Math.round((offset - left) / (right - left) * (years.length - 1));
    const point = years[Math.min(years.length - 1, Math.max(0, index))];
    const pos = x(point.year);
    focus.setAttribute("visibility", "visible");
    focus.setAttribute("transform", `translate(${pos},0)`);
    colors.forEach((key, i) => focus.children[i + 1].setAttribute("cy", y(point[key])));
    tooltip.innerHTML = `<b>${point.year ? "Year " + point.year : "Today"}</b><br>
      Buying ${money(point.buy)}<br>Renting ${money(point.rent)}`;
    tooltip.hidden = false;
    const w = tooltip.offsetWidth;
    tooltip.style.left = Math.max(0, pos + w + 16 < width ? pos + 12 : pos - w - 12) + "px";
    tooltip.style.top = "6px";
  }
  svg.onpointerdown = svg.onpointermove = hover;
  svg.onpointerleave = svg.onpointercancel = () => {
    tooltip.hidden = true;
    focus.setAttribute("visibility", "hidden");
  };
}
