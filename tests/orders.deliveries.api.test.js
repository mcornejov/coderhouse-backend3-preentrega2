import { expect } from 'chai';
import request from 'supertest';
import app from '../src/app.js';
import OrderModel from '../src/models/order.model.js';
import DeliveryModel from '../src/models/delivery.model.js';
import { DELIVERY_STATUS, ORDER_STATUS } from '../src/constants/index.js';
import { clearDatabase, UNKNOWN_ID } from './helpers.js';

function esperarError(response, statusCode, code) {
  expect(response.status).to.equal(statusCode);
  expect(response.body).to.have.all.keys('status', 'error', 'message');
  expect(response.body.error).to.equal(code);
}

describe('API de pedidos y entregas (consulta)', () => {
  beforeEach(async () => {
    await clearDatabase();
    await request(app).post('/api/mocks/generateData').send({ users: 10, orders: 5, deliveries: 3 });
  });

  describe('GET /api/orders', () => {
    it('lista los pedidos con el resumen de su cliente', async () => {
      const response = await request(app).get('/api/orders');

      expect(response.status).to.equal(200);
      expect(response.body.status).to.equal('success');
      expect(response.body.payload).to.have.length(5);
      for (const pedido of response.body.payload) {
        expect(pedido).to.include.keys('_id', 'customer', 'items', 'deliveryAddress', 'total', 'status', 'priority');
        expect(pedido).to.not.have.property('__v');
        expect(pedido.customer).to.not.have.property('password');
      }
    });

    it('filtra por estado y rechaza un estado desconocido', async () => {
      const asignados = await request(app).get(`/api/orders?status=${ORDER_STATUS.ASSIGNED}`);
      const creados = await request(app).get(`/api/orders?status=${ORDER_STATUS.CREATED}`);

      expect(asignados.body.payload).to.have.length(3);
      expect(creados.body.payload).to.have.length(2);
      esperarError(await request(app).get('/api/orders?status=en-camino'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('GET /api/orders/:oid', () => {
    it('devuelve el pedido solicitado', async () => {
      const pedido = await OrderModel.findOne();
      const response = await request(app).get(`/api/orders/${pedido._id}`);

      expect(response.status).to.equal(200);
      expect(response.body.payload._id).to.equal(String(pedido._id));
      expect(response.body.payload.total).to.equal(pedido.total);
    });

    it('responde 404 ORDER_NOT_FOUND o 400 INVALID_ID según el caso', async () => {
      esperarError(await request(app).get(`/api/orders/${UNKNOWN_ID}`), 404, 'ORDER_NOT_FOUND');
      esperarError(await request(app).get('/api/orders/abc'), 400, 'INVALID_ID');
    });
  });

  describe('GET /api/deliveries', () => {
    it('lista las entregas con el resumen de su pedido y de su repartidor', async () => {
      const response = await request(app).get('/api/deliveries');

      expect(response.status).to.equal(200);
      expect(response.body.payload).to.have.length(3);
      for (const entrega of response.body.payload) {
        expect(entrega).to.include.keys('_id', 'order', 'driver', 'status', 'priority');
        expect(entrega.order).to.include.keys('_id', 'deliveryAddress', 'total', 'status');
        expect(entrega.driver).to.not.have.property('password');
      }
    });

    it('filtra por estado y rechaza un estado desconocido', async () => {
      const pendientes = await request(app).get(`/api/deliveries?status=${DELIVERY_STATUS.PENDING}`);

      expect(pendientes.body.payload).to.have.length(0);
      esperarError(await request(app).get('/api/deliveries?status=perdida'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('GET /api/deliveries/:did', () => {
    it('devuelve la entrega solicitada', async () => {
      const entrega = await DeliveryModel.findOne();
      const response = await request(app).get(`/api/deliveries/${entrega._id}`);

      expect(response.status).to.equal(200);
      expect(response.body.payload._id).to.equal(String(entrega._id));
      expect(response.body.payload.order._id).to.equal(String(entrega.order));
    });

    it('responde 404 DELIVERY_NOT_FOUND o 400 INVALID_ID según el caso', async () => {
      esperarError(await request(app).get(`/api/deliveries/${UNKNOWN_ID}`), 404, 'DELIVERY_NOT_FOUND');
      esperarError(await request(app).get('/api/deliveries/abc'), 400, 'INVALID_ID');
    });
  });
});
