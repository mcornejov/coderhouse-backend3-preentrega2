import { ordersRepository } from '../repositories/orders.repository.js';
import { ORDER_STATUS } from '../constants/index.js';
import { AppError, ERRORS } from '../utils/errors.js';

const STATUSES = Object.values(ORDER_STATUS);

/**
 * Consulta de pedidos. No conoce Express ni Mongoose.
 */
export class OrdersService {
  #repository;

  /** @param {object} repository objeto con la interfaz de OrdersRepository */
  constructor(repository) {
    this.#repository = repository;
  }

  /**
   * @param {{ status?: string }} [query] estado por el que filtrar; sin él devuelve todos
   * @returns {Promise<object[]>}
   * @throws {AppError} VALIDATION_ERROR si el estado no existe
   */
  async list(query = {}) {
    const { status } = query;
    if (status === undefined) return this.#repository.getAll();
    if (!STATUSES.includes(status)) {
      throw new AppError(
        ERRORS.VALIDATION_ERROR,
        `El filtro status debe ser uno de: ${STATUSES.join(', ')}`,
      );
    }
    return this.#repository.getAll({ status });
  }

  /**
   * @param {string} id
   * @returns {Promise<object>}
   * @throws {AppError} INVALID_ID o ORDER_NOT_FOUND
   */
  async getById(id) {
    if (!this.#repository.isValidId(id)) throw new AppError(ERRORS.INVALID_ID);
    const pedido = await this.#repository.getById(id);
    if (!pedido) throw new AppError(ERRORS.ORDER_NOT_FOUND);
    return pedido;
  }
}

export const ordersService = new OrdersService(ordersRepository);
