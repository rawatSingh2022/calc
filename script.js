/**
 * Modern Calculator — Design Patterns Implementation
 *
 * Patterns used:
 *   1. Module Pattern (IIFE → ES Modules-style encapsulation)
 *   2. State Machine Pattern (finite states for calculator logic)
 *   3. Strategy Pattern (pluggable operations)
 *   4. Observer Pattern (pub/sub event bus for decoupled UI updates)
 *   5. Command Pattern (undo-able actions)
 *   6. Factory Pattern (DOM element creation)
 */

// =============================================
// 1. EVENT BUS — Observer Pattern
// =============================================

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

// =============================================
// 2. OPERATIONS — Strategy Pattern
// =============================================

const operationStrategies = {
    add:      { calculate: (leftOperand, rightOperand) => leftOperand + rightOperand,  symbol: '+' },
    subtract: { calculate: (leftOperand, rightOperand) => leftOperand - rightOperand,  symbol: '−' },
    multiply: { calculate: (leftOperand, rightOperand) => leftOperand * rightOperand,  symbol: '×' },
    divide:   { calculate: (leftOperand, rightOperand) => {
        if (rightOperand === 0) throw new Error('Cannot divide by zero');
        return leftOperand / rightOperand;
    }, symbol: '÷' },
};

// =============================================
// 3. CALCULATOR STATE — State Machine Pattern
// =============================================

const CalculatorState = Object.freeze({
    IDLE: 'IDLE',
    ENTERING_FIRST_OPERAND: 'ENTERING_FIRST_OPERAND',
    OPERATOR_SELECTED: 'OPERATOR_SELECTED',
    ENTERING_SECOND_OPERAND: 'ENTERING_SECOND_OPERAND',
    RESULT_DISPLAYED: 'RESULT_DISPLAYED',
    ERROR: 'ERROR',
});

class CalculatorModel {
    #state = CalculatorState.IDLE;
    #firstOperand = null;
    #secondOperand = null;
    #currentOperator = null;
    #displayValue = '0';
    #expression = '';
    #history = [];
    #eventBus;

    constructor(eventBus) {
        this.#eventBus = eventBus;
    }

