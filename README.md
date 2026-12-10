# ROLLSON - JEN

A small web UI for flexible image, video, voice and music generation through the [Jenca Studio API](https://jencastudio.com/docs).
Zero-dependency Node.js server (`server.js`) that serves `public/` and proxies `/api/jenca/*` to `https://api.jencastudio.com`.
The Jenca API key stays on the server.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `JENCA_API_KEY` | yes | Jenca Studio API key (`jenca_sk_…`) |
| `SITE_USER` | no | Login for HTTP Basic Auth (default `yuri`) |
| `SITE_PASSWORD` | yes | Password for HTTP Basic Auth. If it is not set, every page returns 401. |
| `PORT` | no | Port to listen on (default `8787`; Render sets this automatically) |
| `HOST` | no | Bind address (default `0.0.0.0`) |

Locally you can put these in a `.env` file next to `server.js`. Values already set in the environment take priority.

## Run locally

```bash
npm start
# open http://localhost:8787
```

## Deploy on Render (free web service)

1. New → Web Service → **Public Git Repository**, paste this repo's URL.
2. Render reads `render.yaml`. Otherwise use runtime **Node**, build `npm install`, start `node server.js`.
3. Set `JENCA_API_KEY`, `SITE_USER` and `SITE_PASSWORD` under Environment.
4. Health check path: `/healthz` (returns 200 without login).

Note: on Render's free plan the disk is not persistent. Saved results (`outputs/`) disappear on redeploy or restart. If saving fails, the UI shows the result from its original Jenca URL instead.
