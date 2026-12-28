import { cloud as config } from './content.js';
import { mergeProgress } from './merge.js';
import { onSave, progress, save, state } from './store.js';

const LIBRARY = '/assets/vendor/supabase.js';
const SESSION_KEY = 'curlykeys-session';
const PROVIDERS = { github: 'GitHub', google: 'Google' };
const SYNC_DELAY = 1500;
const MAX_TRIES = 3;

let client;
let user = null;
let timer;
let syncing = null;

const hasSession = () => {
  try {
    return localStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return false;
  }
};

function loadLibrary() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = LIBRARY;
    script.onload = () => resolve(window.supabase);
    script.onerror = () => reject(new Error('Could not load sign-in'));
    document.head.append(script);
  });
}

async function connect() {
  if (client) return client;
  const { createClient } = await loadLibrary();
  client ??= createClient(config.url, config.key, {
    auth: { flowType: 'pkce', storageKey: SESSION_KEY },
  });
  return client;
}

/** Sign-in options that are switched on for this project, as [id, name] pairs. */
export async function signInOptions() {
  if (!config?.url) return [];
  try {
    const response = await fetch(`${config.url}/auth/v1/settings`, {
      headers: { apikey: config.key },
      signal: AbortSignal.timeout(6000),
    });
    const { external } = await response.json();
    return Object.entries(PROVIDERS).filter(([id]) => external[id]);
  } catch {
    return [];
  }
}

export async function signIn(provider) {
  const { auth } = await connect();
  const { error } = await auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${location.origin}/dashboard/` },
  });
  if (error) throw error;
}

// Sync

function readProfile({ email, created_at: joined, user_metadata: details = {} }) {
  const photo = details.avatar_url ?? '';
  return {
    email,
    joined,
    name: (details.full_name ?? details.name ?? details.user_name ?? '').slice(0, 20),
    photo: photo.startsWith('https://') ? photo : '',
  };
}

function prepareState() {
  const { sync } = state;
  // Progress of someone else who used this browser must not end up in this account.
  if (sync && sync.userId !== user.id) state.reset();
  state.sync ??= { userId: user.id, base: {}, replace: false };

  const { name, photo } = readProfile(user);
  state.photo = photo;
  if (!sync) {
    state.name ||= name;
    if (photo && state.avatar === 'smile') state.avatar = 'photo';
  }
}

async function readRow() {
  const { data, error } = await client.from('progress').select('data, version').maybeSingle();
  if (error) throw error;
  return data;
}

/** Saves only if nobody else saved since we read. Returns false when that happened. */
async function writeRow(row, data) {
  if (!row) {
    const { error } = await client.from('progress').insert({ data });
    if (error?.code === '23505') return false; // another tab created it first
    if (error) throw error;
    return true;
  }
  const { data: changed, error } = await client
    .from('progress')
    .update({ data, version: row.version + 1, updated_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .eq('version', row.version)
    .select('version');
  if (error) throw error;
  return changed.length > 0;
}

async function syncOnce() {
  const row = await readRow();
  const local = structuredClone(progress());
  const { replace, base } = state.sync;
  const merged = replace ? local : mergeProgress(row?.data, local, base);
  const unchanged = row && JSON.stringify(merged) === JSON.stringify(row.data);
  if (!unchanged && !(await writeRow(row, merged))) return false;

  // Runs finished while we were waiting stay on top of the merged result.
  Object.assign(state, mergeProgress(merged, progress(), local));
  state.sync = { userId: user.id, base: merged, replace: false };
  save({ quiet: true });
  return true;
}

export function syncNow() {
  if (!user) return Promise.resolve();
  syncing ??= (async () => {
    for (let tries = 0; tries < MAX_TRIES; tries++) if (await syncOnce()) return;
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

/**
 * Restores the session and keeps progress in sync while the page is open.
 * The library is loaded only for people who are signed in or coming back from signing in.
 */
export async function startCloud({ onChange = () => {}, onError = () => {} } = {}) {
  const returning = new URLSearchParams(location.search).has('code');
  if (!config?.url || (!hasSession() && !returning)) return null;
  try {
    const { auth } = await connect();
    const { data } = await auth.getSession();
    user = data.session?.user ?? null;
    if (!user) return null;
    prepareState();
    const sync = () => syncNow().then(onChange, onError);
    onSave(() => {
      clearTimeout(timer);
      timer = setTimeout(sync, SYNC_DELAY);
    });
    await sync();
    return readProfile(user);
  } catch (error) {
    onError(error);
    return user && readProfile(user);
  }
}

/** The place of each 15 and 60 second best among all players, by run key. */
export async function loadRanks() {
  const { data, error } = await client.rpc('my_ranks');
  if (error) throw error;
  return Object.fromEntries(data.map(({ run, ...rank }) => [run, rank]));
}

export async function signOut() {
  await syncNow();
  await client.auth.signOut({ scope: 'local' });
  user = null;
  state.reset();
  save({ quiet: true });
}

export async function deleteAccount() {
  const { error } = await client.rpc('delete_my_account');
  if (error) throw error;
  await client.auth.signOut({ scope: 'local' });
  user = null;
  state.reset();
  save({ quiet: true });
}