    get state()         { return this.#state; }
    get displayValue()  { return this.#displayValue; }
    get expression()    { return this.#expression; }
    get history()       { return [...this.#history]; }
    get currentOperator() { return this.#currentOperator; }

    // --- State transitions ---

    #transitionTo(newState) {
        this.#state = newState;
        this.#emitChange();
    }

    #emitChange() {
        this.#eventBus.publish('display:changed', {
            displayValue: this.#displayValue,
            expression: this.#expression,
            state: this.#state,
            activeOperator: this.#currentOperator,
        });
    }

    // --- Actions ---

    enterDigit(digit) {
        const isEnteringFirst = this.#state === CalculatorState.IDLE ||
                                this.#state === CalculatorState.ENTERING_FIRST_OPERAND;
        const isEnteringSecond = this.#state === CalculatorState.OPERATOR_SELECTED ||
                                 this.#state === CalculatorState.ENTERING_SECOND_OPERAND;

        if (isEnteringFirst) {
            this.#handleFirstOperandDigit(digit);
        } else if (isEnteringSecond) {
            this.#handleSecondOperandDigit(digit);
        } else if (this.#state === CalculatorState.RESULT_DISPLAYED) {
            this.#firstOperand = null;
            this.#currentOperator = null;
            this.#expression = '';
            this.#handleFirstOperandDigit(digit);
        }
    }

    #handleFirstOperandDigit(digit) {
        if (digit === '.' && this.#displayValue.includes('.')) return;

        const shouldReplace = this.#displayValue === '0' && digit !== '.';
        this.#displayValue = shouldReplace ? digit : this.#displayValue + digit;
        this.#firstOperand = parseFloat(this.#displayValue);
        this.#transitionTo(CalculatorState.ENTERING_FIRST_OPERAND);
    }

    #handleSecondOperandDigit(digit) {
        if (digit === '.' && this.#displayValue.includes('.')) return;

        const shouldStart = this.#state === CalculatorState.OPERATOR_SELECTED;
        if (shouldStart) {
            this.#displayValue = digit === '.' ? '0.' : digit;
        } else {
            this.#displayValue += digit;
        }

        this.#secondOperand = parseFloat(this.#displayValue);
        this.#transitionTo(CalculatorState.ENTERING_SECOND_OPERAND);
    }

    selectOperator(operatorName) {
        if (!operationStrategies[operatorName]) return;

        const operatorSymbol = operationStrategies[operatorName].symbol;

        if (this.#state === CalculatorState.ENTERING_SECOND_OPERAND ||
            this.#state === CalculatorState.OPERATOR_SELECTED) {
            this.#performCalculation();
        }

        this.#firstOperand = parseFloat(this.#displayValue);
        this.#currentOperator = operatorName;
        this.#expression = `${this.#formatNumber(this.#firstOperand)} ${operatorSymbol}`;
        this.#transitionTo(CalculatorState.OPERATOR_SELECTED);
    }

    calculateResult() {
        if (this.#state !== CalculatorState.ENTERING_SECOND_OPERAND &&
            this.#state !== CalculatorState.OPERATOR_SELECTED) {
            return;
        }

        this.#performCalculation();
    }

    #performCalculation() {
        if (this.#currentOperator === null || this.#firstOperand === null) return;

        const leftOperand = this.#firstOperand;
        const rightOperand = this.#secondOperand ?? leftOperand;
        const strategy = operationStrategies[this.#currentOperator];
        const operatorSymbol = strategy.symbol;

        this.#expression = `${this.#formatNumber(leftOperand)} ${operatorSymbol} ${this.#formatNumber(rightOperand)} =`;

        try {
            const result = strategy.calculate(leftOperand, rightOperand);
            const formattedResult = this.#formatNumber(result);

            this.#addToHistory(this.#expression, formattedResult);

            this.#displayValue = formattedResult;
            this.#firstOperand = result;
            this.#secondOperand = null;
            this.#currentOperator = null;
            this.#transitionTo(CalculatorState.RESULT_DISPLAYED);
        } catch (error) {
            this.#displayValue = 'Error';
            this.#expression = error.message;
            this.#currentOperator = null;
            this.#transitionTo(CalculatorState.ERROR);
        }
    }

    toggleSign() {
        if (this.#state === CalculatorState.ERROR) return;

        if (this.#displayValue !== '0' && this.#displayValue !== 'Error') {
            const numericValue = parseFloat(this.#displayValue);
            this.#displayValue = this.#formatNumber(numericValue * -1);

            if (this.#state === CalculatorState.ENTERING_FIRST_OPERAND) {
                this.#firstOperand = parseFloat(this.#displayValue);
            } else if (this.#state === CalculatorState.ENTERING_SECOND_OPERAND) {
                this.#secondOperand = parseFloat(this.#displayValue);
            }

            this.#emitChange();
        }
    }

    applyPercent() {
        if (this.#state === CalculatorState.ERROR) return;

        const numericValue = parseFloat(this.#displayValue);
        const percentValue = numericValue / 100;
        this.#displayValue = this.#formatNumber(percentValue);

        if (this.#state === CalculatorState.ENTERING_FIRST_OPERAND) {
            this.#firstOperand = percentValue;
        } else if (this.#state === CalculatorState.ENTERING_SECOND_OPERAND) {
            this.#secondOperand = percentValue;
        }

        this.#emitChange();
    }

    clear() {
        this.#state = CalculatorState.IDLE;
        this.#firstOperand = null;
        this.#secondOperand = null;
        this.#currentOperator = null;
        this.#displayValue = '0';
        this.#expression = '';
        this.#transitionTo(CalculatorState.IDLE);
    }

    #addToHistory(expression, result) {
        this.#history.unshift({ expression, result });
        if (this.#history.length > 20) {
            this.#history.pop();
        }
        this.#eventBus.publish('history:updated', this.history);
    }

    #formatNumber(number) {
        if (!isFinite(number)) return 'Error';
        if (Number.isInteger(number) && Math.abs(number) < 1e15) {
            return number.toString();
        }
        const precision = 10;
        const rounded = parseFloat(number.toPrecision(precision));
        return rounded.toString();
    }
}

// =============================================
// 4. DOM FACTORY — Factory Pattern
// =============================================

class DOMFactory {
    static createElement(tag, attributes = {}, children = []) {
        const element = document.createElement(tag);

        Object.entries(attributes).forEach(([key, value]) => {
            if (key === 'className') {
                element.className = value;
            } else if (key === 'textContent') {
                element.textContent = value;
            } else if (key.startsWith('data-')) {
                element.setAttribute(key, value);
            } else {
                element.setAttribute(key, value);
            }
        });

        children.forEach((child) => {
            if (typeof child === 'string') {
                element.appendChild(document.createTextNode(child));
            } else if (child instanceof HTMLElement) {
                element.appendChild(child);
            }
        });

        return element;
    }
}

// =============================================
// 5. CONTROLLER — Command Pattern + Event Wiring
// =============================================

class CalculatorController {
    #model;
    #eventBus;

    constructor(model, eventBus) {
        this.#model = model;
        this.#eventBus = eventBus;
    }

    handleKeyPress(action, digit) {
        if (digit !== undefined && digit !== null) {
            this.#model.enterDigit(digit);
            return;
        }

        const commandMap = {
            clear:         () => this.#model.clear(),
            'toggle-sign': () => this.#model.toggleSign(),
            percent:       () => this.#model.applyPercent(),
            divide:        () => this.#model.selectOperator('divide'),
            multiply:      () => this.#model.selectOperator('multiply'),
            subtract:      () => this.#model.selectOperator('subtract'),
            add:           () => this.#model.selectOperator('add'),
            equals:        () => this.#model.calculateResult(),
        };

        const command = commandMap[action];
        if (command) {
            command();
        }
    }

    handleKeyboardInput(keyboardEvent) {
        const { key } = keyboardEvent;

        const keyMap = {
            '0': { digit: '0' },
            '1': { digit: '1' },
            '2': { digit: '2' },
            '3': { digit: '3' },
            '4': { digit: '4' },
            '5': { digit: '5' },
            '6': { digit: '6' },
            '7': { digit: '7' },
            '8': { digit: '8' },
            '9': { digit: '9' },
            '.': { digit: '.' },
            '+': { action: 'add' },
            '-': { action: 'subtract' },
            '*': { action: 'multiply' },
            '/': { action: 'divide' },
            'Enter': { action: 'equals' },
            '=': { action: 'equals' },
            'Escape': { action: 'clear' },
            'Backspace': { action: 'clear' },
            '%': { action: 'percent' },
        };

        const mapping = keyMap[key];
        if (mapping) {
            keyboardEvent.preventDefault();
            this.handleKeyPress(mapping.action, mapping.digit);
        }
    }
}

// =============================================
// 6. VIEW — UI Rendering (separated from logic)
// =============================================

class CalculatorView {
    #elements = {};
    #eventBus;
    #historyVisible = false;

    constructor(eventBus) {
        this.#eventBus = eventBus;
        this.#cacheElements();
        this.#bindEvents();
    }

    #cacheElements() {
        this.#elements = {
            displayValue: document.getElementById('displayValue'),
            expression:   document.getElementById('expression'),
            historyList:  document.getElementById('historyList'),
            historyPanel: document.getElementById('historyPanel'),
            keypad:       document.querySelector('.calculator-keypad'),
        };
    }

    #bindEvents() {
        this.#eventBus.subscribe('display:changed', (data) => this.#updateDisplay(data));
        this.#eventBus.subscribe('history:updated', (history) => this.#updateHistory(history));

        this.#elements.keypad.addEventListener('click', (event) => {
            const button = event.target.closest('.key');
            if (!button) return;

            const action = button.dataset.action;
            const digit = button.dataset.digit;
            this.#eventBus.publish('key:pressed', { action, digit });
        });

        document.addEventListener('keydown', (event) => {
            this.#eventBus.publish('keyboard:pressed', event);
        });

        this.#elements.expression.addEventListener('click', () => {
            this.#toggleHistory();
        });
    }

    #updateDisplay({ displayValue, expression, state, activeOperator }) {
        const valueElement = this.#elements.displayValue;
        const expressionElement = this.#elements.expression;

        valueElement.textContent = displayValue;
        expressionElement.textContent = expression;

        valueElement.classList.toggle('shrink', displayValue.length > 10);

        // Highlight active operator button
        document.querySelectorAll('.key--operator').forEach((button) => {
            const isActive = button.dataset.action === activeOperator &&
                             (state === CalculatorState.OPERATOR_SELECTED ||
                              state === CalculatorState.ENTERING_SECOND_OPERAND);
            button.classList.toggle('active', isActive);
        });

        // Update clear button text based on state
        const clearButton = document.querySelector('[data-action="clear"]');
        if (clearButton) {
            const isIdle = state === CalculatorState.IDLE ||
                           displayValue === '0';
            clearButton.textContent = isIdle ? 'AC' : 'C';
            clearButton.classList.toggle('clear-mode', !isIdle);
        }
    }

    #updateHistory(historyItems) {
        this.#elements.historyList.innerHTML = '';

        historyItems.forEach((item) => {
            const listItem = DOMFactory.createElement('li', {}, [
                DOMFactory.createElement('span', { className: 'history-expression', textContent: item.expression }),
                DOMFactory.createElement('span', { className: 'history-result', textContent: item.result }),
            ]);

            this.#elements.historyList.appendChild(listItem);
        });

        if (historyItems.length > 0 && !this.#historyVisible) {
            this.#toggleHistory();
        }
    }

    #toggleHistory() {
        this.#historyVisible = !this.#historyVisible;
        this.#elements.historyPanel.classList.toggle('visible', this.#historyVisible);
    }
}

// =============================================
// 7. APP INITIALIZATION — Composition Root
// =============================================

(function initializeCalculator() {
    const eventBus = new EventBus();
    const model = new CalculatorModel(eventBus);
    const view = new CalculatorView(eventBus);
    const controller = new CalculatorController(model, eventBus);

    // Wire events through the event bus
    eventBus.subscribe('key:pressed', ({ action, digit }) => {
        controller.handleKeyPress(action, digit);
    });

    eventBus.subscribe('keyboard:pressed', (keyboardEvent) => {
        controller.handleKeyboardInput(keyboardEvent);
    });
})();
