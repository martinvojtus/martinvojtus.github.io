export function watchTables(client, tables, onChange, onStatus) {
  const suffix = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const channel = client.channel(`private-${suffix}`);
  for (const table of tables) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      onChange(table, payload);
    });
  }
  channel.subscribe((status) => onStatus?.(status));
  return () => {
    client.removeChannel(channel);
  };
}

export function applyChange(list, payload) {
  const type = payload?.eventType || payload?.event;
  if (type === 'DELETE') {
    const id = payload.old?.id;
    if (!id) return null;
    return list.filter((row) => row.id !== id);
  }
  const row = payload?.new;
  if (!row?.id) return list;
  const index = list.findIndex((item) => item.id === row.id);
  if (index === -1) return [...list, row];
  const next = list.slice();
  next[index] = row;
  return next;
}
