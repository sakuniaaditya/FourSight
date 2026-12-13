import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

let cognitoVerifier;

async function getCognitoVerifier() {
  if (!cognitoVerifier) {
    const { CognitoJwtVerifier } = await import('aws-jwt-verify');
    cognitoVerifier = CognitoJwtVerifier.create({
      userPoolId: config.COGNITO_USER_POOL_ID,
      clientId: config.COGNITO_CLIENT_ID,
      tokenUse: 'id',
    });
  }
  return cognitoVerifier;
}

const ISSUER = 'handover-vault-local';

export function signLocalToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, name: user.name }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
    issuer: ISSUER,
    algorithm: 'HS256',
  });
}

/**
 * Verify a bearer token and return { sub, email, name }.
 * AWS mode: Cognito ID token (signature, issuer, audience, expiry verified against JWKS).
 * Local mode: HS256 JWT signed by this server.
 */
export async function verifyToken(token) {
  if (config.isAws) {
    const verifier = await getCognitoVerifier();
    const payload = await verifier.verify(token);
    return { sub: payload.sub, email: payload.email, name: payload.name || payload.email };
  }
  const payload = jwt.verify(token, config.JWT_SECRET, { issuer: ISSUER, algorithms: ['HS256'] });
  return { sub: payload.sub, email: payload.email, name: payload.name };
}
