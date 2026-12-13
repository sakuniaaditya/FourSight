import { describe, expect, it } from 'vitest';
import { allowedVisibilities, can, canViewDocument } from '../../src/security/permissions.js';

const m = (role, status = 'active', orgId = 'org_a') => ({ role, status, orgId });

describe('RBAC policy', () => {
  it('grants management permissions only to the right roles', () => {
    expect(can(m('president'), 'transitions:manage')).toBe(true);
    expect(can(m('vice_president'), 'transitions:manage')).toBe(false);
    expect(can(m('member'), 'documents:upload')).toBe(false);
    expect(can(m('event_lead'), 'documents:upload')).toBe(true);
    expect(can(m('treasurer'), 'vendors:delete')).toBe(true);
    expect(can(m('event_lead'), 'vendors:delete')).toBe(false);
  });

  it('denies unknown permissions and missing memberships', () => {
    expect(can(m('president'), 'root:everything')).toBe(false);
    expect(can(null, 'org:read')).toBe(false);
  });

  it('restricts alumni to read-only access', () => {
    expect(can(m('member', 'alumni'), 'documents:read')).toBe(true);
    expect(can(m('president', 'alumni'), 'documents:upload')).toBe(false);
    expect(allowedVisibilities(m('president', 'alumni'))).toEqual(['all']);
  });
});

describe('document visibility', () => {
  const doc = (visibility, orgId = 'org_a') => ({ visibility, orgId });

  it('maps roles to visibility levels', () => {
    expect(allowedVisibilities(m('member'))).toEqual(['all']);
    expect(allowedVisibilities(m('treasurer')).sort()).toEqual(['all', 'finance', 'leadership']);
    expect(allowedVisibilities(m('president')).sort()).toEqual(['all', 'executive', 'finance', 'leadership']);
  });

  it('never allows viewing another organization document', () => {
    expect(canViewDocument(m('president', 'active', 'org_a'), doc('all', 'org_b'))).toBe(false);
  });

  it('enforces visibility per role', () => {
    expect(canViewDocument(m('event_lead'), doc('finance'))).toBe(false);
    expect(canViewDocument(m('treasurer'), doc('finance'))).toBe(true);
    expect(canViewDocument(m('secretary'), doc('executive'))).toBe(false);
  });
});
