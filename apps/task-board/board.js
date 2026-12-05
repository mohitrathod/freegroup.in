'use strict';

const STORAGE_KEY = 'freegroup.task-board.v1';
const stages = [
  { id: 'queue', label: 'To do', color: '#93a499' },
  { id: 'in_progress', label: 'In progress', color: '#5597bc' },
  { id: 'blocked', label: 'Blocked', color: '#d98770' },
  { id: 'done', label: 'Done', color: '#6ba77c' }
];
const board = document.querySelector('#board');
const message = document.querySelector('#message');
const dialog = document.querySelector('#task-dialog');
const form = document.querySelector('#task-form');
const statusField = document.querySelector('#status');
const fileInput = document.querySelector('#file');
let tasks = [];
let editingId = null;
let draggedId = null;
let toastTimer;

function showToast(text) {
  const toast = document.querySelector('#toast');
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

function confirmAction(title, description, action, destructive = false) {
  const confirmDialog = document.querySelector('#confirm-dialog');
  document.querySelector('#confirm-title').textContent = title;
  document.querySelector('#confirm-description').textContent = description;
  const button = document.querySelector('#confirm-action');
  button.textContent = action;
  button.classList.toggle('destructive', destructive);
  confirmDialog.returnValue = 'cancel';
  return new Promise(resolve => {
    confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'confirm'), { once: true });
    confirmDialog.showModal();
  });
}

for (const stage of stages) statusField.add(new Option(stage.label, stage.id));

function validTasks(value) {
  if (!Array.isArray(value)) throw new Error('The file does not contain a task list.');
  const ids = new Set();
  return value.map(task => {
    if (!task || typeof task !== 'object' || typeof task.id !== 'string' || !task.id ||
        ids.has(task.id) || typeof task.title !== 'string' || !task.title.trim() ||
        task.title.length > 200 || typeof task.description !== 'string' ||
        task.description.length > 10000 || !stages.some(stage => stage.id === task.status)) {
      throw new Error('The file contains an invalid task.');
    }
    ids.add(task.id);
    return { id: task.id, title: task.title.trim(), description: task.description, status: task.status };
  });
}

function save(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    tasks = next;
    message.textContent = '';
    render();
    return true;
  } catch {
    message.textContent = 'Could not save your board. Check your browser storage and try again.';
    return false;
  }
}

function render() {
  board.replaceChildren();
  document.querySelector('#task-count').textContent = tasks.length + (tasks.length === 1 ? ' task' : ' tasks');
  for (const stage of stages) {
    const column = document.createElement('section');
    column.className = 'column';
    column.setAttribute('aria-label', stage.label);
    column.style.setProperty('--accent', stage.color);
    const items = tasks.filter(task => task.status === stage.id);
    const head = document.createElement('div');
    head.className = 'column-head';
    const dot = document.createElement('span');
    dot.className = 'dot';
    const label = document.createElement('span');
    label.textContent = stage.label;
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = items.length;
    head.append(dot, label, count);
    const cards = document.createElement('div');
    cards.className = 'cards';
    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'No tasks yet';
      cards.append(empty);
    }
    for (const task of items) {
      const card = document.createElement('article');
      card.className = 'card';
      card.draggable = true;
      card.addEventListener('dragstart', event => {
        draggedId = task.id;
        event.dataTransfer.setData('text/plain', task.id);
        event.dataTransfer.effectAllowed = 'move';
      });
      card.addEventListener('dragend', () => { draggedId = null; });
      const title = document.createElement('h3');
      title.textContent = task.title;
      card.append(title);
      if (task.description) {
        const description = document.createElement('p');
        description.textContent = task.description.length > 180 ? task.description.slice(0, 180) + '…' : task.description;
        card.append(description);
      }
      const footer = document.createElement('div');
      footer.className = 'card-footer';
      const hint = document.createElement('span');
      hint.textContent = 'Drag to move';
      const edit = document.createElement('button');
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', 'Edit ' + task.title);
      edit.addEventListener('click', () => openTask(task));
      footer.append(hint, edit);
      card.append(footer);
      cards.append(card);
    }
    column.append(head, cards);
    column.addEventListener('dragover', event => {
      if (!draggedId) return;
      event.preventDefault();
      column.classList.add('drag-over');
    });
    column.addEventListener('dragleave', event => {
      if (!column.contains(event.relatedTarget)) column.classList.remove('drag-over');
    });
    column.addEventListener('drop', event => {
      event.preventDefault();
      column.classList.remove('drag-over');
      if (draggedId) {
        const task = tasks.find(item => item.id === draggedId);
        if (task && task.status !== stage.id && save(tasks.map(item => item.id === draggedId ? { ...item, status: stage.id } : item))) {
          showToast('Task updated.');
        }
      }
      draggedId = null;
    });
    board.append(column);
  }
}

