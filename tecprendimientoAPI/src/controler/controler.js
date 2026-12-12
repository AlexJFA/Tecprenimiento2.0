const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const path = require("path");
const { parseCustomLinks } = require("../utils/customLinks");
const modelClient = require("../model/modelClient.js");
const modelCards = require("../model/modelCards.js");
const modelComponent = require("../model/modelComponent.js");
const cli = require("nodemon/lib/cli/index.js");

/**
 * Convierte cadenas vacias en null para los campos opcionales del cliente.
 * Evita chocar con restricciones UNIQUE como la de `userName`.
 *
 * @param {*} value - Valor recibido en el body.
 * @returns {*} El valor original o null si viene vacio.
 */
const parseOptional = (value) => {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === "string") {
    const text = value.trim().toLowerCase();

    // "null"/"undefined" llegan como texto desde versiones antiguas del
    // dashboard que hacían FormData.append(clave, null)
    if (text === "" || text === "null" || text === "undefined") {
      return null;
    }
  }

  return value;
};

/**
 * URL publica del API, usada para construir la ruta de las fotos.
 *
 * En producción se define PUBLIC_API_URL (por ejemplo,
 * https://api.tecprendimiento.com). Sin ella se usa el API local, así que el
 * mismo código sirve en desarrollo y en el contenedor.
 *
 * Se calcula en cada llamada porque `app.js` carga dotenv después de importar
 * este módulo cuando se arranca con `npm start` (nodemon).
 */
const getPublicApiUrl = () =>
  (
    process.env.PUBLIC_API_URL ||
    `http://localhost:${process.env.PORT || 3000}`
  ).replace(/\/+$/, "");

/**
 * Construye la URL publica de la foto de un cliente.
 *
 * @param {Object} client - Cliente con firtsName y lastName.
 * @returns {string} URL publica del archivo subido.
 */
const buildPhotoUrl = (client) =>
  `${getPublicApiUrl()}/uploads/${client.firtsName}_${client.lastName}.jpg`;


// const users = controler.list;

/**
 * Controler object that contains methods for creating users.
 * @namespace controler
 */
