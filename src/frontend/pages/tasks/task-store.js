function createTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createTaskStore(initialTasks) {
  let tasks = [];
  replace(initialTasks ?? []);

  function replace(items) {
    tasks = items.map((task) => Object.freeze({ ...task }));
  }

  function accept(task) {
    const index = tasks.findIndex((item) => item.id === task.id);
    const saved = Object.freeze({ ...task });
    if (index < 0) tasks.unshift(saved);
    else tasks[index] = saved;
  }

  function list() {
    return tasks.slice();
  }

  function find(taskId) {
    return tasks.find((task) => task.id === taskId);
  }

  function add(fields) {
    const now = new Date().toISOString();
    const task = Object.freeze({
      organizationId: null,
      clientId: null,
      ...fields,
      id: createTaskId(),
      createdAt: now,
      updatedAt: now,
    });
    tasks.push(task);
    return task;
  }

  function update(taskId, fields) {
    const index = tasks.findIndex((task) => task.id === taskId);
    if (index === -1) {
      return undefined;
    }

    const current = tasks[index];
    const task = Object.freeze({ ...current, ...fields, id: current.id, updatedAt: new Date().toISOString() });
    tasks[index] = task;
    return task;
  }

  function remove(taskId) {
    const index = tasks.findIndex((task) => task.id === taskId);
    if (index === -1) {
      return false;
    }

    tasks.splice(index, 1);
    return true;
  }

  return { list, find, add, update, remove, replace, accept };
}
