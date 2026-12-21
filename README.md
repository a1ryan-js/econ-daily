# Economy, Explained

A one-page website with the day's main economic news for the **UK** and the **world**, written for people with no economics background. It refreshes itself every morning.

What's on the page:

- **4–6 headlines per section** from BBC News, the Financial Times and the Bank of England, each with a photo (or a topic illustration), a short summary, a "Why it matters" box and a link to the original article.
- **Key numbers**: Bank of England interest rate, UK inflation, and what £1 buys in dollars and euros.
- **Charts**: UK prices vs interest rates; interest rates in the UK, US and eurozone; how the pound has moved against the dollar, euro and yen over the past year. Hover or tap for values; "Show the numbers" opens a table.
- **Diagrams**: how interest rates reach your wallet, and how world events reach your shopping basket.
- **Jargon buster**: tricky words in stories are dotted; tap one for a plain explanation.

## How it updates

`scripts/update.mjs` runs every morning at 06:17 UTC via GitHub Actions (`.github/workflows/daily.yml`). It:

1. reads the RSS feeds of BBC Business, BBC Economy, BBC World, FT UK economy, FT global economy and Bank of England news;
2. keeps economy stories from the past week, sorts them into UK or world, removes duplicates, and picks the best 6 for each section with a mix of sources;
3. downloads official figures from the Bank of England, the ONS, the US Federal Reserve (FRED) and the European Central Bank;
4. writes everything to `data/news.json`, which the page reads.

If a source is down, yesterday's data for it is kept.

### Optional: plain-English rewriting

Add a repository secret named `ANTHROPIC_API_KEY` (Settings → Secrets and variables → Actions). The script then has Claude rewrite each headline and summary in plain English and write a "Why it matters" line, using only facts in the original report. Without a key, the site uses each source's own summary and a standard "Why it matters" line for the story's topic.

## Put it online (GitHub Pages)

1. Push this folder to a new GitHub repository on the `main` branch.
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Go to **Actions → Daily update → Run workflow** to fetch today's news straight away.

The site appears at `https://<your-username>.github.io/<repo-name>/` and updates every morning.

## Run it on your own computer

```bash
node scripts/update.mjs
```

```bash
npx http-server -p 8080 -c-1 .
```

Then open http://localhost:8080. (Opening `index.html` directly from disk won't load the data; it needs a local server.)

## Notes

- Headlines, short summaries and thumbnails come from each publisher's public RSS feed, and every story links back to the original. Check each publisher's terms if you plan to use the site commercially.
- Not financial advice.
