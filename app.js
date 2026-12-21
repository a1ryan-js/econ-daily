// Renders data/news.json into the page. No libraries needed.

const GLOSSARY = {
  "inflation": "How fast prices in the shops are going up. 3% inflation means something that cost £100 a year ago now costs about £103.",
  "interest rate": "The cost of borrowing money, or the reward for saving it, shown as a percentage per year.",
  "Bank Rate": "The Bank of England's main interest rate. High-street banks follow it when setting mortgage and savings rates.",
  "Bank of England": "The UK's central bank. It sets interest rates to try to keep inflation around 2%.",
  "central bank": "A country's main bank (like the Bank of England). It sets interest rates and looks after the money system.",
  "GDP": "Gross Domestic Product: the total value of everything a country produces. It's the main measure of the size of the economy.",
  "recession": "When the economy shrinks for six months or more in a row. It often means job losses.",
  "growth": "When the economy produces more than before. It usually means more jobs and rising pay.",
  "unemployment": "The share of people who want a job but can't find one.",
  "wages": "What people are paid for work.",
  "tariff": "A tax on goods brought in from another country. It usually makes those goods dearer.",
  "tariffs": "Taxes on goods brought in from another country. They usually make those goods dearer.",
  "bonds": "IOUs that governments and companies sell to borrow money. Investors get paid interest.",
  "gilts": "UK government bonds: how the government borrows money from investors.",
  "bond yields": "The interest investors earn on bonds. Rising yields mean borrowing is getting more expensive.",
  "yields": "The interest investors earn on bonds or shares.",
  "FTSE 100": "A measure of how the 100 biggest companies on the London Stock Exchange are doing.",
  "shares": "Small pieces of ownership in a company that people can buy and sell.",
  "stock market": "Where shares in companies are bought and sold.",
  "sterling": "Another name for the British pound (£).",
  "monetary policy": "Decisions a central bank makes about interest rates and the money supply.",
  "fiscal": "To do with government taxes and spending.",
  "borrowing": "Money the government (or a person) takes on as debt and must pay back.",
  "deficit": "When a government spends more than it collects in taxes in a year.",
  "Federal Reserve": "The central bank of the United States, often called 'the Fed'.",
  "ECB": "The European Central Bank: it sets interest rates for countries that use the euro.",
  "cost of living": "How much it costs to pay for everyday essentials like food, energy and rent.",
  "productivity": "How much is produced for each hour worked. Higher productivity lets pay rise without pushing up prices.",
  "mortgage": "A loan used to buy a home, paid back over many years.",
  "exchange rate": "How much of one currency you get for another, e.g. how many dollars £1 buys.",
};

const TOPIC_STYLE = {
  rates: { label: "Interest rates", from: "#3a56d4", to: "#6c3ad4", icon: '<path d="M18 8 6 20M7 8.5a1.5 1.5 0 1 0 0-.01M17 19.5a1.5 1.5 0 1 0 0-.01" stroke-width="2.2"/>' },
  prices: { label: "Prices", from: "#ef476f", to: "#f78c6b", icon: '<path d="M3 12V4h8l10 10-8 8z" stroke-width="2"/><circle cx="7.5" cy="8" r="1.5"/>' },
  jobs: { label: "Jobs & pay", from: "#118ab2", to: "#06d6a0", icon: '<rect x="3" y="7" width="18" height="13" rx="2" stroke-width="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" stroke-width="2"/>' },
  growth: { label: "Economy", from: "#0a7d78", to: "#2ec4b6", icon: '<path d="M3 20h18M5 16l5-5 4 3 6-7" stroke-width="2.2"/><path d="M15 7h5v5" stroke-width="2.2"/>' },
  tax: { label: "Tax & spending", from: "#5f3dc4", to: "#9775fa", icon: '<path d="M4 21V10M9 21V10M15 21V10M20 21V10M2 21h20M12 3l10 5H2z" stroke-width="2"/>' },
  trade: { label: "Trade", from: "#d9480f", to: "#f59f00", icon: '<path d="M2 17h20l-2 4H4zM5 17V9h6v8M13 17V6h6v11" stroke-width="2"/>' },
  energy: { label: "Energy", from: "#e67700", to: "#fcc419", icon: '<path d="M13 2 4 14h7l-1 8 9-12h-7z" stroke-width="2"/>' },
  housing: { label: "Housing", from: "#c2255c", to: "#f06595", icon: '<path d="M3 11 12 3l9 8M5 9v12h14V9M10 21v-6h4v6" stroke-width="2"/>' },
  markets: { label: "Markets", from: "#1864ab", to: "#4dabf7", icon: '<path d="M6 4v16M6 8h-2v6h2M12 6v12M12 9h-2v5h2M18 3v15M18 6h-2v8h2" stroke-width="2"/>' },
  money: { label: "Currency", from: "#2b8a3e", to: "#69db7c", icon: '<circle cx="12" cy="12" r="9" stroke-width="2"/><path d="M15 8.5a3 3 0 0 0-5 2V16h5M8.5 13h4" stroke-width="2"/>' },
  business: { label: "Business", from: "#343a40", to: "#868e96", icon: '<path d="M4 21V7l6-4v18M10 21V10l10 4v7M2 21h20" stroke-width="2"/>' },
};

