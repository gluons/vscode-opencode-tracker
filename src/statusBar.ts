import type * as vscode from 'vscode';
import dayjs from 'dayjs';
import { UsageError, type Usage } from './api';
import { SECRET_KEY } from './usageViewProvider';

type PanelState =
	| { kind: 'loading' }
	| { kind: 'unconfigured' }
	| { kind: 'error'; message: string; hasKey: boolean }
	| { kind: 'ready'; usage: Usage; hasKey: true };

export interface PanelAssets {
	html: string;
	root: vscode.Uri;
	css: vscode.Uri;
	script: vscode.Uri;
}

export class UsagePanelProvider implements vscode.WebviewViewProvider {
	static readonly viewType = 'opencodeGoTrackerUsagePanel';
	private view?: vscode.WebviewView;
	private state: PanelState = { kind: 'loading' };
	private generation = 0;

	constructor(
		private readonly secrets: Pick<vscode.SecretStorage, 'get'>,
		private readonly loadUsage: (token: string) => Promise<Usage>,
		private readonly configure: () => Thenable<unknown>,
		private readonly signOut: () => Thenable<unknown>,
		private readonly getResetFormat: () => string,
		private readonly getAssets: () => PanelAssets
	) {}

	resolveWebviewView(view: vscode.WebviewView): void {
		this.view = view;
		const assets = this.getAssets();
		view.webview.options = {
			enableScripts: true,
			localResourceRoots: [assets.root]
		};
		view.webview.html = assets.html
			.replaceAll('{{CSP_SOURCE}}', view.webview.cspSource)
			.replaceAll(
				'{{CSS_URI}}',
				String(view.webview.asWebviewUri(assets.css))
			)
			.replaceAll(
				'{{SCRIPT_URI}}',
				String(view.webview.asWebviewUri(assets.script))
			);

		const messageListener = view.webview.onDidReceiveMessage(
			(message: unknown) => {
				if (
					!message ||
					typeof message !== 'object' ||
					!('command' in message)
				) {
					return;
				}
				if (message.command === 'ready') {
					this.render();
				} else if (message.command === 'refresh') {
					void this.refresh();
				} else if (message.command === 'configure') {
					void this.configure();
				} else if (message.command === 'signOut') {
					void this.signOut();
				}
			}
		);
		const visibilityListener = view.onDidChangeVisibility(() => {
			if (view.visible) {
				void this.refresh();
			}
		});
		view.onDidDispose(() => {
			messageListener.dispose();
			visibilityListener.dispose();
			if (this.view === view) {
				this.view = undefined;
				++this.generation;
			}
		});
		void this.refresh();
	}

	async refresh(): Promise<void> {
		if (!this.view) {
			return;
		}
		const generation = ++this.generation;
		this.state = { kind: 'loading' };
		this.render();
		let hasKey = false;
		try {
			const token = await this.secrets.get(SECRET_KEY);
			if (generation !== this.generation) {
				return;
			}
			if (!token) {
				this.state = { kind: 'unconfigured' };
			} else {
				hasKey = true;
				const usage = await this.loadUsage(token);
				if (generation !== this.generation) {
					return;
				}
				this.state = { kind: 'ready', usage, hasKey: true };
			}
		} catch (error) {
			if (generation !== this.generation) {
				return;
			}
			this.state = {
				kind: 'error',
				hasKey,
				message:
					error instanceof UsageError
						? error.message
						: 'An unexpected error occurred while loading usage.'
			};
		}
		this.render();
	}

	updateView(): void {
		this.render();
	}

	private render(): void {
		if (!this.view) {
			return;
		}
		const state =
			this.state.kind === 'ready'
				? {
						kind: 'ready',
						hasKey: true,
						meters: (
							[
								['5-hour limit', this.state.usage.rolling],
								['Weekly limit', this.state.usage.weekly],
								['Monthly limit', this.state.usage.monthly]
							] as const
						).map(([label, meter]) => ({
							label,
							percent: meter.percent,
							limited: meter.status === 'rate-limited',
							reset: dayjs(meter.resetsAt).format(
								this.getResetFormat()
							)
						}))
					}
				: this.state;
		void this.view.webview.postMessage({ type: 'state', state });
	}
}
