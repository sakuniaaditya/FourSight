import bcrypt from 'bcryptjs';
import { config } from '../../config/env.js';
import { invites, memberships, orgs, users } from '../../db/identityRepository.js';
import { badRequest, conflict, unauthorized } from '../../lib/errors.js';
import { newId, nowIso } from '../../lib/ids.js';
import { signLocalToken } from '../../security/tokens.js';
import { effectivePermissions, ROLE_LABELS } from '../../security/permissions.js';
import { DEMO_PERSONAS } from '../../seed/demoData.js';

const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-not-a-password', 10);

let cognito;
async function cognitoClient() {
  if (!cognito) {
    const mod = await import('@aws-sdk/client-cognito-identity-provider');
    cognito = { mod, client: new mod.CognitoIdentityProviderClient({ region: config.AWS_REGION }) };
  }
  return cognito;
}

/** Convert pending invites for this email into memberships. */
async function acceptInvites(user) {
  const pending = await invites.listForEmail(user.email);
  for (const inv of pending) {
    await memberships.put({
      orgId: inv.orgId,
      userId: user.id,
      role: inv.role,
      status: 'active',
      leadershipStatus: inv.leadershipStatus || 'current',
      title: ROLE_LABELS[inv.role],
      joinedAt: nowIso(),
    });
    await invites.remove(inv.orgId, inv.email);
  }
}

export async function register({ name, email, password }) {
  if (config.isAws) {
    const { mod, client } = await cognitoClient();
    try {
      await client.send(
        new mod.SignUpCommand({
          ClientId: config.COGNITO_CLIENT_ID,
          Username: email,
          Password: password,
          UserAttributes: [
            { Name: 'email', Value: email },
            { Name: 'name', Value: name },
          ],
        }),
      );
    } catch (err) {
      if (err.name === 'UsernameExistsException') throw conflict('An account with this email already exists');
      if (err.name === 'InvalidPasswordException') throw badRequest(err.message);
      throw err;
    }
    return { confirmationRequired: true };
  }

  if (await users.getByEmail(email)) throw conflict('An account with this email already exists');
  const user = {
    id: newId('usr'),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: nowIso(),
  };
  if (!(await users.create(user))) throw conflict('An account with this email already exists');
  await acceptInvites(user);
  return { token: signLocalToken(user), user: publicUser(user) };
}

export async function confirmRegistration({ email, code }) {
  if (!config.isAws) throw badRequest('Confirmation is only required in Cognito mode');
  const { mod, client } = await cognitoClient();
  await client.send(new mod.ConfirmSignUpCommand({ ClientId: config.COGNITO_CLIENT_ID, Username: email, ConfirmationCode: code }));
  return { confirmed: true };
}

export async function login({ email, password }) {
  if (config.isAws) {
    const { mod, client } = await cognitoClient();
    let res;
    try {
      res = await client.send(
        new mod.InitiateAuthCommand({
          AuthFlow: 'USER_PASSWORD_AUTH',
          ClientId: config.COGNITO_CLIENT_ID,
          AuthParameters: { USERNAME: email, PASSWORD: password },
        }),
      );
    } catch (err) {
      if (['NotAuthorizedException', 'UserNotFoundException'].includes(err.name)) throw unauthorized('Invalid email or password');
      if (err.name === 'UserNotConfirmedException') throw unauthorized('Please confirm your email first');
      throw err;
    }
    const idToken = res.AuthenticationResult?.IdToken;
    if (!idToken) throw unauthorized('Additional authentication challenge required');
    const { verifyToken } = await import('../../security/tokens.js');
    const claims = await verifyToken(idToken);
    let user = await users.getById(claims.sub);
    if (!user) {
      user = { id: claims.sub, name: claims.name, email: claims.email, createdAt: nowIso() };
      await users.create(user);
      await acceptInvites(user);
    }
    return { token: idToken, user: publicUser(user) };
  }

  const user = await users.getByEmailWithSecret(email);
  // Always run bcrypt to keep response timing uniform (prevents account enumeration).
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Invalid email or password');
  return { token: signLocalToken(user), user: publicUser(user) };
}

/** One-click demo login (local mode only). */
export async function demoLogin({ persona }) {
  if (config.isAws) throw badRequest('Demo login is disabled in AWS mode');
  const email = DEMO_PERSONAS[persona]?.email;
  const user = email && (await users.getByEmailWithSecret(email));
  if (!user) throw badRequest('Demo data has not been seeded. Run `npm run seed`.');
  return { token: signLocalToken(user), user: publicUser(user) };
}

export async function me(user) {
  const ms = await memberships.listForUser(user.id);
  const organizations = [];
  for (const m of ms) {
    const org = await orgs.get(m.orgId);
    if (!org) continue;
    organizations.push({
      id: org.id,
      name: org.name,
      slug: org.slug,
      role: m.role,
      roleLabel: ROLE_LABELS[m.role],
      status: m.status,
      leadershipStatus: m.leadershipStatus,
      permissions: effectivePermissions({ ...m, orgId: org.id }),
    });
  }
  return { user: publicUser(user), organizations, mode: config.APP_MODE, aiProvider: config.aiProvider };
}

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt };
}
