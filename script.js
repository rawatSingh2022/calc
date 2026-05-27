/**
 * Calculator App — Modern Design Patterns Implementation
 *
 * Patterns used:
 *   1. Strategy Pattern  — pluggable arithmetic operations
 *   2. Module Pattern    — encapsulated state & behaviour per ES module
 *   3. Observer Pattern  — pub/sub for state → UI reactivity
 *   4. State Machine     — explicit finite-state transitions
 */

// ────────────────────────────────────────────────────────────────
// 1. Strategy Pattern — each operation is an interchangeable strategy
// ────────────────────────────────────────────────────────────────
const OperationStrategy = Object.freeze({
  add:      (leftOperand, rightOperand) => leftOperand + rightOperand,
  subtract: (leftOperand, rightOperand) => leftOperand - rightOperand,
  multiply: (leftOperand, rightOperand) => leftOperand * rightOperand,
  divide:   (leftOperand, rightOperand) => {
    if (rightOperand === 0) throw new Error('Cannot divide by zero');
    return leftOperand / rightOperand;
  },
});

// ────────────────────────────────────────────────────────────────
// 2. Observer Pattern — lightweight pub/sub for reactive UI updates
// ────────────────────────────────────────────────────────────────
class EventBus {
  #listeners = new Map();

  subscribe(eventName, callback) {
    if (!this.#listeners.has(eventName)) {
      this.#listeners.set(eventName, []);
    }
    this.#listeners.get(eventName).push(callback);

    // Return unsubscribe function for clean-up
    return () => {
      const callbacks = this.#listeners.get(eventName);
      const index = callbacks.indexOf(callback);
      if (index > -1) callbacks.splice(index, 1);
    };
  }

  publish(eventName, payload) {
    const callbacks = this.#listeners.get(eventName);
    if (!callbacks) return;
    callbacks.forEach((callback) => callback(payload));
  }
}

// ────────────────────────────────────────────────────────────────
// 3. State Machine — explicit states & transitions
// ────────────────────────────────────────────────────────────────
const CalculatorState = Object.freeze({
  IDLE:          'idle',
  FIRST_OPERAND: 'first_operand',
  OPERATOR:      'operator',
  SECOND_OPERAND:'second_operand',
  RESULT:        'result',
  ERROR:         'error',
});

// ────────────────────────────────────────────────────────────────
// 4. Module Pattern — CalculatorModel encapsulates all state/logic
// ────────────────────────────────────────────────────────────────
class CalculatorModel {
  #eventBus;
  #currentState;
  #firstOperand;
  #operator;
  #secondOperand;
  #displayValue;

  constructor(eventBus) {
    this.#eventBus       = eventBus;
    this.#currentState   = CalculatorState.IDLE;
    this.#firstOperand   = null;
    this.#operator       = null;
    this.#secondOperand  = null;
    this.#displayValue   = '0';
  }

  // ── Public getters ──────────────────────────────────────────

  get displayValue() { return this.#displayValue; }

  get currentState() { return this.#currentState; }

  // ── Private helpers ─────────────────────────────────────────

  #setState(newState) {
    this.#currentState = newState;
  }

  #updateDisplay(value) {
    this.#displayValue = value;
    this.#eventBus.publish('display:changed', value);
  }

