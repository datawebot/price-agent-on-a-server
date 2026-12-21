# Price agent on a server

A small price agent that searches 5 US stores (Walmart, Amazon, Target, Best Buy, Newegg) and reads the first price.

- `agent.js` opens each store in Chrome. On a laptop you see the window; on a server there is no screen, so it runs headless.
- `agent-datawebot.js` does the same job, but the store pages are read by [datawebot](https://www.datawebot.com/?utm_source=github&utm_medium=repo&utm_campaign=price-agent-on-a-server) instead of a browser on the server.
- `.github/workflows/price-agent.yml` runs either one on a GitHub Actions server (Actions tab, "Run workflow").

Each datawebot search costs 5 credits, so one run over 5 stores is 25. Failed searches are free. Store the key as the repo secret `DATAWEBOT_API_KEY`, never in code.

Results are today's prices only, and the first result may not be the product you wanted: check the match.

MIT licence.
