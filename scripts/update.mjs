// Daily updater: pulls headlines from trusted sources and official data,
// then writes data/news.json for the website to read.
//
//   node scripts/update.mjs
//
// Optional: set ANTHROPIC_API_KEY to have each story rewritten in plain
// English. Without it, the site still works using the sources' own summaries
// plus the built-in jargon explainer.

import { readFile, writeFile } from "node:fs/promises";

const OUT = new URL("../data/news.json", import.meta.url);
const UA = "Mozilla/5.0 (compatible; EconDaily/1.0; daily news digest)";
const PER_SECTION = 6;

// ---------------------------------------------------------------- sources
const FEEDS = [
  { source: "BBC News", region: "auto", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { source: "BBC News", region: "auto", url: "https://feeds.bbci.co.uk/news/business/economy/rss.xml" },
  { source: "BBC News", region: "world", url: "https://feeds.bbci.co.uk/news/world/rss.xml", needsEcon: true },
  { source: "Financial Times", region: "uk", url: "https://www.ft.com/uk-economy?format=rss" },
  { source: "Financial Times", region: "world", url: "https://www.ft.com/global-economy?format=rss" },
  { source: "Bank of England", region: "uk", url: "https://www.bankofengland.co.uk/rss/news", needsEcon: true },
];

// --------------------------------------------------------------- keywords
const UK_WORDS = [
  "uk", "britain", "british", "england", "scotland", "wales", "northern ireland", "london",
  "bank of england", "chancellor", "reeves", "starmer", "downing street", "hmrc", "ons",
  "pound", "sterling", "ftse", "nhs", "ofgem", "budget", "treasury", "gilts", "uk's",
];
const WORLD_WORDS = [
  "us", "america", "american", "trump", "washington", "wall street", "china", "chinese", "beijing",
  "europe", "european", "eu", "eurozone", "germany", "german", "france", "french", "italy", "spain",
  "japan", "japanese", "india", "indian", "canada", "canadian", "australia", "australian", "russia",
  "ukraine", "brazil", "mexico", "africa", "middle east", "saudi", "opec", "global", "world", "imf",
  "federal reserve", "ecb", "serbia", "korea", "taiwan", "argentina", "turkey", "israel", "iran",
];
const ECON_WORDS = [
  "economy", "economic", "inflation", "prices", "interest rate", "rates", "bank rate", "gdp",
  "growth", "recession", "jobs", "unemployment", "wages", "pay", "tax", "budget", "borrowing",
  "debt", "tariff", "trade", "exports", "imports", "markets", "shares", "stocks", "oil",
  "energy", "bills", "mortgage", "housing", "house prices", "rent", "pound", "dollar", "euro",
  "currency", "bank", "central bank", "federal reserve", "fed", "ecb", "bond", "spending",
  "retail", "sales", "manufacturing", "productivity", "cost of living", "monetary policy",
  "financial stability", "investment", "business", "companies", "profits",
];

// Each topic gets an icon on the site and a one-line "why it matters" fallback.
const TOPICS = {
  rates: { words: ["interest rate", "bank rate", "rate cut", "rate rise", "monetary policy", "mortgage", "federal reserve", "fed ", "ecb"], why: "Interest rates decide how much it costs to borrow (mortgages, loans, credit cards) and how much savers earn." },
  prices: { words: ["inflation", "prices", "cost of living", "cpi", "food prices"], why: "When prices rise faster than pay, the money in your pocket buys less." },
  jobs: { words: ["jobs", "unemployment", "wages", "pay", "workers", "employment", "layoffs", "strike"], why: "Jobs and pay are the biggest driver of how well-off households feel." },
  growth: { words: ["gdp", "growth", "recession", "economy shrank", "economy grew", "output", "productivity"], why: "A growing economy usually means more jobs and higher pay; a shrinking one, the opposite." },
  tax: { words: ["tax", "budget", "borrowing", "spending", "treasury", "chancellor", "debt", "deficit"], why: "Government tax and spending choices change what you pay and the public services you get." },
  trade: { words: ["tariff", "trade", "exports", "imports", "supply chain", "shipping"], why: "Trade rules affect the price and availability of things we buy from abroad." },
  energy: { words: ["oil", "gas", "energy", "petrol", "fuel", "electricity", "ofgem"], why: "Energy costs feed into household bills and the price of almost everything else." },
  housing: { words: ["house prices", "housing", "rent", "property", "homes", "mortgage"], why: "Housing is most people's biggest monthly cost." },
  markets: { words: ["shares", "stocks", "ftse", "markets", "investors", "bond", "gilts", "dow", "s&p"], why: "Stock and bond markets affect pensions, savings and the cost of government borrowing." },
  money: { words: ["pound", "sterling", "dollar", "euro", "currency", "yen", "exchange rate"], why: "Currency moves change the cost of holidays abroad and imported goods." },
  business: { words: [], why: "What happens to big companies affects jobs, prices and pensions." },
};

// ------------------------------------------------------------------ utils
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (i === tries - 1) throw err;
      await sleep(1500 * (i + 1));
    }
  }
}

