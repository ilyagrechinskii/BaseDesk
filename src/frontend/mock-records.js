export function mockRecords(workspaceId, resource, seed) {
  const key = `basedesk.${workspaceId}.${resource}`;
  function list() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(value)) return value;
    } catch {
      // При повреждении локального файла используем исходный набор.
    }
    return structuredClone(seed);
  }

  function write(items) {
    localStorage.setItem(key, JSON.stringify(items));
  }

  return {
    list,
    create(input) {
      const item = { ...input, id: crypto.randomUUID() };
      write([...list(), item]);
      return item;
    },
    update(id, input) {
      const item = { ...input, id };
      write(list().map(record => record.id === id ? item : record));
      return item;
    },
    delete(id) {
      write(list().filter(record => record.id !== id));
    },
  };
}
