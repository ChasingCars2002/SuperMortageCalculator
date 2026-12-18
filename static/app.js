"use strict";

const $ = id => document.getElementById(id);
const currency = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0
});
const money = n => currency.format(Math.round(n) || 0);
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme-toggle").setAttribute("aria-pressed", dark);
}

try {
  setTheme(localStorage.getItem("theme") === "dark");
} catch {
  setTheme(false);
}
$("theme-toggle").onclick = () => {
  setTheme(document.documentElement.dataset.theme !== "dark");
  try {
    localStorage.setItem("theme", document.documentElement.dataset.theme);
  } catch {
    // Private browsing can disable persistent preferences.
  }
};

const form = $("calc-form");
const costFields = [
  ["tax", "Annual property tax", 6000, "$"],
  ["insurance", "Annual home insurance", 1500, "$"],
  ["hoa", "Monthly HOA fees", 0, "$"],
  ["maintenance", "Annual upkeep (% of price)", 1, "%"],
  ["pmi", "Annual PMI (% of loan)", 0.5, "%"],
  ["closing", "Purchase fees (% of price)", 2, "%"],
  ["sale", "Selling fees (% of sale price)", 5, "%"]
];
$("cost-inputs").innerHTML = costFields.map(([key, label, value, unit]) =>
  `<div class="field"><label for="${key}">${label}</label>
   <div class="input">${unit === "$" ? "$" : ""}<input id="${key}" inputmode="decimal" value="${value}">${unit === "%" ? "%" : ""}</div></div>`
).join("");

const limits = {
  price:[1, 100000000], down:[0, 100], apr:[0, 50], rent:[0, 1000000],
  appreciation:[-50, 50], rentGrowth:[-50, 50], returns:[-50, 50],
  tax:[0, 10000000], insurance:[0, 10000000], hoa:[0, 1000000],
  maintenance:[0, 100], pmi:[0, 100], closing:[0, 100], sale:[0, 100]
};
const sliders = ["price", "down", "rent"];
const horizons = Array.from(document.querySelectorAll("[data-years]"));
let horizon = 20;
let scenario;
let projection;
let estimate;

function readValue(key) {
  const raw = $(key).value.replaceAll(",", "").trim();
  const [min, max] = limits[key];
  const value = Number(raw);
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw) || value < min || value > max) return null;
  return value;
}

