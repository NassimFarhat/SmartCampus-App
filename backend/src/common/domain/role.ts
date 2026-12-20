export enum Role {
  Admin = 'admin',
  Candidate = 'candidate',
}

/** Utilisateur connecté, tel que le jeton le décrit (rien d'autre ne circule entre les couches). */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName: string;
}