const decode = (s = "") =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#8217;/g, "'").replace(/&#8216;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"').replace(/&#163;/g, "£").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, " ")
    .trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : "";
};

function parseRss(xml, feed) {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.map((it) => {
    let image =
      it.match(/<media:thumbnail[^>]*url="([^"]+)"/i)?.[1] ||
      it.match(/<media:content[^>]*url="([^"]+)"[^>]*medium="image"/i)?.[1] ||
      it.match(/<media:content[^>]*url="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i)?.[1] ||
      it.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/i)?.[1] ||
      null;
    // BBC thumbnails are tiny (240px); ask their image server for a bigger one.
    if (image) image = image.replace(/ichef\.bbci\.co\.uk\/(ace\/standard|news)\/\d+\//, "ichef.bbci.co.uk/$1/800/");
    const link = tag(it, "link") || it.match(/<guid[^>]*>([^<]+)<\/guid>/i)?.[1] || "";
    const date = new Date(tag(it, "pubDate") || tag(it, "dc:date") || Date.now());
    return {
      title: tag(it, "title"),
      summary: tag(it, "description").slice(0, 400),
      link: link.trim().split("?")[0],
      image,
      published: isNaN(date) ? new Date().toISOString() : date.toISOString(),
      source: feed.source,
      feedRegion: feed.region,
      needsEcon: !!feed.needsEcon,
    };
  });
}

