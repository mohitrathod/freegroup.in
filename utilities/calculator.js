const display = document.querySelector('#value');
const operationLabel = document.querySelector('#operation');
const keypad = document.querySelector('.keypad');

const operations = {
  '+': { symbol: '+', calculate: (left, right) => left + right },
  '-': { symbol: '−', calculate: (left, right) => left - right },
  '*': { symbol: '×', calculate: (left, right) => left * right },
  '/': { symbol: '÷', calculate: (left, right) => left / right },
};

let entry = '0';
let left = null;
let operator = null;
let startEntry = true;

function clear() {
  entry = '0';
  left = null;
  operator = null;
  startEntry = true;
}

function calculate() {
  const result = operations[operator].calculate(left, Number(entry));
  clear();
  entry = Number.isFinite(result) ? String(Number(result.toPrecision(15))) : 'Error';
}

function press(key) {
  if (key === 'Escape') {
    clear();
  } else if (key === 'Backspace') {
    if (entry === 'Error' || (startEntry && !operator)) {
      clear();
    } else if (!startEntry) {
      entry = entry.slice(0, -1) || '0';
    }
  } else if (key === '=') {
    if (operator && !startEntry) calculate();
  } else if (Object.hasOwn(operations, key)) {
    if (operator && !startEntry) calculate();
    if (entry !== 'Error') {
      left = Number(entry);
      operator = key;
      startEntry = true;
    }
  } else {
    if (entry === 'Error') clear();
    if (startEntry) {
      entry = '0';
      startEntry = false;
    }
    if (key === '.') {
      if (!entry.includes('.')) entry += '.';
    } else if (entry.replace('.', '').length < 15) {
      entry = entry === '0' ? key : entry + key;
    }
  }

  display.value = entry;
  operationLabel.textContent = operator ? `${left} ${operations[operator].symbol}` : '';
}

keypad.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) press(button.dataset.key);
});

keypad.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;

  const button = event.target.closest('button');
  if (button) button.classList.add('is-pressed');
});

function releaseKey(event) {
  if (event.pointerType === 'touch' && event.isPrimary) {
    event.target.closest('button')?.classList.remove('is-pressed');
  }
}

keypad.addEventListener('pointerup', releaseKey);
keypad.addEventListener('pointercancel', releaseKey);

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;

  const key = event.key === 'Enter' && !event.target.closest('button, a') ? '=' : event.key;
  if (!/^[0-9.+*/=-]$/.test(key) && key !== 'Escape' && key !== 'Backspace') return;

  event.preventDefault();
  press(key);
});