const $ = (s, el = document) => el.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmtDate = (d, opts) => new Date(d).toLocaleDateString("en-GB", opts);
const monthLabel = (ym) => fmtDate(ym + "-01", { month: "short", year: "numeric" });

function ago(iso) {
  const h = (Date.now() - Date.parse(iso)) / 36e5;
  if (h < 1) return "Just now";
  if (h < 24) return `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

// Wrap the first mention of each glossary word in a tappable explainer.
const termKeys = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
function withTerms(text, used) {
  let html = esc(text);
  for (const k of termKeys) {
    if (used.has(k.toLowerCase())) continue;
    const re = new RegExp(`(^|[^\\w>])(${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=[^\\w<]|$)`, k === k.toUpperCase() ? "" : "i");
    let hit = false;
    html = html.replace(re, (m, pre, word) => {
      hit = true;
      return `${pre}<button type="button" class="term" data-term="${esc(k)}">${word}</button>`;
    });
    if (hit) used.add(k.toLowerCase());
  }
  return html;
}

function topicArt(topic) {
  const t = TOPIC_STYLE[topic] || TOPIC_STYLE.business;
  return `<div class="art" style="background:linear-gradient(135deg,${t.from},${t.to})">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t.icon}</svg></div>`;
}

function storyCard(s, i) {
  const t = TOPIC_STYLE[s.topic] || TOPIC_STYLE.business;
  const used = new Set();
  const img = s.image
    ? `<img src="${esc(s.image)}" alt="" loading="${i < 2 ? "eager" : "lazy"}" referrerpolicy="no-referrer" data-topic="${esc(s.topic)}">`
    : topicArt(s.topic);
  return `<article class="story${i === 0 ? " lead" : ""}">
    <div class="media">${img}<span class="topic">${esc(t.label)}</span></div>
    <div class="body">
      <h3>${esc(s.headline)}</h3>
      <p class="summary">${withTerms(s.summary, used)}</p>
      <p class="why"><b>Why it matters</b>${withTerms(s.why, used)}</p>
      <div class="meta"><span><span class="src">${esc(s.source)}</span> · ${ago(s.published)}</span>
        <a href="${esc(s.link)}" target="_blank" rel="noopener">Read the full story →</a></div>
    </div>
  </article>`;
}

function renderStories(el, list) {
  el.innerHTML = list?.length
    ? list.map(storyCard).join("")
    : `<p class="empty">No stories could be fetched this morning. Check back later.</p>`;
}

// ------------------------------------------------------------------ tiles
const last = (arr) => arr?.[arr.length - 1];
const yearAgo = (arr) => arr?.[arr.length - 13];

function tiles(data) {
  const out = [];
  const rate = last(data.boe?.bankRate);
  if (rate) {
    const prev = yearAgo(data.boe.bankRate);
    const diff = prev ? rate[1] - prev[1] : 0;
    out.push({ label: "Bank of England interest rate", value: `${rate[1].toFixed(2)}%`, accent: "var(--series-1)",
      change: prev ? (diff === 0 ? "Same as a year ago" : `${diff < 0 ? "▼ Down" : "▲ Up"} ${Math.abs(diff).toFixed(2)} points in a year`) : "",
      meaning: "Sets the tone for mortgage and savings rates." });
  }
  const cpi = last(data.cpi);
  if (cpi) {
    out.push({ label: `UK inflation (${monthLabel(cpi[0])})`, value: `${cpi[1].toFixed(1)}%`, accent: "var(--series-2)",
      change: cpi[1] > 2 ? `▲ ${(cpi[1] - 2).toFixed(1)} points above the 2% target` : cpi[1] < 2 ? `▼ Below the 2% target` : "Right on the 2% target",
      meaning: `Prices are ${cpi[1].toFixed(1)}% higher than a year earlier.` });
  }
  for (const [key, sym, name] of [["usd", "$", "US dollars"], ["eur", "€", "euros"]]) {
    const p = last(data.boe?.[key]);
    if (!p) continue;
    const prev = yearAgo(data.boe[key]);
    const pct = prev ? ((p[1] / prev[1] - 1) * 100) : 0;
    out.push({ label: `What £1 buys in ${name}`, value: `${sym}${p[1].toFixed(2)}`, accent: key === "usd" ? "var(--series-3)" : "#6a4ce2",
      change: prev ? `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(1)}% vs a year ago` : "",
      meaning: pct >= 0 ? "A stronger pound makes trips abroad cheaper." : "A weaker pound makes trips abroad dearer." });
  }
  $("#tiles").innerHTML = out.length
    ? out.map((t) => `<div class="tile" style="--accent:${t.accent}"><div class="label">${esc(t.label)}</div><div class="value">${esc(t.value)}</div><div class="change">${esc(t.change)}</div><p class="meaning">${esc(t.meaning)}</p></div>`).join("")
    : `<p class="empty">Today's figures aren't available yet.</p>`;
}

// ------------------------------------------------------------- line chart
const NS = "http://www.w3.org/2000/svg";
function lineChart(el, { title, sub, series, unit = "%", source }) {
  series = series.filter((s) => s.points?.length);
  if (!series.length) { el.hidden = true; return; }
  const W = 620, H = 300, m = { l: 40, r: 96, t: 12, b: 30 };
  const months = [...new Set(series.flatMap((s) => s.points.map((p) => p[0].slice(0, 7))))].sort();
  const maps = series.map((s) => new Map(s.points.map(([d, v]) => [d.slice(0, 7), v])));
  const vals = series.flatMap((s) => s.points.map((p) => p[1]));
  const lo = Math.min(0, Math.floor(Math.min(...vals))), hi = Math.ceil(Math.max(...vals) * 1.05);
  const x = (i) => m.l + (i / Math.max(1, months.length - 1)) * (W - m.l - m.r);
  const y = (v) => m.t + (1 - (v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
  const step = hi - lo > 8 ? 2 : 1;

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><g class="axis">`;
  for (let v = lo; v <= hi; v += step) svg += `<line class="gridline" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}${unit}</text>`;
  months.forEach((mo, i) => { if (mo.endsWith("-01")) svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${mo.slice(0, 4)}</text>`; });
  svg += `</g>`;
  const ends = [];
  series.forEach((s, si) => {
    const pts = months.map((mo, i) => (maps[si].has(mo) ? [x(i), y(maps[si].get(mo))] : null)).filter(Boolean);
    svg += `<path class="series" stroke="${s.color}" d="M${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join("L")}"/>`;
    const lp = pts[pts.length - 1];
    ends.push({ y: lp[1], x: lp[0], s, v: last(s.points)[1] });
  });
  // Direct labels at line ends, nudged apart so they never overlap.
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  for (const e of ends) svg += `<circle cx="${e.x}" cy="${y(e.v)}" r="4" fill="${e.s.color}" class="dot"/><text class="end-label" x="${W - m.r + 8}" y="${e.y + 4}">${esc(e.s.name)} ${+e.v.toFixed(2)}${unit}</text>`;
  svg += `<g class="hover" visibility="hidden"><line class="cross" y1="${m.t}" y2="${H - m.b}"/>${series.map((s) => `<circle r="5" fill="${s.color}" class="dot"/>`).join("")}</g>`;
  svg += `<rect class="hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}"/></svg>`;

  const legend = series.length > 1 ? `<div class="legend">${series.map((s) => `<span style="--c:${s.color}">${esc(s.name)}</span>`).join("")}</div>` : "";
  const table = `<details class="table-view"><summary>Show the numbers</summary><div class="table-scroll"><table><thead><tr><th>Month</th>${series.map((s) => `<th>${esc(s.name)}</th>`).join("")}</tr></thead><tbody>${months.slice().reverse().map((mo) => `<tr><td>${monthLabel(mo)}</td>${maps.map((mp) => `<td>${mp.has(mo) ? mp.get(mo) + unit : "–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  el.innerHTML = `<h3>${esc(title)}</h3><p class="sub">${sub}</p>${legend}<div class="chart">${svg}<div class="chart-tip" hidden></div></div>${table}<p class="source-line">Source: ${esc(source)}</p>`;

  // Hover / touch: crosshair + tooltip with every series' value that month.
  const root = $("svg", el), hover = $(".hover", root), tip = $(".chart-tip", el), cross = $(".cross", hover), dots = hover.querySelectorAll("circle");
  const move = (ev) => {
    const r = root.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(months.length - 1, Math.round(((px - m.l) / (W - m.l - m.r)) * (months.length - 1))));
    const mo = months[i];
    hover.setAttribute("visibility", "visible");
    cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i));
    let rows = `<b>${monthLabel(mo)}</b>`;
    series.forEach((s, si) => {
      const v = maps[si].get(mo);
      dots[si].setAttribute("visibility", v == null ? "hidden" : "visible");
      if (v != null) { dots[si].setAttribute("cx", x(i)); dots[si].setAttribute("cy", y(v)); rows += `<br><i style="--c:${s.color}"></i>${esc(s.name)}: ${v}${unit}`; }
    });
    tip.innerHTML = rows; tip.hidden = false;
    tip.style.left = `${(x(i) / W) * r.width}px`;
    tip.style.top = `${(m.t / H) * r.height + 10}px`;
  };
  const leave = () => { hover.setAttribute("visibility", "hidden"); tip.hidden = true; };
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerdown", move);
  root.addEventListener("pointerleave", leave);
}

// --------------------------------------------- currency change bar chart
function fxChart(el, boe) {
  const rows = [["usd", "US dollar", "$"], ["eur", "Euro", "€"], ["jpy", "Japanese yen", "¥"]]
    .map(([k, name, sym]) => {
      const now = last(boe?.[k]), then = yearAgo(boe?.[k]);
      return now && then ? { name, sym, now: now[1], pct: (now[1] / then[1] - 1) * 100 } : null;
    })
    .filter(Boolean);
  if (!rows.length) { el.hidden = true; return; }
  const W = 620, rowH = 62, H = rows.length * rowH + 20, mid = 390, scale = 170 / Math.max(5, ...rows.map((r) => Math.abs(r.pct)));
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Change in the value of the pound over the last year"><line x1="${mid}" x2="${mid}" y1="0" y2="${H}" stroke="var(--ink-2)" stroke-width="1"/>`;
  rows.forEach((r, i) => {
    const yy = 10 + i * rowH, w = Math.abs(r.pct) * scale, up = r.pct >= 0;
    const x0 = up ? mid : mid - w;
    svg += `<g class="bar-row"><title>${r.name}: ${r.pct.toFixed(1)}%</title>
      <text x="10" y="${yy + 22}" font-weight="600">${r.name}</text>
      <text x="10" y="${yy + 42}" fill="var(--ink-2)">£1 = ${r.sym}${r.now.toFixed(r.now > 20 ? 0 : 2)}</text>
      <rect x="${x0}" y="${yy + 10}" width="${Math.max(2, w)}" height="28" rx="4" fill="${up ? "var(--up)" : "var(--down)"}"/>
      <text class="val" x="${up ? mid + w + 8 : mid - w - 8}" y="${yy + 29}" text-anchor="${up ? "start" : "end"}">${up ? "+" : "−"}${Math.abs(r.pct).toFixed(1)}%</text></g>`;
  });
  svg += `</svg>`;
  el.innerHTML = `<h3>Is the pound stronger or weaker than a year ago?</h3>
    <p class="sub"><span style="color:var(--up);font-weight:700">Blue</span> means £1 buys more of that currency than a year ago (holidays there are cheaper). <span style="color:var(--down);font-weight:700">Red</span> means it buys less.</p>
    <div class="chart">${svg}</div><p class="source-line">Source: Bank of England daily exchange rates</p>`;
}

// ------------------------------------------------------- jargon tooltips
function setupTips() {
  const tip = $("#tip");
  const show = (btn) => {
    const k = btn.dataset.term;
    tip.innerHTML = `<b>${esc(k)}</b>${esc(GLOSSARY[k])}`;
    tip.hidden = false;
    const r = btn.getBoundingClientRect();
    const left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 296);
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${window.scrollY + r.bottom + 8}px`;
  };
  const hide = () => (tip.hidden = true);
  document.addEventListener("mouseover", (e) => { const b = e.target.closest(".term"); b ? show(b) : hide(); });
  document.addEventListener("focusin", (e) => { const b = e.target.closest(".term"); b ? show(b) : hide(); });
  document.addEventListener("click", (e) => { const b = e.target.closest(".term"); b ? show(b) : hide(); });
  document.addEventListener("keydown", (e) => e.key === "Escape" && hide());

  const pick = ["inflation", "interest rate", "Bank Rate", "GDP", "recession", "tariff", "bond yields", "gilts", "FTSE 100", "sterling", "central bank", "deficit", "productivity", "exchange rate", "monetary policy", "fiscal"];
  $("#gloss").innerHTML = pick.map((k) => `<div><dt>${esc(k[0].toUpperCase() + k.slice(1))}</dt><dd>${esc(GLOSSARY[k])}</dd></div>`).join("");
}

// ------------------------------------------------------------------- main
async function main() {
  $("#today").textContent = fmtDate(Date.now(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  setupTips();
  // If a news photo fails to load, show the topic illustration instead.
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName === "IMG" && img.dataset.topic) img.outerHTML = topicArt(img.dataset.topic);
  }, true);
  let news;
  try {
    const res = await fetch(`data/news.json?d=${new Date().toISOString().slice(0, 13)}`);
    news = await res.json();
  } catch {
    $("#updated").textContent = "Couldn't load today's news. Please try again shortly.";
    return;
  }
  const upd = new Date(news.updated);
  $("#updated").textContent = `Last updated ${fmtDate(upd, { weekday: "long", day: "numeric", month: "long" })} at ${upd.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}${news.sample ? " · SAMPLE DATA for preview only" : ""}`;
  $("#method").textContent = news.plainEnglish
    ? "Each story's headline and summary are rewritten into plain English by an AI model using only the facts in the original report. Always check the original article for the full picture."
    : "Summaries are taken from each source's own description of the story.";

  renderStories($("#uk-stories"), news.uk);
  renderStories($("#world-stories"), news.world);
  const d = news.data || {};
  tiles(d);
  lineChart($("#uk-chart"), {
    title: "Prices vs interest rates in the UK",
    sub: "When prices rose fast in 2022, the Bank of England pushed interest rates up to cool things down. Hover or tap the chart to see each month.",
    series: [
      { name: "Inflation", color: "var(--series-2)", points: d.cpi },
      { name: "Bank Rate", color: "var(--series-1)", points: d.boe?.bankRate },
    ],
    source: "Office for National Statistics (CPI inflation); Bank of England (Bank Rate)",
  });
  lineChart($("#world-chart"), {
    title: "Interest rates around the world",
    sub: "Main interest rates set by central banks in the UK and other big economies. They often move together.",
    series: [
      { name: "UK", color: "var(--series-1)", points: d.boe?.bankRate },
      { name: "US", color: "var(--series-2)", points: d.fed },
      { name: "Eurozone", color: "var(--series-3)", points: d.ecb },
    ],
    source: ["Bank of England", d.fed?.length && "US Federal Reserve via FRED", d.ecb?.length && "European Central Bank"].filter(Boolean).join("; "),
  });
  fxChart($("#fx-chart"), d.boe);
}
main();
