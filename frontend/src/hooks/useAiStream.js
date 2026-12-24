import { useCallback, useEffect, useRef, useState } from 'react';
import { streamAi } from '../lib/streamAi';

export function useAiStream() {
  const [answer, setAnswer] = useState('');
  const [runningAction, setRunningAction] = useState(null);
  const [error, setError] = useState('');
  const controller = useRef(null);

  const stop = useCallback(() => controller.current?.abort(), []);
  // Leaving the page cancels the request, which also stops it on the server.
  useEffect(() => stop, [stop]);

  // Resolves with the finished answer, or null if it failed or was stopped.
  const ask = useCallback(async (question) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setAnswer('');
    setError('');
    setRunningAction(question.action);

    let text = '';
    try {
      await streamAi(question, {
        signal: current.signal,
        onText: (piece) => {
          text += piece;
          setAnswer(text);
        },
      });
      return text;
    } catch (err) {
      if (!current.signal.aborted) {
        setError(err instanceof TypeError ? 'Could not reach the server. Please try again.' : err.message);
      }
      return null;
    } finally {
      if (controller.current === current) setRunningAction(null);
    }
  }, []);

  return { ask, stop, answer, error, runningAction };
}
