import { API_URL, getToken, reportExpired } from './api';

// Sends the question and calls onText with each piece of the answer.
// This uses fetch because axios can't read a reply while it is still arriving.
export async function streamAi(question, { signal, onText }) {
  const response = await fetch(`${API_URL}/api/ai/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify(question),
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) reportExpired();
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || 'The AI is not available right now.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // The network can cut an event in half, so only handle complete ones and
    // keep the rest for the next round.
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for (const event of events) {
      const data = JSON.parse(event.replace(/^data: /, ''));
      if (data.error) throw new Error(data.error);
      if (data.done) return;
      onText(data.text);
    }
  }
  throw new Error('The answer was cut off. Please try again.');
}
