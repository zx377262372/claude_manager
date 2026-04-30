import { useEffect, useRef, useCallback, useState } from 'react';

interface WSMessage {
  type: 'log' | 'status' | 'exit' | 'heartbeat' | 'error';
  instance_id?: number;
  level?: string;
  message?: string;
  status?: string;
  exit_code?: number;
}

export function useWebSocket(instanceId: number | null) {
  const wsRef = useRef<WebSocket | null>(null);
  const [logs, setLogs] = useState<Array<{ level: string; message: string }>>([]);
  const [status, setStatus] = useState<string>('');
  const [exitCode, setExitCode] = useState<number | null>(null);

  useEffect(() => {
    if (instanceId === null) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/${instanceId}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);
        switch (msg.type) {
          case 'log':
            setLogs((prev) => [...prev, { level: msg.level || 'info', message: msg.message || '' }]);
            break;
          case 'status':
            setStatus(msg.status || '');
            break;
          case 'exit':
            setStatus('stopped');
            setExitCode(msg.exit_code ?? null);
            break;
        }
      } catch {
        // ignore malformed messages
      }
    };

    ws.onerror = () => {
      // WebSocket error — fallback silently
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [instanceId]);

  const clearLogs = useCallback(() => setLogs([]), []);

  return { logs, status, exitCode, clearLogs };
}
