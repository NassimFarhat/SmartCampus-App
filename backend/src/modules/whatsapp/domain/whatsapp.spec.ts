import { whatsAppPayload } from '../../../testing/fakes';
import { parseWebhook, splitForWhatsApp } from './whatsapp';

describe('parseWebhook', () => {
  it('lit le message, l’expéditeur et le nom du profil', () => {
    const { messages } = parseWebhook(whatsAppPayload('21623599244', 'wamid.A', 'Chhal el frais ?'));
    expect(messages).toEqual([expect.objectContaining({ id: 'wamid.A', from: '21623599244', name: 'Amine Ben Ali', type: 'text', text: 'Chhal el frais ?' })]);
  });

  it('message vocal : identifiant du fichier, pas de texte', () => {
    const [m] = parseWebhook(whatsAppPayload('21623599244', 'wamid.B', null)).messages;
    expect(m).toMatchObject({ type: 'audio', text: null, mediaId: 'media-1' });
  });

  it('états d’envoi : un échec est expliqué', () => {
    const { statuses } = parseWebhook({ entry: [{ changes: [{ field: 'messages', value: {
      statuses: [{ id: 'wamid.C', recipient_id: '21623599244', status: 'failed', errors: [{ code: 131030, title: 'x' }] }],
    } }] }] });
    expect(statuses[0]).toMatchObject({ status: 'failed', error: expect.stringContaining('liste des destinataires') });
  });

  it('ignore ce qui n’est pas un message', () => {
    expect(parseWebhook({ entry: [{ changes: [{ field: 'account_update', value: {} }] }] })).toEqual({ messages: [], statuses: [] });
    expect(parseWebhook(null)).toEqual({ messages: [], statuses: [] });
  });
});

describe('splitForWhatsApp', () => {
  it('garde un texte court entier et coupe un long texte entre deux paragraphes', () => {
    expect(splitForWhatsApp('Bonjour')).toEqual(['Bonjour']);
    const long = `${'a'.repeat(3000)}\n\n${'b'.repeat(3000)}`;
    expect(splitForWhatsApp(long)).toEqual(['a'.repeat(3000), 'b'.repeat(3000)]);
  });
});
