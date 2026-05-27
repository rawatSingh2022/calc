/**
 * Calculator Application — Modern Design Patterns
 *
 * Patterns used:
 *   1. Module Pattern (ES Modules-style IIFE namespace)
 *   2. Strategy Pattern  – pluggable arithmetic operations
 *   3. State Machine      – explicit calculator states & transitions
 *   4. Observer Pattern   – reactive state → UI binding
 *   5. Command Pattern    – encapsulated user actions with undo support
 *   6. Factory Pattern    – operation factory for creating strategy instances
 */

// ─── 1. Strategy Pattern: Pluggable Arithmetic Operations ──────────────────
const OperationStrategy = Object.freeze({
  add:      { symbol: '+', execute: (a, b) => a + b },
  subtract: { symbol: '−', execute: (a, b) => a - b },
  multiply: { symbol: '×', execute: (a, b) => a * b },
  divide:   { symbol: '÷', execute: (a, b) => (b === 0 ? NaN : a / b) },
  percent:  { symbol: '%', execute: (a) => a / 100 },
  negate:   { symbol: '±', execute: (a) => -a },
});

// ─── 2. Factory Pattern: Operation Factory ─────────────────────────────────
const OperationFactory = {
  create(action) {
    const strategy = OperationStrategy[action];
    if (!strategy) {
      return null;
    }
    return strategy;
  },
};

// ─── 3. State Machine: Explicit Calculator States ──────────────────────────
const CalculatorState = Object.freeze({
  IDLE:            'idle',
  FIRST_OPERAND:   'firstOperand',
  OPERATOR_ENTERED: 'operatorEntered',
  SECOND_OPERAND:  'secondOperand',
  RESULT:          'result',
  ERROR:           'error',
});

// ─── 4. Observer Pattern: Reactive State Manager ───────────────────────────
class ObservableState {
  #state;
  #listeners = new Map();

  constructor(initialState) {
    this.#state = { ...initialState };
  }

  get(key) {
    return this.#state[key];
  }

  set(key, value) {
    const previousValue = this.#state[key];
    if (previousValue === value) return;

    this.#state[key] = value;
    this.#notify(key, value, previousValue);
  }

  getAll() {
    return { ...this.#state };
  }

  subscribe(key, callback) {
    if (!this.#listeners.has(key)) {
      this.#listeners.set(key, []);
    }
    this.#listeners.get(key).push(callback);
    return () => this.#unsubscribe(key, callback);
  }

  #unsubscribe(key, callback) {
    const listeners = this.#listeners.get(key);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) listeners.splice(index, 1);
    }
  }

  #notify(key, value, previousValue) {
    const listeners = this.#listeners.get(key);
    if (listeners) {
      listeners.forEach((callback) => callback(value, previousValue));
    }
  }
}

// ─── 5. Command Pattern: Encapsulated Actions with Undo ────────────────────
class CalculatorCommand {
  #receiver;
  #previousSnapshot;

  constructor(receiver) {
    this.#receiver = receiver;
  }

  execute(action, payload) {
    this.#previousSnapshot = this.#receiver.getSnapshot();
    this.#receiver.handleAction(action, payload);
  }

  undo() {
    if (this.#previousSnapshot) {
      this.#receiver.restoreSnapshot(this.#previousSnapshot);
    }
  }
}

