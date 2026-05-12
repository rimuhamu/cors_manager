# CORS Manager for Frappe / ERPNext

A Frappe app that lets System Managers manage CORS settings in `site_config.json`
through a clean desk UI — no SSH required.

---

## What it does

Writes / removes these keys in your site's `site_config.json`:

| Key | Example value | Effect |
|---|---|---|
| `allow_cors` | `"*"` or `"https://app.example.com"` | Enables CORS for those origins |
| `cors_headers` | `["X-Custom-Header"]` | Extra headers browsers may send |
| `cors_methods` | `["GET","POST","OPTIONS"]` | Allowed HTTP methods |
| `ignore_csrf` | `1` | Skips CSRF checks (use with care) |

---

## Installation

### Option A — Frappe Cloud (recommended)

1. Log in to [frappecloud.com](https://frappecloud.com) → open your site's dashboard.
2. Go to **Apps → Add App → From Git URL**.
3. Enter the repository URL (or upload a `.tar.gz` of this folder).
4. Click **Install**.
5. Frappe Cloud runs `bench install-app cors_manager` automatically.

### Option B — Self-hosted bench

```bash
# 1. Get the app
bench get-app https://github.com/YOUR_USERNAME/cors_manager
# — or —
bench get-app /path/to/cors_manager   # local folder

# 2. Install on your site
bench --site your-site.com install-app cors_manager

# 3. Migrate (creates the Page record in the DB)
bench --site your-site.com migrate
```

---

## Usage

1. Log in as **System Manager**.
2. Search for **CORS Settings** in the Frappe search bar, or navigate to
   **CORS Manager** in the left sidebar.
3. Choose a preset or fill in the form and click **Save Settings**.
4. The page shows a live preview of exactly what will be written to
   `site_config.json` before you save.

---

## API (advanced)

You can also call the methods directly:

```js
// From browser console or Frappe JS
frappe.call({
  method: "cors_manager.api.cors.update_cors_settings",
  args: {
    allow_cors: "*",
    cors_methods: JSON.stringify(["GET","POST","OPTIONS"]),
    cors_headers: JSON.stringify([]),
    ignore_csrf: 0
  }
});
```

```python
# From Python / bench console
import frappe
frappe.call("cors_manager.api.cors.update_cors_settings",
            allow_cors="*", ignore_csrf=0)
```

---

## Security notes

* All API methods require the **System Manager** role.
* Setting `ignore_csrf = 1` disables CSRF protection — only do this when
  every origin in `allow_cors` is fully trusted.
* On Frappe Cloud the file write goes through the normal bench process;
  a site restart / cache clear is triggered automatically.

---

## License

MIT
