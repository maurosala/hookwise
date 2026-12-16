const $ = (id: string) => document.getElementById(id) as HTMLElement

// Chrome does not let extensions pin themselves: show instructions until the user does it.
function showPinState(isOnToolbar: boolean): void {
  $('pin').hidden = isOnToolbar
  $('pinned').hidden = !isOnToolbar
}

void chrome.action.getUserSettings().then((s) => showPinState(s.isOnToolbar))
chrome.action.onUserSettingsChanged.addListener((change) => {
  if (change.isOnToolbar !== undefined) showPinState(change.isOnToolbar)
})

$('options').addEventListener('click', () => void chrome.runtime.openOptionsPage())
