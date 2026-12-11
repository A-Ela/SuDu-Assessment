import { Router } from 'express';
import { ROLE } from '../domain/roles.js';
import {
  parseCreateOrder,
  parseListQuery,
  parseOrderId,
  parseStatusUpdate,
} from '../validation/orderSchemas.js';
import { requireRole } from './auth.js';

export function createOrderRoutes(service) {
  const router = Router();
  const managersOnly = requireRole(ROLE.MANAGER);

  router.get('/', (req, res) => {
    res.json(service.list(parseListQuery(req.query)));
  });

  router.post('/', managersOnly, (req, res) => {
    const order = service.create(parseCreateOrder(req.body, service.today()), req.user.id);
    res.status(201).location(`/api/orders/${order.id}`).json({ data: order });
  });

  router.patch('/:id', managersOnly, (req, res) => {
    const id = parseOrderId(req.params.id);
    const order = service.updateStatus(id, parseStatusUpdate(req.body), req.user.id);
    res.json({ data: order });
  });

  return router;
}