// Whole-word matching, so "uk" doesn't match "Ukraine".
const wordRe = new Map();
const count = (text, words) =>
  words.reduce((n, w) => {
    const k = w.trim();
    if (!wordRe.has(k)) wordRe.set(k, new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`));
    return n + (wordRe.get(k).test(text) ? 1 : 0);
  }, 0);
const norm = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9£$%&' ]+/g, " ")} `;

function topicOf(text) {
  let best = "business", bestN = 0;
  for (const [key, t] of Object.entries(TOPICS)) {
    const n = count(text, t.words);
    if (n > bestN) { best = key; bestN = n; }
  }
  return best;
}

function similar(a, b) {
  const wa = new Set(norm(a).split(" ").filter((w) => w.length > 3));
  const wb = new Set(norm(b).split(" ").filter((w) => w.length > 3));
  const shared = [...wa].filter((w) => wb.has(w)).length;
  return shared / Math.max(1, Math.min(wa.size, wb.size)) > 0.5;
}

// ---------------------------------------------------------------- stories
async function collectStories() {
  const all = [];
  const errors = [];
  await Promise.all(
    FEEDS.map(async (f) => {
      try {
        all.push(...parseRss(await get(f.url), f));
      } catch (e) {
        errors.push(`${f.url}: ${e.message}`);
      }
    }),
  );

  const now = Date.now();
  const seen = new Set();
  const scored = [];
  for (const s of all) {
    if (!s.title || !s.link || seen.has(s.link)) continue;
    seen.add(s.link);
    const text = norm(`${s.title} ${s.summary}`);
    const econ = count(text, ECON_WORDS);
    // General news feeds need a clearly economic story, not a passing mention.
    if (s.needsEcon && econ < 2) continue;
    if (econ < 1 && s.source === "BBC News") continue;
    // Bank of England market notices (gilt auctions etc.) aren't news for most readers.
    if (s.source === "Bank of England" && /treasury stock|gilt|auction|consultation|notice|statistical release|data release|working paper|speech by/i.test(s.title)) continue;
    // Skip live pages, videos and quizzes: they don't make good summaries.
    if (/\/(live|av|videos?)\//.test(s.link) || /quiz|watch:/i.test(s.title)) continue;

    const ageH = (now - Date.parse(s.published)) / 36e5;
    if (ageH > 24 * 7) continue;
    const uk = count(text, UK_WORDS);
    const abroad = count(text, WORLD_WORDS);
    // BBC Business is mostly UK news: call it UK unless it's clearly about somewhere else.
    const region =
      s.feedRegion === "auto" ? (uk >= abroad ? "uk" : "world")
      : s.feedRegion === "world" && uk >= 2 && uk > abroad ? "uk"
      : s.feedRegion === "uk" && abroad > uk + 1 ? "world"
      : s.feedRegion;
    const score = econ * 2 + (s.image ? 2 : 0) + (s.source === "Bank of England" ? 3 : 0) - Math.min(ageH, 72) / 6;
    scored.push({ ...s, region, topic: topicOf(text), score, ageH });
  }
  scored.sort((a, b) => b.score - a.score);

  const pick = (region) => {
    const out = [];
    const perSource = {};
    for (const s of scored.filter((x) => x.region === region)) {
      if (out.some((o) => similar(o.title, s.title))) continue;
      if ((perSource[s.source] = (perSource[s.source] || 0) + 1) > 4) continue; // keep a mix of sources
      out.push(s);
      if (out.length === PER_SECTION) break;
    }
    return out;
  };
  return { uk: pick("uk"), world: pick("world"), errors };
}

// ---------------------------------------------------- plain-English rewrite
async function simplify(stories) {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return stories;
  let Anthropic;
  try {
    ({ default: Anthropic } = await import("@anthropic-ai/sdk"));
  } catch {
    console.warn("@anthropic-ai/sdk not installed; skipping plain-English rewrite");
    return stories;
  }
  const client = new Anthropic();
  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["stories"],
    properties: {
      stories: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["id", "headline", "summary", "why"],
          properties: {
            id: { type: "integer" },
            headline: { type: "string" },
            summary: { type: "string" },
            why: { type: "string" },
          },
        },
      },
    },
  };
  const input = stories.map((s, id) => ({ id, source: s.source, headline: s.title, summary: s.summary }));
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system:
        "You rewrite economic news for a general audience with no economics background. " +
        "Use only facts present in the headline and summary you are given: never add numbers, names, causes or predictions. " +
        "Write in plain British English at about a 12-year-old's reading level. Avoid jargon; if a technical term is unavoidable, explain it in a few words. " +
        "headline: under 12 words. summary: 2 short sentences. why: one sentence on what it could mean for ordinary people, phrased cautiously ('could', 'may').",
      messages: [{ role: "user", content: JSON.stringify(input) }],
    });
    if (res.stop_reason === "refusal") return stories;
    const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const { stories: out } = JSON.parse(text);
    for (const r of out) {
      const s = stories[r.id];
      if (!s) continue;
      s.plainHeadline = r.headline;
      s.plainSummary = r.summary;
      s.why = r.why;
    }
  } catch (e) {
    console.warn("Plain-English rewrite failed, using source text:", e.message);
  }
  return stories;
}

// ------------------------------------------------------------ official data
// Bank of England database (IADB): Bank Rate and exchange rates.
async function boeSeries(codes, from = "01/Jan/2021") {
  const url =
    "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes" +
    `&Datefrom=${from}&Dateto=now&SeriesCodes=${codes.join(",")}&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N`;
  const csv = await get(url);
  const lines = csv.trim().split(/\r?\n/);
  const head = lines[0].split(",").map((h) => h.trim());
  const out = Object.fromEntries(codes.map((c) => [c, []]));
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const d = new Date(cells[0]);
    if (isNaN(d)) continue;
    head.forEach((h, i) => {
      if (out[h] && cells[i] && !isNaN(+cells[i])) out[h].push([d.toISOString().slice(0, 10), +cells[i]]);
    });
  }
  return out;
}

