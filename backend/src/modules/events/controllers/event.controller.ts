import { Request, Response } from 'express';
import { getAuth } from '../../../common/interfaces/auth-context';
import { getValidated } from '../../../middleware/validation.middleware';
import {
  AddSeatsDto,
  CreateEventDto,
  EventSearchDto,
  UpdateEventDto,
  addSeatsSchema,
  createEventSchema,
  eventSearchSchema,
  idParamSchema,
  updateEventSchema,
} from '../dto/event.dto';
import { EventService } from '../services/event.service';

export class EventController {
  constructor(private readonly events: EventService) {}

  create = async (_req: Request, res: Response): Promise<void> => {
    const dto: CreateEventDto = getValidated(res, 'body', createEventSchema);
    res.status(201).json({ success: true, data: await this.events.create(dto) });
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    const query: EventSearchDto = getValidated(res, 'query', eventSearchSchema);
    const { items, meta } = await this.events.search(query, getAuth(res).role);
    res.json({ success: true, data: items, meta });
  };

  getById = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated(res, 'params', idParamSchema);
    res.json({ success: true, data: await this.events.getById(id) });
  };

  update = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated(res, 'params', idParamSchema);
    const dto: UpdateEventDto = getValidated(res, 'body', updateEventSchema);
    res.json({ success: true, data: await this.events.update(id, dto) });
  };

  remove = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated(res, 'params', idParamSchema);
    await this.events.delete(id);
    res.json({ success: true, data: { message: 'Event deleted' } });
  };

  addSeats = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated(res, 'params', idParamSchema);
    const dto: AddSeatsDto = getValidated(res, 'body', addSeatsSchema);
    res.json({ success: true, data: await this.events.addSeats(id, dto) });
  };
}
