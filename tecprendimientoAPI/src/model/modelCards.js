const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

/**
 * Represents a model for managing cards.
 * @namespace modelCard
 */
const modelCard = {
  /**
   * Retrieves all cards from the database.
   * @returns {Promise<Array<Object>>} A promise that resolves to an array of client objects.
   */
  async getall() {
    const cards = await prisma.card.findMany();
    return cards;
  },

  /**
   * Retrieves a single card by their ID.
   *
   * @param {number} id - The ID of the client to retrieve.
   * @returns {Promise<object|Error>} A promise that resolves to the card object if found, or an error if an exception occurs.
   */
  async getOne(id) {
    try {
      return await prisma.card.findUnique({
        where: {
          cardId: parseInt(id),
        },
      });
    } catch (error) {
      return error;
    }
  },

  /**
   * Creates a new card in the database.
   *
   * @param {object} dataCard - The card data.
   * @returns {Promise<object>} - A promise that resolves to the created card.
   * @throws {Error} - If an error occurs while creating the card.
   */
  async createCard(dataCard) {
    return await prisma.card.create({
      data: {
        backgroundColor: dataCard.backgroundColor,
        avatarStyle: dataCard.avatarStyle,
        fontFamily: dataCard.fontFamily,
        colorTitle: dataCard.colorTitle,
        colorDescription: dataCard.colorDescription,
        fontSizeTitle: dataCard.fontSizeTitle,
        fontSizeDescription: dataCard.fontSizeDescription,
        colorFontButtons: dataCard.colorFontButtons,
        colorButtons: dataCard.colorButtons,
        hoverButtons: dataCard.hoverButtons,
      },
    });
  },

  /**
   * Creates a new card in the database.
   *
   * @param {object} datacard - The card data.
   * @param {string} pathPhoto - The path to the card's photo.
   * @returns {Promise<object>} - A promise that resolves to the created card object.
   * @throws {Error} - If an error occurs while creating the card.
  //  */
  // async create(dataCard, pathPhoto) {
  //   try {
  //     const targetPath = pathPhoto;
  //     return await prisma.card.create({
  //       data: {
  //         firtsName: dataCard.firtsName,
  //         lastName: dataCard.lastName,
  //         country: dataCard.country,
  //         email: dataCard.email,
  //         phone: dataCard.phone,
  //         instagram: dataCard.instagram,
  //         linkedin: dataCard.linkedin,
  //         website: dataCard.website,
  //         photo: targetPath,
  //       },
  //     });
  //   } catch (error) {
  //     return error;
  //   }
  // },

  /**
   * Updates a card in the database.
   *
   * @param {number} id - The ID of the card to update.
   * @param {object} dataCard - The card fields to update.
   * @returns {Promise<object>} - A promise that resolves to the updated card.
   * @throws {Error} - If the card does not exist or the data is invalid.
   */
  async updateCard(id, dataCard) {
    return await prisma.card.update({
      where: {
        cardId: parseInt(id),
      },
      data: {
        backgroundColor: dataCard.backgroundColor,
        avatarStyle: dataCard.avatarStyle,
        fontFamily: dataCard.fontFamily,
        colorTitle: dataCard.colorTitle,
        colorDescription: dataCard.colorDescription,
        fontSizeTitle: dataCard.fontSizeTitle,
        fontSizeDescription: dataCard.fontSizeDescription,
        colorFontButtons: dataCard.colorFontButtons,
        colorButtons: dataCard.colorButtons,
        hoverButtons: dataCard.hoverButtons,
      },
    });
  },

  /**
   * Deletes a card by its ID.
   *
   * La clave foránea `Client.idCard` tiene `ON DELETE SET NULL`, así que los
   * clientes que usaban la tarjeta quedan sin tarjeta asignada.
   *
   * @param {number} id - The ID of the card to delete.
   * @returns {Promise<object>} - A promise that resolves to the deleted card.
   * @throws {Error} - If the card does not exist.
   */
  async deleteCard(id) {
    return await prisma.card.delete({
      where: {
        cardId: parseInt(id),
      },
    });
  },
};

module.exports = modelCard;