function formatField(key) {
  const value = readValue(key);
  if (value !== null) $(key).value = value.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

function useZip() {
  const zip = $("zip").value;
  estimate = localEstimate(zip, NEARBY);
  $("place").textContent = estimate.place || "";
  $("appreciation").value = estimate.percent;
  if (zip.length !== 5) $("place").textContent = "Enter 5 digits";
}

function refreshInputs(s) {
  const custom = estimate.percent !== s.appreciation;
  $("local").hidden = !custom;
  const area = estimate.source === s.zip ? "ZIP estimate" :
    estimate.source ? "Near " + estimate.source : "Default rate";
  $("estimate").innerHTML = `<b>${s.appreciation}%</b> annual appreciation · ${custom ? "Custom" : area}`;
  $("down-value").textContent = money(s.price * s.down / 100);
  for (const key of sliders) {
    const slider = $(key + "-slider");
    if (s[key] > Number(slider.max)) slider.max = Math.ceil(s[key] / slider.step) * slider.step;
    if (s[key] < Number(slider.min)) slider.min = 0;
    slider.value = s[key];
    const percent = (slider.value - slider.min) / (slider.max - slider.min) * 100;
    slider.style.setProperty("--fill", percent + "%");
    slider.setAttribute("aria-valuetext", key === "down" ? slider.value + "%" : money(slider.value));
  }
  for (const button of horizons) {
    button.setAttribute("aria-pressed", Number(button.dataset.years) === horizon);
  }
}

function amounts(id, rows) {
  $(id).innerHTML = rows.map(([label, value]) =>
    `<dt>${label}</dt><dd>${money(value)}</dd>`).join("");
}

function render() {
  const s = scenario;
  const { first, last, years } = projection;
  const diff = Math.round(last.buy) - Math.round(last.rent);
  $("buy-value").textContent = money(last.buy);
  $("rent-value").textContent = money(last.rent);
  $("verdict").parentElement.classList.toggle("orange", diff < 0);
  $("verdict").innerHTML = diff === 0 ? `Both options are even after ${s.years} years.` :
    `<b>${diff > 0 ? "Buying" : "Renting + investing"}</b> puts you <b>${money(Math.abs(diff))} ahead</b> after ${s.years} years.`;
  $("quick").classList.toggle("negative", diff < 0);
  $("quick").firstElementChild.textContent = diff === 0 ? "Even at year " + s.years :
    `${diff > 0 ? "Buying" : "Renting"} leads by ${money(Math.abs(diff))} in year ${s.years}`;
  drawChart(years);
  const max = Math.max(first.cost, s.rent, 1);
  $("monthly-buy").textContent = money(first.cost);
  $("monthly-rent").textContent = money(s.rent);
  $("buy-bar").style.width = first.cost / max * 100 + "%";
  $("rent-bar").style.width = s.rent / max * 100 + "%";
  $("saving").innerHTML = Math.abs(first.gap) < 0.5 ? "Both options cost the same in month one." :
    `${first.gap > 0 ? "Renting" : "Buying"} frees up <b>${money(Math.abs(first.gap))}</b> to invest in the S&amp;P 500 in month one.`;
  amounts("expenses", [
    ["Principal and interest", first.payment], ["Property tax", s.tax / 12],
    ["Home insurance", s.insurance / 12], ["HOA fees", s.hoa],
    ["Private mortgage insurance", first.insurance], ["Upkeep", first.upkeep],
    ["Total cost of owning", first.cost]
  ]);
  $("breakdown-title").textContent = "After " + s.years + " years";
  amounts("equity", [
    ["Projected home value", last.value], ["Remaining mortgage", -last.balance],
    ["Selling fees", -last.sellingFees], ["Net sale proceeds", last.equity],
    ["Owner’s investments", last.owner], ["Buying net worth", last.buy]
  ]);
  amounts("portfolio", [
    ["Down payment invested", first.down], ["Purchase fees invested", first.purchaseFees],
    ["Monthly contributions combined", last.invested - first.down - first.purchaseFees],
    ["Investment growth", last.rent - last.invested], ["Renting net worth", last.rent]
  ]);
  if ($("yearly").open) renderTable();
}

function renderTable() {
  $("year-rows").innerHTML = projection.years.map(y =>
    `<tr><th scope="row">${y.year}</th><td>${money(y.value)}</td><td>${money(y.balance)}</td><td>${money(y.buy)}</td><td>${money(y.rent)}</td></tr>`
  ).join("");
}

function calculate() {
  const s = { zip: $("zip").value, term: Number($("term").value), years: horizon };
  let invalid = null;
  for (const key of Object.keys(limits)) {
    s[key] = readValue(key);
    $(key).setAttribute("aria-invalid", s[key] === null);
    if (s[key] === null) invalid ||= key;
  }
  $("error").textContent = invalid ?
    `Enter ${$(invalid).labels[0].textContent.toLowerCase()} between ${limits[invalid][0]} and ${limits[invalid][1]}. Showing the last valid projection.` : "";
  $("share-button").disabled = Boolean(invalid) || !/^\d{5}$/.test(s.zip);
  $("summary-error").textContent = $("error").textContent;
  if (invalid) {
    $("quick").firstElementChild.textContent = $("error").textContent.split(". ")[0];
    return;
  }
  scenario = s;
  refreshInputs(s);
  projection = project(s);
  render();
}

function loadScenario() {
  const params = new URLSearchParams(location.hash.slice(1));
  form.reset();
  $("price-slider").min = 50000;
  $("price-slider").max = 1500000;
  $("rent-slider").max = 6500;
  if (/^\d{5}$/.test(params.get("zip"))) $("zip").value = params.get("zip");
  useZip();
  horizon = horizons.some(b => b.dataset.years === params.get("years")) ? Number(params.get("years")) : 20;
  if (Array.from($("term").options).some(o => o.value === params.get("term"))) $("term").value = params.get("term");
  for (const key of Object.keys(limits)) {
    const fallback = $(key).value;
    if (params.has(key)) $(key).value = params.get(key);
    if (readValue(key) === null) $(key).value = fallback;
    formatField(key);
  }
  calculate();
}

form.addEventListener("submit", event => event.preventDefault());
form.addEventListener("input", ({ target }) => {
  if (target.type === "range") {
    const key = target.id.split("-")[0];
    $(key).value = target.value;
    formatField(key);
  }
  if (target.id === "zip") {
    target.value = target.value.replace(/\D/g, "");
    useZip();
  }
  calculate();
});
form.addEventListener("focusout", ({ target }) => {
  if (Object.hasOwn(limits, target.id)) {
    formatField(target.id);
    calculate();
  }
});
form.querySelector('[type="reset"]').onclick = event => {
  event.preventDefault();
  history.replaceState(null, "", location.pathname + location.search);
  loadScenario();
};
$("local").onclick = () => { useZip(); calculate(); };
$("edit-costs").onclick = () => {
  $("costs").open = true;
  $("costs").scrollIntoView({block:"center"});
  $("tax").focus({preventScroll:true});
};
horizons.forEach(button => button.onclick = () => {
  horizon = Number(button.dataset.years);
  calculate();
});
$("yearly").ontoggle = () => { if ($("yearly").open) renderTable(); };
$("about").onclick = () => $("method").showModal();
$("share-button").onclick = () => {
  const link = new URL(location.href);
  link.hash = new URLSearchParams(scenario);
  $("link").value = link.href;
  $("copied").textContent = "";
  $("sharing").showModal();
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("link").value);
    $("copied").textContent = "Copied!";
  } catch {
    $("link").select();
    $("copied").textContent = "Select Copy on your device.";
  }
};
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclick = e => {
    const rect = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right ||
      e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close();
  };
});
$("quick").onclick = e => {
  e.preventDefault();
  $("results").scrollIntoView();
};
new IntersectionObserver(([entry]) => {
  $("quick").hidden = entry.boundingClientRect.top < innerHeight - 110;
}, { rootMargin: "0px 0px -110px 0px" }).observe($("results"));
window.addEventListener("hashchange", loadScenario);
if (matchMedia("(max-width:760px)").matches) form.querySelector("details").open = false;
loadScenario();
new ResizeObserver(() => drawChart(projection.years)).observe($("plot"));
