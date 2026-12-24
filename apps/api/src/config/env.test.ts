import { validateEnv } from './env';

const DATABASE_URL = 'postgresql://user:secret@localhost:5433/marketlens';

describe('validateEnv', () => {
  it('uses port 3001 when PORT is not set', () => {
    expect(validateEnv({ DATABASE_URL })).toEqual({ DATABASE_URL, PORT: 3001 });
  });

  it('converts PORT to a number', () => {
    expect(validateEnv({ DATABASE_URL, PORT: '4000' }).PORT).toBe(4000);
  });

  it.each([undefined, '', 'mysql://localhost/db', 'postgresql://'])(
    'rejects DATABASE_URL %p',
    (value) => {
      expect(() => validateEnv({ DATABASE_URL: value })).toThrow('DATABASE_URL');
    },
  );

  it.each(['abc', '0', '70000', '30.5'])('rejects PORT %p', (PORT) => {
    expect(() => validateEnv({ DATABASE_URL, PORT })).toThrow('PORT');
  });

  it('does not reveal the connection string in errors', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://user:secret@host/db' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret') }),
    );
  });
});
