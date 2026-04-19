// Mock jwks-rsa for tests — BYPASS_AUTH=true skips JWT verification
module.exports = function jwksClient() {
  return {
    getSigningKey: jest.fn((kid, callback) => {
      callback(null, { getPublicKey: () => "mock-public-key" });
    }),
  };
};
