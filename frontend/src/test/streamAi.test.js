import { afterEach, expect, test, vi } from 'vitest';
import { streamAi } from '../lib/streamAi';

afterEach(() => vi.unstubAllGlobals());

function serverSends(...chunks) {
  const body = new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(chunk));
      controller.close();
    },
  });
  vi.stubGlobal('fetch', async () => new Response(body));
}
const bytes = (text) => new TextEncoder().encode(text);

test('puts the answer together even when the network cuts it in odd places', async () => {
  const all = bytes('data: {"text":"Hello "}\n\ndata: {"text":"wörld"}\n\ndata: {"done":true}\n\n');
  // One byte at a time is the worst case. It also splits the two-byte ö.
  serverSends(...Array.from(all, (byte) => new Uint8Array([byte])));
  let answer = '';
  await streamAi({}, { onText: (piece) => { answer += piece; } });
  expect(answer).toBe('Hello wörld');
});

test('reports an error sent halfway through', async () => {
  serverSends(bytes('data: {"text":"Hel"}\n\ndata: {"error":"The AI stopped."}\n\n'));
  await expect(streamAi({}, { onText: () => {} })).rejects.toThrow('The AI stopped.');
});

test('reports an answer that ends too early', async () => {
  serverSends(bytes('data: {"text":"Hel"}\n\n'));
  await expect(streamAi({}, { onText: () => {} })).rejects.toThrow('cut off');
});
