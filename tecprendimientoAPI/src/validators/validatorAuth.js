const { check, validationResult } = require("express-validator");

/**
 * Devuelve un error legible cuando fallan las validaciones de login/registro.
 *
 * El validador original devolvía el objeto crudo de express-validator, por lo
 * que el dashboard recibía un JSON sin `title`/`message`/`status` y mostraba
 * "undefined" en la alerta.
 */
const validation = (req, res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array();
    const invalidEmail = errors.some((error) => error.path === "email");
    const invalidPassword = errors.some((error) => error.path === "password");

    let message = "Datos de acceso inválidos";

    if (invalidEmail && invalidPassword) {
      message = "Indica un correo electrónico válido y una contraseña";
    } else if (invalidEmail) {
      message = "Debes indicar un correo electrónico válido";
    } else if (invalidPassword) {
      message = "La contraseña es obligatoria";
    }

    return res.status(400).json({
      title: "Error",
      message,
      status: "error",
      errors: errors.map((error) => ({
        field: error.path,
        message: error.msg,
      })),
    });
  }

  return next();
};

const validatorAuth = [
  check("email")
    .exists({ checkFalsy: true })
    .withMessage("El correo electrónico es obligatorio")
    .isEmail()
    .withMessage("El correo electrónico no es válido"),
  check("password")
    .exists({ checkFalsy: true })
    .withMessage("La contraseña es obligatoria")
    .isString(),
  validation,
];

module.exports = validatorAuth;
