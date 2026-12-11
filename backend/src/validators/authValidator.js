function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validateRegister(body) {
  const { name, email, password } = body || {};
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
    return "Name must be between 2 and 60 characters.";
  }
  if (!isValidEmail(email)) {
    return "A valid email address is required.";
  }
  if (typeof password !== "string" || password.length < 6 || password.length > 100) {
    return "Password must be between 6 and 100 characters.";
  }
  return null;
}

function validateLogin(body) {
  const { email, password } = body || {};
  if (!isValidEmail(email)) {
    return "A valid email address is required.";
  }
  if (typeof password !== "string" || !password) {
    return "Password is required.";
  }
  return null;
}

module.exports = { validateRegister, validateLogin };
