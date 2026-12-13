import { unauthorized, forbidden, notFound } from '../lib/errors.js';
import { verifyToken } from '../security/tokens.js';
import { can, effectivePermissions } from '../security/permissions.js';
import { memberships, orgs, users } from '../db/identityRepository.js';

/** Verifies the bearer token and loads req.user. */
export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();
    let claims;
    try {
      claims = await verifyToken(token);
    } catch {
      throw unauthorized('Invalid or expired token');
    }
    const user = await users.getById(claims.sub);
    if (!user) throw unauthorized('Account not found');
    // eslint-disable-next-line no-unused-vars
    const { passwordHash, ...safe } = user;
    req.user = safe;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Tenant guard: resolves :orgId, verifies the caller is a member and attaches
 * req.org / req.membership. Non-members get 404 so org existence is not leaked.
 */
export async function requireOrgMember(req, _res, next) {
  try {
    const { orgId } = req.params;
    const membership = orgId ? await memberships.get(orgId, req.user.id) : null;
    if (!membership) throw notFound('Organization');
    const org = await orgs.get(orgId);
    if (!org) throw notFound('Organization');
    req.org = org;
    req.membership = { ...membership, orgId };
    req.permissions = effectivePermissions(req.membership);
    next();
  } catch (err) {
    next(err);
  }
}

/** Permission guard; must run after requireOrgMember. */
export const requirePermission = (permission) => (req, _res, next) => {
  if (!can(req.membership, permission)) return next(forbidden());
  next();
};
