'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Pager } from '@/components/ui/pager';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { usersApi } from '@/lib/api/services';
import { Role } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

/** Comptes de la plateforme : un candidat peut être promu dans l'équipe d'administration. */
export default function UsersPage() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [page, setPage] = useState(1);
  const list = useResource(() => usersApi.list(page), [page]);

  async function setRole(id: string, role: Role) {
    try {
      await usersApi.setRole(id, role);
      toast(role === 'admin' ? 'Compte ajouté à l’équipe (effet à sa prochaine connexion).' : 'Compte repassé candidat.');
      await list.reload();
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  return (
    <>
      <PageHeader title="Comptes" description="Les candidats s’inscrivent eux-mêmes ; un administrateur ne peut pas retirer ses propres droits." />
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {!!list.data?.items.length && (
        <>
          <Table caption="Comptes">
            <thead><tr><Th>Nom</Th><Th>E-mail</Th><Th>Créé le</Th><Th>Rôle</Th></tr></thead>
            <tbody>
              {list.data.items.map((u) => (
                <tr key={u.id}>
                  <Td className="font-medium">{u.fullName}{u.id === me?.id && <span className="ml-2"><Badge tone="sea">vous</Badge></span>}</Td>
                  <Td>{u.email}</Td>
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(u.createdAt)}</Td>
                  <Td>
                    <Select aria-label={`Rôle de ${u.fullName}`} className="h-8 w-40 text-sm" value={u.role} disabled={u.id === me?.id}
                      onChange={(e) => setRole(u.id, e.target.value as Role)}>
                      <option value="candidate">Candidat</option><option value="admin">Administration</option>
                    </Select>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} size={20} total={list.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
