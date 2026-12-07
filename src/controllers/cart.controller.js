import { checkoutCart } from '../services/cart.service.js';

export const cartController = {
  async checkout(req, res) {
    const result = await checkoutCart(req.body, req.user);
    res.status(201).json(result);
  }
};