  #emitError(message) {
    this.#setState(CalculatorState.ERROR);
    this.#updateDisplay(message);
  }

  #formatResult(rawResult) {
    const MAX_DECIMAL_PLACES = 12;
    const result = parseFloat(rawResult.toFixed(MAX_DECIMAL_PLACES));
    return String(result);
  }

  #reset() {
    this.#firstOperand  = null;
    this.#operator      = null;
    this.#secondOperand = null;
    this.#setState(CalculatorState.IDLE);
  }

  // ── Public actions ──────────────────────────────────────────

  inputDigit(digit) {
    switch (this.#currentState) {
      case CalculatorState.IDLE:
      case CalculatorState.RESULT:
      case CalculatorState.ERROR:
        this.#reset();
        this.#updateDisplay(digit);
        this.#setState(CalculatorState.FIRST_OPERAND);
        break;

      case CalculatorState.OPERATOR:
        this.#updateDisplay(digit);
        this.#setState(CalculatorState.SECOND_OPERAND);
        break;

      case CalculatorState.FIRST_OPERAND:
      case CalculatorState.SECOND_OPERAND:
        if (this.#displayValue === '0') {
          this.#updateDisplay(digit);
        } else if (this.#displayValue.length < 15) {
          this.#updateDisplay(this.#displayValue + digit);
        }
        break;
    }
  }

  inputDecimal() {
    if (this.#currentState === CalculatorState.ERROR || this.#currentState === CalculatorState.RESULT) {
      this.#reset();
      this.#updateDisplay('0.');
      this.#setState(CalculatorState.FIRST_OPERAND);
      return;
    }

    if (this.#currentState === CalculatorState.OPERATOR) {
      this.#updateDisplay('0.');
      this.#setState(CalculatorState.SECOND_OPERAND);
      return;
    }

    if (!this.#displayValue.includes('.')) {
      this.#updateDisplay(this.#displayValue + '.');
    }
  }

  inputOperator(operator) {
    if (this.#currentState === CalculatorState.ERROR) return;

    // Chain calculations: evaluate previous operation first
    if (
      (this.#currentState === CalculatorState.SECOND_OPERAND ||
       this.#currentState === CalculatorState.RESULT) &&
      this.#firstOperand !== null &&
      this.#operator !== null
    ) {
      this.evaluate();
    }

    this.#firstOperand = parseFloat(this.#displayValue);
    this.#operator     = operator;
    this.#setState(CalculatorState.OPERATOR);
  }

  evaluate() {
    if (this.#operator === null || this.#firstOperand === null) return;

    const currentDisplay = this.#displayValue;
    if (this.#currentState === CalculatorState.RESULT) {
      // After result, re-use result as first operand with current display as second
      this.#secondOperand = parseFloat(currentDisplay);
    } else {
      this.#secondOperand = parseFloat(currentDisplay);
    }

    const strategy = OperationStrategy[this.#operator];
    if (!strategy) {
      this.#emitError('Error');
      return;
    }

    try {
      const rawResult = strategy(this.#firstOperand, this.#secondOperand);
      const formatted = this.#formatResult(rawResult);

      // Prepare for chained calculations
      this.#firstOperand = parseFloat(formatted);
      this.#operator     = null;

      this.#updateDisplay(formatted);
      this.#setState(CalculatorState.RESULT);
    } catch (error) {
      this.#emitError(error.message);
    }
  }

  clear() {
    this.#reset();
    this.#updateDisplay('0');
  }

  deleteLastDigit() {
    if (
      this.#currentState === CalculatorState.ERROR ||
      this.#currentState === CalculatorState.RESULT ||
      this.#currentState === CalculatorState.OPERATOR
    ) {
      return;
    }

    const truncated = this.#displayValue.slice(0, -1);
    this.#updateDisplay(truncated.length === 0 ? '0' : truncated);
  }

  toggleSign() {
    if (this.#currentState === CalculatorState.ERROR) return;
    const currentValue = parseFloat(this.#displayValue);
    if (currentValue === 0) return;
    this.#updateDisplay(String(-currentValue));
  }

  percent() {
    if (this.#currentState === CalculatorState.ERROR) return;
    const currentValue = parseFloat(this.#displayValue);
    this.#updateDisplay(String(currentValue / 100));
  }
}

// ────────────────────────────────────────────────────────────────
// 5. Module Pattern — CalculatorView encapsulates all DOM concerns
// ────────────────────────────────────────────────────────────────
class CalculatorView {
  #rootElement;
  #displayElement;
  #historyElement;

  constructor() {
    this.#rootElement    = document.querySelector('.calculator');
    this.#displayElement = document.getElementById('display');
    this.#historyElement = document.getElementById('history');
  }

  updateDisplay(value) {
    this.#displayElement.value = value;
    this.#animateDisplay();
  }

  updateHistory(expression) {
    if (this.#historyElement) {
      this.#historyElement.textContent = expression;
    }
  }

  #animateDisplay() {
    this.#displayElement.classList.remove('flash');
    // Force reflow to restart animation
    void this.#displayElement.offsetWidth;
    this.#displayElement.classList.add('flash');
  }

  getRootElement() {
    return this.#rootElement;
  }
}

// ────────────────────────────────────────────────────────────────
// 6. Controller — mediates between View events and Model actions
// ────────────────────────────────────────────────────────────────
class CalculatorController {
  #model;
  #view;
  #eventBus;

  constructor(model, view, eventBus) {
    this.#model    = model;
    this.#view     = view;
    this.#eventBus = eventBus;

    this.#bindEvents();
    this.#bindKeyboard();
  }

  #getActionMapping() {
    return {
      clear:    () => this.#model.clear(),
      delete:   () => this.#model.deleteLastDigit(),
      divide:   () => this.#model.inputOperator('divide'),
      multiply: () => this.#model.inputOperator('multiply'),
      subtract: () => this.#model.inputOperator('subtract'),
      add:      () => this.#model.inputOperator('add'),
      equals:   () => this.#model.evaluate(),
      negate:   () => this.#model.toggleSign(),
      percent:  () => this.#model.percent(),
    };
  }

  #bindEvents() {
    const keysContainer = this.#view.getRootElement().querySelector('.calculator-keys');

    keysContainer.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;

      // Visual ripple effect
      this.#createRipple(event, button);

      const action = button.dataset.action;
      const digit  = button.dataset.digit;
      const actionMap = this.#getActionMapping();

      if (digit !== undefined) {
        this.#model.inputDigit(digit);
      } else if (action === 'decimal') {
        this.#model.inputDecimal();
      } else if (actionMap[action]) {
        actionMap[action]();
      }
    });

    // Subscribe to display changes via Observer
    this.#eventBus.subscribe('display:changed', (value) => {
      this.#view.updateDisplay(value);
    });
  }

  #bindKeyboard() {
    document.addEventListener('keydown', (event) => {
      const key = event.key;
      const actionMap = this.#getActionMapping();

      if (/^[0-9]$/.test(key)) {
        this.#model.inputDigit(key);
      } else if (key === '.') {
        this.#model.inputDecimal();
      } else if (key === '+') {
        actionMap.add();
      } else if (key === '-') {
        actionMap.subtract();
      } else if (key === '*') {
        actionMap.multiply();
      } else if (key === '/') {
        event.preventDefault();
        actionMap.divide();
      } else if (key === 'Enter' || key === '=') {
        actionMap.equals();
      } else if (key === 'Backspace') {
        actionMap.delete();
      } else if (key === 'Escape' || key === 'c' || key === 'C') {
        actionMap.clear();
      } else if (key === '%') {
        actionMap.percent();
      }
    });
  }

  #createRipple(event, button) {
    const ripple = document.createElement('span');
    const diameter = Math.max(button.clientWidth, button.clientHeight);
    const radius = diameter / 2;

    const rect = button.getBoundingClientRect();
    ripple.style.left = `${event.clientX - rect.left - radius}px`;
    ripple.style.top  = `${event.clientY - rect.top - radius}px`;
    ripple.style.width = ripple.style.height = `${diameter}px`;

    ripple.classList.add('ripple');

    const existingRipple = button.querySelector('.ripple');
    if (existingRipple) existingRipple.remove();

    button.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }
}

// ────────────────────────────────────────────────────────────────
// 7. Composition Root — wire everything together (DI-like)
// ────────────────────────────────────────────────────────────────
const eventBus = new EventBus();
const model    = new CalculatorModel(eventBus);
const view     = new CalculatorView();
const controller = new CalculatorController(model, view, eventBus);

// Initialize display
view.updateDisplay(model.displayValue);
