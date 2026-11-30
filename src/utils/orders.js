/**
 * Total de un pedido: suma de cantidad por precio de cada item.
 * Función pura, sin dependencias: la usan el service de mocks y las reglas de pedidos.
 * @param {Array<{ quantity: number, price: number }>} items
 * @returns {number}
 */
export const calculateOrderTotal = (items) =>
  items.reduce((total, item) => total + item.quantity * item.price, 0);
