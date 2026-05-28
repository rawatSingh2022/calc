// ===== Strategy Pattern: Operation Map =====
const OPERATION_STRATEGIES = Object.freeze({
    add:      (left, right) => left + right,
    subtract: (left, right) => left - right,
    multiply: (left, right) => left * right,
    divide:   (left, right) => {
        if (right === 0) throw new Error('Cannot divide by zero');
        return left / right;
    },
});

const OPERATION_SYMBOLS = Object.freeze({
    add: '+',
    subtract: '−',
    multiply: '×',
    divide: '÷',
});

const MAX_DISPLAY_LENGTH = 15;
const DECIMAL_PRECISION = 10;

// ===== Observer Pattern: EventEmitter =====
class EventEmitter {
    #listeners = new Map();

    on(event, callback) {
        if (!this.#listeners.has(event)) {
            this.#listeners.set(event, []);
        }
        this.#listeners.get(event).push(callback);
        return this;
    }

    off(event, callback) {
        const callbacks = this.#listeners.get(event);
        if (callbacks) {
            this.#listeners.set(event, callbacks.filter(cb => cb !== callback));
        }
        return this;
    }

    emit(event, data) {
        const callbacks = this.#listeners.get(event);
        if (callbacks) {
            callbacks.forEach(callback => callback(data));
        }
    }
}

// ===== Calculator State =====
class CalculatorState {
    constructor() {
        this.reset();
    }

    reset() {
        this.currentValue = '0';
        this.previousValue = null;
        this.operation = null;
        this.shouldReplaceDisplay = true;
        this.hasCalculated = false;
        this.expression = '';
    }

    getDisplayValue() {
        return this.currentValue;
    }

    setDisplayValue(value) {
        this.currentValue = value;
    }
}

// ===== Calculator Engine (Business Logic) =====
class CalculatorEngine {
    #state;
    #emitter;

    constructor(state, emitter) {
        this.#state = state;
        this.#emitter = emitter;
    }

