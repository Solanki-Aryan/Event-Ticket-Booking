/* OpenAPI 3.0 description of the REST API, served by Swagger UI at /api/docs. */
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const jsonBody = (schema: object, required = true) => ({
  required,
  content: { 'application/json': { schema } },
});
const ok = (description: string, schema: object, status = '200') => ({
  [status]: { description, content: { 'application/json': { schema } } },
});
const err = (...codes: string[]) =>
  Object.fromEntries(
    codes.map((code) => [
      code,
      {
        description: errorText[code] ?? 'Error',
        content: { 'application/json': { schema: ref('Error') } },
      },
    ]),
  );
const errorText: Record<string, string> = {
  '400': 'Validation error / business rule violated',
  '401': 'Missing, invalid or expired credentials',
  '403': 'Authenticated but not allowed',
  '404': 'Resource not found',
  '409': 'Conflict with current state',
  '429': 'Too many requests',
};
const secured = [{ bearerAuth: [] }];
const idParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};
const envelope = (data: object, withMeta = false) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    data,
    ...(withMeta ? { meta: ref('PageMeta') } : {}),
  },
});

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Event Ticket Booking API',
    version: '1.0.0',
    description:
      'REST API for browsing events and booking tickets. Authenticate with `POST /api/auth/login`, then send `Authorization: Bearer <accessToken>`. ' +
      'The refresh token travels in an HTTP-only cookie (`refreshToken`, path `/api/auth`).',
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Events' },
    { name: 'Bookings' },
    { name: 'System' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
              details: {},
            },
          },
        },
      },
      PageMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['USER', 'ADMIN'] },
          isActive: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['firstName', 'lastName', 'email', 'password'],
        properties: {
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          password: {
            type: 'string',
            minLength: 8,
            maxLength: 72,
            description: 'At least one letter and one digit',
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
      },
      Session: {
        type: 'object',
        properties: {
          accessToken: { type: 'string' },
          expiresIn: { type: 'integer', description: 'Seconds' },
          refreshToken: { type: 'string' },
          user: ref('User'),
        },
      },
      Event: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          eventCode: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          venue: { type: 'string' },
          category: { type: 'string' },
          eventDate: { type: 'string', format: 'date-time' },
          ticketPrice: { type: 'number', example: 49.99 },
          totalSeats: { type: 'integer' },
          availableSeats: { type: 'integer' },
          imageUrl: { type: 'string', nullable: true },
          isSoldOut: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CreateEventRequest: {
        type: 'object',
        required: [
          'eventCode',
          'name',
          'description',
          'venue',
          'category',
          'eventDate',
          'ticketPrice',
          'totalSeats',
        ],
        properties: {
          eventCode: { type: 'string', example: 'ROCK-2027' },
          name: { type: 'string' },
          description: { type: 'string' },
          venue: { type: 'string' },
          category: { type: 'string' },
          eventDate: { type: 'string', format: 'date-time', description: 'Must be in the future' },
          ticketPrice: { type: 'number', minimum: 0, description: 'Max 2 decimals' },
          totalSeats: { type: 'integer', minimum: 1 },
          imageUrl: { type: 'string', format: 'uri', nullable: true },
        },
      },
      UpdateEventRequest: {
        type: 'object',
        description: 'All fields optional; eventCode cannot be changed.',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          venue: { type: 'string' },
          category: { type: 'string' },
          eventDate: { type: 'string', format: 'date-time' },
          ticketPrice: { type: 'number' },
          totalSeats: { type: 'integer', description: 'Cannot be lower than seats already sold' },
          imageUrl: { type: 'string', nullable: true },
        },
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          eventId: { type: 'string', format: 'uuid' },
          tickets: { type: 'integer' },
          ticketPriceAtBooking: { type: 'number' },
          totalPrice: { type: 'number' },
          status: { type: 'string', enum: ['CONFIRMED', 'CANCELLED'] },
          bookedAt: { type: 'string', format: 'date-time' },
          cancelledAt: { type: 'string', format: 'date-time', nullable: true },
          canCancel: { type: 'boolean' },
          event: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              eventCode: { type: 'string' },
              name: { type: 'string' },
              venue: { type: 'string' },
              eventDate: { type: 'string', format: 'date-time' },
              imageUrl: { type: 'string', nullable: true },
            },
          },
        },
      },
    },
  },
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new USER account',
        requestBody: jsonBody(ref('RegisterRequest')),
        responses: { ...ok('Created', envelope(ref('User')), '201'), ...err('400', '409', '429') },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in; returns tokens and sets the HTTP-only refresh cookie',
        requestBody: jsonBody(ref('LoginRequest')),
        responses: {
          ...ok('Logged in', envelope(ref('Session'))),
          ...err('400', '401', '403', '429'),
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate the refresh token and get a new access token',
        description:
          'Uses `refreshToken` in the JSON body when provided, otherwise reads the HTTP-only cookie. Re-using an already-rotated token revokes the whole session.',
        responses: {
          ...ok('New tokens issued', envelope(ref('Session'))),
          ...err('401', '403', '429'),
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke the current session (idempotent)',
        responses: ok(
          'Logged out',
          envelope({ type: 'object', properties: { message: { type: 'string' } } }),
        ),
      },
    },
    '/api/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Current user profile',
        security: secured,
        responses: { ...ok('Profile', envelope(ref('User'))), ...err('401') },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update first/last name',
        security: secured,
        requestBody: jsonBody({
          type: 'object',
          properties: { firstName: { type: 'string' }, lastName: { type: 'string' } },
        }),
        responses: { ...ok('Updated', envelope(ref('User'))), ...err('400', '401') },
      },
    },
    '/api/events': {
      get: {
        tags: ['Events'],
        summary: 'List upcoming events (search, filter, sort, paginate)',
        security: secured,
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } },
          { name: 'name', in: 'query', schema: { type: 'string' } },
          { name: 'venue', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          {
            name: 'startDate',
            in: 'query',
            schema: { type: 'string' },
            description: 'ISO date-time or YYYY-MM-DD',
          },
          {
            name: 'endDate',
            in: 'query',
            schema: { type: 'string' },
            description: 'ISO date-time or YYYY-MM-DD (inclusive)',
          },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          {
            name: 'sortBy',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['eventDate', 'ticketPrice', 'name', 'createdAt'],
              default: 'eventDate',
            },
          },
          {
            name: 'order',
            in: 'query',
            schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' },
          },
          {
            name: 'includePast',
            in: 'query',
            schema: { type: 'boolean' },
            description: 'ADMIN only; ignored for regular users',
          },
        ],
        responses: {
          ...ok('Page of events', envelope({ type: 'array', items: ref('Event') }, true)),
          ...err('400', '401'),
        },
      },
      post: {
        tags: ['Events'],
        summary: 'Create an event (ADMIN)',
        security: secured,
        requestBody: jsonBody(ref('CreateEventRequest')),
        responses: {
          ...ok('Created', envelope(ref('Event')), '201'),
          ...err('400', '401', '403', '409'),
        },
      },
    },
    '/api/events/search': {
      get: {
        tags: ['Events'],
        summary: 'Alias of GET /api/events (same query parameters)',
        security: secured,
        responses: {
          ...ok('Page of events', envelope({ type: 'array', items: ref('Event') }, true)),
          ...err('400', '401'),
        },
      },
    },
    '/api/events/{id}': {
      parameters: [idParam],
      get: {
        tags: ['Events'],
        summary: 'Event details',
        security: secured,
        responses: { ...ok('Event', envelope(ref('Event'))), ...err('400', '401', '404') },
      },
      put: {
        tags: ['Events'],
        summary: 'Update an event (ADMIN)',
        security: secured,
        requestBody: jsonBody(ref('UpdateEventRequest')),
        responses: {
          ...ok('Updated', envelope(ref('Event'))),
          ...err('400', '401', '403', '404', '409'),
        },
      },
      delete: {
        tags: ['Events'],
        summary: 'Delete an event without bookings (ADMIN)',
        security: secured,
        responses: {
          ...ok(
            'Deleted',
            envelope({ type: 'object', properties: { message: { type: 'string' } } }),
          ),
          ...err('401', '403', '404', '409'),
        },
      },
    },
    '/api/events/{id}/add-seats': {
      parameters: [idParam],
      post: {
        tags: ['Events'],
        summary: 'Add seats to an upcoming event (ADMIN)',
        security: secured,
        requestBody: jsonBody({
          type: 'object',
          required: ['seats'],
          properties: { seats: { type: 'integer', minimum: 1 } },
        }),
        responses: { ...ok('Updated', envelope(ref('Event'))), ...err('400', '401', '403', '404') },
      },
    },
    '/api/events/{id}/book': {
      parameters: [idParam],
      post: {
        tags: ['Bookings'],
        summary: 'Book tickets',
        security: secured,
        requestBody: jsonBody({
          type: 'object',
          required: ['tickets'],
          properties: { tickets: { type: 'integer', minimum: 1, maximum: 20 } },
        }),
        responses: {
          ...ok('Booked', envelope(ref('Booking')), '201'),
          ...err('400', '401', '404', '409'),
        },
      },
    },
    '/api/bookings/me': {
      get: {
        tags: ['Bookings'],
        summary: 'My bookings (newest first)',
        security: secured,
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['CONFIRMED', 'CANCELLED'] },
          },
        ],
        responses: {
          ...ok('Page of bookings', envelope({ type: 'array', items: ref('Booking') }, true)),
          ...err('400', '401'),
        },
      },
    },
    '/api/bookings/{id}/cancel': {
      parameters: [idParam],
      post: {
        tags: ['Bookings'],
        summary: 'Cancel my booking (before the event starts)',
        security: secured,
        responses: {
          ...ok('Cancelled', envelope(ref('Booking'))),
          ...err('400', '401', '403', '404', '409'),
        },
      },
    },
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Liveness/readiness (database + Redis)',
        responses: {
          '200': { description: 'ok or degraded (Redis down)' },
          '503': { description: 'database unavailable' },
        },
      },
    },
  },
};
