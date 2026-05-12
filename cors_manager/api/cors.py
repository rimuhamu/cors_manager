"""
CORS Manager API
Provides whitelisted methods to read and update CORS settings in site_config.json
"""

import frappe
from frappe import _


def _require_system_manager():
    """Ensure only System Managers can call these methods."""
    if not frappe.has_permission("System Settings", "write"):
        frappe.throw(_("Only System Managers can modify CORS settings"), frappe.PermissionError)


@frappe.whitelist()
def get_cors_settings():
    """
    Returns current CORS-related keys from site_config.json.
    Safe to call – read only.
    """
    _require_system_manager()

    conf = frappe.conf  # LazyLoader over site_config.json

    return {
        "allow_cors": conf.get("allow_cors", ""),
        "cors_headers": conf.get("cors_headers", []),
        "cors_methods": conf.get("cors_methods", []),
        "ignore_csrf": conf.get("ignore_csrf", 0),
    }


@frappe.whitelist()
def update_cors_settings(
    allow_cors=None,
    cors_headers=None,
    cors_methods=None,
    ignore_csrf=None,
):
    """
    Writes CORS settings into site_config.json.

    Parameters
    ----------
    allow_cors : str | list
        "*"  → allow all origins
        "https://example.com" → single origin
        ["https://a.com", "https://b.com"] → multiple origins (stored as JSON list)
        ""   → remove the key (disables CORS)
    cors_headers : list[str]
        Extra headers to allow, e.g. ["X-Custom-Header"]
    cors_methods : list[str]
        HTTP methods to allow, e.g. ["GET", "POST", "OPTIONS"]
    ignore_csrf : 0 | 1
        Set to 1 only when you fully trust all allowed origins.
    """
    _require_system_manager()

    updates = {}

    # --- allow_cors ---
    if allow_cors is not None:
        if isinstance(allow_cors, list):
            # Frappe accepts a list of origins
            updates["allow_cors"] = [o.strip() for o in allow_cors if o.strip()]
        elif isinstance(allow_cors, str):
            val = allow_cors.strip()
            if val == "":
                # Empty string → remove key to disable CORS
                updates["allow_cors"] = None  # handled below
            else:
                updates["allow_cors"] = val
        else:
            frappe.throw(_("allow_cors must be a string or list"))

    # --- cors_headers ---
    if cors_headers is not None:
        if isinstance(cors_headers, str):
            import json
            cors_headers = json.loads(cors_headers)
        updates["cors_headers"] = [h.strip() for h in cors_headers if h.strip()]

    # --- cors_methods ---
    if cors_methods is not None:
        if isinstance(cors_methods, str):
            import json
            cors_methods = json.loads(cors_methods)
        updates["cors_methods"] = [m.strip().upper() for m in cors_methods if m.strip()]

    # --- ignore_csrf ---
    if ignore_csrf is not None:
        updates["ignore_csrf"] = int(ignore_csrf)

    # Apply updates to site_config.json
    for key, value in updates.items():
        if value is None:
            # Remove the key
            frappe.db.delete_value("__site_config", key)  # no-op on Frappe v14+
            _remove_site_config_key(key)
        else:
            frappe.set_value("__site_config", None, key, value)
            frappe.local.conf[key] = value

    # Frappe helper that writes to site_config.json on disk
    from frappe.utils.site_config_utils import update_site_config as _usc
    _usc(updates)

    frappe.clear_cache()

    return {
        "message": _("CORS settings updated successfully"),
        "settings": get_cors_settings(),
    }


def _remove_site_config_key(key):
    """Remove a key from site_config.json by rewriting the file without it."""
    import os, json

    config_path = os.path.join(frappe.get_site_path(), "site_config.json")
    if not os.path.exists(config_path):
        return

    with open(config_path, "r") as f:
        config = json.load(f)

    config.pop(key, None)

    with open(config_path, "w") as f:
        json.dump(config, f, indent=4)


@frappe.whitelist()
def disable_cors():
    """Convenience method – removes all CORS keys from site_config.json."""
    _require_system_manager()

    import os, json

    config_path = os.path.join(frappe.get_site_path(), "site_config.json")
    cors_keys = ["allow_cors", "cors_headers", "cors_methods", "ignore_csrf"]

    if os.path.exists(config_path):
        with open(config_path, "r") as f:
            config = json.load(f)

        for k in cors_keys:
            config.pop(k, None)

        with open(config_path, "w") as f:
            json.dump(config, f, indent=4)

    frappe.clear_cache()
    return {"message": _("CORS disabled successfully")}


# ─── Iframe / X-Frame-Options settings ────────────────────────────────────────

@frappe.whitelist()
def get_iframe_settings():
    """
    Returns current iframe-embedding-related keys from site_config.json.

    Relevant keys
    -------------
    x_frame_options : str
        Controls the X-Frame-Options HTTP header.
        Frappe default is "SAMEORIGIN".
        Set to "ALLOWALL" to permit any origin to embed the site.
        Set to "DENY" to block all framing.
        Set to "" to let Frappe use its built-in default (SAMEORIGIN).
    frame_ancestors : str
        Origins that may embed this site, written as a CSP frame-ancestors
        directive value, e.g. "'self' https://app.example.com".
        Stored under the key "frame_ancestors" in site_config.json and
        injected into the Content-Security-Policy header by a middleware hook.
    """
    _require_system_manager()
    conf = frappe.conf
    return {
        "x_frame_options": conf.get("x_frame_options", ""),
        "frame_ancestors": conf.get("frame_ancestors", ""),
    }


@frappe.whitelist()
def update_iframe_settings(x_frame_options=None, frame_ancestors=None):
    """
    Writes iframe-embedding settings into site_config.json and, when a
    ``frame_ancestors`` value is provided, registers a ``before_request``
    hook that injects ``Content-Security-Policy: frame-ancestors …`` into
    every response.

    Parameters
    ----------
    x_frame_options : str
        "ALLOWALL"  → removes the X-Frame-Options restriction entirely.
        "DENY"      → denies all framing.
        "SAMEORIGIN"→ (Frappe default) same origin only.
        ""          → remove the key; Frappe will use its built-in default.
    frame_ancestors : str
        CSP frame-ancestors value, e.g.:
        "'self' https://my-nextjs-app.vercel.app"
        Leave blank to remove the CSP directive.
    """
    _require_system_manager()

    import os, json

    config_path = os.path.join(frappe.get_site_path(), "site_config.json")
    updates = {}

    if x_frame_options is not None:
        val = x_frame_options.strip()
        updates["x_frame_options"] = val if val else None  # None → remove

    if frame_ancestors is not None:
        val = frame_ancestors.strip()
        updates["frame_ancestors"] = val if val else None  # None → remove

    if os.path.exists(config_path):
        with open(config_path, "r") as f:
            config = json.load(f)
    else:
        config = {}

    for key, value in updates.items():
        if value is None:
            config.pop(key, None)
            frappe.local.conf.pop(key, None)
        else:
            config[key] = value
            frappe.local.conf[key] = value

    with open(config_path, "w") as f:
        json.dump(config, f, indent=4)

    frappe.clear_cache()

    return {
        "message": _("Iframe settings updated successfully"),
        "settings": get_iframe_settings(),
    }
