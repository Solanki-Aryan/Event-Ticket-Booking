import { BcryptPasswordHasher } from '../../src/infrastructure/security/password-hasher';

describe('BcryptPasswordHasher', () => {
  it('hashes with salt and verifies passwords', async () => {
    const hasher = new BcryptPasswordHasher(4);
    const [firstHash, secondHash] = await Promise.all([
      hasher.hash('Secret123'),
      hasher.hash('Secret123'),
    ]);

    expect(firstHash).not.toBe(secondHash);
    expect(await hasher.compare('Secret123', firstHash)).toBe(true);
    expect(await hasher.compare('wrong', firstHash)).toBe(false);
  });
});
