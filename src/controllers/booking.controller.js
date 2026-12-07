import { bookingService } from '../services/booking.service.js';
import { parseId, validateBooking, validateBookingPatch } from '../utils/validation.js';
export const bookingController = {
  async list(req, res) {
    res.json(await bookingService.list());
  },
  async get(req, res) {
    res.json(await bookingService.get(parseId(req.params.id), req.user));
  },
  async create(req, res) {
    res.status(201).json(await bookingService.create(validateBooking(req.body), req.user));
  },
  async update(req, res) {
    validateBookingPatch(req.body);
    res.json(await bookingService.cancel(parseId(req.params.id), req.user));
  },
  async remove(req, res) {
    res.json(await bookingService.remove(parseId(req.params.id)));
  },
};
