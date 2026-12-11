import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type * as vscode from 'vscode';
import dayjs from 'dayjs';
import { fetchUsage, Usage, UsageError } from './api';

export const SECRET_KEY = 'opencodeGoTracker.apiKey';
export const DEFAULT_RESET_AT_DATE_TIME_FORMAT = 'DD/MM/YYYY HH:mm:ss';
export const DEFAULT_USAGE_CHART_STYLE = 'ring';

export class UsageViewProvider implements vscode.WebviewViewProvider {
	public static readonly viewType = 'opencodeGoTrackerUsage';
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
			true,
		private readonly getChartStyle: () => string = () =>
			DEFAULT_USAGE_CHART_STYLE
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

	updateView(): void {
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
          <button id="configure">${KEY_ICON}<span>Configure API key</span></button>
        </section>`;
		} else if (this.state === 'error') {
			body = `
        <section class="panel error" role="alert">
          <div class="panel-icon" aria-hidden="true">${WARNING_ICON}</div>
          <p class="panel-text">${escapeHtml(this.errorMessage)}</p>
          <div class="actions">
            <button id="configure">${KEY_ICON}<span>Configure API key</span></button>
            <button id="refresh" class="secondary">${REFRESH_ICON}<span>Try again</span></button>
          </div>
        </section>`;
		} else {
			body = this.renderUsage(this.usage);
		}

		const assets = loadAssets();
		const html = renderTemplate(assets.html, {
			CSP_SOURCE: csp,
			STYLES: assets.styles,
			PILL: this.renderPill(),
			BODY: body,
			SIGN_OUT:
				this.hasKey && !this.signingOut
					? `<div class="actions"><button id="signOut">${SIGN_OUT_ICON}<span>Sign out</span></button></div>`
					: ''
		});
		return html
			.split('<!-- SCRIPT_PLACEHOLDER -->')
			.join(`<script>\n${assets.script}</script>`);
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
		return '<span class="pill ok">No limits reached</span>';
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
		entry: {
			readonly label: string;
			readonly meter: Usage['rolling'];
			readonly from: string;
			readonly to: string;
		}
	): string {
		if (this.getChartStyle() === 'bar') {
			return this.renderBarMeter(index, entry);
		}
		return this.renderRingMeter(index, entry);
	}

	private renderRingMeter(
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

	private renderBarMeter(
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
		const fromColor = limited ? '#f97316' : from;
		const toColor = limited ? '#ef4444' : to;

		return `
      <article class="meter bar-meter${limited ? ' limited' : ''}"
        style="--i:${index}; --from:${fromColor}; --to:${toColor};">
        <div class="meter-top">
          <span class="meter-name">${label}</span>
          ${limited ? '<span class="badge">Rate limited</span>' : ''}
        </div>
        <div class="bar-visual">
          <div class="bar-track" role="progressbar"
            aria-label="${label} usage"
            aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"
            aria-valuetext="${display}% used">
            <div class="bar-value" data-percent="${percent}"></div>
          </div>
          <span class="bar-percent" aria-hidden="true">
            <span class="count" data-count="${percent}">0</span><span class="gauge-unit">%</span>
          </span>
        </div>
        <div class="reset">Resets ${escapeHtml(
			dayjs(meter.resetsAt).format(this.getResetAtDateTimeFormat())
		)}</div>
      </article>`;
	}
}

const RING_RADIUS = 20;

interface WebviewAssets {
	html: string;
	styles: string;
	script: string;
}

let assetCache: WebviewAssets | undefined;

function findResourceDir(): string {
	let dir = __dirname;
	for (let depth = 0; depth < 5; depth += 1) {
		const candidate = join(dir, 'resources');
		if (existsSync(join(candidate, 'usage.html'))) {
			return candidate;
		}
		const parent = dirname(dir);
		if (parent === dir) {
			break;
		}
		dir = parent;
	}
	throw new Error('Could not locate the webview resources directory.');
}

function loadAssets(): WebviewAssets {
	if (!assetCache) {
		const dir = findResourceDir();
		assetCache = {
			html: readFileSync(join(dir, 'usage.html'), 'utf8'),
			styles: readFileSync(join(dir, 'usage.css'), 'utf8'),
			script: readFileSync(join(dir, 'usage.js'), 'utf8')
		};
	}
	return assetCache;
}

function renderTemplate(
	template: string,
	values: Record<string, string>
): string {
	let result = template;
	for (const [key, value] of Object.entries(values)) {
		result = result.split(`{{${key}}}`).join(value);
	}
	return result;
}

const KEY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4"/><path d="M11 11l9 9"/><path d="M17 17l2-2"/></svg>`;

const WARNING_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 21 20H3z"/><path d="M12 9.5v4.5"/><path d="M12 17h.01"/></svg>`;

const REFRESH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`;

const SIGN_OUT_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg>`;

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
