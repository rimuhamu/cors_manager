frappe.pages["cors-settings"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: "CORS Settings",
		single_column: true,
	});

	// Inject styles
	$("<style>")
		.text(get_styles())
		.appendTo(document.head);

	// Build UI
	$(wrapper).find(".page-content").html(get_html());

	// Load current settings then wire up events
	load_settings(wrapper);
	load_iframe_settings(wrapper);
	wire_events(wrapper);
	wire_iframe_events(wrapper);
};

/* ─── HTML Template ─────────────────────────────────────────────── */
function get_html() {
	return `
<div class="cors-manager">
  <div class="cm-header">
    <div class="cm-header-icon">⚡</div>
    <div>
      <h1 class="cm-title">CORS Configuration</h1>
      <p class="cm-subtitle">Manage Cross-Origin Resource Sharing for this Frappe site</p>
    </div>
  </div>

  <!-- Status banner -->
  <div class="cm-status-bar" id="cm-status-bar">
    <span class="cm-status-dot" id="cm-status-dot"></span>
    <span id="cm-status-label">Loading…</span>
  </div>

  <!-- Quick presets -->
  <div class="cm-section">
    <h2 class="cm-section-title">Quick Presets</h2>
    <div class="cm-presets">
      <button class="cm-preset-btn cm-preset-all" data-preset="all">
        <span class="cm-preset-icon">🌐</span>
        <span class="cm-preset-name">Allow All Origins</span>
        <span class="cm-preset-desc">Sets allow_cors to *</span>
      </button>
      <button class="cm-preset-btn cm-preset-custom" data-preset="custom">
        <span class="cm-preset-icon">🎯</span>
        <span class="cm-preset-name">Specific Origins</span>
        <span class="cm-preset-desc">Enter your own origins</span>
      </button>
      <button class="cm-preset-btn cm-preset-disable" data-preset="disable">
        <span class="cm-preset-icon">🔒</span>
        <span class="cm-preset-name">Disable CORS</span>
        <span class="cm-preset-desc">Remove all CORS config</span>
      </button>
    </div>
  </div>

  <!-- Main form -->
  <div class="cm-section" id="cm-form-section">
    <h2 class="cm-section-title">Configuration</h2>
    <div class="cm-form">

      <div class="cm-field">
        <label class="cm-label" for="cm-allow-cors">
          allow_cors
          <span class="cm-badge">site_config.json</span>
        </label>
        <input id="cm-allow-cors" class="cm-input" type="text"
               placeholder='* or https://app.example.com or leave blank to disable'/>
        <p class="cm-hint">
          Use <code>*</code> to allow all origins, or enter a specific origin URL.
          For multiple origins, enter one per line in the textarea below.
        </p>
      </div>

      <div class="cm-field" id="cm-multi-origins-field" style="display:none">
        <label class="cm-label" for="cm-multi-origins">Multiple Origins (one per line)</label>
        <textarea id="cm-multi-origins" class="cm-textarea" rows="4"
                  placeholder="https://app.example.com&#10;https://admin.example.com"></textarea>
      </div>

      <div class="cm-field">
        <label class="cm-label" for="cm-cors-headers">cors_headers (optional)</label>
        <input id="cm-cors-headers" class="cm-input" type="text"
               placeholder="X-Custom-Header, Authorization"/>
        <p class="cm-hint">Comma-separated list of additional headers to allow.</p>
      </div>

      <div class="cm-field">
        <label class="cm-label">cors_methods (optional)</label>
        <div class="cm-methods">
          ${["GET","POST","PUT","PATCH","DELETE","OPTIONS"].map(m => `
          <label class="cm-checkbox-label">
            <input type="checkbox" class="cm-method-cb" value="${m}" ${m === "GET" || m === "POST" || m === "OPTIONS" ? "checked" : ""}/>
            <span>${m}</span>
          </label>`).join("")}
        </div>
      </div>

      <div class="cm-field">
        <label class="cm-toggle-row">
          <div>
            <span class="cm-label" style="margin:0">ignore_csrf</span>
            <p class="cm-hint" style="margin:4px 0 0">
              ⚠️ Only enable if you fully trust all allowed origins. Disables CSRF token checks.
            </p>
          </div>
          <div class="cm-toggle-wrap">
            <input type="checkbox" id="cm-ignore-csrf" class="cm-toggle-input"/>
            <span class="cm-toggle-slider"></span>
          </div>
        </label>
      </div>

    </div>

    <div class="cm-actions">
      <button class="cm-btn cm-btn-primary" id="cm-save-btn">Save Settings</button>
      <button class="cm-btn cm-btn-danger" id="cm-disable-btn">Disable CORS</button>
    </div>
  </div>

  <!-- Iframe Embedding -->
  <div class="cm-section">
    <h2 class="cm-section-title">Iframe Embedding</h2>
    <div class="cm-iframe-banner" id="cm-iframe-banner">
      <span class="cm-status-dot" id="cm-iframe-dot"></span>
      <span id="cm-iframe-label">Loading…</span>
    </div>

    <div class="cm-form">

      <div class="cm-field">
        <label class="cm-label">
          X-Frame-Options
          <span class="cm-badge">HTTP Header</span>
        </label>
        <div class="cm-radio-group" id="cm-xfo-group">
          <label class="cm-radio-label">
            <input type="radio" name="cm-xfo" value="SAMEORIGIN" checked/>
            <span class="cm-radio-title">SAMEORIGIN <span class="cm-radio-default">(Frappe default)</span></span>
            <span class="cm-radio-desc">Only pages from the same origin can embed this site.</span>
          </label>
          <label class="cm-radio-label">
            <input type="radio" name="cm-xfo" value="ALLOWALL"/>
            <span class="cm-radio-title">ALLOWALL</span>
            <span class="cm-radio-desc">Any origin may embed this site — required for cross-origin iframes.</span>
          </label>
          <label class="cm-radio-label">
            <input type="radio" name="cm-xfo" value="DENY"/>
            <span class="cm-radio-title">DENY</span>
            <span class="cm-radio-desc">No framing allowed from any origin.</span>
          </label>
        </div>
        <p class="cm-hint">
          Set to <code>ALLOWALL</code> so your Next.js app can embed this Frappe site in an <code>&lt;iframe&gt;</code>.
        </p>
      </div>

      <div class="cm-field">
        <label class="cm-label" for="cm-frame-ancestors">
          frame-ancestors (CSP)
          <span class="cm-badge">Content-Security-Policy</span>
        </label>
        <input id="cm-frame-ancestors" class="cm-input" type="text"
               placeholder="'self' https://my-nextjs-app.vercel.app"/>
        <p class="cm-hint">
          Modern browsers prefer CSP <code>frame-ancestors</code> over <code>X-Frame-Options</code>.
          Example: <code>'self' https://my-nextjs-app.vercel.app</code>.
          Leave blank to omit this CSP directive.
        </p>
      </div>

      <div class="cm-iframe-snippet" id="cm-iframe-snippet" style="display:none">
        <p class="cm-label" style="margin-bottom:6px">Next.js iframe snippet</p>
        <pre class="cm-code cm-code-sm" id="cm-iframe-code"></pre>
      </div>

    </div>

    <div class="cm-actions">
      <button class="cm-btn cm-btn-primary" id="cm-iframe-save-btn">Save Iframe Settings</button>
    </div>
  </div>

  <!-- Raw config preview -->
  <div class="cm-section">
    <h2 class="cm-section-title">Preview — site_config.json changes</h2>
    <pre class="cm-code" id="cm-preview">{}</pre>
  </div>
</div>`;
}

