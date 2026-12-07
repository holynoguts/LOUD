import { eventService } from '../services/event.service.js';
import { parseId, validateEvent, validateEventFilters } from '../utils/validation.js';

export const eventController = {
  async list(req, res) {
    const filters = validateEventFilters(req.query);
    const events = await eventService.list(filters);
    res.json(events);
  },

  async occupiedSeats(req, res) {
    const eventId = parseId(req.params.id);
    const dayIndex = req.query.dayIndex === undefined ? 0 : Number(req.query.dayIndex);
    const seats = await eventService.occupiedSeats(eventId, dayIndex);
    res.json(seats);
  },

  async dayAvailability(req, res) {
    const eventId = parseId(req.params.id);
    const days = await eventService.dayAvailability(eventId);
    res.json(days);
  },

  async get(req, res) {
    const eventId = parseId(req.params.id);
    const event = await eventService.get(eventId);
    res.json(event);
  },

  async create(req, res) {
    const data = validateEvent(req.body);
    const event = await eventService.create(data);
    res.status(201).json(event);
  },

  async update(req, res) {
    const eventId = parseId(req.params.id);
    const data = validateEvent(req.body, true);
    const event = await eventService.update(eventId, data);
    res.json(event);
  },

  async remove(req, res) {
    const eventId = parseId(req.params.id);
    const result = await eventService.remove(eventId);
    res.json(result);
  }
};
