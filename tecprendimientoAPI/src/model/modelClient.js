const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const { parseCustomLinks } = require("../utils/customLinks");

/**
 * Convierte el `idCard` que llega del formulario a un entero.
 * El campo es opcional: si viene vacio, ausente o no numerico se guarda NULL.
 *
 * @param {*} value - Valor recibido en el body.
 * @returns {number|null} El id de la tarjeta o null.
 */
function parseIdCard(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Normaliza los campos opcionales: las cadenas vacias se guardan como NULL.
 * Es importante para `userName`, que tiene una restriccion UNIQUE y no admite
 * mas de un registro con cadena vacia.
 *
 * @param {*} value - Valor recibido en el body.
 * @returns {*} El valor original o null si viene vacio.
 */
function parseOptional(value) {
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
}

/**
 * Represents a model for managing clients.
 * @namespace modelClient
 */
const modelClient = {
  /**
   * Retrieves all clients from the database.
   *
   * Se ordenan del mas reciente al mas antiguo (userId descendente) para que
   * los clientes recien agregados aparezcan arriba en el dashboard.
   *
   * @returns {Promise<Array<Object>>} A promise that resolves to an array of client objects.
   */
  async getall() {
    const clients = await prisma.client.findMany({
      orderBy: {
        userId: "desc",
      },
    });
    return clients;
  },

  /**
   * Retrieves a single client by their ID.
   *
   * @param {string} userName - The ID of the client to retrieve.
   * @returns {Promise<object|Error>} A promise that resolves to the client object if found, or an error if an exception occurs.
   */
  async getOne(userName) {
    try {
      return await prisma.client.findUnique({
        where: {
          userName: userName,
        },
      });
    } catch (error) {
      return error;
    }
  },

  /**
   * Creates a new client in the database.
   *
   * @param {object} dataClient - The client data.
   * @param {string} pathPhoto - The path to the client's photo.
   * @returns {Promise<object>} - A promise that resolves to the created client object.
   * @throws {Error} - If the database rejects the insert (por ejemplo, un valor
   * duplicado en una columna UNIQUE). El controlador decide el código HTTP.
   */
  async create(dataClient, pathPhoto) {
    const targetPath = pathPhoto;
    return await prisma.client.create({
      data: {
        firtsName: dataClient.firtsName,
        lastName: dataClient.lastName,
        // country: dataClient.country,
        email: dataClient.email,
        phone: dataClient.phone,
        phone2: parseOptional(dataClient.phone2),
        phone3: parseOptional(dataClient.phone3),
        instagram: parseOptional(dataClient.instagram),
        linkedin: parseOptional(dataClient.linkedin),
        website: parseOptional(dataClient.website),
        photo: targetPath,
        description: parseOptional(dataClient.description),
        spotify: parseOptional(dataClient.spotify),
        facebook: parseOptional(dataClient.facebook),
        youtube: parseOptional(dataClient.youtube),
        x: parseOptional(dataClient.x),
        tiktok: parseOptional(dataClient.tiktok),
        twitch: parseOptional(dataClient.twitch),
        idCard: parseIdCard(dataClient.idCard),
        map: parseOptional(dataClient.map),
        myfile: parseOptional(dataClient.myfile),
        userName: parseOptional(dataClient.userName),
        customLinks: parseCustomLinks(dataClient.customLinks),
      },
    });
  },

  /**
   * Updates a client in the database.
   *
   * @param {number} id - The ID of the client to update.
   * @param {object} dataClient - The updated client data.
   * @param {string} dataClient.firtsName - The updated first name of the client.
   * @param {string} dataClient.lastName - The updated last name of the client.
   * @param {string} dataClient.country - The updated country of the client.
   * @param {string} dataClient.email - The updated email of the client.
   * @param {string} dataClient.phone - The updated phone number of the client.
   * @param {string} dataClient.instagram - The updated Instagram username of the client.
   * @param {string} dataClient.linkedin - The updated LinkedIn username of the client.
   * @param {string} dataClient.website - The updated website URL of the client.
   * @param {string} dataClient.photo - The updated photo URL of the client.
   * @returns {Promise<object|Error>} The updated client object if successful, otherwise an error object.
   */
  async update(id, dataClient) {},

  /**
   * Deletes a client by their ID.
   *
   * @param {number} id - The ID of the client to delete.
   * @returns {Promise<object|Error>} - A promise that resolves to the deleted client object or an error object if an error occurs.
   */
  async delete(id) {
    try {
      const result = await prisma.client.delete({
        where: {
          userId: parseInt(id),
        },
      });
      return result;
    } catch (error) {
      return error;
    }
  },
};
module.exports = modelClient;
