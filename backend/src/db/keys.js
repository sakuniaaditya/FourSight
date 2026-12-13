/**
 * Single-table key design. Every organization-owned record lives in the partition
 * `ORG#<orgId>`, so any query is physically scoped to one tenant.
 *
 * | Entity       | PK              | SK                              | GSI1PK            | GSI1SK        |
 * |--------------|-----------------|---------------------------------|-------------------|---------------|
 * | User         | USER#<id>       | PROFILE                         | EMAIL#<email>     | USER          |
 * | Organization | ORG#<id>        | META                            | ORGSLUG#<slug>    | ORG           |
 * | Membership   | ORG#<orgId>     | MEMBER#<userId>                 | USER#<userId>     | ORG#<orgId>   |
 * | Invite       | ORG#<orgId>     | INVITE#<email>                  | INVITE#<email>    | ORG#<orgId>   |
 * | Document     | ORG#<orgId>     | DOC#<id>                        |                   |               |
 * | Chunk        | ORG#<orgId>     | CHUNK#<docId>#<n>               |                   |               |
 * | Conversation | ORG#<orgId>     | CONV#<userId>#<convId>          |                   |               |
 * | Checklist    | ORG#<orgId>     | CHECKLIST#<id>                  |                   |               |
 * | Task         | ORG#<orgId>     | TASK#<checklistId>#<taskId>     |                   |               |
 * | Vendor       | ORG#<orgId>     | VENDOR#<id>                     |                   |               |
 * | Engagement   | ORG#<orgId>     | ENGAGEMENT#<vendorId>#<id>      |                   |               |
 * | Event        | ORG#<orgId>     | EVENT#<id>                      |                   |               |
 * | Template     | ORG#<orgId>     | TEMPLATE#<id>                   |                   |               |
 * | Transition   | ORG#<orgId>     | TRANSITION#<id>                 |                   |               |
 * | Audit log    | ORG#<orgId>     | AUDIT#<isoTimestamp>#<id>       |                   |               |
 */
export const keys = {
  orgPk: (orgId) => `ORG#${orgId}`,
  userPk: (userId) => `USER#${userId}`,
  email: (email) => `EMAIL#${email.toLowerCase()}`,
};

/** Remove storage keys before returning entities to callers. */
export function strip(item) {
  if (!item) return item;
  // eslint-disable-next-line no-unused-vars
  const { PK, SK, GSI1PK, GSI1SK, ...rest } = item;
  return rest;
}
