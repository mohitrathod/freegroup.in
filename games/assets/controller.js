(() => {
  const ACTIONS = ['left', 'right', 'up', 'down', 'a', 'b'];
  const state = { left: false, right: false, up: false, down: false, a: false, b: false };
  const listeners = { down: new Set(), up: new Set(), change: new Set() };
  const capturedIds = new Set();
  const buttons = new Map();
  const pointersByAction = new Map(ACTIONS.map((action) => [action, new Set()]));
  const config = Object.assign({
    actions: true,
    dpad: true,
    haptics: true,
    always: false
  }, window.GameControllerConfig || {});
  let layout = { left: true, right: true, up: true, down: true, a: true, b: true };
  let root = null;
  let hiddenByGame = false;

  function coarsePointer() {
    try {
      return window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
    } catch (_) {
      return (navigator.maxTouchPoints || 0) > 0;
    }
  }

  function emit(type, action, event) {
    const detail = { action, type, state: { ...state } };
    try {
      document.dispatchEvent(new CustomEvent('gamecontroller:' + type, { detail }));
    } catch (_) {}
    for (const fn of listeners[type]) {
      try {
        fn(detail);
      } catch (error) {
        console.error(error);
      }
    }
  }

  function press(action, event) {
    if (!Object.prototype.hasOwnProperty.call(state, action) || state[action]) return;
    state[action] = true;
    const button = buttons.get(action);
    if (button) button.classList.add('is-down');
    if (config.haptics && navigator.vibrate) {
      try {
        navigator.vibrate(6);
      } catch (_) {}
    }
    emit('down', action, event);
    emit('change', action, event);
  }

  function release(action, event) {
    if (!Object.prototype.hasOwnProperty.call(state, action) || !state[action]) return;
    state[action] = false;
    const button = buttons.get(action);
    if (button) button.classList.remove('is-down');
    emit('up', action, event);
    emit('change', action, event);
  }

  function releaseAll() {
    for (const button of buttons.values()) {
      for (const id of capturedIds) {
        if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
      }
    }
    capturedIds.clear();
    for (const action of ACTIONS) {
      pointersByAction.get(action).clear();
      release(action);
    }
  }

  function on(type, fn) {
    if (!listeners[type]) throw new Error('Unknown controller event: ' + type);
    listeners[type].add(fn);
    return () => listeners[type].delete(fn);
  }

  function makeButton(action, label, extraClass, ariaLabel) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gc-btn ' + extraClass;
    button.dataset.action = action;
    button.setAttribute('aria-label', ariaLabel);
    const text = document.createElement('span');
    text.className = 'gc-label';
    text.textContent = label;
    button.appendChild(text);

    // Keep capture on the original button while a thumb slides along its axis.
    const held = new Map();
    const axis = ['left', 'right'].includes(action) ? ['left', 'right'] :
      ['up', 'down'].includes(action) ? ['up', 'down'] : null;

    function moveTo(id, next, event) {
      const previous = held.get(id);
      if (previous === next) return;
      if (previous) {
        const ids = pointersByAction.get(previous);
        ids.delete(id);
        if (!ids.size) release(previous, event);
      }
      held.set(id, next);
      if (next) {
        pointersByAction.get(next).add(id);
        press(next, event);
      }
    }

    const finish = (event) => {
      moveTo(event.pointerId, null, event);
      held.delete(event.pointerId);
      capturedIds.delete(event.pointerId);
    };

    button.addEventListener('contextmenu', (event) => event.preventDefault());
    button.addEventListener('dragstart', (event) => event.preventDefault());
    button.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      capturedIds.add(event.pointerId);
      moveTo(event.pointerId, action, event);
    });
    button.addEventListener('pointermove', (event) => {
      if (!axis || !held.has(event.pointerId) || !button.hasPointerCapture(event.pointerId)) return;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.gc-btn');
      const next = target?.dataset.action;
      moveTo(event.pointerId, axis.includes(next) ? next : null, event);
    });
    button.addEventListener('pointerup', finish);
    button.addEventListener('pointercancel', finish);
    button.addEventListener('lostpointercapture', finish);

    buttons.set(action, button);
    return button;
  }

  function element(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    return el;
  }

  function applyLayout() {
    if (!root) return;
    for (const action of ACTIONS) {
      const button = buttons.get(action);
      if (button) button.hidden = !layout[action];
    }
    const actions = root.querySelector('.gc-actions');
    if (actions) actions.hidden = !layout.a && !layout.b;
    const left = root.querySelector('.gc-left');
    if (left) left.hidden = !layout.left && !layout.right;
    const vertical = root.querySelector('.gc-vertical');
    if (vertical) vertical.hidden = !layout.up && !layout.down;
  }

  function updateVisibility() {
    if (!root) return;
    const urlShow = /(?:[?&])controller=(?:1|on|show)\b/.test(location.search);
    const visible = !hiddenByGame && (config.always || urlShow || coarsePointer());
    root.classList.toggle('is-visible', visible);
    if (visible) root.removeAttribute('aria-hidden');
    else root.setAttribute('aria-hidden', 'true');
  }

  function setLayout(next) {
    layout = Object.assign({}, layout, next);
    applyLayout();
    return api;
  }

  function build() {
    const left = element('div', 'gc-cluster gc-left');
    left.append(
      makeButton('left', '◀', '', 'Move left'),
      makeButton('right', '▶', '', 'Move right')
    );

    const right = element('div', 'gc-cluster gc-right');
    const actions = element('div', 'gc-actions');
    actions.append(
      makeButton('b', 'B', 'gc-b gc-round', 'B button'),
      makeButton('a', 'A', 'gc-a gc-round', 'A button')
    );
    const vertical = element('div', 'gc-vertical');
    vertical.append(
      makeButton('up', '▲', '', 'Move up'),
      makeButton('down', '▼', '', 'Move down')
    );
    right.append(actions, vertical);

    root = element('div', 'game-controller');
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', 'Game controls');
    root.append(left, right);
    document.body.appendChild(root);
    applyLayout();
    updateVisibility();
  }

  function mount(options) {
    if (root) return api;
    const opts = options || {};
    if (opts.actions === false) layout.a = layout.b = false;
    if (opts.dpad === false) layout.left = layout.right = layout.up = layout.down = false;
    if (opts.layout) layout = Object.assign({}, layout, opts.layout);
    if (opts.always != null) config.always = opts.always;
    if (opts.haptics != null) config.haptics = opts.haptics;
    if (opts.visible === false) hiddenByGame = true;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', () => mount(options), { once: true });
      return api;
    }
    build();
    return api;
  }

  function bind(handlers) {
    return on('change', ({ action }) => {
      const fn = handlers[action];
      if (typeof fn === 'function') fn(state[action], action);
    });
  }

  function destroy() {
    releaseAll();
    if (root) root.remove();
    root = null;
    buttons.clear();
    for (const action of ACTIONS) pointersByAction.get(action).clear();
  }

  const api = {
    state,
    mount,
    destroy,
    on,
    bind,
    setLayout,
    press: (action) => press(action),
    release: (action) => release(action),
    releaseAll,
    show() {
      hiddenByGame = false;
      if (!root) mount();
      updateVisibility();
    },
    hide() {
      hiddenByGame = true;
      releaseAll();
      updateVisibility();
    },
    refresh: updateVisibility,
    get visible() {
      return !!root && root.classList.contains('is-visible');
    }
  };

  window.GameController = api;

  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });
  window.addEventListener('resize', updateVisibility);

  function autoMount() {
    if (document.documentElement.hasAttribute('data-no-controller')) return;
    if (document.body && document.body.hasAttribute('data-no-controller')) return;
    if (window.GameControllerPaused) return;
    if (root) return;
    const actions = document.body?.dataset.controllerActions !== 'false' && config.actions !== false;
    const dpad = document.body?.dataset.controllerDpad !== 'false' && config.dpad !== false;
    mount({ actions, dpad });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount, { once: true });
  } else {
    autoMount();
  }
})();
