import * as vscode from 'vscode';
import { readFileSync } from 'node:fs';
import {
	DEFAULT_RESET_AT_DATE_TIME_FORMAT,
	DEFAULT_USAGE_CHART_STYLE,
	SECRET_KEY,
	UsageViewProvider
} from './usageViewProvider';
import { fetchUsage } from './api';
import { UsagePanelProvider } from './statusBar';

export function activate(context: vscode.ExtensionContext): void {
	const statusBar = vscode.window.createStatusBarItem(
		'opencodeGoTracker.usage',
		vscode.StatusBarAlignment.Right
	);
	statusBar.name = 'OpenCode Go Usage Tracker';
	statusBar.text = '$(opencode-go)';
	statusBar.tooltip = 'Show OpenCode Go usage';
	statusBar.command = 'opencodeGoTracker.showUsage';
	statusBar.show();

	const provider = new UsageViewProvider(
		context.secrets,
		() => vscode.commands.executeCommand('opencodeGoTracker.configure'),
		token =>
			fetchUsage(
				token,
				globalThis.fetch,
				context.extension.packageJSON.version
			),
		() =>
			vscode.workspace
				.getConfiguration('opencodeGoTracker')
				.get(
					'resetAtDateTimeFormat',
					DEFAULT_RESET_AT_DATE_TIME_FORMAT
				),
		async () =>
			(await vscode.window.showWarningMessage(
				'Sign out of OpenCode Go?',
				{
					modal: true,
					detail: 'The API key stored for this editor will be removed. You can connect it again at any time.'
				},
				'Sign Out'
			)) === 'Sign Out',
		() =>
			vscode.workspace
				.getConfiguration('opencodeGoTracker')
				.get('chartStyle', DEFAULT_USAGE_CHART_STYLE)
	);
	const panel = new UsagePanelProvider(
		context.secrets,
		token =>
			fetchUsage(
				token,
				globalThis.fetch,
				context.extension.packageJSON.version
			),
		() => vscode.commands.executeCommand('opencodeGoTracker.configure'),
		() => provider.requestSignOut(),
		() =>
			vscode.workspace
				.getConfiguration('opencodeGoTracker')
				.get(
					'resetAtDateTimeFormat',
					DEFAULT_RESET_AT_DATE_TIME_FORMAT
				),
		() => {
			const root = vscode.Uri.joinPath(context.extensionUri, 'resources');
			return {
				root,
				html: readFileSync(
					vscode.Uri.joinPath(root, 'panel.html').fsPath,
					'utf8'
				),
				css: vscode.Uri.joinPath(root, 'panel.css'),
				script: vscode.Uri.joinPath(root, 'panel.js')
			};
		}
	);

	context.subscriptions.push(
		statusBar,
		vscode.window.registerWebviewViewProvider(
			UsagePanelProvider.viewType,
			panel
		),
		vscode.window.registerWebviewViewProvider(
			UsageViewProvider.viewType,
			provider
		),
		vscode.workspace.onDidChangeConfiguration(event => {
			if (event.affectsConfiguration('opencodeGoTracker')) {
				provider.updateView();
				panel.updateView();
			}
		}),
		context.secrets.onDidChange(event => {
			if (event.key === SECRET_KEY) {
				void panel.refresh();
			}
		}),
		vscode.commands.registerCommand(
			'opencodeGoTracker.configure',
			async () => {
				const revision = provider.getCredentialRevision();
				const token = await vscode.window.showInputBox({
					title: 'OpenCode Go API Key',
					prompt: 'Enter an eligible OpenCode API key',
					password: true,
					ignoreFocusOut: true
				});
				if (token === undefined) {
					return;
				}
				if (!token.trim()) {
					void vscode.window.showErrorMessage(
						'An API key cannot be empty.'
					);
					return;
				}
				try {
					if (await provider.saveKey(token.trim(), revision)) {
						void vscode.window.showInformationMessage(
							'OpenCode Go API key saved.'
						);
					} else {
						void vscode.window.showInformationMessage(
							'The API key was not saved because sign out occurred.'
						);
					}
				} catch {
					void vscode.window.showErrorMessage(
						'Could not save the OpenCode Go API key.'
					);
				}
			}
		),
		vscode.commands.registerCommand('opencodeGoTracker.refresh', () =>
			Promise.all([provider.refresh(), panel.refresh()])
		),
		vscode.commands.registerCommand('opencodeGoTracker.showUsage', () =>
			vscode.commands.executeCommand(
				`${UsagePanelProvider.viewType}.focus`
			)
		)
	);
}

export function deactivate(): void {
	// No cleanup is needed; subscriptions are disposed by VS Code.
}
