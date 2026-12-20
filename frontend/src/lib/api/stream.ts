import { authHeaders, buildUrl, toApiError } from './http';
import { StreamEvent } from './types';

/**
 * POST qui renvoie un flux SSE (EventSource ne sait faire que GET, sans en-tête d'autorisation) :
 * lecture du corps morceau par morceau, un événement par bloc séparé d'une ligne vide.
 */
export async function* postStream(path: string, body: unknown, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await fetch(buildUrl(path), {
    method: 'POST', headers: { ...authHeaders(true), Accept: 'text/event-stream' }, body: JSON.stringify(body), signal,
  });
  if (!response.ok) throw await toApiError(response);
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    let cut: number;
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      const event = parse(buffer.slice(0, cut));
      buffer = buffer.slice(cut + 2);
      if (event) yield event;
    }
  }
  const last = parse(buffer);
  if (last) yield last;
}

function parse(block: string): StreamEvent | null {
  let type = '';
  let data = '';
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) type = line.slice(6).trim();
    else if (line.startsWith('data:')) data += line.slice(5).trim();
  }
  if (!type || !data) return null;
  return { type, data: JSON.parse(data) } as StreamEvent;
}
