import type * as vscode from 'vscode';
import dayjs from 'dayjs';
import { fetchUsage, Usage, UsageError } from './api';

export const SECRET_KEY = 'opencodeGo.apiKey';
export const DEFAULT_RESET_AT_DATE_TIME_FORMAT = 'DD/MM/YYYY HH:mm:ss';

export class UsageViewProvider implements vscode.WebviewViewProvider {
	public static readonly viewType = 'opencodeGoUsage';
	private view?: vscode.WebviewView;
	private state: 'loading' | 'unconfigured' | 'ready' | 'error' = 'loading';
	private usage?: Usage;
	private errorMessage = '';
	private hasKey = false;
	private generation = 0;
	private signingOut = false;
	private confirmingSignOut = false;
	private credentialRevision = 0;
	private readonly pendingSaves = new Set<Promise<void>>();

	constructor(
		private readonly secrets: Pick<
			vscode.SecretStorage,
			'get' | 'store' | 'delete'
		>,
		private readonly configure: () => Thenable<unknown>,
		private readonly loadUsage: typeof fetchUsage = fetchUsage,
		private readonly getResetAtDateTimeFormat: () => string = () =>
			DEFAULT_RESET_AT_DATE_TIME_FORMAT,
		private readonly confirmSignOut: () => Thenable<boolean> = async () =>
			true
	) {}

	resolveWebviewView(
		webviewView: vscode.WebviewView,
		_context: vscode.WebviewViewResolveContext,
		_token: vscode.CancellationToken
	): void {
		this.view = webviewView;
		webviewView.webview.options = {
			enableScripts: true,
			localResourceRoots: []
		};
		webviewView.webview.html = this.getHtml();
		webviewView.webview.onDidReceiveMessage(message => {
			if (message.command === 'configure') {
				void this.configure();
			} else if (message.command === 'refresh') {
				void this.refresh();
			} else if (message.command === 'signOut') {
				void this.requestSignOut();
			}
		});
		void this.refresh();
	}

	getCredentialRevision(): number {
		return this.credentialRevision;
	}

	async saveKey(token: string, revision: number): Promise<boolean> {
		if (revision !== this.credentialRevision || this.signingOut) {
			return false;
		}
		const pending = Promise.resolve(this.secrets.store(SECRET_KEY, token));
		this.pendingSaves.add(pending);
		try {
			await pending;
		} finally {
			this.pendingSaves.delete(pending);
		}
		if (revision !== this.credentialRevision) {
			return false;
		}
		await this.refresh();
		return revision === this.credentialRevision;
	}

	async refresh(): Promise<void> {
		if (this.signingOut) {
			return;
		}
		const generation = ++this.generation;
		this.state = 'loading';
		this.errorMessage = '';
		this.render();

		try {
			const token = await this.secrets.get(SECRET_KEY);
			if (generation !== this.generation) {
				return;
			}
			this.hasKey = Boolean(token);
			if (!token) {
				this.state = 'unconfigured';
				this.usage = undefined;
				this.render();
				return;
			}
			this.render();
			const usage = await this.loadUsage(token);
			if (generation !== this.generation) {
				return;
			}
			this.usage = usage;
			this.state = 'ready';
		} catch (error) {
			if (generation !== this.generation) {
				return;
			}
			this.usage = undefined;
			this.state = 'error';
			this.errorMessage =
				error instanceof UsageError
					? error.message
					: 'An unexpected error occurred while loading usage.';
		}
		this.render();
	}

	async requestSignOut(): Promise<void> {
		if (this.signingOut || this.confirmingSignOut) {
			return;
		}
		this.confirmingSignOut = true;
		let confirmed: boolean;
		try {
			confirmed = await this.confirmSignOut();
		} catch {
			confirmed = false;
		} finally {
			this.confirmingSignOut = false;
		}
		if (!confirmed) {
			return;
		}
		await this.signOut();
	}

	async signOut(): Promise<void> {
		if (this.signingOut) {
			return;
		}
		this.signingOut = true;
		++this.credentialRevision;
		++this.generation;
		this.state = 'loading';
		this.usage = undefined;
		this.render();
		try {
			await Promise.allSettled(this.pendingSaves);
			await this.secrets.delete(SECRET_KEY);
			this.hasKey = false;
			this.state = 'unconfigured';
			this.errorMessage = '';
		} catch {
			this.state = 'error';
			this.errorMessage =
				'Could not remove the API key. Try signing out again.';
		} finally {
			this.signingOut = false;
			this.render();
		}
	}

