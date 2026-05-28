/**
 * Calculator — Modern Module Pattern
 *
 * Architecture:
 *   - Single `Calculator` class encapsulates all state & behavior
 *   - Event delegation on the keypad container (one listener)
 *   - Explicit state machine (enum-like) for key-type tracking
 *   - Pure helper functions (calculate, formatDisplay) separated from UI logic
 *   - ARIA live-region for screen-reader feedback
 */

// ── Pure Helpers ────────────────────────────────────────────────────────────

/**
 * Perform arithmetic and return the numeric result.
 * Returns `null` for invalid / division-by-zero scenarios.
 */
const calculate = (firstOperand, operator, secondOperand) => {
  const left = parseFloat(firstOperand);
  const right = parseFloat(secondOperand);

  if (Number.isNaN(left) || Number.isNaN(right)) {
    return null;
  }

  const operations = {
    add: () => left + right,
    subtract: () => left - right,
    multiply: () => left * right,
    divide: () => (right === 0 ? null : left / right),
  };

  const operation = operations[operator];
  return operation ? operation() : null;
};

/**
 * Format a number for display:
 *  - Rounds to 10 significant digits to avoid float artefacts
 *  - Strips trailing zeros
 */
const formatDisplayValue = (value) => {
  if (value === null || value === undefined) return 'Error';

  const number = parseFloat(value);
  if (Number.isNaN(number)) return 'Error';

  const formatted = parseFloat(number.toPrecision(10));
  return String(formatted);
};

// ── State Machine Constants ─────────────────────────────────────────────────

const KeyType = Object.freeze({
  NUMBER: 'number',
  OPERATOR: 'operator',
  DECIMAL: 'decimal',
  FUNCTION: 'function',
  EQUALS: 'equals',
});

// ── Calculator Class ────────────────────────────────────────────────────────

class Calculator {
  /** @type {string} Current value shown in the display */
  #displayValue;

  /** @type {string|null} First operand stored before an operator */
  #firstOperand;

  /** @type {string|null} Active operator key (add|subtract|multiply|divide) */
  #operator;

  /** @type {boolean} Whether the next digit should replace the display */
  #waitingForSecondOperand;

  /** @type {string} Expression line (e.g. "12 + ") */
  #expressionText;

  // ── DOM references (set once in constructor) ──
  #containerEl;
  #displayEl;
  #expressionEl;
  #keypadEl;

  constructor(rootSelector = '.calculator') {
    this.#displayValue = '0';
    this.#firstOperand = null;
    this.#operator = null;
    this.#waitingForSecondOperand = false;
    this.#expressionText = '';

    this.#containerEl = document.querySelector(rootSelector);
    this.#displayEl = this.#containerEl.querySelector('.display-value');
    this.#expressionEl = this.#containerEl.querySelector('.expression-line');
    this.#keypadEl = this.#containerEl.querySelector('.calculator-keys');

    this.#bindEvents();
    this.#render();
  }

  // ── Event Binding ───────────────────────────────────────────────────────

  #bindEvents() {
    // Single delegated click listener on keypad
    this.#keypadEl.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;

