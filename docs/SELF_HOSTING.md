# Self-hosting

The editor, all exports, and inline embeds are static and need no configuration. Share links, social previews, and `<txtfx-scene>` need a Postgres database and an S3-style bucket. The code is written for [Neon](https://neon.tech) and [Cloudflare R2](https://developers.cloudflare.com/r2/).

1. Copy `.env.example` to `.env.local` and fill it in.
2. Create the tables: `bunx drizzle-kit push`
3. Allow browsers to reach the bucket. Set this CORS policy in the R2 dashboard (bucket → Settings → CORS Policy), with your own domain in the second rule:

```json
[
  { "AllowedOrigins": ["*"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"], "ExposeHeaders": ["Content-Length", "Content-Type"], "MaxAgeSeconds": 86400 },
  { "AllowedOrigins": ["https://your-domain", "http://localhost:3000"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 86400 }
]
```

The first rule lets any site show shared images. The second lets your editor upload them.

## If images don't load

`NEXT_PUBLIC_R2_PUBLIC_URL` must be the bucket's **public** address: a custom domain or `https://pub-<hash>.r2.dev`. The S3 API address (`*.r2.cloudflarestorage.com`) only answers signed requests. The value is read at build time, so redeploy after changing it.

## Deleting old scenes

Shared scenes are kept forever by default. To delete them after a number of days, set `SCENE_RETENTION_DAYS` and a `CRON_SECRET`. On Vercel, `vercel.json` already schedules the daily cleanup at `/api/cron/cleanup`.