// Keep the last value of each month so charts stay light.
function monthly(points) {
  const byMonth = new Map();
  for (const [d, v] of points) byMonth.set(d.slice(0, 7), [d.slice(0, 7), v]);
  return [...byMonth.values()];
}

// ONS: CPI annual inflation (series D7G7).
async function onsCpi() {
  const csv = await get("https://www.ons.gov.uk/generator?format=csv&uri=/economy/inflationandpriceindices/timeseries/d7g7/mm23");
  const months = { JAN: "01", FEB: "02", MAR: "03", APR: "04", MAY: "05", JUN: "06", JUL: "07", AUG: "08", SEP: "09", OCT: "10", NOV: "11", DEC: "12" };
  const out = [];
  for (const line of csv.split(/\r?\n/)) {
    const m = line.match(/^"(\d{4}) ([A-Z]{3})","(-?[\d.]+)"/);
    if (m && +m[1] >= 2021) out.push([`${m[1]}-${months[m[2]]}`, +m[3]]);
  }
  return out;
}

// US Federal Reserve target rate (upper bound), via FRED.
async function fedRate() {
  const csv = await get("https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFEDTARU&cosd=2021-01-01");
  return monthly(
    csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(",")).filter(([, v]) => v && !isNaN(+v)).map(([d, v]) => [d, +v]),
  );
}

// European Central Bank deposit rate.
async function ecbRate() {
  const csv = await get("https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?format=csvdata&detail=dataonly&startPeriod=2021-01-01");
  const lines = csv.trim().split(/\r?\n/);
  const head = lines[0].split(",");
  const di = head.indexOf("TIME_PERIOD"), vi = head.indexOf("OBS_VALUE");
  return monthly(lines.slice(1).map((l) => l.split(",")).map((c) => [c[di], +c[vi]]).filter(([d, v]) => d && !isNaN(v)));
}

async function collectData(previous) {
  // Keep yesterday's figures if a source is down, but never carry over sample data.
  const data = previous && !previous.sample ? { ...(previous.data || {}) } : {};
  const errors = [];
  const attempt = async (name, fn) => {
    try { data[name] = await fn(); } catch (e) { errors.push(`${name}: ${e.message}`); }
  };
  await Promise.all([
    attempt("boe", async () => {
      const s = await boeSeries(["IUDBEDR", "XUDLUSS", "XUDLERS", "XUDLJYS"]);
      return {
        bankRate: monthly(s.IUDBEDR),
        usd: monthly(s.XUDLUSS),
        eur: monthly(s.XUDLERS),
        jpy: monthly(s.XUDLJYS),
      };
    }),
    attempt("cpi", onsCpi),
    attempt("fed", fedRate),
    attempt("ecb", ecbRate),
  ]);
  return { data, errors };
}

// ------------------------------------------------------------------- main
const previous = await readFile(OUT, "utf8").then(JSON.parse).catch(() => null);
const { uk, world, errors: feedErrors } = await collectStories();
const { data, errors: dataErrors } = await collectData(previous);

if (uk.length + world.length === 0) {
  console.error("No stories fetched; keeping yesterday's file.", feedErrors);
  process.exit(previous ? 0 : 1);
}

await simplify([...uk, ...world]);

const clean = (s) => ({
  headline: s.plainHeadline || s.title,
  originalHeadline: s.title,
  summary: s.plainSummary || s.summary,
  why: s.why || TOPICS[s.topic].why,
  topic: s.topic,
  source: s.source,
  link: s.link,
  image: s.image,
  published: s.published,
});

const result = {
  updated: new Date().toISOString(),
  plainEnglish: [...uk, ...world].some((s) => s.plainSummary),
  uk: uk.length ? uk.map(clean) : previous?.uk || [],
  world: world.length ? world.map(clean) : previous?.world || [],
  data,
  problems: [...feedErrors, ...dataErrors],
};
await writeFile(OUT, JSON.stringify(result, null, 1));
console.log(`Saved ${result.uk.length} UK and ${result.world.length} world stories.`);
if (result.problems.length) console.warn("Some sources failed:\n  " + result.problems.join("\n  "));
