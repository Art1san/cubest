// First paint needs all routes, case sets and saved algorithm preferences.
// The timer renders a loading message until IndexedDB has read its sessions.
route();
historyStore.load();