function openTask(task = null) {
  editingId = task?.id ?? null;
  form.reset();
  document.querySelector('#title-error').textContent = '';
  document.querySelector('#dialog-title').textContent = task ? 'Edit task' : 'New task';
  document.querySelector('#title').value = task?.title ?? '';
  document.querySelector('#description').value = task?.description ?? '';
  statusField.value = task?.status ?? 'queue';
  document.querySelector('#delete').hidden = !task;
  dialog.showModal();
  document.querySelector('#title').focus();
}

document.querySelector('#add-task').addEventListener('click', () => openTask());
document.querySelector('#close').addEventListener('click', () => dialog.close());
document.querySelector('#cancel').addEventListener('click', () => dialog.close());
form.addEventListener('submit', event => {
  event.preventDefault();
  const title = document.querySelector('#title').value.trim();
  if (!title) {
    document.querySelector('#title-error').textContent = 'Enter a title.';
    document.querySelector('#title').focus();
    return;
  }
  const task = { id: editingId ?? crypto.randomUUID(), title, description: document.querySelector('#description').value, status: statusField.value };
  const next = editingId ? tasks.map(item => item.id === editingId ? task : item) : [...tasks, task];
  if (save(next)) {
    dialog.close();
    showToast(editingId ? 'Task updated.' : 'Task added.');
  }
});
document.querySelector('#title').addEventListener('input', () => { document.querySelector('#title-error').textContent = ''; });
document.querySelector('#delete').addEventListener('click', async () => {
  if (await confirmAction('Delete task?', 'This task will be permanently removed from your board.', 'Delete task', true)) {
    if (save(tasks.filter(task => task.id !== editingId))) {
      dialog.close();
      showToast('Task deleted.');
    }
  }
});

document.querySelector('#export').addEventListener('click', async () => {
  try {
    const json = JSON.stringify({ format: 'freegroup-task-board', version: 1, tasks });
    const stream = new Blob([json], { type: 'application/json' }).stream().pipeThrough(new CompressionStream('gzip'));
    const compressed = await new Response(stream).blob();
    const url = URL.createObjectURL(compressed);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'freegroup-task-board.json.gz';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported.');
  } catch {
    message.textContent = 'Export failed. Your browser may not support compressed downloads.';
  }
});
document.querySelector('#import').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let json;
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      json = await new Response(stream).text();
    } else {
      json = new TextDecoder().decode(bytes);
    }
    const data = JSON.parse(json);
    if (data.format !== 'freegroup-task-board' || data.version !== 1) throw new Error('This is not a supported task board backup.');
    const imported = validTasks(data.tasks);
    if (tasks.length && !await confirmAction('Import board?', 'This will replace the tasks currently saved in this browser.', 'Replace board', true)) return;
    if (save(imported)) showToast('Board imported.');
  } catch (error) {
    message.textContent = 'Import failed. ' + (error.message || 'Check your backup file.');
  } finally {
    fileInput.value = '';
  }
});

try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored !== null) {
    tasks = validTasks(JSON.parse(stored));
  } else {
    const examples = [
      { id: crypto.randomUUID(), title: 'Plan your next project', description: 'Edit this task or add your own.', status: 'queue' },
      { id: crypto.randomUUID(), title: 'Make progress on a task', description: 'Move tasks between columns as work progresses.', status: 'in_progress' }
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(examples));
    tasks = examples;
  }
} catch {
  message.textContent = 'Could not load your saved board. Your stored data has not been changed.';
}
render();
