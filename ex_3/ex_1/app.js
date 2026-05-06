// app.js - event wiring

document.getElementById('kg-input').addEventListener('input', function () {
  const resultDisplay = document.getElementById('result-display');
  const errorMsg = document.getElementById('error-msg');
  const result = window.validate(this.value);

  if (result.valid) {
    resultDisplay.textContent = window.convert(result.numeric).toFixed(2) + ' lbs';
    errorMsg.textContent = '';
  } else if (result.error) {
    resultDisplay.textContent = '';
    errorMsg.textContent = result.error;
  } else {
    resultDisplay.textContent = '';
    errorMsg.textContent = '';
  }
});