/* ─── Load current settings ─────────────────────────────────────── */
function load_settings(wrapper) {
	frappe.call({
		method: "cors_manager.api.cors.get_cors_settings",
		callback(r) {
			if (r.exc) return;
			const s = r.message;
			populate_form(s);
			update_status(s);
			update_preview(s);
		},
	});
}

function populate_form(s) {
	const corsVal = s.allow_cors;

	if (Array.isArray(corsVal)) {
		$("#cm-allow-cors").val("(multiple)");
		$("#cm-multi-origins").val(corsVal.join("\n"));
		$("#cm-multi-origins-field").show();
	} else {
		$("#cm-allow-cors").val(corsVal || "");
	}

	const headers = (s.cors_headers || []).join(", ");
	$("#cm-cors-headers").val(headers);

	const methods = s.cors_methods || [];
	$(".cm-method-cb").each(function () {
		$(this).prop("checked", methods.length === 0
			? ["GET","POST","OPTIONS"].includes(this.value)
			: methods.includes(this.value));
	});

	$("#cm-ignore-csrf").prop("checked", !!s.ignore_csrf);
}

function update_status(s) {
	const bar = $("#cm-status-bar");
	const dot = $("#cm-status-dot");
	const label = $("#cm-status-label");

	const enabled = !!s.allow_cors;
	dot.attr("class", "cm-status-dot " + (enabled ? "cm-dot-on" : "cm-dot-off"));
	label.text(enabled
		? `CORS enabled — allow_cors: ${JSON.stringify(s.allow_cors)}`
		: "CORS is currently disabled");
	bar.attr("class", "cm-status-bar " + (enabled ? "cm-status-on" : "cm-status-off"));
}

