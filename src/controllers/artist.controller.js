import { artistService } from '../services/artist.service.js';
import { parseId, validateArtist } from '../utils/validation.js';
export const artistController = {
  async list(req, res) {
    res.json(await artistService.list());
  },
  async get(req, res) {
    res.json(await artistService.get(parseId(req.params.id)));
  },
  async create(req, res) {
    res.status(201).json(await artistService.create(validateArtist(req.body)));
  },
};
