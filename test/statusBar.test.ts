import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import type * as vscode from 'vscode';
import { UsageError, type Usage } from '../src/api';
import { UsagePanelProvider, type PanelAssets } from '../src/statusBar';
import { SECRET_KEY } from '../src/usageViewProvider';

const usage: Usage = {
	rolling: { status: 'ok', percent: 0, resetsAt: '2026-12-01T00:00:00Z' },
	weekly: { status: 'ok', percent: 42.5, resetsAt: '2026-12-01T00:00:00Z' },
	monthly: {
		status: 'rate-limited',
		percent: 100,
		resetsAt: '2026-12-01T00:00:00Z'
	}
};

function createView() {
	const messages: unknown[] = [];
	let receive: ((message: unknown) => void) | undefined;
	let dispose: (() => void) | undefined;
	const webview = {
		html: '',
		options: {},
		cspSource: 'test-source',
		asWebviewUri(uri: vscode.Uri) {
			return uri;
		},
		onDidReceiveMessage(listener: (message: unknown) => void) {
			receive = listener;
			return { dispose() {} };
		},
		async postMessage(message: unknown) {
			messages.push(message);
			return true;
		}
	};
	return {
		messages,
		webview,
		view: {
			webview,
			viewType: 'opencodeGoUsagePanel',
			visible: true,
			show() {},
			onDidChangeVisibility() {
				return { dispose() {} };
			},
			onDidDispose(listener: () => void) {
				dispose = listener;
				return { dispose() {} };
			}
		} as vscode.WebviewView,
		send(message: unknown) {
			assert.ok(receive);
			receive(message);
		},
		dispose() {
			assert.ok(dispose);
			dispose();
		}
	};
}

function uri(path: string): vscode.Uri {
	return {
		scheme: 'test',
		authority: '',
		path,
		query: '',
		fragment: '',
		fsPath: path,
		with() {
			return this;
		},
		toString() {
			return path;
		},
		toJSON() {
			return { scheme: 'test', path };
		}
	};
}

const assets: PanelAssets = {
	html: '{{CSP_SOURCE}} {{CSS_URI}} {{SCRIPT_URI}}',
	root: uri('root'),
	css: uri('panel.css'),
	script: uri('panel.js')
};

test('panel refresh is disabled without a key and enabled after configuration', () => {
	let onMessage: ((event: { data: unknown }) => void) | undefined;
	const refresh = { disabled: true, addEventListener() {} };
	const messageText = { textContent: '' };
	const message = {
		hidden: false,
		querySelector: () => messageText,
		classList: { toggle() {} }
	};
	const elements: Record<string, object> = {
		refresh,
		message,
		meters: { hidden: true, replaceChildren() {} },
		configure: { hidden: true, addEventListener() {} },
		'meter-template': {}
	};
	runInNewContext(
		readFileSync(join(process.cwd(), 'resources', 'panel.js'), 'utf8'),
		{
			acquireVsCodeApi: () => ({ postMessage() {} }),
			document: { getElementById: (id: string) => elements[id] },
			window: {
				addEventListener(
					_type: string,
					listener: (event: { data: unknown }) => void
				) {
					onMessage = listener;
				}
			}
		}
	);
	const update = (kind: string) => {
		assert.ok(onMessage);
		onMessage({ data: { type: 'state', state: { kind, meters: [] } } });
	};

	for (const kind of ['loading', 'unconfigured']) {
		update(kind);
		assert.equal(refresh.disabled, true, kind);
	}
	for (const kind of ['ready', 'error']) {
		update(kind);
		assert.equal(refresh.disabled, false, kind);
	}
	update('unconfigured');
	assert.equal(refresh.disabled, true);
});

test('panel shows all usage meters, reset times and rate limit', async () => {
	let configured = 0;
	const panel = new UsagePanelProvider(
		{
			async get(key) {
				assert.equal(key, SECRET_KEY);
				return 'test-key';
			}
		},
		async token => {
			assert.equal(token, 'test-key');
			return usage;
		},
		async () => {
			configured += 1;
		},
		() => 'YYYY',
		() => assets
	);
	const view = createView();
	panel.resolveWebviewView(view.view);
	await panel.refresh();
	view.send({ command: 'ready' });
	assert.equal(view.webview.html, 'test-source panel.css panel.js');
	assert.deepEqual(view.messages.at(-1), {
		type: 'state',
		state: {
			kind: 'ready',
			meters: [
				{
					label: '5-hour limit',
					percent: 0,
					limited: false,
					reset: '2026'
				},
				{
					label: 'Weekly limit',
					percent: 42.5,
					limited: false,
					reset: '2026'
				},
				{
					label: 'Monthly limit',
					percent: 100,
					limited: true,
					reset: '2026'
				}
			]
		}
	});
	assert.doesNotMatch(JSON.stringify(view.messages), /test-key/);
	view.send({ command: 'configure' });
	assert.equal(configured, 1);
});

test('panel reports missing credentials and API failures without usage', async () => {
	let key: string | undefined;
	let failure: Error = new UsageError(
		'unauthorized',
		'The API key is invalid.'
	);
	const panel = new UsagePanelProvider(
		{
			async get() {
				return key;
			}
		},
		async () => {
			throw failure;
		},
		async () => {},
		() => 'YYYY',
		() => assets
	);
	const view = createView();
	panel.resolveWebviewView(view.view);
	await panel.refresh();
	assert.deepEqual(view.messages.at(-1), {
		type: 'state',
		state: { kind: 'unconfigured' }
	});

	key = 'test-key';
	for (const error of [
		failure,
		new UsageError('forbidden', 'This API key is not covered.'),
		new UsageError('network', 'Could not connect.'),
		new UsageError('malformed', 'Invalid response.'),
		new Error('private details')
	]) {
		failure = error;
		await panel.refresh();
		assert.deepEqual(view.messages.at(-1), {
			type: 'state',
			state: {
				kind: 'error',
				message:
					error instanceof UsageError
						? error.message
						: 'An unexpected error occurred while loading usage.'
			}
		});
	}
});

test('panel ignores requests superseded by sign-out or disposal', async () => {
	let key: string | undefined = 'test-key';
	let finish: ((value: Usage) => void) | undefined;
	let started: (() => void) | undefined;
	const requestStarted = new Promise<void>(resolve => {
		started = resolve;
	});
	const pending = new Promise<Usage>(resolve => {
		finish = resolve;
	});
	const panel = new UsagePanelProvider(
		{
			async get() {
				return key;
			}
		},
		async () => {
			started?.();
			return pending;
		},
		async () => {},
		() => 'YYYY',
		() => assets
	);
	const view = createView();
	panel.resolveWebviewView(view.view);
	await requestStarted;
	key = undefined;
	await panel.refresh();
	finish?.(usage);
	await new Promise<void>(resolve => setImmediate(resolve));
	assert.deepEqual(view.messages.at(-1), {
		type: 'state',
		state: { kind: 'unconfigured' }
	});
	view.dispose();
	const count = view.messages.length;
	await panel.refresh();
	assert.equal(view.messages.length, count);
});