function update_preview(s) {
	const out = {};
	if (s.allow_cors) out.allow_cors = s.allow_cors;
	if (s.cors_headers && s.cors_headers.length) out.cors_headers = s.cors_headers;
	if (s.cors_methods && s.cors_methods.length) out.cors_methods = s.cors_methods;
	if (s.ignore_csrf) out.ignore_csrf = 1;
	$("#cm-preview").text(JSON.stringify(out, null, 2) || "{}");
}

/* ─── Wire up events ─────────────────────────────────────────────── */
function wire_events(wrapper) {
	// Preset buttons
	$(wrapper).on("click", "[data-preset]", function () {
		const preset = $(this).data("preset");
		if (preset === "all") {
			$("#cm-allow-cors").val("*");
			$("#cm-multi-origins-field").hide();
			live_preview();
		} else if (preset === "custom") {
			$("#cm-allow-cors").val("");
			$("#cm-multi-origins-field").show();
			$("#cm-multi-origins").focus();
		} else if (preset === "disable") {
			if (!confirm("Remove all CORS settings from site_config.json?")) return;
			disable_cors();
		}
	});

	// Live preview on any change
	$(wrapper).on("input change", ".cm-input, .cm-textarea, .cm-method-cb, #cm-ignore-csrf", function () {
		live_preview();
	});

	// Save
	$(wrapper).on("click", "#cm-save-btn", save_settings);

	// Disable
	$(wrapper).on("click", "#cm-disable-btn", function () {
		if (!confirm("This will remove all CORS keys from site_config.json. Continue?")) return;
		disable_cors();
	});
}

function get_form_values() {
	let allow_cors;
	const rawOrigin = $("#cm-allow-cors").val().trim();
	const multiVisible = $("#cm-multi-origins-field").is(":visible");

	if (multiVisible) {
		allow_cors = $("#cm-multi-origins").val()
			.split("\n")
			.map(s => s.trim())
			.filter(Boolean);
	} else {
		allow_cors = rawOrigin;
	}

	const rawHeaders = $("#cm-cors-headers").val().trim();
	const cors_headers = rawHeaders
		? rawHeaders.split(",").map(h => h.trim()).filter(Boolean)
		: [];

	const cors_methods = $(".cm-method-cb:checked").map(function () {
		return this.value;
	}).get();

	const ignore_csrf = $("#cm-ignore-csrf").is(":checked") ? 1 : 0;

	return { allow_cors, cors_headers, cors_methods, ignore_csrf };
}

function live_preview() {
	const v = get_form_values();
	const out = {};
	if (v.allow_cors && v.allow_cors.length) out.allow_cors = v.allow_cors;
	if (v.cors_headers.length) out.cors_headers = v.cors_headers;
	if (v.cors_methods.length) out.cors_methods = v.cors_methods;
	if (v.ignore_csrf) out.ignore_csrf = 1;
	$("#cm-preview").text(JSON.stringify(out, null, 2) || "{}");
}

