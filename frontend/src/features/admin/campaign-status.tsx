import { Badge, Tone } from '@/components/ui/badge';
import { CampaignMessageStatus, CampaignStatus } from '@/lib/api/types';
import { CAMPAIGN_STATUS_LABEL, MESSAGE_STATUS_LABEL } from '@/lib/format';

const CAMPAIGN_TONE: Record<CampaignStatus, Tone> = { draft: 'neutral', generating: 'sea', ready: 'olive', sent: 'ok' };
const MESSAGE_TONE: Record<CampaignMessageStatus, Tone> = {
  pending: 'neutral', generated: 'olive', failed: 'danger', skipped: 'warn', sent: 'ok', simulated: 'sea',
};

export const CampaignStatusBadge = ({ status }: { status: CampaignStatus }) => <Badge tone={CAMPAIGN_TONE[status]}>{CAMPAIGN_STATUS_LABEL[status]}</Badge>;
export const MessageStatusBadge = ({ status }: { status: CampaignMessageStatus }) => <Badge tone={MESSAGE_TONE[status]}>{MESSAGE_STATUS_LABEL[status]}</Badge>;

export function CountsLine({ counts }: { counts: Partial<Record<CampaignMessageStatus, number>> }) {
  const entries = Object.entries(counts) as [CampaignMessageStatus, number][];
  if (!entries.length) return <span className="text-muted">—</span>;
  return <span className="flex flex-wrap gap-1">{entries.map(([s, n]) => <Badge key={s} tone={MESSAGE_TONE[s]}>{`${MESSAGE_STATUS_LABEL[s]} : ${n}`}</Badge>)}</span>;
}