const controler = {
  /**
   * Lists all users in the database.
   * @async
   * @method list
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with a list of users.
   */
  async list(req, res) {
    try {
      // const clients = await prisma.client.findMany();
      const clients = await modelClient.getall();
      return res.status(200).json(clients);
    } catch (error) {
      return res.status(500).json({ message: "Error al listar los usuarios" });
    }
  },

  /**
   * Retrieves a single client based on the provided ID.
   *
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with the client data or an error message.
   */
  async getOne(req, res) {
    const { userName } = req.params;

    try {
      const clients = await modelClient.getOne(userName);
      if (clients) {
        return res.status(200).json(clients);
      }
      return res.status(404).json({ message: "Usuario no encontrado" });
    } catch (error) {
      return res.status(500).json({ message: "Error al listar el usuario" });
    }
  },

  /**
   * Creates a new client in the database.
   *
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with a success message or an error message.
   */
  async create(req, res) {
    const client = req.body;
    // express-fileupload deja `req.files` en null si la petición no trae archivos
    const photo = req.files?.photo;
    if (!photo) {
      return res.status(400).json({
        title: "Error",
        message: "Imagen requerida",
        status: "error",
      });
    }

    try {
      // const clientsLength = client.length

      const targetPath = path.join(
        // `https://api.tecprendimiento.com/uploads/${client.firtsName}_${client.lastName}.jpg`
        __dirname,
        `../uploads/${client.firtsName}_${client.lastName}.jpg`
      );

      const fontendPath = buildPhotoUrl(client);

      // Primero se valida/crea el registro: si el nombre completo o el userName
      // ya existen, Prisma falla antes de sobrescribir la imagen de otro cliente.
      const clientCreate = await modelClient.create(client, fontendPath);

      try {
        // `mv` devuelve una promesa si no se pasa callback: así un fallo al
        // guardar la imagen entra en el catch.
        await photo.mv(targetPath);
      } catch (error) {
        // revertir el registro para no dejar un cliente sin imagen
        await modelClient.delete(clientCreate.userId);
        throw error;
      }

      return res.status(201).json({
        title: "Exito",
        message: `Usuario ${clientCreate.firtsName} creado con exito`,
        status: "success",
      });
    } catch (error) {
      // P2002 = violación de una restricción UNIQUE (foto o userName)
      const isDuplicate = error?.code === "P2002";

      // El detalle técnico se queda en el log; al cliente solo le damos un
      // mensaje útil y el código HTTP correcto.
      console.error("[clientes] Error al crear cliente:", error);

      return res.status(isDuplicate ? 409 : 500).json({
        title: "Error",
        message: isDuplicate
          ? "Ya existe un cliente con el mismo nombre completo o userName"
          : "No se pudo crear el cliente",
        status: "error",
      });
    }
  },

  /**
   * Updates a client in the database.
   *
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with a success message or an error message.
   */

  async update(req, res) {
    const { id } = req.params;
    const client = req.body;

    const targetPath = { path: req.body.Photo };

    const parsedIdCard = Number.parseInt(client.idCard, 10);
    const idCard = Number.isNaN(parsedIdCard) ? null : parsedIdCard;

    const frontendPath = buildPhotoUrl(client);

    // si se llega una foto por la req  subela y reemplaza la antigua
    if (req.files?.photoNew) {
      const photo = req.files.photoNew;
	  targetPath.path = path.join(
       __dirname,
        //`https://api.tecprendimiento.com/uploads/${client.firtsName}_${client.lastName}.jpg`
       `../uploads/${client.firtsName}_${client.lastName}.jpg`
      );	
      try {
        await photo.mv(targetPath.path);
      } catch (error) {
        return res.status(500).json({
          title: "Error",
          message: "Error al subir la imagen",
          status: "error",
        });
      }
    }

    try {
      await prisma.client
        .update({
          where: {
            userId: parseInt(id),
          },
          data: {
            firtsName: client.firtsName,
            lastName: client.lastName,
            // country: client.country,
            email: client.email,
            phone: client.phone,
            phone2: parseOptional(client.phone2),
            phone3: parseOptional(client.phone3),
            instagram: parseOptional(client.instagram),
            linkedin: parseOptional(client.linkedin),
            website: parseOptional(client.website),
            // photo: targetPath.path,
            photo: frontendPath,
            description: parseOptional(client.description),
            spotify: parseOptional(client.spotify),
            facebook: parseOptional(client.facebook),
            youtube: parseOptional(client.youtube),
            x: parseOptional(client.x),
            tiktok: parseOptional(client.tiktok),
            twitch: parseOptional(client.twitch),
            idCard: idCard,
            map: parseOptional(client.map),
            myfile: parseOptional(client.myfile),
            userName: parseOptional(client.userName),
            // Solo se actualiza si el body trae el campo (compatibilidad con
            // clientes/peticiones antiguas que no lo envían).
            ...(Object.prototype.hasOwnProperty.call(client, "customLinks")
              ? { customLinks: parseCustomLinks(client.customLinks) }
              : {}),
          },
        })
        .then((result) => {
          return res.json({
            title: "Exito",
            message: "Usuario actualizado con exito",
            status: "success",
          });
        })
        .catch((error) => {
          console.log(error);
          return res.json({
            title: "Error",
            message: "Error usuario no encontradon, valide el id",
            status: "error",
          });
        });
    } catch (error) {
      return res.json({
        title: "Error",
        message: "Error al actualizar el usuario",
        status: "error",
      });
    }
  },

  /**
   * Deletes a client from the database.
   *
   * @param {Object} req - The request object.
   * @param {Object} res - The response object.
   * @returns {Object} The response object with a success message or an error message.
   */

  async delete(req, res) {
    const { id } = req.params;
    try {
      const result = await modelClient.delete(id);
      if (result)
        return res.json({
          title: "Exito",
          message: "Usuario eliminado",
          status: "success",
        });
    } catch (error) {
      return res.json({
        title: "Error",
        message: `Error al eliminar el usuario valide  que el userId sea correcto`,
        status: "error",
      });
    }
  },

  /* ------------------------------  images  --------------------------------------  */

  // async getImage(req, res) {

  //   let {nameImg} = req.params;
  //   console.log(nameImg);
  //   console.log(__dirname);

  //   try {
  //     const imagePath = path.join(__dirname, '/src/uploads', `${nameImg}`);
  //     console.log(imagePath);
  //     return res.sendFile(imagePath);

  //   } catch (error) {
  //     return res
  //       .status(500)
  //       .json({ message: "Error al traer las imagenes", error: error.message });
  //   }
  // },

  /* ------------------------------  components  and cards --------------------------------------  */

  async getAllcards(req, res) {
    try {
      const cards = await modelCards.getall();
      return res.status(200).json(cards);
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al traer los cards", error: error.message });
    }
  },

  async getOneCard(req, res) {
    const { id } = req.params;
    try {
      const card = await modelCards.getOne(id);
      if (card) {
        return res.status(200).json(card);
      }
      return res.status(404).json({ message: "Card no encontrada" });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Error al listar el card", error: error.message });
    }
  },

  async createCard(req, res) {
    const card = req.body;

    try {
      const createdCard = await modelCards.createCard(card);

      return res.status(201).json({
        title: "Exito",
        message: `Tarjeta ${createdCard.cardId} creada con exito`,
        status: "success",
        card: createdCard,
      });
    } catch (error) {
      return res.status(500).json({
        title: "Error",
        message: "No se pudo crear la tarjeta",
        status: "error",
        error: error.message,
      });
    }
  },

  async updateCard(req, res) {
    const { id } = req.params;
    const card = req.body;

    try {
      const updatedCard = await modelCards.updateCard(id, card);

      return res.status(200).json({
        title: "Exito",
        message: `Tarjeta ${updatedCard.cardId} actualizada con exito`,
        status: "success",
        card: updatedCard,
      });
    } catch (error) {
      const notFound = error?.code === "P2025";

      console.error("[tarjetas] Error al actualizar tarjeta:", error);

      return res.status(notFound ? 404 : 500).json({
        title: "Error",
        message: notFound
          ? "La tarjeta no existe"
          : "No se pudo actualizar la tarjeta",
        status: "error",
      });
    }
  },

  async deleteCard(req, res) {
    const { id } = req.params;

    try {
      const deletedCard = await modelCards.deleteCard(id);

      return res.status(200).json({
        title: "Exito",
        message: `Tarjeta ${deletedCard.cardId} eliminada con exito`,
        status: "success",
      });
    } catch (error) {
      const notFound = error?.code === "P2025";

      console.error("[tarjetas] Error al eliminar tarjeta:", error);

      return res.status(notFound ? 404 : 500).json({
        title: "Error",
        message: notFound
          ? "La tarjeta no existe"
          : "No se pudo eliminar la tarjeta",
        status: "error",
      });
    }
  },

  async getAllcomponents(req, res) {
    try {
      const components = await modelComponent.getall();
      return res.status(200).json(components);
    } catch (error) {
      return res.status(500).json({
        message: "Error al listar los componentes",
        error: error.message,
      });
    }
  },

  async getOneComponent(req, res) {
    const { id } = req.params;

    try {
      const component = await modelComponent.getOne(id);

      if (component) {
        return res.status(200).json(component);
      }
      return res.status(404).json({ message: "componente no encontrado" });
    } catch (error) {
      return res.status(500).json({
        message: "Error al traer los componentes",
        error: error.message,
      });
    }
  },
};

module.exports = controler;
