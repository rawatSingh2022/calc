// ============================================================
// Calculator App — Modern Design Patterns Implementation
// Patterns used: Module, State Management, Observer, Strategy
// ============================================================

// --------------- Strategy Pattern: Operations ---------------
const OperationStrategy = Object.freeze({
  add: (firstOperand, secondOperand) => firstOperand + secondOperand,
  subtract: (firstOperand, secondOperand) => firstOperand - secondOperand,
  multiply: (firstOperand, secondOperand) => firstOperand * secondOperand,
  divide: (firstOperand, secondOperand) =>
    secondOperand === 0 ? 'Error' : firstOperand / secondOperand,
});

// --------------- Observer Pattern: Event Bus ---------------
class EventBus {
  #subscribers = new Map();

  subscribe(eventType, callback) {
    if (!this.#subscribers.has(eventType)) {
      this.#subscribers.set(eventType, new Set());
    }
    this.#subscribers.get(eventType).add(callback);

    return () => this.#subscribers.get(eventType)?.delete(callback);
  }

  publish(eventType, payload) {
    const subscribers = this.#subscribers.get(eventType);
    if (subscribers) {
      subscribers.forEach((callback) => callback(payload));
    }
  }
}

// --------------- State Management Pattern ---------------
class CalculatorState {
  static Actions = Object.freeze({
    SET_DISPLAY: 'SET_DISPLAY',
    SET_FIRST_OPERAND: 'SET_FIRST_OPERAND',
    SET_OPERATOR: 'SET_OPERATOR',
    SET_PREVIOUS_KEY_TYPE: 'SET_PREVIOUS_KEY_TYPE',
    RESET: 'RESET',
  });

  #state;
  #eventBus;
  #frozen = false;

  constructor(eventBus) {
    this.#eventBus = eventBus;
    this.#state = this.#createInitialState();
  }

