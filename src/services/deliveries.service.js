import { deliveriesRepository } from '../repositories/deliveries.repository.js';
import { DELIVERY_STATUS } from '../constants/index.js';
import { AppError, ERRORS } from '../utils/errors.js';

const STATUSES = Object.values(DELIVERY_STATUS);

/**
 * Consulta de entregas. No conoce Express ni Mongoose.
 */
export class DeliveriesService {
  #repository;

  /** @param {object} repository objeto con la interfaz de DeliveriesRepository */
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
   * @throws {AppError} INVALID_ID o DELIVERY_NOT_FOUND
   */
  async getById(id) {
    if (!this.#repository.isValidId(id)) throw new AppError(ERRORS.INVALID_ID);
    const entrega = await this.#repository.getById(id);
    if (!entrega) throw new AppError(ERRORS.DELIVERY_NOT_FOUND);
    return entrega;
  }
}

export const deliveriesService = new DeliveriesService(deliveriesRepository);
