export enum School { IIT = 'IIT', ISB = 'ISB' }

export const LEVELS = ['prepa', 'licence', 'ingenieur', 'mastere', 'architecture', 'autre'] as const;
export type Level = (typeof LEVELS)[number];

export const CURRENCIES = ['DT', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface Fee {
  id: string;
  label: string;            // « Frais national », « Frais international »
  amount: number;
  currency: Currency;
  period: string | null;    // « 9 mois »
  academicYear: string | null;
  sourceUrl: string | null;
  updatedAt: Date;
}

/**
 * Une formation et ses frais. Tables partagées avec le service IA : quand l'admin change un montant ici, le service
 * IA le lit (GET /api/formations, toutes les 60 s) et le donne aux candidats à la place de celui du site.
 */
export interface Formation {
  id: string;
  school: School;
  name: string;
  level: Level;
  description: string | null;
  admission: string | null;
  url: string | null;
  active: boolean;
  fees: Fee[];
  createdAt: Date;
  updatedAt: Date;
}

export type FormationData = Pick<Formation, 'school' | 'name' | 'level' | 'description' | 'admission' | 'url' | 'active'>;
export type FeeData = Pick<Fee, 'label' | 'amount' | 'currency' | 'period' | 'academicYear' | 'sourceUrl'>;

export interface FormationFilter {
  school?: School;
  level?: Level;
  active?: boolean;
  search?: string;
}

export abstract class FormationRepository {
  abstract list(filter: FormationFilter): Promise<Formation[]>;
  abstract findById(id: string): Promise<Formation | null>;
  abstract findByName(school: School, name: string): Promise<Formation | null>;
  abstract create(data: FormationData): Promise<Formation>;
  abstract update(id: string, data: Partial<FormationData>): Promise<Formation | null>;
  abstract delete(id: string): Promise<boolean>;
  abstract addFee(formationId: string, fee: FeeData): Promise<Fee>;
  abstract updateFee(formationId: string, feeId: string, fee: Partial<FeeData>): Promise<Fee | null>;
  abstract deleteFee(formationId: string, feeId: string): Promise<boolean>;
  abstract count(): Promise<{ total: number; active: number }>;
}
