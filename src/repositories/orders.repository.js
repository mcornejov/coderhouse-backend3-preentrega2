import OrderModel from '../models/order.model.js';
import { LIST_MAX_RESULTS } from '../constants/index.js';
import { isObjectId } from './objectId.js';

const PUBLIC_PROJECTION = '-__v';
const DEFAULT_SORT = { createdAt: -1, _id: -1 };
// Datos del cliente que acompañan a cada pedido; nunca su contraseña
const CUSTOMER_SUMMARY = { path: 'customer', select: 'firstName lastName email' };

/**
 * Acceso a datos de pedidos. Es la única capa de pedidos que conoce Mongoose.
 */
export class OrdersRepository {
  #model;

  /** @param {import('mongoose').Model} model modelo de Mongoose de pedidos */
  constructor(model) {
    this.#model = model;
  }

  /** Nombre de la colección de MongoDB donde se guardan los documentos. */
  get collectionName() {
    return this.#model.collection.name;
  }

  /**
   * @param {unknown} id
   * @returns {boolean} true si el valor puede ser un identificador de pedido
   */
  isValidId(id) {
    return isObjectId(id);
  }

  /**
   * Lista pedidos, del más nuevo al más antiguo, con el resumen de su cliente.
   * @param {{ status?: string }} [criterios] sin `status` devuelve los de cualquier estado
   * @returns {Promise<object[]>}
   */
  async getAll({ status } = {}) {
    const filtro = status === undefined ? {} : { status };

    return this.#model
      .find(filtro)
      .select(PUBLIC_PROJECTION)
      .populate(CUSTOMER_SUMMARY)
      .sort(DEFAULT_SORT)
      .limit(LIST_MAX_RESULTS)
      .lean();
  }

  /**
   * @param {string} id
   * @returns {Promise<object|null>} el pedido con el resumen de su cliente, o null
   */
  async getById(id) {
    return this.#model.findById(id).select(PUBLIC_PROJECTION).populate(CUSTOMER_SUMMARY).lean();
  }

  /**
   * Inserta varios pedidos de una vez.
   * @param {object[]} pedidos datos ya validados
   * @returns {Promise<object[]>} los pedidos creados, en el mismo orden, sin poblar
   */
  async insertMany(pedidos) {
    const documentos = await this.#model.insertMany(pedidos);
    return documentos.map((documento) => {
      const { __v, ...pedido } = documento.toObject();
      return pedido;
    });
  }

  /**
   * Cambia el estado de varios pedidos.
   * @param {Array<string|object>} ids
   * @param {string} status
   * @returns {Promise<number>} cantidad de pedidos modificados
   */
  async setStatus(ids, status) {
    const resultado = await this.#model.updateMany({ _id: { $in: ids } }, { $set: { status } });
    return resultado.modifiedCount;
  }
}

export const ordersRepository = new OrdersRepository(OrderModel);
