import { Request, Response } from 'express';
import { getAuth } from '../../../common/interfaces/auth-context';
import { idParamSchema } from '../../events/dto/event.dto';
import { getValidated } from '../../../middleware/validation.middleware';
import {
  BookTicketsDto,
  ListBookingsDto,
  bookTicketsSchema,
  listBookingsSchema,
} from '../dto/booking.dto';
import { BookingService } from '../services/booking.service';

export class BookingController {
  constructor(private readonly bookings: BookingService) {}

  book = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated(res, 'params', idParamSchema);
    const dto: BookTicketsDto = getValidated(res, 'body', bookTicketsSchema);
    const booking = await this.bookings.book(getAuth(res).userId, id, dto);
    res.status(201).json({ success: true, data: booking });
  };

  listMine = async (_req: Request, res: Response): Promise<void> => {
    const query: ListBookingsDto = getValidated(res, 'query', listBookingsSchema);
    const { items, meta } = await this.bookings.listMine(getAuth(res).userId, query);
    res.json({ success: true, data: items, meta });
  };

  cancel = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated(res, 'params', idParamSchema);
    res.json({ success: true, data: await this.bookings.cancel(getAuth(res).userId, id) });
  };
}
