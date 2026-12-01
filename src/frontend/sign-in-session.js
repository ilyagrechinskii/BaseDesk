const demoKey = 'basedesk.session';
const protectedKey = 'basedesk.session.protected';

function validSession(session) {
  return typeof session?.email === 'string' &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(session.userId);
}

export async function readSession({ localDesktop, serverUrl, canRemember }) {
  try {
    const demo = JSON.parse(localStorage.getItem(demoKey));
    if (demo?.token) localStorage.removeItem(demoKey);
    if (localDesktop) return validSession(demo) && !demo.token ? demo : null;
  } catch {
    localStorage.removeItem(demoKey);
  }

  if (localDesktop || !canRemember) return null;
  try {
    const encrypted = localStorage.getItem(protectedKey);
    if (!encrypted) return null;
    const session = JSON.parse(await globalThis.baseDeskApi.unprotectSession(encrypted));
    if (validSession(session) && /^[0-9a-f]{64}$/i.test(session.token) && session.serverUrl === serverUrl)
      return session;
  } catch {
    // Invalid or unavailable local credentials require a fresh sign-in.
  }
  return null;
}

export async function saveSession(session, remember) {
  if (!session.token) {
    localStorage.setItem(demoKey, JSON.stringify(session));
  } else if (remember) {
    const encrypted = await globalThis.baseDeskApi.protectSession(JSON.stringify(session));
    localStorage.setItem(protectedKey, encrypted);
  }
}

export function forgetSession(localDesktop) {
  localStorage.removeItem(localDesktop ? demoKey : protectedKey);
}
