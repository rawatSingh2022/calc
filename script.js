/**
 * Calculator App — Modern Design Patterns
 *
 * Patterns used:
 *  - Module Pattern (ES Modules / IIFE-style encapsulation)
 *  - Class-based OOP (CalculatorEngine, CalculatorUI)
 *  - Strategy Pattern (operation map for +, −, ×, ÷)
 *  - Observer Pattern (state-change listeners)
 *  - Immutable State Management (pure state transitions)
 */

// ─── Strategy Pattern: Operation Map ────────────────────────────────────────

const OPERATION_STRATEGIES = Object.freeze({
  add:      (left, right) => left + right,
  subtract: (left, right) => left - right,
  multiply: (left, right) => left * right,
  divide:    (left, right) => (right !== 0 ? left / right : Number.NaN),
});

const OPERATOR_SYMBOLS = Object.freeze({
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
});

// ─── Immutable State Model ──────────────────────────────────────────────────

const createInitialState = () => Object.freeze({
  displayValue: '0',
  firstOperand: null,
  operator: null,
  waitingForSecondOperand: false,
  expression: '',
});

const StateTransitions = Object.freeze({
  inputDigit(state, digit) {
    if (state.waitingForSecondOperand) {
      return freeze({
        ...state,
        displayValue: digit,
        waitingForSecondOperand: false,
      });
    }
    return freeze({
      ...state,
      displayValue: state.displayValue === '0' ? digit : state.displayValue + digit,
    });
  },

  inputDecimal(state) {
    if (state.waitingForSecondOperand) {
      return freeze({
        ...state,
        displayValue: '0.',
        waitingForSecondOperand: false,
      });
    }
    if (state.displayValue.includes('.')) {
      return state;
    }
    return freeze({
      ...state,
      displayValue: state.displayValue + '.',
    });
  },

  setOperator(state, nextOperator) {
    const currentDisplay = parseFloat(state.displayValue);

    if (state.operator && !state.waitingForSecondOperand) {
      const result = OPERATION_STRATEGIES[state.operator](state.firstOperand, currentDisplay);
      const resultString = formatResult(result);
      return freeze({
        ...state,
        displayValue: resultString,
        firstOperand: result,
        operator: nextOperator,
        waitingForSecondOperand: true,
        expression: `${resultString} ${OPERATOR_SYMBOLS[nextOperator]}`,
      });
    }

    return freeze({
      ...state,
      firstOperand: currentDisplay,
      operator: nextOperator,
      waitingForSecondOperand: true,
      expression: `${state.displayValue} ${OPERATOR_SYMBOLS[nextOperator]}`,
    });
  },

  evaluate(state) {
    if (!state.operator || state.firstOperand === null) {
      return state;
    }
    const secondOperand = parseFloat(state.displayValue);
    const result = OPERATION_STRATEGIES[state.operator](state.firstOperand, secondOperand);
    const resultString = formatResult(result);
    const expressionText = `${state.firstOperand} ${OPERATOR_SYMBOLS[state.operator]} ${secondOperand} =`;

    return freeze({
      ...createInitialState(),
      displayValue: resultString,
      expression: expressionText,
    });
  },

  clear() {
    return createInitialState();
  },

  backspace(state) {
    if (state.waitingForSecondOperand) {
      return state;
    }
    const newValue = state.displayValue.length > 1
      ? state.displayValue.slice(0, -1)
      : '0';
    return freeze({ ...state, displayValue: newValue });
  },
});

// ─── Helper Utilities ───────────────────────────────────────────────────────

function freeze(object) {
  return Object.freeze(object);
}

function formatResult(value) {
  if (Number.isNaN(value)) return 'Error';
  if (!Number.isFinite(value)) return 'Error';

  const rounded = parseFloat(value.toPrecision(12));
  return String(rounded);
}

// ─── Observer Pattern: State Store ──────────────────────────────────────────

class StateStore {
  #state;
  #listeners;

  constructor(initialState) {
    this.#state = initialState;
    this.#listeners = new Set();
  }

  getState() {
    return this.#state;
  }

  dispatch(transitionFn, ...args) {
    this.#state = transitionFn(this.#state, ...args);
    this.#notify();
  }

  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #notify() {
    for (const listener of this.#listeners) {
      listener(this.#state);
    }
  }
}

// ─── Calculator Engine (Facade Pattern) ─────────────────────────────────────

