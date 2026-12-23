// Google sign-in and reading the Sheet. Read-only: nothing here can change it.
// The access token stays in memory and is gone when the page closes.
import { CLIENT_ID } from './config.js';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
let token = '', expires = 0;

export class SheetError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }
export const signedIn = () => !!token && Date.now() < expires;

export function sheetIdFrom(link) {
  const m = /\/spreadsheets\/d\/([\w-]{20,})/.exec(link) || /^\s*([\w-]{30,})\s*$/.exec(link);
  return m ? m[1] : '';
}

let loading;
export function loadGoogle() {
  return loading ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = ok;
    s.onerror = () => { loading = null; s.remove(); no(new SheetError('offline', "Google sign-in didn't load. Check your connection or ad blocker, then try again.")); };
    document.head.append(s);
  });
}

// Call from a tap: browsers block the sign-in window otherwise.
export function signIn() {
  return new Promise((ok, no) => {
    google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE,
      callback: r => {
        if (r.error) return no(new SheetError('denied', 'Google sign-in was refused: ' + r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(new SheetError('denied', 'Tick the Google Sheets box when you sign in, so the page can read your spends.'));
        token = r.access_token; expires = Date.now() + (r.expires_in - 60) * 1000; ok();
      },
      error_callback: e => no(new SheetError('denied', e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups for this page and try again.' : 'The Google window closed before you finished signing in.')),
    }).requestAccessToken({ prompt: '' });
  });
}

export function signOut() {
  if (token) try { google.accounts.oauth2.revoke(token, () => {}); } catch (e) {}
  token = ''; expires = 0;
}

async function get(path) {
  let r;
  try { r = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + path, { headers: { Authorization: 'Bearer ' + token } }); }
  catch (e) { throw new SheetError('offline', "Couldn't reach Google Sheets. Check your connection and try again."); }
  if (r.ok) return r.json();
  if (r.status === 401) { token = ''; throw new SheetError('expired', 'Your sign-in ran out. Sign in again.'); }
  if (r.status === 404) throw new SheetError('sheet', "That Sheet wasn't found. Check the link.");
  if (r.status === 403) {
    const m = await r.json().catch(() => null);
    throw /disabled|has not been used/i.test(m?.error?.message || '')
      ? new SheetError('setup', 'The Google Sheets API is not switched on for this project in Google Cloud.')
      : new SheetError('sheet', "This Google account can't open that Sheet. Sign in with the account that owns it.");
  }
  throw new SheetError('other', `Google Sheets answered with an error (${r.status}). Try again in a minute.`);
}

export async function read(id) {
  const meta = await get(`${id}?fields=sheets.properties.title`);
  const tabs = new Set(meta.sheets.map(s => s.properties.title));
  if (!tabs.has('Transactions')) throw new SheetError('sheet', 'That Sheet has no Transactions tab, so it is not your spend tracker.');
  // Only the columns the page shows. The raw email text (column P) is never requested.
  const want = { main: 'Transactions!A2:K', extra: 'Transactions!S2:X', limit: 'Summary!F6', fixed: 'Summary!E13', limits: 'Limits!A2:B', bills: 'Bills!A2:D', goals: 'Goals!A2:D' };
  const keys = Object.keys(want).filter(k => tabs.has(want[k].split('!')[0]));
  const q = keys.map(k => 'ranges=' + encodeURIComponent(want[k])).join('&');
  const j = await get(`${id}/values:batchGet?${q}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`);
  const raw = {};
  keys.forEach((k, i) => raw[k] = j.valueRanges[i].values || []);
  raw.limit = raw.limit?.[0]?.[0];
  raw.fixed = raw.fixed?.[0]?.[0];
  return raw;
}