// ─── 6. Module Pattern: Main Calculator Controller ─────────────────────────
const CalculatorApp = (() => {
  const state = new ObservableState({
    displayValue: '0',
    firstOperand: null,
    operator: null,
    currentState: CalculatorState.IDLE,
    waitingForSecondOperand: false,
    history: '',
    commandHistory: [],
  });

  // ── DOM References ────────────────────────────────────────────────────
  const displayElement        = document.getElementById('display');
  const historyElement        = document.getElementById('history');
  const calculatorContainer   = document.querySelector('.calculator');
  const keysContainer         = document.querySelector('.calculator-keys');

  // ── Observer: Bind state changes to UI ────────────────────────────────
  state.subscribe('displayValue', (value) => {
    displayElement.value = value;
    animateDisplay();
  });

  state.subscribe('history', (value) => {
    historyElement.textContent = value;
  });

  state.subscribe('currentState', (value) => {
    calculatorContainer.dataset.state = value;
  });

  // ── UI Animations ─────────────────────────────────────────────────────
  function animateDisplay() {
    displayElement.classList.remove('flash');
    void displayElement.offsetWidth; // force reflow
    displayElement.classList.add('flash');
  }

  // ── Core Logic ────────────────────────────────────────────────────────
  function inputDigit(digit) {
    const currentDisplay  = state.get('displayValue');
    const waitingForSecond = state.get('waitingForSecondOperand');

    if (waitingForSecond) {
      state.set('displayValue', digit);
      state.set('waitingForSecondOperand', false);
      state.set('currentState', CalculatorState.SECOND_OPERAND);
    } else {
      state.set(
        'displayValue',
        currentDisplay === '0' ? digit : currentDisplay + digit
      );
      state.set('currentState', CalculatorState.FIRST_OPERAND);
    }
  }

  function inputDecimal() {
    const currentDisplay  = state.get('displayValue');
    const waitingForSecond = state.get('waitingForSecondOperand');

    if (waitingForSecond) {
      state.set('displayValue', '0.');
      state.set('waitingForSecondOperand', false);
      state.set('currentState', CalculatorState.SECOND_OPERAND);
      return;
    }

    if (!currentDisplay.includes('.')) {
      state.set('displayValue', currentDisplay + '.');
    }
  }

  function handleOperator(nextOperator) {
    const currentDisplay = parseFloat(state.get('displayValue'));
    const firstOperand   = state.get('firstOperand');
    const operator       = state.get('operator');

    const operation = OperationFactory.create(nextOperator);
    if (!operation) return;

    if (firstOperand === null) {
      state.set('firstOperand', currentDisplay);
    } else if (operator && !state.get('waitingForSecondOperand')) {
      const resultValue = operation.execute(firstOperand, currentDisplay);
      const displayResult = formatResult(resultValue);

      state.set('displayValue', displayResult);
      state.set('firstOperand', resultValue);
      state.set('history', `${formatResult(resultValue)} ${OperationFactory.create(nextOperator)?.symbol || ''}`);
    }

    state.set('operator', nextOperator);
    state.set('waitingForSecondOperand', true);
    state.set('currentState', CalculatorState.OPERATOR_ENTERED);

    const currentHistory = state.get('history');
    const opSymbol = operation.symbol;
    state.set('history', `${formatResult(firstOperand ?? currentDisplay)} ${opSymbol}`);
  }

  function handleEquals() {
    const currentDisplay = parseFloat(state.get('displayValue'));
    const firstOperand   = state.get('firstOperand');
    const operator       = state.get('operator');

    if (operator === null || firstOperand === null) return;

    const operation = OperationFactory.create(operator);
    if (!operation) return;

    const resultValue = operation.execute(firstOperand, currentDisplay);
    const displayResult = formatResult(resultValue);

    state.set('history', `${formatResult(firstOperand)} ${operation.symbol} ${formatResult(currentDisplay)} =`);
    state.set('displayValue', displayResult);
    state.set('firstOperand', null);
    state.set('operator', null);
    state.set('waitingForSecondOperand', false);
    state.set('currentState', CalculatorState.RESULT);
  }

  function handlePercent() {
    const currentDisplay = parseFloat(state.get('displayValue'));
    const operation = OperationFactory.create('percent');
    if (!operation) return;

    const resultValue = operation.execute(currentDisplay);
    state.set('displayValue', formatResult(resultValue));
  }

  function handleNegate() {
    const currentDisplay = parseFloat(state.get('displayValue'));
    const operation = OperationFactory.create('negate');
    if (!operation) return;

    const resultValue = operation.execute(currentDisplay);
    state.set('displayValue', formatResult(resultValue));
  }

  function handleClear() {
    state.set('displayValue', '0');
    state.set('firstOperand', null);
    state.set('operator', null);
    state.set('waitingForSecondOperand', false);
    state.set('history', '');
    state.set('currentState', CalculatorState.IDLE);
  }

  function handleDelete() {
    const currentDisplay = state.get('displayValue');
    const newValue = currentDisplay.length > 1 ? currentDisplay.slice(0, -1) : '0';
    state.set('displayValue', newValue);
  }

  // ── Command Dispatcher ────────────────────────────────────────────────
  function handleAction(action, payload) {
    const actionMap = {
      digit:    () => inputDigit(payload),
      decimal:  () => inputDecimal(),
      operator: () => handleOperator(payload),
      equals:   () => handleEquals(),
      percent:  () => handlePercent(),
      negate:   () => handleNegate(),
      clear:    () => handleClear(),
      delete:   () => handleDelete(),
    };

    const handler = actionMap[action];
    if (handler) {
      handler();
    }
  }

  // ── Snapshot for Undo Support ─────────────────────────────────────────
  function getSnapshot() {
    return {
      displayValue:          state.get('displayValue'),
      firstOperand:          state.get('firstOperand'),
      operator:              state.get('operator'),
      waitingForSecondOperand: state.get('waitingForSecondOperand'),
      currentState:          state.get('currentState'),
      history:               state.get('history'),
    };
  }

  function restoreSnapshot(snapshot) {
    Object.entries(snapshot).forEach(([key, value]) => {
      state.set(key, value);
    });
  }

  // ── Utility ───────────────────────────────────────────────────────────
  function formatResult(value) {
    if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
    const stringValue = parseFloat(value.toPrecision(12)).toString();
    return stringValue;
  }

  // ── Keyboard Support ──────────────────────────────────────────────────
  const keyboardMap = {
    '0': { action: 'digit',    payload: '0' },
    '1': { action: 'digit',    payload: '1' },
    '2': { action: 'digit',    payload: '2' },
    '3': { action: 'digit',    payload: '3' },
    '4': { action: 'digit',    payload: '4' },
    '5': { action: 'digit',    payload: '5' },
    '6': { action: 'digit',    payload: '6' },
    '7': { action: 'digit',    payload: '7' },
    '8': { action: 'digit',    payload: '8' },
    '9': { action: 'digit',    payload: '9' },
    '.': { action: 'decimal' },
    '+': { action: 'operator', payload: 'add' },
    '-': { action: 'operator', payload: 'subtract' },
    '*': { action: 'operator', payload: 'multiply' },
    '/': { action: 'operator', payload: 'divide' },
    'Enter':  { action: 'equals' },
    '=':      { action: 'equals' },
    'Escape': { action: 'clear' },
    'Backspace': { action: 'delete' },
    '%': { action: 'percent' },
  };

  document.addEventListener('keydown', (event) => {
    const mapping = keyboardMap[event.key];
    if (mapping) {
      event.preventDefault();
      const command = new CalculatorCommand({ handleAction, getSnapshot, restoreSnapshot });
      command.execute(mapping.action, mapping.payload);
      state.set('commandHistory', [...state.get('commandHistory'), command]);

      // Visual button feedback
      const button = keysContainer.querySelector(
        mapping.payload
          ? `[data-action="${mapping.payload}"]`
          : event.key === 'Enter' || event.key === '='
            ? '[data-action="equals"]'
            : `[data-action="${mapping.action}"]`
      );
      if (button) {
        button.classList.add('key-active');
        setTimeout(() => button.classList.remove('key-active'), 150);
      }
    }
  });

  // ── Click Handler (Delegated Event) ───────────────────────────────────
  keysContainer.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    const action  = button.dataset.action;
    const content = button.textContent;

    let resolvedAction  = 'digit';
    let resolvedPayload = content;

    if (action === 'add' || action === 'subtract' || action === 'multiply' || action === 'divide') {
      resolvedAction  = 'operator';
      resolvedPayload = action;
    } else if (action === 'equals') {
      resolvedAction = 'equals';
    } else if (action === 'decimal') {
      resolvedAction = 'decimal';
    } else if (action === 'clear') {
      resolvedAction = 'clear';
    } else if (action === 'delete') {
      resolvedAction = 'delete';
    } else if (action === 'percent') {
      resolvedAction = 'percent';
    } else if (action === 'negate') {
      resolvedAction = 'negate';
    }

    const command = new CalculatorCommand({ handleAction, getSnapshot, restoreSnapshot });
    command.execute(resolvedAction, resolvedPayload);
    state.set('commandHistory', [...state.get('commandHistory'), command]);
  });

  // ── Initialize ────────────────────────────────────────────────────────
  state.set('currentState', CalculatorState.IDLE);
  state.set('displayValue', '0');

  return {
    getState: () => state.getAll(),
  };
})();
