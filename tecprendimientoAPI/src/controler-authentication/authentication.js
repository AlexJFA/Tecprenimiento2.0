const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const dotenv = require("dotenv");

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
dotenv.config();
const keySecret = process.env.KEYSECRET;

/** Formato mínimo de un correo electrónico (misma regla que el validador). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const authentication = {
  /**
   * Registers a new user in the database.
   *
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with a success message or an error message.
   */
  async register(req, res) {
    const email = `${req.body.email ?? ""}`.trim().toLowerCase();
    const password = `${req.body.password ?? ""}`;

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        title: "Correo inválido",
        message: "Debes indicar un correo electrónico válido",
        status: "error",
      });
    }

    if (!password) {
      return res.status(400).json({
        title: "Error",
        message: "La contraseña es obligatoria",
        status: "error",
      });
    }

    // hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    try {
      // Create a new user in the database
      const user = await prisma.administrators.create({
        data: {
          email: email,
          password: hashedPassword,
        },
      });
      return res.json({
        title: "Exito",
        message: "Usuario creado exitosamente",
        status: "success",
      });
    } catch (error) {

      return res.json({
        title: "Error",
        message: "No se pudo crear el usuario",
        status: "error",
      });
    }
  },

  /**
   * Authenticates a user and returns a JWT token.
   *
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with a JWT token or an error message.
   */
  async login(req, res) {
    const email = `${req.body.email ?? ""}`.trim().toLowerCase();
    const password = `${req.body.password ?? ""}`;

    if (!email || !password) {
      return res.status(400).json({
        title: "Error",
        message: "Email y contraseña son obligatorios",
        status: "error",
      });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        title: "Correo inválido",
        message: "Debes indicar un correo electrónico válido",
        status: "error",
      });
    }

    try {
      // Find the user in the database
      const user = await prisma.administrators.findUnique({
        where: {
          email: email,
        },
      });

      // Check if the user exists
      if (!user) {
        return res.status(401).json({
          title: "Error de autenticación",
          message: "Credenciales inválidas",
          status: "error",
        });
      }

      // Check if the password is correct
      const valid = await bcrypt.compare(password, user.password);

      // If the password is incorrect
      if (!valid) {
        return res.status(401).json({
          title: "Error de autenticación",
          message: "Credenciales inválidas",
          status: "error",
        });
      }

      // If the password is correct, create a JWT token
      const token = jwt.sign({ adminId: user.adminId }, keySecret, {
        expiresIn: "3h",
      });

      // Send the token to the client
      return res.json({
        title: "Exito",
        message: "Usuario autenticado",
        token: token,
        status: "success",
      });
    } catch (error) {
      console.error("[auth] Error al iniciar sesión:", error);

      return res.status(500).json({
        title: "Error",
        message: "No se pudo iniciar sesión",
        status: "error",
      });
    }
  },
};

module.exports = authentication;
