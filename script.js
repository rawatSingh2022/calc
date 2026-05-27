/**
 * Modern Calculator — MVC + Strategy + Observer Design Patterns
 *
 * Architecture:
 *   CalculatorModel   — Pure state & logic (no DOM knowledge)
 *   CalculatorView    — Rendering & DOM concerns only
 *   CalculatorController — Wires user input to model updates
 *
 * Patterns:
 *   Strategy  → Operator functions in a registry map
 *   Observer  → Model emits change events; view subscribes
 *   MVC       → Clean separation of concerns
 *   Module    → ES module scope; no globals leaked
 */

// ============================================================
// Strategy Pattern — Operation Registry
// ============================================================

const OPERATORS = {
    add:      { symbol: '+', fn: (left, right) => left + right },
    subtract: { symbol: '−', fn: (left, right) => left - right },
    multiply: { symbol: '×', fn: (left, right) => left * right },
    divide:   { symbol: '÷', fn: (left, right) =>
        right === 0 ? throwDivisionByZero() : left / right
    },
};

function throwDivisionByZero() {
    throw new Error('Cannot divide by zero');
}

// ============================================================
// Model — Pure State Management (Observer Pattern)
// ============================================================

class CalculatorModel {
    #listeners = [];
    #state = CalculatorModel.#createInitialState();

    static #createInitialState() {
        return {
            displayValue: '0',
            expression: '',
            firstOperand: null,
            operator: null,
            waitingForSecondOperand: false,
            hasError: false,
        };
    }

    // ---- Observer API ----

    subscribe(listener) {
        this.#listeners.push(listener);
        return () => {
            this.#listeners = this.#listeners.filter(fn => fn !== listener);
        };
    }

    #notify() {
        const snapshot = Object.freeze({ ...this.#state });
        this.#listeners.forEach(listener => listener(snapshot));
    }

    // ---- Public State Reader ----

    getState() {
        return Object.freeze({ ...this.#state });
    }

    // ---- Actions (intent-based API) ----

    inputDigit(digit) {
        const { displayValue, waitingForSecondOperand } = this.#state;

        if (waitingForSecondOperand) {
            this.#state.displayValue = digit === '.' ? '0.' : digit;
            this.#state.waitingForSecondOperand = false;
        } else if (digit === '.') {
            this.#state.displayValue = displayValue.includes('.')
                ? displayValue
                : displayValue + '.';
        } else {
            this.#state.displayValue =
                displayValue === '0' ? digit : displayValue + digit;
        }

        this.#state.hasError = false;
        this.#notify();
    }

    inputOperator(nextOperator) {
        const { firstOperand, operator, displayValue } = this.#state;
        const inputValue = parseFloat(displayValue);

        if (!OPERATORS[nextOperator]) return;

        if (operator && !this.#state.waitingForSecondOperand) {
            try {
                const result = OPERATORS[operator].fn(firstOperand, inputValue);
                const resultString = this.#formatResult(result);

                this.#state.displayValue = resultString;
                this.#state.firstOperand = result;
                this.#state.expression = `${resultString} ${OPERATORS[nextOperator].symbol}`;
            } catch (error) {
                this.#setError(error.message);
                return;
            }
        } else {
            this.#state.firstOperand = inputValue;
            this.#state.expression = `${displayValue} ${OPERATORS[nextOperator].symbol}`;
        }

        this.#state.waitingForSecondOperand = true;
        this.#state.operator = nextOperator;
        this.#notify();
    }

    calculate() {
        const { firstOperand, operator, displayValue } = this.#state;

        if (operator === null || firstOperand === null) return;

        const inputValue = parseFloat(displayValue);

        try {
            const result = OPERATORS[operator].fn(firstOperand, inputValue);
            const resultString = this.#formatResult(result);

            this.#state.expression = `${firstOperand} ${OPERATORS[operator].symbol} ${displayValue} =`;
            this.#state.displayValue = resultString;
            this.#state.firstOperand = null;
            this.#state.operator = null;
            this.#state.waitingForSecondOperand = false;
            this.#state.hasError = false;
        } catch (error) {
            this.#setError(error.message);
            return;
        }

        this.#notify();
    }

    clear() {
        this.#state = CalculatorModel.#createInitialState();
        this.#notify();
    }

    deleteLastDigit() {
        const { displayValue, waitingForSecondOperand } = this.#state;
        if (waitingForSecondOperand) return;

        const newValue = displayValue.length > 1
            ? displayValue.slice(0, -1)
            : '0';

        this.#state.displayValue = newValue;
        this.#notify();
    }

    applyPercent() {
        const inputValue = parseFloat(this.#state.displayValue);
        if (isNaN(inputValue)) return;

        const result = inputValue / 100;
        this.#state.displayValue = this.#formatResult(result);
        this.#notify();
    }

    // ---- Private Helpers ----

    #formatResult(value) {
        const MAX_DECIMALS = 12;

        if (!isFinite(value)) return 'Error';

        const rounded = parseFloat(value.toPrecision(MAX_DECIMALS));
        return String(rounded);
    }

    #setError(message) {
        this.#state.displayValue = message;
        this.#state.hasError = true;
        this.#state.expression = '';
        this.#state.firstOperand = null;
        this.#state.operator = null;
        this.#state.waitingForSecondOperand = false;
        this.#notify();
    }
}

// ============================================================
// View — DOM Rendering
// ============================================================

class CalculatorView {
    /** @type {HTMLElement} */
    #displayElement;
    /** @type {HTMLElement} */
    #expressionElement;
    /** @type {HTMLElement} */
    #keysContainer;
    /** @type {Map<string, HTMLElement>} */
    #operatorButtons = new Map();
    /** @type {HTMLElement|null} */
    #activeOperatorButton = null;

    constructor(rootElement) {
        this.#displayElement = rootElement.querySelector('#display');
        this.#expressionElement = rootElement.querySelector('#expression');
        this.#keysContainer = rootElement.querySelector('.calculator-keys');

        this.#cacheOperatorButtons();
    }

    #cacheOperatorButtons() {
        const operatorActions = Object.keys(OPERATORS);
        this.#keysContainer.querySelectorAll('[data-action]').forEach(button => {
            const action = button.dataset.action;
            if (operatorActions.includes(action)) {
                this.#operatorButtons.set(action, button);
            }
        });
    }

    render(state) {
        this.#renderDisplay(state);
        this.#renderExpression(state);
        this.#renderActiveOperator(state);
    }

    #renderDisplay(state) {
        this.#displayElement.textContent = state.displayValue;

        this.#displayElement.classList.toggle('is-small', state.displayValue.length > 10);
        this.#displayElement.classList.toggle('is-error', state.hasError);
    }

    #renderExpression(state) {
        this.#expressionElement.textContent = state.expression;
    }

    #renderActiveOperator(state) {
        if (this.#activeOperatorButton) {
            this.#activeOperatorButton.classList.remove('is-active');
            this.#activeOperatorButton = null;
        }

        if (state.operator && state.waitingForSecondOperand) {
            const button = this.#operatorButtons.get(state.operator);
            if (button) {
                button.classList.add('is-active');
                this.#activeOperatorButton = button;
            }
        }
    }

    getKeysContainer() {
        return this.#keysContainer;
    }

    getDisplayElement() {
        return this.#displayElement;
    }
}

