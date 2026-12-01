export function createTaskStore() {
  let tasks = [];

  function replace(items) {
    tasks = items.map(task => Object.freeze({ ...task }));
  }

  function accept(task) {
    const index = tasks.findIndex(item => item.id === task.id);
    const saved = Object.freeze({ ...task });
    if (index < 0) tasks.unshift(saved);
    else tasks[index] = saved;
  }

  function list() {
    return tasks.slice();
  }

  function find(taskId) {
    return tasks.find(task => task.id === taskId);
  }

  function remove(taskId) {
    tasks = tasks.filter(task => task.id !== taskId);
  }

  return { list, find, remove, replace, accept };
}