  #createInitialState() {
    return {
      displayValue: '0',
      firstOperand: null,
      operator: null,
      previousKeyType: null,
    };
  }

  getState() {
    return { ...this.#state };
  }

  dispatch(action) {
    if (this.#frozen) return;

    const previousState = { ...this.#state };

    switch (action.type) {
      case CalculatorState.Actions.SET_DISPLAY:
        this.#state = { ...this.#state, displayValue: action.payload };
        break;
      case CalculatorState.Actions.SET_FIRST_OPERAND:
        this.#state = { ...this.#state, firstOperand: action.payload };
        break;
      case CalculatorState.Actions.SET_OPERATOR:
        this.#state = { ...this.#state, operator: action.payload };
        break;
      case CalculatorState.Actions.SET_PREVIOUS_KEY_TYPE:
        this.#state = { ...this.#state, previousKeyType: action.payload };
        break;
      case CalculatorState.Actions.RESET:
        this.#state = this.#createInitialState();
        break;
    }

    if (JSON.stringify(previousState) !== JSON.stringify(this.#state)) {
      this.#eventBus.publish('stateChanged', this.getState());
    }
  }
}

// --------------- Module Pattern: Calculator Controller ---------------
const CalculatorController = (() => {
  let eventBus;
  let store;
  let displayElement;

  function initialize() {
    eventBus = new EventBus();
    store = new CalculatorState(eventBus);
    displayElement = document.getElementById('display');

    eventBus.subscribe('stateChanged', renderDisplay);
    eventBus.subscribe('keyPressed', handleKeyPress);

    attachKeyboardListeners();
    attachButtonListeners();

    renderDisplay(store.getState());
  }

  function renderDisplay(state) {
    if (!displayElement) return;

    const formattedValue = formatDisplayValue(state.displayValue);
    displayElement.value = formattedValue;

    animateDisplayUpdate();
  }

  function formatDisplayValue(value) {
    if (value === 'Error') return value;

    const numericValue = parseFloat(value);
    if (Number.isNaN(numericValue)) return '0';

    if (value.endsWith('.') || value.includes('.') && value.endsWith('0') && value.indexOf('.') < value.length - 1) {
      return value;
    }

    if (Number.isInteger(numericValue) && !value.includes('.')) {
      return numericValue.toLocaleString('en-US');
    }

    const decimalPlaces = value.split('.')[1]?.length ?? 0;
    return numericValue.toLocaleString('en-US', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: Math.max(decimalPlaces, 10),
    });
  }

  function animateDisplayUpdate() {
    displayElement.classList.remove('pulse');
    void displayElement.offsetWidth;
    displayElement.classList.add('pulse');
  }

  function handleKeyPress(keyData) {
    const { action, content } = keyData;
    const state = store.getState();

    if (!action) {
      handleNumberInput(content, state);
    } else if (action === 'decimal') {
      handleDecimalInput(state);
    } else if (action === 'clear') {
      handleClear();
    } else if (action === 'delete') {
      handleDelete(state);
    } else if (Object.keys(OperationStrategy).includes(action)) {
      handleOperator(action, state);
    } else if (action === 'equals') {
      handleEquals(state);
    }
  }

  function handleNumberInput(digit, state) {
    const shouldReplaceDisplay =
      state.displayValue === '0' ||
      state.previousKeyType === 'operator' ||
      state.previousKeyType === 'equals';

    const newDisplayValue = shouldReplaceDisplay
      ? digit
      : state.displayValue + digit;

    store.dispatch({
      type: CalculatorState.Actions.SET_DISPLAY,
      payload: newDisplayValue,
    });
    store.dispatch({
      type: CalculatorState.Actions.SET_PREVIOUS_KEY_TYPE,
      payload: 'number',
    });
  }

  function handleDecimalInput(state) {
    if (state.displayValue.includes('.')) return;

    if (
      state.previousKeyType === 'operator' ||
      state.previousKeyType === 'equals'
    ) {
      store.dispatch({
        type: CalculatorState.Actions.SET_DISPLAY,
        payload: '0.',
      });
    } else {
      store.dispatch({
        type: CalculatorState.Actions.SET_DISPLAY,
        payload: state.displayValue + '.',
      });
    }
    store.dispatch({
      type: CalculatorState.Actions.SET_PREVIOUS_KEY_TYPE,
      payload: 'decimal',
    });
  }

  function handleClear() {
    store.dispatch({ type: CalculatorState.Actions.RESET });
  }

  function handleDelete(state) {
    const newValue =
      state.displayValue.length > 1
        ? state.displayValue.slice(0, -1)
        : '0';
    store.dispatch({
      type: CalculatorState.Actions.SET_DISPLAY,
      payload: newValue,
    });
  }

  function handleOperator(operatorAction, state) {
    if (
      state.firstOperand !== null &&
      state.operator &&
      state.previousKeyType !== 'operator'
    ) {
      const result = performCalculation(
        state.firstOperand,
        state.operator,
        parseFloat(state.displayValue)
      );

      store.dispatch({
        type: CalculatorState.Actions.SET_DISPLAY,
        payload: String(result),
      });
      store.dispatch({
        type: CalculatorState.Actions.SET_FIRST_OPERAND,
        payload: result,
      });
    } else {
      store.dispatch({
        type: CalculatorState.Actions.SET_FIRST_OPERAND,
        payload: parseFloat(state.displayValue),
      });
    }

    store.dispatch({
      type: CalculatorState.Actions.SET_OPERATOR,
      payload: operatorAction,
    });
    store.dispatch({
      type: CalculatorState.Actions.SET_PREVIOUS_KEY_TYPE,
      payload: 'operator',
    });
  }

  function handleEquals(state) {
    if (state.firstOperand === null || !state.operator) return;

    const secondOperand = parseFloat(state.displayValue);
    const result = performCalculation(
      state.firstOperand,
      state.operator,
      secondOperand
    );

    store.dispatch({
      type: CalculatorState.Actions.SET_DISPLAY,
      payload: String(result),
    });
    store.dispatch({
      type: CalculatorState.Actions.SET_FIRST_OPERAND,
      payload: null,
    });
    store.dispatch({
      type: CalculatorState.Actions.SET_OPERATOR,
      payload: null,
    });
    store.dispatch({
      type: CalculatorState.Actions.SET_PREVIOUS_KEY_TYPE,
      payload: 'equals',
    });
  }

  function performCalculation(firstOperand, operator, secondOperand) {
    const strategy = OperationStrategy[operator];
    if (!strategy) return secondOperand;

    const result = strategy(firstOperand, secondOperand);
    return typeof result === 'number' ? parseFloat(result.toFixed(10)) : result;
  }

  // --------------- Event Binding ---------------
  function attachButtonListeners() {
    const keysContainer = document.querySelector('.calculator-keys');
    if (!keysContainer) return;

    keysContainer.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;

      eventBus.publish('keyPressed', {
        action: button.dataset.action || null,
        content: button.textContent,
      });

      addRippleEffect(event, button);
    });
  }

  function attachKeyboardListeners() {
    const keyMap = {
      '0': { action: null, content: '0' },
      '1': { action: null, content: '1' },
      '2': { action: null, content: '2' },
      '3': { action: null, content: '3' },
      '4': { action: null, content: '4' },
      '5': { action: null, content: '5' },
      '6': { action: null, content: '6' },
      '7': { action: null, content: '7' },
      '8': { action: null, content: '8' },
      '9': { action: null, content: '9' },
      '.': { action: 'decimal', content: '.' },
      '+': { action: 'add', content: '+' },
      '-': { action: 'subtract', content: '−' },
      '*': { action: 'multiply', content: '×' },
      '/': { action: 'divide', content: '÷' },
      Enter: { action: 'equals', content: '=' },
      '=': { action: 'equals', content: '=' },
      Backspace: { action: 'delete', content: '←' },
      Escape: { action: 'clear', content: 'C' },
      Delete: { action: 'clear', content: 'C' },
    };

    document.addEventListener('keydown', (event) => {
      const keyData = keyMap[event.key];
      if (keyData) {
        event.preventDefault();
        eventBus.publish('keyPressed', keyData);

        highlightButtonByKeyAction(keyData.action, keyData.content);
      }
    });
  }

  function highlightButtonByKeyAction(action, content) {
    const buttons = document.querySelectorAll('.calculator-keys .key');
    const targetButton = Array.from(buttons).find((button) => {
      if (action && button.dataset.action === action) return true;
      if (!action && button.textContent === content) return true;
      return false;
    });

    if (targetButton) {
      targetButton.classList.add('key-active');
      setTimeout(() => targetButton.classList.remove('key-active'), 150);
    }
  }

  function addRippleEffect(event, button) {
    const ripple = document.createElement('span');
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const xPosition = event.clientX - rect.left - size / 2;
    const yPosition = event.clientY - rect.top - size / 2;

    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${xPosition}px`;
    ripple.style.top = `${yPosition}px`;
    ripple.classList.add('ripple');

    button.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }

  return { initialize };
})();

// --------------- Bootstrap ---------------
document.addEventListener('DOMContentLoaded', () => {
  CalculatorController.initialize();
});
