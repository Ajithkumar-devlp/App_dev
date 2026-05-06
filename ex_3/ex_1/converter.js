// converter.js - pure logic functions (no DOM access)

/**
 * @param {string} rawValue - the raw string value from the input element
 * @returns {{ valid: boolean, error: string | null, numeric: number | null }}
 */
function validate(rawValue) {
  if (rawValue === "") {
    return { valid: false, error: null, numeric: null };
  }

  const numeric = Number(rawValue);

  if (!isFinite(numeric) || isNaN(numeric)) {
    return { valid: false, error: "Input must be a number.", numeric: null };
  }

  if (numeric < 0) {
    return { valid: false, error: "Weight must be a positive value.", numeric: null };
  }

  return { valid: true, error: null, numeric };
}

window.validate = validate;

/**
 * @param {number} kg - non-negative kilogram value
 * @returns {number} - pounds rounded to 2 decimal places
 */
function convert(kg) {
  return Math.round(kg * 2.20462 * 100) / 100;
}

window.convert = convert;
