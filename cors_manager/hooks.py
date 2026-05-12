app_name = "cors_manager"
app_title = "CORS Manager"
app_publisher = "Your Name"
app_description = "Manage CORS settings via Frappe site config"
app_email = "your@email.com"
app_license = "MIT"
app_version = "1.0.0"

# App icon
app_icon = "octicon octicon-shield"
app_color = "blue"

# Include custom pages
page_js = {}

# Website route rules
website_route_rules = []

# Whitelisted API methods
# These are exposed via /api/method/cors_manager.api.cors.method_name

# Middleware: inject X-Frame-Options and CSP frame-ancestors on every response
after_request = ["cors_manager.middleware.iframe.set_iframe_headers"]
