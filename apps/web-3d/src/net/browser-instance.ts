import { ApiError } from './api-request.ts';

const DATABASE = 'netverse.browser.identity';
const STORE = 'identity';
const KEY = 'browser';

function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function browserId(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined' || typeof crypto === 'undefined') {
      reject(new ApiError('CLIENT.BROWSER_STORAGE_REQUIRED'));
      return;
    }
    let finished = false;
    const fail = () => {
      if (!finished) {
        finished = true;
        reject(new ApiError('CLIENT.BROWSER_STORAGE_REQUIRED'));
      }
    };
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DATABASE, 1);
    } catch {
      fail();
      return;
    }
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = fail;
    request.onblocked = fail;
    request.onsuccess = () => {
      const database = request.result;
      if (finished) {
        database.close();
        return;
      }
      try {
        const transaction = database.transaction(STORE, 'readwrite');
        const store = transaction.objectStore(STORE);
        const read = store.get(KEY);
        let id = '';
        read.onsuccess = () => {
          try {
            const existing: unknown = read.result;
            if (existing === undefined) {
              id = createId();
              store.put(id, KEY);
            } else if (typeof existing === 'string' && /^[A-Za-z0-9_-]{43}$/.test(existing)) {
              id = existing;
            } else {
              transaction.abort();
            }
          } catch {
            transaction.abort();
          }
        };
        transaction.oncomplete = () => {
          database.close();
          if (!finished && id) {
            finished = true;
            resolve(id);
          } else fail();
        };
        transaction.onerror = () => {
          database.close();
          fail();
        };
        transaction.onabort = () => {
          database.close();
          fail();
        };
      } catch {
        database.close();
        fail();
      }
    };
  });
}

export const browserIdentity = { get: browserId };
