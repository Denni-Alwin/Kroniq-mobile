import { Storage } from './storage';
import { DEFAULT_SERVER_URL } from '@/constants';

let _serverUrl: string = DEFAULT_SERVER_URL;

export async function initApi(): Promise<void> {
  _serverUrl = await Storage.getServerUrl();
}

export function getServerUrl(): string {
  return _serverUrl;
}

export function setApiServerUrl(url: string): void {
  _serverUrl = url;
  Storage.setServerUrl(url);
}

export async function apiFetch(
  path: string,
  opts: RequestInit = {}
): Promise<unknown> {
  const token = await Storage.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${_serverUrl}${path}`, {
    ...opts,
    headers,
  });

  if (response.status === 401) {
    throw new Error('unauthorized');
  }

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}`;
    try {
      const errorData = await response.json() as { error?: string; message?: string };
      errorMessage = errorData.error ?? errorData.message ?? errorMessage;
    } catch {
      // ignore json parse error
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

export async function apiGet(path: string): Promise<unknown> {
  return apiFetch(path, { method: 'GET' });
}

export async function apiPost(path: string, body: unknown): Promise<unknown> {
  return apiFetch(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function apiPatch(path: string, body: unknown): Promise<unknown> {
  return apiFetch(path, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function apiDelete(path: string): Promise<unknown> {
  return apiFetch(path, { method: 'DELETE' });
}

export async function* chatStream(
  message: string,
  history: Array<{ role: string; content: string }>
): AsyncGenerator<Record<string, unknown>> {
  const token = await Storage.getToken();

  // React Native's fetch does not expose response.body as a ReadableStream.
  // XHR onprogress fires incrementally and works correctly for SSE.
  type QueueItem = Record<string, unknown> | Error | null;
  const queue: QueueItem[] = [];
  let notify: (() => void) | null = null;

  const enqueue = (item: QueueItem) => {
    queue.push(item);
    notify?.();
    notify = null;
  };

  const xhr = new XMLHttpRequest();
  xhr.open('POST', `${_serverUrl}/api/chat`);
  xhr.setRequestHeader('Content-Type', 'application/json');
  if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

  let cursor = 0;

  xhr.onprogress = () => {
    const text = xhr.responseText;
    if (!text) return;
    const chunk = text.slice(cursor);
    cursor = text.length;
    for (const line of chunk.split('\n')) {
      const t = line.trim();
      if (!t || !t.startsWith('data: ')) continue;
      if (t === 'data: [DONE]') { enqueue(null); return; }
      try {
        const parsed = JSON.parse(t.slice(6)) as Record<string, unknown>;
        if (parsed.done === true) { enqueue(null); return; }
        enqueue(parsed);
      } catch { /* malformed line — skip */ }
    }
  };

  xhr.onload = () => {
    if (xhr.status === 401) enqueue(new Error('unauthorized'));
    else if (xhr.status !== 200) enqueue(new Error(`HTTP ${xhr.status}`));
    else enqueue(null);
  };

  xhr.onerror = () => enqueue(new Error('Network request failed'));
  xhr.ontimeout = () => enqueue(new Error('Request timed out'));

  xhr.send(JSON.stringify({ message, history }));

  while (true) {
    if (queue.length === 0) {
      await new Promise<void>(r => { notify = r; });
    }
    const item = queue.shift()!;
    if (item === null) return;
    if (item instanceof Error) throw item;
    yield item;
  }
}
