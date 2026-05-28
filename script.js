const calculator = document.querySelector('.calculator');
const keys = calculator.querySelector('.calculator-keys');
const display = document.getElementById('display');

keys.addEventListener('click', event => {
    if (!event.target.matches('button')) {
        return;
    }

    const key = event.target;
    const action = key.dataset.action;
    const keyContent = key.textContent;
    const displayedNumber = display.value;
    const previousKeyType = calculator.dataset.previousKeyType;

    if (!action) {
        if (displayedNumber === '0' || previousKeyType === 'operator' || previousKeyType === 'calculate') {
            display.value = keyContent;
        } else {
            display.value = displayedNumber + keyContent;
        }

        calculator.dataset.previousKeyType = 'number';
        return;
    }

    if (action === 'decimal') {
        if (previousKeyType === 'operator' || previousKeyType === 'calculate') {
            display.value = '0.';
        } else if (!displayedNumber.includes('.')) {
            display.value = `${displayedNumber}.`;
        }

        calculator.dataset.previousKeyType = 'number';
        return;
    }

    if (action === 'clear') {
        display.value = '0';
        calculator.dataset.firstValue = '';
        calculator.dataset.modValue = '';
        calculator.dataset.operator = '';
        calculator.dataset.previousKeyType = '';
        return;
    }

    if (action === 'delete') {
        display.value = displayedNumber.length > 1 ? displayedNumber.slice(0, -1) : '0';
        calculator.dataset.previousKeyType = 'number';
        return;
    }

    if (isOperatorAction(action)) {
        calculator.dataset.previousKeyType = 'operator';
        calculator.dataset.firstValue = displayedNumber;
        calculator.dataset.operator = action;
        return;
    }

    if (action === 'equals') {
        const firstValue = calculator.dataset.firstValue;
        const operator = calculator.dataset.operator;
        const secondValue = displayedNumber;

        if (!firstValue || !operator) {
            return;
        }

        display.value = calculate(firstValue, operator, secondValue);
        calculator.dataset.previousKeyType = 'calculate';
    }
});

function isOperatorAction(action) {
    return action === 'add'
        || action === 'subtract'
        || action === 'multiply'
        || action === 'divide';
}

function calculate(firstNumber, operator, secondNumber) {
    const firstValue = parseFloat(firstNumber);
    const secondValue = parseFloat(secondNumber);

    if (operator === 'add') {
        return firstValue + secondValue;
    }

    if (operator === 'subtract') {
        return firstValue - secondValue;
    }

    if (operator === 'multiply') {
        return firstValue * secondValue;
    }

    if (operator === 'divide') {
        return firstValue / secondValue;
    }

    return secondNumber;
}
