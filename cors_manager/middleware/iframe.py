"""
Iframe middleware for CORS Manager.

Injects X-Frame-Options and Content-Security-Policy frame-ancestors headers
on every Frappe response, based on values stored in site_config.json.

Registered via hooks.py:
    after_request = ["cors_manager.middleware.iframe.set_iframe_headers"]
"""

import frappe


def set_iframe_headers(response):
    """
    Called by Frappe's after_request hook with the Werkzeug Response object.

    Behaviour
    ---------
    x_frame_options (site_config key)
        "ALLOWALL"   → removes X-Frame-Options header entirely (any origin may frame)
        "DENY"       → sets X-Frame-Options: DENY
        "SAMEORIGIN" → sets X-Frame-Options: SAMEORIGIN (Frappe default)
        absent / ""  → leaves Frappe's own default in place (SAMEORIGIN)

    frame_ancestors (site_config key)
        Non-empty string → sets / extends Content-Security-Policy with
                           "frame-ancestors <value>"
        absent / ""      → no CSP frame-ancestors directive is added
    """
    try:
        conf = frappe.conf

        xfo = (conf.get("x_frame_options") or "").strip().upper()
        frame_ancestors = (conf.get("frame_ancestors") or "").strip()

        # ── X-Frame-Options ──────────────────────────────────────────────────
        if xfo == "ALLOWALL":
            # Remove the header so browsers impose no frame restriction.
            response.headers.discard("X-Frame-Options")
        elif xfo in ("DENY", "SAMEORIGIN"):
            response.headers["X-Frame-Options"] = xfo

        # ── Content-Security-Policy: frame-ancestors ─────────────────────────
        if frame_ancestors:
            directive = f"frame-ancestors {frame_ancestors}"
            existing_csp = response.headers.get("Content-Security-Policy", "")

            if "frame-ancestors" in existing_csp:
                # Replace existing frame-ancestors directive.
                import re
                updated = re.sub(
                    r"frame-ancestors[^;]*",
                    directive,
                    existing_csp,
                )
                response.headers["Content-Security-Policy"] = updated
            elif existing_csp:
                response.headers["Content-Security-Policy"] = (
                    existing_csp.rstrip(";") + "; " + directive
                )
            else:
                response.headers["Content-Security-Policy"] = directive

    except Exception:
        # Never break a response because of this middleware.
        pass

    return response
