import { productService } from '../services/product.service.js';
import { productFilters, productInput } from '../utils/product-catalog.js';
import { parseId, validateEvent } from '../utils/validation.js';

export const productController = {
  async list(req, res) {
    res.json(await productService.list(productFilters(req.query)));
  },
  async get(req, res) {
    res.json(await productService.get(parseId(req.params.id)));
  },
  async create(req, res) {
    const data = validateEvent(productInput(req.body));
    res.status(201).json(await productService.create(data));
  },
  async update(req, res) {
    const data = validateEvent(productInput(req.body, true), true);
    res.json(await productService.update(parseId(req.params.id), data));
  },
  async remove(req, res) {
    res.json(await productService.remove(parseId(req.params.id)));
  }
};
