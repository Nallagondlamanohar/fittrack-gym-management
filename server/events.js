// Real-time Server-Sent Events (SSE) broadcast hub scoped strictly by user & role

const clients = new Set();

export function addSseClient(res, user) {
  const entry = { res, user };
  clients.add(entry);
  return () => {
    clients.delete(entry);
  };
}

export function broadcastEvent({ event = 'sync', resource, action = 'updated', targetUserIds = null, roles = null, payload = {} }) {
  const data = JSON.stringify({
    resource,
    action,
    payload,
    timestamp: new Date().toISOString(),
  });

  for (const entry of clients) {
    const { res, user } = entry;
    let shouldSend = false;

    if (roles && roles.includes(user.role)) {
      shouldSend = true;
    }
    if (targetUserIds && targetUserIds.includes(user.id)) {
      shouldSend = true;
    }
    if (!roles && !targetUserIds) {
      shouldSend = true;
    }

    if (shouldSend) {
      try {
        res.write(`event: ${event}\ndata: ${data}\n\n`);
      } catch {
        clients.delete(entry);
      }
    }
  }
}

// Keep-alive heartbeat to prevent idle disconnects
setInterval(() => {
  for (const entry of clients) {
    try {
      entry.res.write(': heartbeat\n\n');
    } catch {
      clients.delete(entry);
    }
  }
}, 25000).unref();
