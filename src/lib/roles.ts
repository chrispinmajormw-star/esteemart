// =====================================================================
// One estemsol account, a role in each area (public.memberships).
//   estemsol edu (edu): student, instructor
//   estemart (market):  client, freelancer
//   EstemGIS (gis):     member
// =====================================================================

export type RoleArea = 'edu' | 'market' | 'gis';
export type RoleStatus = 'active' | 'pending' | 'rejected';
export interface Membership {
  area: RoleArea;
  role: string;
  status: RoleStatus;
}

/** does this list hold the role (active unless another status is asked for)? */
export const hasRole = (ms: Membership[] | undefined, area: RoleArea, role: string, ...status: RoleStatus[]) =>
  (ms || []).some((m) => m.area === area && m.role === role && (status.length ? status.includes(m.status) : m.status === 'active'));

/** is this person an instructor, or waiting to become one? */
export const teaches = (ms: Membership[] | undefined) => hasRole(ms, 'edu', 'instructor', 'active', 'pending');

export const ROLE_LABEL: Record<string, string> = {
  'edu:student': 'Student',
  'edu:instructor': 'Instructor',
  'market:client': 'Client',
  'market:freelancer': 'Freelancer',
  'gis:member': 'EstemGIS member',
};
export const AREA_LABEL: Record<RoleArea, string> = { edu: 'estemsol edu', market: 'estemart', gis: 'EstemGIS' };
