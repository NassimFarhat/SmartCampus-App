import { parseBlock, readSse } from './sse';

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({ start(c) { chunks.forEach((x) => c.enqueue(encoder.encode(x))); c.close(); } });
}

describe('readSse', () => {
  it('reconstitue les événements même coupés au milieu d’un paquet', async () => {
    const out = [];
    for await (const e of readSse(streamOf(['event: meta\ndata: {"a"', ':1}\n\nevent: tok', 'en\ndata: {"text":"é"}\r\n\r\n', 'event: done\ndata: {}']))) out.push(e);
    expect(out).toEqual([{ event: 'meta', data: '{"a":1}' }, { event: 'token', data: '{"text":"é"}' }, { event: 'done', data: '{}' }]);
  });

  it('ignore un bloc sans données ; plusieurs lignes data sont jointes', () => {
    expect(parseBlock(': ping')).toBeNull();
    expect(parseBlock('data: a\ndata: b')).toEqual({ event: 'message', data: 'a\nb' });
  });
});