class CalculatorEngine {
  #store;

  constructor() {
    this.#store = new StateStore(createInitialState());
  }

  get store() {
    return this.#store;
  }

  inputDigit(digit) {
    this.#store.dispatch(StateTransitions.inputDigit, digit);
  }

  inputDecimal() {
    this.#store.dispatch(StateTransitions.inputDecimal);
  }

  setOperator(operator) {
    this.#store.dispatch(StateTransitions.setOperator, operator);
  }

  evaluate() {
    this.#store.dispatch(StateTransitions.evaluate);
  }

  clear() {
    this.#store.dispatch(StateTransitions.clear);
  }

  backspace() {
    this.#store.dispatch(StateTransitions.backspace);
  }
}

// ─── Calculator UI (Module Pattern) ─────────────────────────────────────────

class CalculatorUI {
  #engine;
  #displayElement;
  #expressionElement;
  #keysContainer;

  constructor(engine, rootElement) {
    this.#engine = engine;
    this.#displayElement = rootElement.querySelector('#display');
    this.#expressionElement = rootElement.querySelector('#expression');
    this.#keysContainer = rootElement.querySelector('.calculator-keys');

    this.#bindEvents();
    this.#subscribeToStateChanges();
    this.#render(this.#engine.store.getState());
  }

  #bindEvents() {
    this.#keysContainer.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;

      this.#animateButton(button);
      this.#handleButtonAction(button);
    });

    document.addEventListener('keydown', (keyboardEvent) => {
      this.#handleKeyboardInput(keyboardEvent);
    });
  }

  #subscribeToStateChanges() {
    this.#engine.store.subscribe((state) => this.#render(state));
  }

  #handleButtonAction(button) {
    const action = button.dataset.action;
    const buttonText = button.textContent;

    if (!action) {
      this.#engine.inputDigit(buttonText);
      return;
    }

    const ACTION_HANDLER_MAP = {
      decimal:  () => this.#engine.inputDecimal(),
      clear:    () => this.#engine.clear(),
      delete:   () => this.#engine.backspace(),
      add:      () => this.#engine.setOperator('add'),
      subtract: () => this.#engine.setOperator('subtract'),
      multiply: () => this.#engine.setOperator('multiply'),
      divide:   () => this.#engine.setOperator('divide'),
      equals:   () => this.#engine.evaluate(),
    };

    const handler = ACTION_HANDLER_MAP[action];
    if (handler) {
      handler();
    }
  }

  #handleKeyboardInput(keyboardEvent) {
    const KEY_TO_ACTION = {
      '0': () => this.#engine.inputDigit('0'),
      '1': () => this.#engine.inputDigit('1'),
      '2': () => this.#engine.inputDigit('2'),
      '3': () => this.#engine.inputDigit('3'),
      '4': () => this.#engine.inputDigit('4'),
      '5': () => this.#engine.inputDigit('5'),
      '6': () => this.#engine.inputDigit('6'),
      '7': () => this.#engine.inputDigit('7'),
      '8': () => this.#engine.inputDigit('8'),
      '9': () => this.#engine.inputDigit('9'),
      '.': () => this.#engine.inputDecimal(),
      '+': () => this.#engine.setOperator('add'),
      '-': () => this.#engine.setOperator('subtract'),
      '*': () => this.#engine.setOperator('multiply'),
      '/': () => this.#engine.setOperator('divide'),
      'Enter': () => this.#engine.evaluate(),
      '=': () => this.#engine.evaluate(),
      'Backspace': () => this.#engine.backspace(),
      'Escape': () => this.#engine.clear(),
      'Delete': () => this.#engine.clear(),
    };

    const handler = KEY_TO_ACTION[keyboardEvent.key];
    if (handler) {
      keyboardEvent.preventDefault();
      handler();
    }
  }

  #animateButton(button) {
    button.classList.add('key--pressed');
    button.addEventListener('animationend', () => {
      button.classList.remove('key--pressed');
    }, { once: true });
  }

  #render(state) {
    this.#displayElement.value = state.displayValue;
    this.#expressionElement.textContent = state.expression;
    this.#displayElement.scrollLeft = this.#displayElement.scrollWidth;
  }
}

// ─── Bootstrap ──────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const calculatorRoot = document.querySelector('.calculator');
  const engine = new CalculatorEngine();
  new CalculatorUI(engine, calculatorRoot);
});
