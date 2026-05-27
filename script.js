// ============================================
// Observer Pattern – Lightweight Event Bus
// ============================================
class EventBus {
    #listeners = new Map();

    subscribe(event, callback) {
        if (!this.#listeners.has(event)) {
            this.#listeners.set(event, []);
        }
        this.#listeners.get(event).push(callback);

        return () => {
            const callbacks = this.#listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        };
    }

    publish(event, data) {
        const callbacks = this.#listeners.get(event) ?? [];
        callbacks.forEach((callback) => callback(data));
    }
}

// ============================================
// Calculator State (Immutable State Pattern)
// ============================================
const INITIAL_STATE = Object.freeze({
    currentValue: '0',
    previousValue: null,
    operator: null,
    expression: '',
    waitingForOperand: false,
    lastResult: null,
});

class CalculatorState {
    #state;
    #eventBus;

    constructor(eventBus) {
        this.#state = { ...INITIAL_STATE };
        this.#eventBus = eventBus;
    }

    getState() {
        return { ...this.#state };
    }

    #notify() {
        this.#eventBus.publish('stateChanged', this.getState());
    }

    #update(partial) {
        this.#state = { ...this.#state, ...partial };
        this.#notify();
    }

    reset() {
        this.#state = { ...INITIAL_STATE };
        this.#notify();
    }

    // --- State Mutations (pure business logic) ---

    inputDigit(digit) {
        const { currentValue, waitingForOperand } = this.#state;

        if (waitingForOperand) {
            this.#update({
                currentValue: digit,
                waitingForOperand: false,
            });
            return;
        }

        const newValue = currentValue === '0' ? digit : currentValue + digit;
        this.#update({ currentValue: newValue });
    }

    inputDecimal() {
        const { currentValue, waitingForOperand } = this.#state;

        if (waitingForOperand) {
            this.#update({
                currentValue: '0.',
                waitingForOperand: false,
            });
            return;
        }

        if (currentValue.includes('.')) return;

        this.#update({ currentValue: currentValue + '.' });
    }

    inputOperator(nextOperator) {
        const { currentValue, previousValue, operator, expression } = this.#state;
        const inputValue = parseFloat(currentValue);

        if (previousValue === null) {
            const operatorSymbol = this.#getOperatorSymbol(nextOperator);
            this.#update({
                previousValue: inputValue,
                operator: nextOperator,
                expression: `${currentValue} ${operatorSymbol}`,
                waitingForOperand: true,
            });
            return;
        }

        if (operator && !this.#state.waitingForOperand) {
            const result = CalculatorState.performCalculation(previousValue, inputValue, operator);
            const operatorSymbol = this.#getOperatorSymbol(nextOperator);
            this.#update({
                currentValue: String(result),
                previousValue: result,
                operator: nextOperator,
                expression: `${result} ${operatorSymbol}`,
                waitingForOperand: true,
            });
        } else {
            const operatorSymbol = this.#getOperatorSymbol(nextOperator);
            this.#update({
                operator: nextOperator,
                expression: `${previousValue} ${operatorSymbol}`,
                waitingForOperand: true,
            });
        }
    }

    evaluate() {
        const { currentValue, previousValue, operator, expression } = this.#state;

        if (previousValue === null || operator === null) return;

        const inputValue = parseFloat(currentValue);
        const result = CalculatorState.performCalculation(previousValue, inputValue, operator);

        this.#update({
            currentValue: String(result),
            previousValue: null,
            operator: null,
            expression: `${expression} ${currentValue} =`,
            waitingForOperand: true,
            lastResult: result,
        });
    }

    toggleNegate() {
        const { currentValue } = this.#state;
        if (currentValue === '0') return;

        const newValue = currentValue.startsWith('-')
            ? currentValue.slice(1)
            : '-' + currentValue;

        this.#update({ currentValue: newValue });
    }

    applyPercent() {
        const { currentValue } = this.#state;
        const numericValue = parseFloat(currentValue) / 100;
        this.#update({ currentValue: String(numericValue) });
    }

    clear() {
        this.reset();
    }

    backspace() {
        const { currentValue, waitingForOperand } = this.#state;
        if (waitingForOperand) return;

        const newValue = currentValue.length > 1 ? currentValue.slice(0, -1) : '0';
        this.#update({ currentValue: newValue });
    }

    // --- Static Pure Calculation ---

    static performCalculation(firstOperand, secondOperand, operator) {
        switch (operator) {
            case 'add':
                return firstOperand + secondOperand;
            case 'subtract':
                return firstOperand - secondOperand;
            case 'multiply':
                return firstOperand * secondOperand;
            case 'divide':
                return secondOperand !== 0
                    ? firstOperand / secondOperand
                    : NaN;
            default:
                return secondOperand;
        }
    }

    #getOperatorSymbol(operator) {
        const symbols = {
            add: '+',
            subtract: '−',
            multiply: '×',
            divide: '÷',
        };
        return symbols[operator] ?? '';
    }
}

// ============================================
// View Layer (DOM Manipulation)
// ============================================
class CalculatorView {
    #elements;
    #activeOperatorButton = null;

