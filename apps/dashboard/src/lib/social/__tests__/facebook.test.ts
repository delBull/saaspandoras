import { describe, expect, it } from 'vitest';
import { parseFacebookWebhook } from '../facebook';

describe('webhook de Facebook Page — parser', () => {
  it('extrae comentarios con keyword e ignora los de la propia página', () => {
    const parsed = parseFacebookWebhook({
      object: 'page',
      entry: [
        {
          id: '1423913487481809',
          changes: [
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'c-1',
                post_id: 'p-1',
                from: { id: 'u-1', name: 'Interesado' },
                message: 'SISTEMA',
              },
            },
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'c-2',
                from: { id: '1423913487481809' },
                message: 'SISTEMA',
              },
            },
            {
              field: 'feed',
              value: { item: 'like', verb: 'add', comment_id: 'c-3' },
            },
          ],
        },
      ],
    });
    expect(parsed.pageId).toBe('1423913487481809');
    expect(parsed.events).toEqual([
      {
        kind: 'comment',
        externalId: 'c-1',
        senderId: 'u-1',
        text: 'SISTEMA',
        mediaId: 'p-1',
      },
    ]);
  });

  it('extrae mensajes directos sin ecos', () => {
    const parsed = parseFacebookWebhook({
      object: 'page',
      entry: [
        {
          id: '1423913487481809',
          messaging: [
            {
              sender: { id: 'u-1' },
              message: { mid: 'm-1', text: 'RWA' },
            },
            {
              sender: { id: '1423913487481809' },
              message: { mid: 'm-2', text: 'RWA', is_echo: true },
            },
          ],
        },
      ],
    });
    expect(parsed.events).toEqual([
      { kind: 'message', externalId: 'm-1', senderId: 'u-1', text: 'RWA', mediaId: null },
    ]);
  });
});
