const vscode = acquireVsCodeApi();
const refresh = document.getElementById('refresh');
const message = document.getElementById('message');
const messageText = message.querySelector('span:last-child');
const meters = document.getElementById('meters');
const configure = document.getElementById('configure');
const template = document.getElementById('meter-template');

refresh.addEventListener('click', () => {
	vscode.postMessage({ command: 'refresh' });
});
configure.addEventListener('click', () => {
	vscode.postMessage({ command: 'configure' });
});

window.addEventListener('message', event => {
	if (event.data.type !== 'state') {
		return;
	}
	const state = event.data.state;
	meters.replaceChildren();
	meters.hidden = state.kind !== 'ready';
	configure.hidden = state.kind !== 'unconfigured' && state.kind !== 'error';
	message.hidden = state.kind === 'ready';
	message.classList.toggle('loading', state.kind === 'loading');
	refresh.disabled =
		state.kind === 'loading' || state.kind === 'unconfigured';

	if (state.kind === 'loading' || state.kind === 'unconfigured') {
		messageText.textContent =
			state.kind === 'loading'
				? 'Loading usage…'
				: 'Connect an OpenCode Go API key to view usage.';
	} else if (state.kind === 'error') {
		messageText.textContent = state.message;
	} else if (state.kind === 'ready') {
		for (const item of state.meters) {
			const card = template.content.firstElementChild.cloneNode(true);
			const percent = Math.round(item.percent * 10) / 10;
			card.classList.toggle('limited', item.limited);
			card.querySelector('h2').textContent = item.label;
			card.querySelector('.badge').hidden = !item.limited;
			card.querySelector('.amount strong').textContent = `${percent}%`;
			const progress = card.querySelector('progress');
			progress.value = item.percent;
			progress.setAttribute('aria-label', `${item.label} usage`);
			progress.setAttribute('aria-valuetext', `${percent}% used`);
			card.querySelector('.reset').textContent = `Resets ${item.reset}`;
			meters.append(card);
		}
	}
});

vscode.postMessage({ command: 'ready' });
