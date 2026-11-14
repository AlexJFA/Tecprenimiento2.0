const { check, validationResult } = require("express-validator");

/**
 * Valida los datos necesarios para crear una tarjeta (modelo `card`).
 *
 * Todos los campos son obligatorios porque el esquema de Prisma los define
 * como `String` (sin `?`).
 */
const validation = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      title: "Error",
      message: "Datos de la tarjeta incompletos o invalidos",
      status: "error",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg,
      })),
    });
  }

  return next();
};

const validatorCardCreate = [
  check("backgroundColor").exists({ checkFalsy: true }).isString(),
  check("avatarStyle").exists({ checkFalsy: true }).isString(),
  check("fontFamily").exists({ checkFalsy: true }).isString(),
  check("colorTitle").exists({ checkFalsy: true }).isString(),
  check("colorDescription").exists({ checkFalsy: true }).isString(),
  check("fontSizeTitle").exists({ checkFalsy: true }).isString(),
  check("fontSizeDescription").exists({ checkFalsy: true }).isString(),
  check("colorFontButtons").exists({ checkFalsy: true }).isString(),
  check("colorButtons").exists({ checkFalsy: true }).isString(),
  check("hoverButtons").exists({ checkFalsy: true }).isString(),
  validation,
];

module.exports = validatorCardCreate;
