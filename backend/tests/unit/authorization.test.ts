import { authorize } from '../../src/middleware/authorization.middleware';

describe('authorize', () => {
  it('allows permitted roles and rejects unauthenticated or forbidden requests', () => {
    const next = jest.fn();
    authorize('ADMIN')({} as never, { locals: { auth: { role: 'USER' } } } as never, next);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 403 });

    authorize('ADMIN')({} as never, { locals: {} } as never, next);
    expect(next.mock.calls[1][0]).toMatchObject({ statusCode: 401 });

    authorize('ADMIN')({} as never, { locals: { auth: { role: 'ADMIN' } } } as never, next);
    expect(next.mock.calls[2][0]).toBeUndefined();
  });
});