function save_settings() {
	const v = get_form_values();
	const btn = $("#cm-save-btn");
	btn.text("Saving…").prop("disabled", true);

	frappe.call({
		method: "cors_manager.api.cors.update_cors_settings",
		args: {
			allow_cors: Array.isArray(v.allow_cors) ? JSON.stringify(v.allow_cors) : v.allow_cors,
			cors_headers: JSON.stringify(v.cors_headers),
			cors_methods: JSON.stringify(v.cors_methods),
			ignore_csrf: v.ignore_csrf,
		},
		callback(r) {
			btn.text("Save Settings").prop("disabled", false);
			if (r.exc) return;
			frappe.show_alert({ message: "CORS settings saved ✓", indicator: "green" });
			update_status(r.message.settings);
			update_preview(r.message.settings);
		},
		error() {
			btn.text("Save Settings").prop("disabled", false);
		},
	});
}

function disable_cors() {
	frappe.call({
		method: "cors_manager.api.cors.disable_cors",
		callback(r) {
			if (r.exc) return;
			frappe.show_alert({ message: "CORS disabled ✓", indicator: "orange" });
			populate_form({ allow_cors: "", cors_headers: [], cors_methods: [], ignore_csrf: 0 });
			update_status({ allow_cors: "" });
			update_preview({});
		},
	});
}

/* ─── Iframe settings ────────────────────────────────────────────── */
function load_iframe_settings(wrapper) {
	frappe.call({
		method: "cors_manager.api.cors.get_iframe_settings",
		callback(r) {
			if (r.exc) return;
			populate_iframe_form(r.message);
			update_iframe_status(r.message);
			update_iframe_snippet(r.message);
		},
	});
}

function populate_iframe_form(s) {
	const xfo = s.x_frame_options || "SAMEORIGIN";
	$(`input[name="cm-xfo"][value="${xfo}"]`).prop("checked", true);
	$("#cm-frame-ancestors").val(s.frame_ancestors || "");
}

function update_iframe_status(s) {
	const banner = $("#cm-iframe-banner");
	const dot    = $("#cm-iframe-dot");
	const label  = $("#cm-iframe-label");

	const allowed = s.x_frame_options === "ALLOWALL";
	dot.attr("class", "cm-status-dot " + (allowed ? "cm-dot-on" : "cm-dot-off"));
	label.text(allowed
		? "Iframe embedding enabled — X-Frame-Options: ALLOWALL"
		: `Iframe embedding restricted — X-Frame-Options: ${s.x_frame_options || "SAMEORIGIN"}`);
	banner.attr("class", "cm-iframe-banner " + (allowed ? "cm-iframe-on" : "cm-iframe-off"));
}

function update_iframe_snippet(s) {
	const snippet = $("#cm-iframe-snippet");
	const code    = $("#cm-iframe-code");

	if (s.x_frame_options !== "ALLOWALL") {
		snippet.hide();
		return;
	}

	const origin = window.location.origin;
	snippet.show();
	code.text(
`// Next.js component — embed Frappe in an iframe
export default function FrappeEmbed() {
  return (
    <iframe
      src="${origin}"
      style={{ width: "100%", height: "100vh", border: "none" }}
      allow="same-origin"
      title="Frappe"
    />
  );
}`
	);
}

function wire_iframe_events(wrapper) {
	$(wrapper).on("change", "input[name='cm-xfo']", function () {
		const xfo = $("input[name='cm-xfo']:checked").val();
		const ancestors = $("#cm-frame-ancestors").val().trim();
		update_iframe_status({ x_frame_options: xfo });
		update_iframe_snippet({ x_frame_options: xfo, frame_ancestors: ancestors });
	});

	$(wrapper).on("click", "#cm-iframe-save-btn", save_iframe_settings);
}

