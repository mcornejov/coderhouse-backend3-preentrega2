import DeliveryModel from '../models/delivery.model.js';
import { LIST_MAX_RESULTS } from '../constants/index.js';
import { isObjectId } from './objectId.js';

const PUBLIC_PROJECTION = '-__v';
const DEFAULT_SORT = { createdAt: -1, _id: -1 };
// Resumen del pedido y del repartidor que acompañan a cada entrega
const ORDER_SUMMARY = { path: 'order', select: 'deliveryAddress total status priority customer' };
const DRIVER_SUMMARY = { path: 'driver', select: 'firstName lastName email' };

/**
 * Acceso a datos de entregas. Es la única capa de entregas que conoce Mongoose.
 */
export class DeliveriesRepository {
  #model;

  /** @param {import('mongoose').Model} model modelo de Mongoose de entregas */
  constructor(model) {
    this.#model = model;
  }

  /** Nombre de la colección de MongoDB donde se guardan los documentos. */
  get collectionName() {
    return this.#model.collection.name;
  }

  /**
   * @param {unknown} id
   * @returns {boolean} true si el valor puede ser un identificador de entrega
   */
  isValidId(id) {
    return isObjectId(id);
  }

  /**
   * Lista entregas, de la más nueva a la más antigua, con el resumen de su pedido y repartidor.
   * @param {{ status?: string }} [criterios] sin `status` devuelve las de cualquier estado
   * @returns {Promise<object[]>}
   */
  async getAll({ status } = {}) {
    const filtro = status === undefined ? {} : { status };

    return this.#model
      .find(filtro)
      .select(PUBLIC_PROJECTION)
      .populate(ORDER_SUMMARY)
      .populate(DRIVER_SUMMARY)
      .sort(DEFAULT_SORT)
      .limit(LIST_MAX_RESULTS)
      .lean();
  }

  /**
   * @param {string} id
   * @returns {Promise<object|null>} la entrega con sus resúmenes, o null
   */
  async getById(id) {
    return this.#model
      .findById(id)
      .select(PUBLIC_PROJECTION)
      .populate(ORDER_SUMMARY)
      .populate(DRIVER_SUMMARY)
      .lean();
  }

  /**
   * Inserta varias entregas de una vez.
   * @param {object[]} entregas datos ya validados
   * @returns {Promise<object[]>} las entregas creadas, en el mismo orden, sin poblar
   */
  async insertMany(entregas) {
    const documentos = await this.#model.insertMany(entregas);
    return documentos.map((documento) => {
      const { __v, ...entrega } = documento.toObject();
      return entrega;
    });
  }
}

export const deliveriesRepository = new DeliveriesRepository(DeliveryModel);