// ============================================================
// Controller — Input Handling & Wiring
// ============================================================

class CalculatorController {
    /** @type {CalculatorModel} */
    #model;
    /** @type {CalculatorView} */
    #view;

    constructor(model, view) {
        this.#model = model;
        this.#view = view;

        this.#setupClickHandlers();
        this.#setupKeyboardHandlers();
    }

    // ---- Click Input ----

    #setupClickHandlers() {
        this.#view.getKeysContainer().addEventListener('click', (event) => {
            const button = event.target.closest('button');
            if (!button) return;

            const { action, value } = button.dataset;

            if (value !== undefined) {
                this.#model.inputDigit(value);
            } else if (action) {
                this.#dispatchAction(action);
            }
        });
    }

    // ---- Keyboard Input ----

    #setupKeyboardHandlers() {
        const keyMap = {
            '0': () => this.#model.inputDigit('0'),
            '1': () => this.#model.inputDigit('1'),
            '2': () => this.#model.inputDigit('2'),
            '3': () => this.#model.inputDigit('3'),
            '4': () => this.#model.inputDigit('4'),
            '5': () => this.#model.inputDigit('5'),
            '6': () => this.#model.inputDigit('6'),
            '7': () => this.#model.inputDigit('7'),
            '8': () => this.#model.inputDigit('8'),
            '9': () => this.#model.inputDigit('9'),
            '.': () => this.#model.inputDigit('.'),
            '+': () => this.#model.inputOperator('add'),
            '-': () => this.#model.inputOperator('subtract'),
            '*': () => this.#model.inputOperator('multiply'),
            '/': () => this.#model.inputOperator('divide'),
            '%': () => this.#model.applyPercent(),
            'Enter': () => this.#model.calculate(),
            '=': () => this.#model.calculate(),
            'Backspace': () => this.#model.deleteLastDigit(),
            'Delete': () => this.#model.clear(),
            'Escape': () => this.#model.clear(),
        };

        document.addEventListener('keydown', (event) => {
            const handler = keyMap[event.key];
            if (handler) {
                event.preventDefault();
                handler();
            }
        });
    }

    // ---- Action Dispatch ----

    #dispatchAction(action) {
        const actionHandlers = {
            clear:   () => this.#model.clear(),
            delete:  () => this.#model.deleteLastDigit(),
            percent: () => this.#model.applyPercent(),
            equals:  () => this.#model.calculate(),
            add:     () => this.#model.inputOperator('add'),
            subtract:() => this.#model.inputOperator('subtract'),
            multiply:() => this.#model.inputOperator('multiply'),
            divide:  () => this.#model.inputOperator('divide'),
        };

        const handler = actionHandlers[action];
        if (handler) handler();
    }
}

// ============================================================
// Bootstrap
// ============================================================

const rootElement = document.querySelector('.calculator');
const model = new CalculatorModel();
const view = new CalculatorView(rootElement);
const controller = new CalculatorController(model, view);

// Wire view to model via Observer
model.subscribe((state) => view.render(state));

// Initial render
view.render(model.getState());