    #notifyChange() {
        this.#emitter.emit('change', {
            displayValue: this.#state.getDisplayValue(),
            expression: this.#state.expression,
        });
    }

    #notifyError(message) {
        this.#emitter.emit('error', { message });
    }

    #formatResult(value) {
        if (!isFinite(value)) return 'Error';

        const rounded = parseFloat(value.toFixed(DECIMAL_PRECISION));
        let result = String(rounded);

        if (result.replace(/[^0-9]/g, '').length > MAX_DISPLAY_LENGTH) {
            result = rounded.toExponential(6);
        }

        return result;
    }

    #executeOperation() {
        const left = parseFloat(this.#state.previousValue);
        const right = parseFloat(this.#state.currentValue);
        const operation = this.#state.operation;

        if (!operation || !OPERATION_STRATEGIES[operation]) return null;

        try {
            const result = OPERATION_STRATEGIES[operation](left, right);
            return this.#formatResult(result);
        } catch (error) {
            this.#notifyError(error.message);
            return 'Error';
        }
    }

    inputDigit(digit) {
        if (this.#state.shouldReplaceDisplay) {
            this.#state.setDisplayValue(digit);
            this.#state.shouldReplaceDisplay = false;
        } else {
            if (this.#state.currentValue.replace(/[^0-9]/g, '').length >= MAX_DISPLAY_LENGTH) return;
            this.#state.setDisplayValue(
                this.#state.currentValue === '0' ? digit : this.#state.currentValue + digit
            );
        }
        this.#notifyChange();
    }

    inputDecimal() {
        if (this.#state.shouldReplaceDisplay) {
            this.#state.setDisplayValue('0.');
            this.#state.shouldReplaceDisplay = false;
            this.#notifyChange();
            return;
        }

        if (!this.#state.currentValue.includes('.')) {
            this.#state.setDisplayValue(this.#state.currentValue + '.');
            this.#notifyChange();
        }
    }

    selectOperation(operation) {
        const currentNumericValue = parseFloat(this.#state.currentValue);

        if (this.#state.previousValue !== null && !this.#state.shouldReplaceDisplay) {
            const result = this.#executeOperation();
            if (result !== null) {
                this.#state.setDisplayValue(result);
                this.#state.previousValue = result;
            }
        } else {
            this.#state.previousValue = this.#state.currentValue;
        }

        this.#state.operation = operation;
        this.#state.shouldReplaceDisplay = true;
        this.#state.hasCalculated = false;
        this.#state.expression = `${this.#state.previousValue} ${OPERATION_SYMBOLS[operation]}`;

        this.#emitter.emit('operation-selected', { operation });
        this.#notifyChange();
    }

    calculate() {
        if (this.#state.operation === null || this.#state.previousValue === null) return;

        const previousValue = this.#state.previousValue;
        const result = this.#executeOperation();

        if (result !== null) {
            this.#state.expression = `${previousValue} ${OPERATION_SYMBOLS[this.#state.operation]} ${this.#state.currentValue} =`;
            this.#state.setDisplayValue(result);
            this.#state.previousValue = null;
            this.#state.operation = null;
            this.#state.shouldReplaceDisplay = true;
            this.#state.hasCalculated = true;
        }

        this.#notifyChange();
    }

    clear() {
        this.#state.reset();
        this.#notifyChange();
    }

    toggleSign() {
        const numericValue = parseFloat(this.#state.currentValue);
        if (numericValue === 0) return;

        const toggled = numericValue * -1;
        this.#state.setDisplayValue(this.#formatResult(toggled));
        this.#notifyChange();
    }

    applyPercent() {
        const numericValue = parseFloat(this.#state.currentValue);
        if (numericValue === 0) return;

        const percentage = numericValue / 100;
        this.#state.setDisplayValue(this.#formatResult(percentage));
        this.#notifyChange();
    }

    backspace() {
        if (this.#state.shouldReplaceDisplay) return;

        const trimmed = this.#state.currentValue.slice(0, -1);
        this.#state.setDisplayValue(trimmed === '' || trimmed === '-' ? '0' : trimmed);
        this.#notifyChange();
    }
}

// ===== View Layer (UI Binding) =====
class CalculatorView {
    #elements;
    #emitter;

    constructor(emitter) {
        this.#emitter = emitter;
        this.#elements = {
            displayValue: document.getElementById('displayValue'),
            expression: document.getElementById('expression'),
            keypad: document.querySelector('.calculator-keys'),
        };
    }

    initialize(engine) {
        this.#bindClickEvents(engine);
        this.#bindKeyboardEvents(engine);
        this.#bindStateObserver();
    }

    #bindClickEvents(engine) {
        this.#elements.keypad.addEventListener('click', (event) => {
            const target = event.target.closest('button');
            if (!target) return;

            this.#handleKeyInput(target, engine);
        });
    }

    #handleKeyInput(button, engine) {
        const digit = button.dataset.digit;
        const action = button.dataset.action;

        if (digit !== undefined) {
            engine.inputDigit(digit);
            return;
        }

        const ACTION_HANDLER_MAP = {
            decimal:       () => engine.inputDecimal(),
            clear:         () => engine.clear(),
            'toggle-sign': () => engine.toggleSign(),
            percent:       () => engine.applyPercent(),
            backspace:     () => engine.backspace(),
            equals:        () => engine.calculate(),
            add:           () => engine.selectOperation('add'),
            subtract:      () => engine.selectOperation('subtract'),
            multiply:      () => engine.selectOperation('multiply'),
            divide:        () => engine.selectOperation('divide'),
        };

        const handler = ACTION_HANDLER_MAP[action];
        if (handler) handler();
    }

    #bindKeyboardEvents(engine) {
        document.addEventListener('keydown', (event) => {
            const KEY_TO_ACTION_MAP = {
                '0': () => engine.inputDigit('0'),
                '1': () => engine.inputDigit('1'),
                '2': () => engine.inputDigit('2'),
                '3': () => engine.inputDigit('3'),
                '4': () => engine.inputDigit('4'),
                '5': () => engine.inputDigit('5'),
                '6': () => engine.inputDigit('6'),
                '7': () => engine.inputDigit('7'),
                '8': () => engine.inputDigit('8'),
                '9': () => engine.inputDigit('9'),
                '.': () => engine.inputDecimal(),
                '+': () => engine.selectOperation('add'),
                '-': () => engine.selectOperation('subtract'),
                '*': () => engine.selectOperation('multiply'),
                '/': () => engine.selectOperation('divide'),
                'Enter': () => engine.calculate(),
                '=': () => engine.calculate(),
                'Backspace': () => engine.backspace(),
                'Escape': () => engine.clear(),
                '%': () => engine.applyPercent(),
            };

            const handler = KEY_TO_ACTION_MAP[event.key];
            if (handler) {
                event.preventDefault();
                handler();
                this.#highlightActiveKey(event.key);
            }
        });
    }

    #highlightActiveKey(key) {
        const KEY_SELECTOR_MAP = {
            'Enter': '[data-action="equals"]',
            '=': '[data-action="equals"]',
            'Backspace': '[data-action="clear"]',
            'Escape': '[data-action="clear"]',
            '/': '[data-action="divide"]',
            '*': '[data-action="multiply"]',
            '-': '[data-action="subtract"]',
            '+': '[data-action="add"]',
        };

        const selector = KEY_SELECTOR_MAP[key] || `[data-digit="${key}"]`;
        const button = this.#elements.keypad.querySelector(selector);

        if (button) {
            button.classList.add('is-pressed');
            button.style.transform = 'scale(0.94)';
            setTimeout(() => {
                button.classList.remove('is-pressed');
                button.style.transform = '';
            }, 120);
        }
    }

    #bindStateObserver() {
        this.#emitter.on('change', (data) => {
            this.#updateDisplay(data.displayValue);
            this.#updateExpression(data.expression);
            this.#animateValueUpdate();
        });

        this.#emitter.on('operation-selected', (data) => {
            this.#updateActiveOperator(data.operation);
        });

        this.#emitter.on('error', (data) => {
            this.#showError(data.message);
        });
    }

    #updateDisplay(value) {
        this.#elements.displayValue.textContent = value;
    }

    #updateExpression(expression) {
        this.#elements.expression.textContent = expression;
    }

    #animateValueUpdate() {
        this.#elements.displayValue.classList.remove('is-updated');
        void this.#elements.displayValue.offsetWidth;
        this.#elements.displayValue.classList.add('is-updated');
    }

    #updateActiveOperator(operation) {
        document.querySelectorAll('.key--operator').forEach((button) => {
            button.classList.toggle('is-active', button.dataset.action === operation);
        });
    }

    #showError(message) {
        this.#elements.expression.textContent = message;
        this.#elements.expression.style.color = 'var(--color-accent)';
        setTimeout(() => {
            this.#elements.expression.style.color = '';
        }, 2000);
    }
}

// ===== Application Bootstrap =====
const emitter = new EventEmitter();
const state = new CalculatorState();
const engine = new CalculatorEngine(state, emitter);
const view = new CalculatorView(emitter);

view.initialize(engine);