	private render(): void {
		if (!this.view) {
			return;
		}
		this.view.webview.html = this.getHtml();
	}

	private getHtml(): string {
		const csp = this.view?.webview.cspSource ?? '';
		let body: string;

		if (this.state === 'loading') {
			body = this.renderLoading();
		} else if (this.state === 'unconfigured') {
			body = `
        <section class="panel">
          <div class="panel-icon" aria-hidden="true">${KEY_ICON}</div>
          <p class="panel-title">No key connected</p>
          <p class="panel-text">Connect an OpenCode Go API key to view usage.</p>
          <button id="configure">Configure API key</button>
        </section>`;
		} else if (this.state === 'error') {
			body = `
        <section class="panel error" role="alert">
          <div class="panel-icon" aria-hidden="true">${WARNING_ICON}</div>
          <p class="panel-text">${escapeHtml(this.errorMessage)}</p>
          <div class="actions">
            <button id="configure">Configure API key</button>
            <button id="refresh" class="secondary">Try again</button>
          </div>
        </section>`;
		} else {
			body = this.renderUsage(this.usage);
		}

		return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src ${csp} 'unsafe-inline'; script-src ${csp} 'unsafe-inline';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    html {
      min-height: 100%;
      background:
        radial-gradient(140% 90% at 100% 0%, rgba(56, 189, 248, 0.08), transparent 60%),
        radial-gradient(120% 80% at 0% 100%, rgba(167, 139, 250, 0.07), transparent 55%);
    }
    body {
      margin: 0;
      padding: 12px 12px 16px;
      font-family: var(--vscode-font-family);
      font-size: 12px;
      color: var(--vscode-foreground);
      -webkit-font-smoothing: antialiased;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 2px 2px 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .brand-dot {
      flex: none;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: linear-gradient(135deg, #38bdf8, #818cf8);
      box-shadow: 0 0 10px rgba(56, 189, 248, 0.8);
      animation: breathe 2.8s ease-in-out infinite;
    }
    .title {
      margin: 0;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--vscode-descriptionForeground);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .pill {
      flex: none;
      padding: 3px 8px;
      border: 1px solid rgba(127, 127, 127, 0.25);
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      color: var(--vscode-descriptionForeground);
      background: rgba(127, 127, 127, 0.14);
    }
    .pill.ok {
      color: var(--vscode-charts-green, #3fb950);
      background: rgba(63, 185, 80, 0.12);
      border-color: rgba(63, 185, 80, 0.28);
    }
    .pill.limited {
      color: var(--vscode-errorForeground, #f14c4c);
      background: rgba(239, 68, 68, 0.12);
      border-color: rgba(239, 68, 68, 0.3);
    }
    .meter {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      margin-bottom: 10px;
      overflow: hidden;
      border: 1px solid var(--vscode-widget-border, rgba(127, 127, 127, 0.22));
      border-radius: 12px;
      background: linear-gradient(160deg, rgba(127, 127, 127, 0.1), rgba(127, 127, 127, 0.03));
      transition:
        transform 0.25s cubic-bezier(0.22, 1, 0.36, 1),
        border-color 0.25s ease,
        box-shadow 0.25s ease;
      animation: rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
      animation-delay: calc(var(--i, 0) * 80ms);
    }
    .meter::before {
      content: "";
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(
        120% 140% at 0% 0%,
        color-mix(in srgb, var(--from, #38bdf8) 18%, transparent),
        transparent 55%
      );
    }
    .meter:hover {
      transform: translateY(-2px);
      border-color: rgba(127, 127, 127, 0.4);
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18);
    }
    .meter.limited {
      border-color: rgba(239, 68, 68, 0.35);
      box-shadow: inset 0 0 24px rgba(239, 68, 68, 0.08);
    }
    .meter.limited .badge {
      color: var(--vscode-errorForeground, #f14c4c);
      background: rgba(239, 68, 68, 0.16);
      animation: pulse 1.8s ease-in-out infinite;
    }
    .gauge {
      position: relative;
      flex: none;
      width: 54px;
      height: 54px;
    }
    .ring {
      width: 100%;
      height: 100%;
      overflow: visible;
      transform: rotate(-90deg);
      transform-origin: 50% 50%;
    }
    .ring circle { fill: none; stroke-width: 4; }
    .ring-track { stroke: rgba(127, 127, 127, 0.22); }
    .ring-value {
      stroke-linecap: round;
      transition: stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1);
      transition-delay: calc(var(--i, 0) * 90ms);
      filter: drop-shadow(0 0 5px color-mix(in srgb, var(--to, #6366f1) 55%, transparent));
    }
    .gauge-label {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      font-variant-numeric: tabular-nums;
    }
    .gauge-value {
      display: flex;
      align-items: baseline;
      gap: 1px;
      line-height: 1.1;
    }
    .count { font-size: 14px; font-weight: 600; }
    .gauge-unit { font-size: 8.5px; opacity: 0.65; }
    .gauge-sub {
      margin-top: 1px;
      font-size: 7.5px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      opacity: 0.55;
    }
    .details { flex: 1; min-width: 0; }
    .meter-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .meter-name { font-size: 12px; font-weight: 600; }
    .badge {
      flex: none;
      padding: 2px 6px;
      border-radius: 999px;
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: var(--vscode-descriptionForeground);
      background: rgba(127, 127, 127, 0.14);
    }
    .reset {
      margin-top: 5px;
      color: var(--vscode-descriptionForeground);
      font-size: 10.5px;
      line-height: 1.4;
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }
    .panel {
      padding: 18px 14px;
      border: 1px solid var(--vscode-widget-border, rgba(127, 127, 127, 0.22));
      border-radius: 14px;
      background: linear-gradient(160deg, rgba(127, 127, 127, 0.1), rgba(127, 127, 127, 0.03));
      text-align: center;
      animation: rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards;
    }
    .panel-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
      margin-bottom: 10px;
      border-radius: 12px;
      color: var(--vscode-charts-blue, #3794ff);
      background: rgba(56, 189, 248, 0.12);
    }
    .panel-icon svg { width: 20px; height: 20px; }
    .panel-title { margin: 0 0 4px; font-size: 12.5px; font-weight: 600; }
    .panel-text {
      margin: 0 0 12px;
      color: var(--vscode-descriptionForeground);
      line-height: 1.5;
    }
    .panel.error {
      border-color: rgba(239, 68, 68, 0.4);
      background: linear-gradient(160deg, rgba(239, 68, 68, 0.12), rgba(239, 68, 68, 0.03));
    }
    .panel.error .panel-icon {
      color: var(--vscode-errorForeground, #f14c4c);
      background: rgba(239, 68, 68, 0.14);
    }
    .panel.error .panel-text { color: var(--vscode-errorForeground, #f14c4c); }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px;
      margin-top: 10px;
    }
    button {
      margin: 0;
      padding: 7px 14px;
      border: 0;
      border-radius: 8px;
      font: inherit;
      font-weight: 500;
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      cursor: pointer;
      transition:
        transform 0.18s ease,
        background 0.18s ease,
        box-shadow 0.18s ease;
    }
    button:hover {
      transform: translateY(-1px);
      background: var(--vscode-button-hoverBackground, var(--vscode-button-background));
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.22);
    }
    button:active { transform: translateY(0); box-shadow: none; }
    button:focus-visible {
      outline: 1px solid var(--vscode-focusBorder);
      outline-offset: 2px;
    }
    button.secondary {
      color: var(--vscode-button-secondaryForeground);
      background: var(--vscode-button-secondaryBackground);
    }
    button.secondary:hover {
      background: var(--vscode-button-secondaryHoverBackground, var(--vscode-button-secondaryBackground));
    }
    #signOut {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid color-mix(in srgb, var(--vscode-errorForeground, #f14c4c) 50%, transparent);
      border-radius: 8px;
      font-weight: 600;
      letter-spacing: 0.03em;
      color: var(--vscode-errorForeground, #f14c4c);
      background: color-mix(in srgb, var(--vscode-errorForeground, #f14c4c) 10%, transparent);
    }
    #signOut:hover {
      color: #ffffff;
      background: var(--vscode-errorForeground, #f14c4c);
      border-color: var(--vscode-errorForeground, #f14c4c);
      box-shadow: 0 6px 18px rgba(239, 68, 68, 0.3);
    }
    .loading { display: flex; flex-direction: column; gap: 10px; }
    .loadbar {
      position: relative;
      height: 3px;
      overflow: hidden;
      border-radius: 999px;
      background: rgba(127, 127, 127, 0.16);
    }
    .loadbar span {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 45%;
      border-radius: inherit;
      background: linear-gradient(90deg, transparent, #38bdf8, #a78bfa, transparent);
      animation: sweep 1.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
    }
    .skeleton {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border: 1px solid var(--vscode-widget-border, rgba(127, 127, 127, 0.2));
      border-radius: 12px;
      background: linear-gradient(160deg, rgba(127, 127, 127, 0.09), rgba(127, 127, 127, 0.03));
      animation: rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards;
      animation-delay: calc(var(--i, 0) * 80ms);
    }
    .sk-ring {
      flex: none;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: conic-gradient(
        from 0deg,
        rgba(56, 189, 248, 0.75),
        rgba(129, 140, 248, 0.35),
        rgba(167, 139, 250, 0.05),
        transparent 72%
      );
      -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
      mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
      animation: spin 1.1s linear infinite;
    }
    .sk-meta { flex: 1; min-width: 0; }
    .sk-line {
      height: 9px;
      margin: 6px 0;
      border-radius: 999px;
      background: linear-gradient(
        90deg,
        rgba(127, 127, 127, 0.12) 20%,
        rgba(127, 127, 127, 0.3) 50%,
        rgba(127, 127, 127, 0.12) 80%
      );
      background-size: 220% 100%;
      animation: shimmer 1.5s ease-in-out infinite;
    }
    .sk-line.w40 { width: 40%; }
    .sk-line.w70 { width: 70%; }
    .sk-line.w55 { width: 55%; }
    .loading-text {
      margin: 2px 0 0;
      text-align: center;
      font-size: 10.5px;
      letter-spacing: 0.04em;
      color: var(--vscode-descriptionForeground);
      animation: pulse 1.8s ease-in-out infinite;
    }
    @keyframes rise {
      from { opacity: 0; transform: translateY(8px) scale(0.985); }
      to { opacity: 1; transform: none; }
    }
    @keyframes breathe {
      0%, 100% { opacity: 0.55; transform: scale(0.85); }
      50% { opacity: 1; transform: scale(1.1); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 0.5; }
      50% { opacity: 1; }
    }
    @keyframes sweep {
      from { left: -45%; }
      to { left: 100%; }
    }
    @keyframes shimmer {
      from { background-position: 180% 0; }
      to { background-position: -80% 0; }
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.001ms !important;
        transition-delay: 0ms !important;
      }
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="brand">
      <span class="brand-dot" aria-hidden="true"></span>
      <h2 class="title">OpenCode Go usage</h2>
    </div>
    ${this.renderPill()}
  </header>
  ${body}
  ${this.hasKey && !this.signingOut ? '<div class="actions"><button id="signOut">Sign out</button></div>' : ''}
  <script>
    const vscode = acquireVsCodeApi();
    const post = (id, command) => {
      document.getElementById(id)?.addEventListener("click", () => {
        vscode.postMessage({ command });
      });
    };
    post("configure", "configure");
    post("refresh", "refresh");
    post("signOut", "signOut");

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
    const formatPercent = value => String(Math.round(value * 10) / 10);
    const delayFor = element => {
      const index = Number(element.closest(".meter")?.style.getPropertyValue("--i") ?? 0);
      return Number.isFinite(index) ? index * 90 : 0;
    };

    for (const element of document.querySelectorAll("[data-count]")) {
      const target = Number(element.getAttribute("data-count"));
      if (!Number.isFinite(target)) continue;
      if (reduceMotion) {
        element.textContent = formatPercent(target);
        continue;
      }
      const start = performance.now() + delayFor(element);
      const duration = 1000;
      const step = now => {
        const progress = Math.min(1, Math.max(0, (now - start) / duration));
        element.textContent =
          progress < 1
            ? String(Math.round(target * easeOutCubic(progress)))
            : formatPercent(target);
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    for (const ring of document.querySelectorAll(".ring-value")) {
      const target = Number(ring.getAttribute("data-offset"));
      if (!Number.isFinite(target)) continue;
      if (reduceMotion) {
        ring.style.strokeDashoffset = target;
        continue;
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          ring.style.strokeDashoffset = target;
        })
      );
    }
  </script>
</body>
</html>`;
	}

	private renderPill(): string {
		if (this.state !== 'ready' || !this.usage) {
			return '';
		}
		const meters = [
			this.usage.rolling,
			this.usage.weekly,
			this.usage.monthly
		];
		if (meters.some(meter => meter.status === 'rate-limited')) {
			return '<span class="pill limited">Rate limited</span>';
		}
		return '<span class="pill ok">All limits OK</span>';
	}

	private renderLoading(): string {
		const label = this.signingOut ? 'Signing out…' : 'Loading usage…';
		const skeletons = [0, 1, 2]
			.map(
				index => `
      <div class="skeleton" style="--i:${index}" aria-hidden="true">
        <div class="sk-ring"></div>
        <div class="sk-meta">
          <div class="sk-line w40"></div>
          <div class="sk-line w70"></div>
          <div class="sk-line w55"></div>
        </div>
      </div>`
			)
			.join('');
		return `
    <div class="loading" role="status" aria-live="polite">
      <div class="loadbar" aria-hidden="true"><span></span></div>
      ${skeletons}
      <p class="loading-text">${label}</p>
    </div>`;
	}

	private renderUsage(usage?: Usage): string {
		if (!usage) {
			return '';
		}
		const meters = [
			{
				label: '5-hour limit',
				meter: usage.rolling,
				from: '#38bdf8',
				to: '#6366f1'
			},
			{
				label: 'Weekly limit',
				meter: usage.weekly,
				from: '#a78bfa',
				to: '#ec4899'
			},
			{
				label: 'Monthly limit',
				meter: usage.monthly,
				from: '#34d399',
				to: '#06b6d4'
			}
		] as const;
		return meters
			.map((entry, index) => this.renderMeter(index, entry))
			.join('');
	}

	private renderMeter(
		index: number,
		{
			label,
			meter,
			from,
			to
		}: {
			readonly label: string;
			readonly meter: Usage['rolling'];
			readonly from: string;
			readonly to: string;
		}
	): string {
		const limited = meter.status === 'rate-limited';
		const percent = clampPercent(meter.percent);
		const display = formatPercent(percent);
		const reset = dayjs(meter.resetsAt).format(
			this.getResetAtDateTimeFormat()
		);
		const gradientId = `meter-gradient-${index}`;
		const fromColor = limited ? '#f97316' : from;
		const toColor = limited ? '#ef4444' : to;
		const circumference = 2 * Math.PI * RING_RADIUS;
		const offset = circumference * (1 - percent / 100);

		return `
      <article class="meter${limited ? ' limited' : ''}"
        style="--i:${index}; --from:${fromColor}; --to:${toColor};">
        <div class="gauge" role="progressbar"
          aria-label="${label} usage"
          aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"
          aria-valuetext="${display}% used">
          <svg class="ring" viewBox="0 0 48 48" aria-hidden="true">
            <defs>
              <linearGradient id="${gradientId}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${fromColor}"/>
                <stop offset="100%" stop-color="${toColor}"/>
              </linearGradient>
            </defs>
            <circle class="ring-track" cx="24" cy="24" r="${RING_RADIUS}"/>
            <circle class="ring-value" cx="24" cy="24" r="${RING_RADIUS}"
              stroke="url(#${gradientId})"
              data-percent="${percent}" data-offset="${offset}"
              style="stroke-dasharray:${circumference}; stroke-dashoffset:${circumference};"/>
          </svg>
          <span class="gauge-label" aria-hidden="true">
            <span class="gauge-value"><span class="count" data-count="${percent}">0</span><span class="gauge-unit">%</span></span>
            <span class="gauge-sub">used</span>
          </span>
        </div>
        <div class="details">
          <div class="meter-top">
            <span class="meter-name">${label}</span>
            ${limited ? '<span class="badge">Rate limited</span>' : ''}
          </div>
          <span class="sr-only">${label}: ${display}% used</span>
          <div class="reset">Resets ${escapeHtml(reset)}</div>
        </div>
      </article>`;
	}
}

const RING_RADIUS = 20;

const KEY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="4"/><path d="M11 11l9 9"/><path d="M17 17l2-2"/></svg>`;

const WARNING_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 21 20H3z"/><path d="M12 9.5v4.5"/><path d="M12 17h.01"/></svg>`;

function clampPercent(value: number): number {
	return Math.min(100, Math.max(0, value));
}

function formatPercent(value: number): string {
	const rounded = Math.round(value * 10) / 10;
	return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}
