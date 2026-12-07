import { venueService } from '../services/venue.service.js';
import { parseId, validateVenue } from '../utils/validation.js';
export const venueController = {
  async list(req, res) {
    res.json(await venueService.list());
  },
  async get(req, res) {
    res.json(await venueService.get(parseId(req.params.id)));
  },
  async create(req, res) {
    res.status(201).json(await venueService.create(validateVenue(req.body)));
  },
};