    constructor() {
        this.#elements = {
            displayValue: document.getElementById('displayValue'),
            expression: document.getElementById('expression'),
            keypad: document.querySelector('.calculator-keypad'),
        };
    }

    render(state) {
        this.#renderDisplayValue(state.currentValue);
        this.#renderExpression(state.expression);
        this.#highlightActiveOperator(state.operator, state.waitingForOperand);
    }

    #renderDisplayValue(value) {
        const displayElement = this.#elements.displayValue;

        if (value === 'NaN' || value === 'Infinity') {
            displayElement.textContent = 'Error';
            displayElement.classList.add('display-value--small');
            return;
        }

        const formattedValue = this.#formatDisplayValue(value);
        displayElement.textContent = formattedValue;

        displayElement.classList.toggle('display-value--small', formattedValue.length > 10);
    }

    #renderExpression(expression) {
        this.#elements.expression.textContent = expression;
    }

    #formatDisplayValue(value) {
        if (value.includes('.')) {
            const [integerPart, decimalPart] = value.split('.');
            const formattedInteger = Number(integerPart).toLocaleString('en-US');
            return `${formattedInteger}.${decimalPart}`;
        }

        const numericValue = parseFloat(value);
        if (Number.isNaN(numericValue)) return value;

        if (Math.abs(numericValue) >= 1e15) {
            return numericValue.toExponential(4);
        }

        return numericValue.toLocaleString('en-US', { maximumFractionDigits: 10 });
    }

    #highlightActiveOperator(operator, waitingForOperand) {
        if (this.#activeOperatorButton) {
            this.#activeOperatorButton.classList.remove('key--active');
            this.#activeOperatorButton = null;
        }

        if (operator && waitingForOperand) {
            const button = this.#elements.keypad.querySelector(`[data-action="${operator}"]`);
            if (button) {
                button.classList.add('key--active');
                this.#activeOperatorButton = button;
            }
        }
    }

    getKeyPadElement() {
        return this.#elements.keypad;
    }
}

// ============================================
// Controller (Handles User Input)
// ============================================
class CalculatorController {
    #state;
    #view;

    constructor(state, view) {
        this.#state = state;
        this.#view = view;
        this.#bindEvents();
        this.#bindKeyboard();
    }

    #bindEvents() {
        const keypad = this.#view.getKeyPadElement();

        keypad.addEventListener('click', (event) => {
            const target = event.target.closest('button');
            if (!target) return;

            this.#handleButtonAction(target);
        });
    }

    #bindKeyboard() {
        document.addEventListener('keydown', (event) => {
            const keyMap = {
                '0': () => this.#state.inputDigit('0'),
                '1': () => this.#state.inputDigit('1'),
                '2': () => this.#state.inputDigit('2'),
                '3': () => this.#state.inputDigit('3'),
                '4': () => this.#state.inputDigit('4'),
                '5': () => this.#state.inputDigit('5'),
                '6': () => this.#state.inputDigit('6'),
                '7': () => this.#state.inputDigit('7'),
                '8': () => this.#state.inputDigit('8'),
                '9': () => this.#state.inputDigit('9'),
                '.': () => this.#state.inputDecimal(),
                '+': () => this.#state.inputOperator('add'),
                '-': () => this.#state.inputOperator('subtract'),
                '*': () => this.#state.inputOperator('multiply'),
                '/': () => this.#state.inputOperator('divide'),
                'Enter': () => this.#state.evaluate(),
                '=': () => this.#state.evaluate(),
                'Backspace': () => this.#state.backspace(),
                'Escape': () => this.#state.clear(),
                '%': () => this.#state.applyPercent(),
            };

            const action = keyMap[event.key];
            if (action) {
                event.preventDefault();
                action();
            }
        });
    }

    #handleButtonAction(button) {
        const action = button.dataset.action;
        const digit = button.dataset.digit;

        if (digit !== undefined) {
            this.#state.inputDigit(digit);
            return;
        }

        const actionHandlers = {
            clear: () => this.#state.clear(),
            negate: () => this.#state.toggleNegate(),
            percent: () => this.#state.applyPercent(),
            decimal: () => this.#state.inputDecimal(),
            add: () => this.#state.inputOperator('add'),
            subtract: () => this.#state.inputOperator('subtract'),
            multiply: () => this.#state.inputOperator('multiply'),
            divide: () => this.#state.inputOperator('divide'),
            equals: () => this.#state.evaluate(),
        };

        const handler = actionHandlers[action];
        if (handler) {
            handler();
        }
    }
}

// ============================================
// App Bootstrap (Composition Root)
// ============================================
class CalculatorApp {
    static start() {
        const eventBus = new EventBus();
        const state = new CalculatorState(eventBus);
        const view = new CalculatorView();

        // Observer: subscribe view to state changes
        eventBus.subscribe('stateChanged', (newState) => {
            view.render(newState);
        });

        // Initial render
        view.render(state.getState());

        // Wire up controller
        new CalculatorController(state, view);

        console.log('%c✅ Calculator initialized (MVC + Observer Pattern)', 'color: #FF9F0A; font-weight: bold;');
    }
}

// ============================================
// Initialize on DOM ready
// ============================================
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', CalculatorApp.start);
} else {
    CalculatorApp.start();
}
