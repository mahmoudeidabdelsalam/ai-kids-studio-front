# AI Kids Studio — Deployment Guide

---

## WordPress Plugin

### Installation

1. Upload `ai-kids-studio-core.zip` via **Plugins → Add New → Upload Plugin** in the WordPress admin, or extract it into `wp-content/plugins/`.
2. Activate the plugin.
3. Set a pretty permalink structure: **Settings → Permalinks** → choose any option other than Plain, then Save.
4. Configure the plugin at **Episodes → Studio Settings**.

### Application Password (for the Next.js proxy)

1. In WordPress admin go to **Users → Your Profile → Application Passwords**.
2. Create a new password named `ai-kids-studio-nextjs`.
3. Copy the generated password (shown once).
4. Encode it: `echo -n "admin:PASTE_PASSWORD_HERE" | base64`
5. Set the result as `WP_APP_PASSWORD_B64` in your Next.js deployment environment.

### CORS

In **Episodes → Studio Settings**, add your Next.js origin to the **Allowed Origins** list (one per line):
```
https://your-nextjs-site.pages.dev
https://your-custom-domain.com
```

---

## Next.js Frontend — Cloudflare Pages

### Compatibility check

Next.js 16 (this project) uses the **Node.js runtime** for Route Handlers and Server Components. Cloudflare Pages supports Next.js via the official `@cloudflare/next-on-pages` adapter.

### Setup

```bash
cd ai-kids-studio-front
npm install -D @cloudflare/next-on-pages wrangler
```

Add to `next.config.ts`:
```ts
import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  // ... existing config
};
export default nextConfig;
```

Create `wrangler.toml`:
```toml
name = "ai-kids-studio-front"
compatibility_date = "2024-12-01"
compatibility_flags = ["nodejs_compat"]
pages_build_output_dir = ".vercel/output/static"
```

Add `build` script to `package.json`:
```json
"build:cf": "npx @cloudflare/next-on-pages"
```

### Environment Variables (Cloudflare Pages dashboard)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_WORDPRESS_URL` | Your production WordPress URL |
| `WP_APP_PASSWORD_B64` | base64(username:app-password) — **Secret** |

⚠️ `WP_APP_PASSWORD_B64` must be set as a **Secret** (not a plain variable) so it is never exposed in build logs or the runtime environment accessible to client code.

### Deploy

```bash
npx wrangler pages deploy
```

Or connect the GitHub repository to Cloudflare Pages with:
- **Build command**: `npx @cloudflare/next-on-pages`
- **Build output directory**: `.vercel/output/static`

### Alternative: Vercel

Vercel works with zero configuration for Next.js. Set the same two environment variables in the project settings and deploy.

---

## Local Development

```bash
# Start WordPress (Valet)
valet secure ai-kids-studio-wp  # already running

# Start Next.js (bypasses self-signed cert for .test domain)
cd ai-kids-studio-front
NODE_TLS_REJECT_UNAUTHORIZED=0 npm run dev
```

Open: http://localhost:3000

---

## Render Worker Integration

The plugin expects a worker at the URL set in **Episodes → Studio Settings → Render Worker URL**.

### Worker contract

```
POST /jobs
Headers: X-Worker-Token: <token>
Body:
{
  "job_id": 18,
  "site_url": "https://your-site.com/",
  "callback": "https://your-site.com/wp-json/ai-kids-studio/v1/render-jobs/18",
  "episode": { "id": 13, "title": "Episode name" },
  "scenes": [ ... scene array ... ]
}

Response: 200 OK

Callback (PUT to callback URL):
Headers: X-Worker-Token: <token>
Body: { "status": "processing|completed|failed", "progress": 60, "output_url": "...", "error": "..." }
```

Without a configured worker:
- Episodes, characters, backgrounds, and animations are fully usable.
- Story planning and scene editing work normally.
- Render jobs are created with status `not_configured`.
- No video is ever generated (and none is ever falsely claimed).

---

## Security Notes

- `WP_APP_PASSWORD_B64` only lives in `process.env` on the server side (Route Handler). It is never sent to the browser.
- The proxy at `/api/proxy/[...path]` injects the credential header before forwarding to WordPress.
- Never commit `.env.local` to version control.
- Configure CORS origins explicitly in plugin settings — do not use `*`.
