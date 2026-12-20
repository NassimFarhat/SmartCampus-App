/** Port : hacher et vérifier un mot de passe (l'algorithme est un détail d'infrastructure). */
export abstract class PasswordHasher {
  abstract hash(plain: string): Promise<string>;
  abstract verify(plain: string, hash: string): Promise<boolean>;
}