function save_iframe_settings() {
	const xfo       = $("input[name='cm-xfo']:checked").val();
	const ancestors = $("#cm-frame-ancestors").val().trim();
	const btn       = $("#cm-iframe-save-btn");

	btn.text("Saving…").prop("disabled", true);

	frappe.call({
		method: "cors_manager.api.cors.update_iframe_settings",
		args: { x_frame_options: xfo, frame_ancestors: ancestors },
		callback(r) {
			btn.text("Save Iframe Settings").prop("disabled", false);
			if (r.exc) return;
			frappe.show_alert({ message: "Iframe settings saved ✓", indicator: "green" });
			update_iframe_status(r.message.settings);
			update_iframe_snippet(r.message.settings);
		},
		error() {
			btn.text("Save Iframe Settings").prop("disabled", false);
		},
	});
}

/* ─── Styles ─────────────────────────────────────────────────────── */
function get_styles() {
	return `
.cors-manager {
  max-width: 780px;
  margin: 0 auto;
  padding: 24px 16px 60px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.cm-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 28px;
}
.cm-header-icon {
  font-size: 36px;
  line-height: 1;
}
.cm-title {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 4px;
  color: var(--text-color, #1f272e);
}
.cm-subtitle {
  margin: 0;
  color: var(--text-muted, #8d99a6);
  font-size: 14px;
}

/* Status bar */
.cm-status-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 28px;
  font-size: 14px;
  font-weight: 500;
  border: 1px solid transparent;
  transition: all .25s;
}
.cm-status-on  { background: #f0fdf4; border-color: #86efac; color: #166534; }
.cm-status-off { background: #fafafa; border-color: #e5e7eb; color: #6b7280; }
.cm-status-dot {
  width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0;
}
.cm-dot-on  { background: #22c55e; box-shadow: 0 0 0 3px rgba(34,197,94,.25); }
.cm-dot-off { background: #9ca3af; }

/* Sections */
.cm-section { margin-bottom: 32px; }
.cm-section-title {
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: .06em;
  color: var(--text-muted, #8d99a6);
  margin: 0 0 14px;
}

/* Presets */
.cm-presets {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
@media (max-width: 540px) { .cm-presets { grid-template-columns: 1fr; } }

.cm-preset-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 14px 16px;
  border: 1.5px solid var(--border-color, #e2e8f0);
  border-radius: 10px;
  background: var(--fg-color, #fff);
  cursor: pointer;
  text-align: left;
  transition: border-color .15s, box-shadow .15s, transform .1s;
}
.cm-preset-btn:hover {
  border-color: var(--primary, #4f46e5);
  box-shadow: 0 0 0 3px rgba(79,70,229,.1);
  transform: translateY(-1px);
}
.cm-preset-icon { font-size: 20px; }
.cm-preset-name { font-weight: 600; font-size: 14px; color: var(--text-color, #1f272e); }
.cm-preset-desc { font-size: 12px; color: var(--text-muted, #8d99a6); }

.cm-preset-disable:hover { border-color: #ef4444; box-shadow: 0 0 0 3px rgba(239,68,68,.1); }

/* Form */
.cm-form {
  background: var(--fg-color, #fff);
  border: 1.5px solid var(--border-color, #e2e8f0);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.cm-field { display: flex; flex-direction: column; gap: 6px; }
.cm-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-color, #1f272e);
  display: flex;
  align-items: center;
  gap: 8px;
}
.cm-badge {
  font-size: 10px;
  font-weight: 600;
  background: #ede9fe;
  color: #6d28d9;
  padding: 2px 7px;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: .04em;
}
.cm-hint { margin: 0; font-size: 12px; color: var(--text-muted, #8d99a6); }
.cm-hint code {
  background: var(--control-bg, #f3f4f6);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: monospace;
}

.cm-input, .cm-textarea {
  padding: 9px 12px;
  border: 1.5px solid var(--border-color, #e2e8f0);
  border-radius: 8px;
  font-size: 14px;
  background: var(--control-bg, #f9fafb);
  color: var(--text-color, #1f272e);
  transition: border-color .15s, box-shadow .15s;
  font-family: monospace;
  width: 100%;
  box-sizing: border-box;
}
.cm-input:focus, .cm-textarea:focus {
  outline: none;
  border-color: var(--primary, #4f46e5);
  box-shadow: 0 0 0 3px rgba(79,70,229,.12);
  background: #fff;
}
.cm-textarea { resize: vertical; }

/* Methods */
.cm-methods { display: flex; flex-wrap: wrap; gap: 10px; }
.cm-checkbox-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  padding: 6px 12px;
  border: 1.5px solid var(--border-color, #e2e8f0);
  border-radius: 6px;
  transition: border-color .15s;
  user-select: none;
}
.cm-checkbox-label:hover { border-color: var(--primary, #4f46e5); }
.cm-method-cb { accent-color: var(--primary, #4f46e5); }

/* Toggle */
.cm-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  cursor: pointer;
}
.cm-toggle-wrap { position: relative; flex-shrink: 0; }
.cm-toggle-input { opacity: 0; width: 0; height: 0; position: absolute; }
.cm-toggle-slider {
  display: block;
  width: 44px; height: 24px;
  background: #d1d5db;
  border-radius: 999px;
  cursor: pointer;
  transition: background .2s;
  position: relative;
}
.cm-toggle-slider::after {
  content: "";
  position: absolute;
  top: 3px; left: 3px;
  width: 18px; height: 18px;
  background: #fff;
  border-radius: 50%;
  transition: transform .2s;
  box-shadow: 0 1px 3px rgba(0,0,0,.2);
}
.cm-toggle-input:checked + .cm-toggle-slider { background: #ef4444; }
.cm-toggle-input:checked + .cm-toggle-slider::after { transform: translateX(20px); }

/* Actions */
.cm-actions {
  display: flex;
  gap: 12px;
  margin-top: 4px;
}
.cm-btn {
  padding: 10px 22px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity .15s, transform .1s;
}
.cm-btn:hover { opacity: .88; transform: translateY(-1px); }
.cm-btn:active { transform: translateY(0); }
.cm-btn:disabled { opacity: .5; cursor: not-allowed; transform: none; }
.cm-btn-primary { background: var(--primary, #4f46e5); color: #fff; }
.cm-btn-danger  { background: #fee2e2; color: #b91c1c; border: 1.5px solid #fca5a5; }

/* Code preview */
.cm-code {
  background: #1e1e2e;
  color: #cdd6f4;
  border-radius: 10px;
  padding: 18px 20px;
  font-size: 13px;
  font-family: "JetBrains Mono", "Fira Code", monospace;
  line-height: 1.65;
  overflow-x: auto;
  margin: 0;
  min-height: 60px;
}
.cm-code-sm { font-size: 11.5px; min-height: 0; }

/* Iframe embedding */
.cm-iframe-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 16px;
  font-size: 14px;
  font-weight: 500;
  border: 1px solid transparent;
  transition: all .25s;
}
.cm-iframe-on  { background: #f0fdf4; border-color: #86efac; color: #166534; }
.cm-iframe-off { background: #fefce8; border-color: #fde68a; color: #92400e; }

/* Radio group */
.cm-radio-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cm-radio-label {
  display: grid;
  grid-template-columns: auto 1fr;
  grid-template-rows: auto auto;
  column-gap: 10px;
  row-gap: 2px;
  padding: 10px 14px;
  border: 1.5px solid var(--border-color, #e2e8f0);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color .15s;
  align-items: start;
}
.cm-radio-label:hover { border-color: var(--primary, #4f46e5); }
.cm-radio-label input[type="radio"] {
  margin-top: 3px;
  accent-color: var(--primary, #4f46e5);
  grid-row: 1 / 3;
}
.cm-radio-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-color, #1f272e);
}
.cm-radio-default {
  font-size: 11px;
  color: var(--text-muted, #8d99a6);
  font-weight: 400;
  margin-left: 4px;
}
.cm-radio-desc {
  font-size: 12px;
  color: var(--text-muted, #8d99a6);
}

.cm-iframe-snippet { margin-top: 8px; }
`;
}