      const keyType = this.#resolveKeyType(button);
      this.#handleKey(button, keyType);
    });

    // Keyboard support
    document.addEventListener('keydown', (event) => {
      this.#handleKeyboardInput(event);
    });
  }

  // ── Key Resolution ──────────────────────────────────────────────────────

  #resolveKeyType(button) {
    const action = button.dataset.action;
    if (!action) return KeyType.NUMBER;
    if (['add', 'subtract', 'multiply', 'divide'].includes(action)) return KeyType.OPERATOR;
    if (action === 'decimal') return KeyType.DECIMAL;
    if (action === 'equals') return KeyType.EQUALS;
    return KeyType.FUNCTION;
  }

  // ── Key Handler (dispatch) ──────────────────────────────────────────────

  #handleKey(button, keyType) {
    const keyContent = button.textContent;

    const handlers = {
      [KeyType.NUMBER]: () => this.#inputDigit(keyContent),
      [KeyType.OPERATOR]: () => this.#inputOperator(button.dataset.action),
      [KeyType.DECIMAL]: () => this.#inputDecimal(),
      [KeyType.FUNCTION]: () => this.#handleFunction(button.dataset.action),
      [KeyType.EQUALS]: () => this.#performCalculation(),
    };

    const handler = handlers[keyType];
    if (handler) handler();

    this.#render();
  }

  // ── Input Methods ───────────────────────────────────────────────────────

  #inputDigit(digit) {
    if (this.#waitingForSecondOperand) {
      this.#displayValue = digit;
      this.#waitingForSecondOperand = false;
      return;
    }

    this.#displayValue = this.#displayValue === '0' ? digit : this.#displayValue + digit;
  }

  #inputOperator(nextOperator) {
    const inputValue = parseFloat(this.#displayValue);
    const operatorSymbol = { add: '+', subtract: '−', multiply: '×', divide: '÷' }[nextOperator];

    if (this.#operator && !this.#waitingForSecondOperand) {
      const result = calculate(this.#firstOperand, this.#operator, this.#displayValue);
      this.#displayValue = formatDisplayValue(result);
      this.#firstOperand = this.#displayValue;
      this.#expressionText = `${this.#displayValue} ${operatorSymbol}`;
    } else {
      this.#firstOperand = this.#displayValue;
      this.#expressionText = `${this.#displayValue} ${operatorSymbol}`;
    }

    this.#waitingForSecondOperand = true;
    this.#operator = nextOperator;
  }

  #inputDecimal() {
    if (this.#waitingForSecondOperand) {
      this.#displayValue = '0.';
      this.#waitingForSecondOperand = false;
      return;
    }

    if (!this.#displayValue.includes('.')) {
      this.#displayValue += '.';
    }
  }

  #handleFunction(action) {
    if (action === 'clear') {
      this.#reset();
    } else if (action === 'delete') {
      this.#backspace();
    }
  }

  #performCalculation() {
    if (this.#operator === null || this.#firstOperand === null) return;

    const operatorSymbol = { add: '+', subtract: '−', multiply: '×', divide: '÷' }[this.#operator];
    this.#expressionText = `${this.#firstOperand} ${operatorSymbol} ${this.#displayValue} =`;

    const result = calculate(this.#firstOperand, this.#operator, this.#displayValue);
    this.#displayValue = formatDisplayValue(result);

    this.#firstOperand = null;
    this.#operator = null;
    this.#waitingForSecondOperand = false;

    // Visual flash feedback
    this.#displayEl.classList.add('result-flash');
    setTimeout(() => this.#displayEl.classList.remove('result-flash'), 300);
  }

  #reset() {
    this.#displayValue = '0';
    this.#firstOperand = null;
    this.#operator = null;
    this.#waitingForSecondOperand = false;
    this.#expressionText = '';
  }

  #backspace() {
    if (this.#waitingForSecondOperand) return;
    this.#displayValue = this.#displayValue.length > 1
      ? this.#displayValue.slice(0, -1)
      : '0';
  }

  // ── Keyboard Support ────────────────────────────────────────────────────

  #handleKeyboardInput(event) {
    const key = event.key;

    const keyMap = {
      '0': { selector: 'button:not([data-action])', text: '0' },
      '1': { selector: 'button:not([data-action])', text: '1' },
      '2': { selector: 'button:not([data-action])', text: '2' },
      '3': { selector: 'button:not([data-action])', text: '3' },
      '4': { selector: 'button:not([data-action])', text: '4' },
      '5': { selector: 'button:not([data-action])', text: '5' },
      '6': { selector: 'button:not([data-action])', text: '6' },
      '7': { selector: 'button:not([data-action])', text: '7' },
      '8': { selector: 'button:not([data-action])', text: '8' },
      '9': { selector: 'button:not([data-action])', text: '9' },
      '.': { selector: '[data-action="decimal"]' },
      '+': { selector: '[data-action="add"]' },
      '-': { selector: '[data-action="subtract"]' },
      '*': { selector: '[data-action="multiply"]' },
      '/': { selector: '[data-action="divide"]' },
      'Enter': { selector: '[data-action="equals"]' },
      '=': { selector: '[data-action="equals"]' },
      'Backspace': { selector: '[data-action="delete"]' },
      'Escape': { selector: '[data-action="clear"]' },
    };

    const mapping = keyMap[key];
    if (!mapping) return;

    event.preventDefault();

    // Find and visually activate the matching button
    const buttons = this.#keypadEl.querySelectorAll(mapping.selector);
    let targetButton = null;

    if (mapping.text) {
      buttons.forEach((btn) => {
        if (btn.textContent === mapping.text) targetButton = btn;
      });
    } else {
      targetButton = buttons[0];
    }

    if (targetButton) {
      targetButton.classList.add('key-pressed');
      setTimeout(() => targetButton.classList.remove('key-pressed'), 150);
      targetButton.click();
    }
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  #render() {
    this.#displayEl.value = this.#displayValue;

    // Shrink font when display gets long
    if (this.#displayValue.length > 12) {
      this.#displayEl.classList.add('shrink');
    } else {
      this.#displayEl.classList.remove('shrink');
    }

    // Expression line visibility
    if (this.#expressionText) {
      this.#expressionEl.textContent = this.#expressionText;
      this.#expressionEl.classList.add('visible');
    } else {
      this.#expressionEl.classList.remove('visible');
    }

    // Highlight active operator
    this.#keypadEl.querySelectorAll('.key--operator').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.action === this.#operator && this.#waitingForSecondOperand);
    });
  }
}

// ── Bootstrap ───────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // eslint-disable-next-line no-new
  new Calculator();
});
