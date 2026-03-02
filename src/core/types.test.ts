import { describe, it, expect } from 'vitest';
import { BookingError } from './types.js';

describe('BookingError', () => {
  it('includes status and body', () => {
    const body = { Status: 'Error', Message: 'Class full', Errors: [{ Message: 'No spots', Property: null, Code: 'NoSpots', NestedBusinessErrors: [], Data: null }] };
    const err = new BookingError('Class full', 400, body);

    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('BookingError');
    expect(err.message).toBe('Class full');
    expect(err.status).toBe(400);
    expect(err.body).toBe(body);
  });
});
