import { purchaseService } from '../services/purchase.service.js';
import { validatePurchase } from '../utils/validation.js';
export const purchaseController = {
  async checkout(req, res) {
    res.status(201).json(await purchaseService.checkout(validatePurchase(req.body), req.user));
  },
};
