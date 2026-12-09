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
			body = `<div class="state" role="status">${this.signingOut ? 'Signing out…' : 'Loading usage…'}</div>`;
		} else if (this.state === 'unconfigured') {
			body = `
        <div class="state">
          <p>Connect an OpenCode Go API key to view usage.</p>
          <button id="configure">Configure API key</button>
        </div>`;
		} else if (this.state === 'error') {
			body = `
        <div class="state error" role="alert">
          <p>${escapeHtml(this.errorMessage)}</p>
          <button id="configure">Configure API key</button>
          <button id="refresh">Try again</button>
        </div>`;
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
    body {
      font-family: var(--vscode-font-family);
      color: var(--vscode-foreground);
      padding: 8px;
    }
    .title {
      margin: 4px 0 12px;
      font-size: 13px;
      font-weight: 600;
    }
    .meter {
      margin: 10px 0 16px;
    }
    .meter-header {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 12px;
    }
    .track {
      height: 8px;
      overflow: hidden;
      border-radius: 4px;
      background: var(--vscode-progressBar-background, rgba(127, 127, 127, 0.25));
    }
    .fill {
      height: 100%;
      border-radius: 4px;
      background: var(--vscode-charts-blue, #3794ff);
    }
    .limited .fill {
      background: var(--vscode-errorForeground, #f14c4c);
    }
    .reset {
      margin-top: 5px;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
    }
    .state {
      margin-top: 12px;
      line-height: 1.5;
    }
    .error { color: var(--vscode-errorForeground); }
    button {
      margin: 4px 6px 4px 0;
      border: 0;
      border-radius: 2px;
      padding: 6px 10px;
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      cursor: pointer;
    }
  </style>
</head>
<body>
  <h2 class="title">OpenCode Go usage</h2>
  ${body}
  ${this.hasKey && !this.signingOut ? '<button id="signOut">Sign out</button>' : ''}
  <script>
    const vscode = acquireVsCodeApi();
    document.getElementById("configure")?.addEventListener("click", () => {
      vscode.postMessage({ command: "configure" });
    });
    document.getElementById("refresh")?.addEventListener("click", () => {
      vscode.postMessage({ command: "refresh" });
    });
    document.getElementById("signOut")?.addEventListener("click", () => {
      vscode.postMessage({ command: "signOut" });
    });
  </script>
</body>
</html>`;
	}

	private renderUsage(usage?: Usage): string {
		if (!usage) {
			return '';
		}
		return [
			this.renderMeter('5-hour', usage.rolling),
			this.renderMeter('Weekly', usage.weekly),
			this.renderMeter('Monthly', usage.monthly)
		].join('');
	}

	private renderMeter(label: string, meter: Usage['rolling']): string {
		const reset = dayjs(meter.resetsAt).format(
			this.getResetAtDateTimeFormat()
		);
		const status =
			meter.status === 'rate-limited' ? 'Rate limited' : 'Available';
		return `
      <div class="meter ${meter.status === 'rate-limited' ? 'limited' : ''}">
        <div class="meter-header">
          <strong>${label}</strong>
          <span>${meter.percent}% used</span>
        </div>
        <div class="track" role="progressbar"
          aria-label="${label} usage"
          aria-valuemin="0" aria-valuemax="100" aria-valuenow="${meter.percent}">
          <div class="fill" style="width: ${meter.percent}%"></div>
        </div>
        <div class="reset">Resets ${escapeHtml(reset)} · ${status}</div>
      </div>`;
	}
}

function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}
