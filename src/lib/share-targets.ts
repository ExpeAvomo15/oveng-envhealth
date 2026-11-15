import type { FeedPost } from './feed';
import type { EntityResult } from './entities';
import { getProfileById } from './profiles';
import { formatCardDate } from './dates';
import { inviteLine, type CardData } from './share-card';
import { shareSnippet } from './share';
import { entityUrl, postUrl } from './site';

/**
 * Qué sale de OVENG al compartir cada cosa (F5.5): el enlace con su título y
 * texto, y la tarjeta con marca, que se prepara solo si se pide.
 */
export type ShareTarget = {
  link: { url: string; title: string; text?: string };
  card: () => Promise<CardData>;
  /** Lo que acompaña a la imagen en la hoja del sistema (la URL va detrás). */
  cardText: string;
};

type Viewer = { id: string; username: string } | null;

function initiativeText(name: string, startsAt: string): string {
  return `${name} · ${formatCardDate(new Date(startsAt))}. Únete en OVENG:`;
}

/**
 * Una publicación. Si **anuncia una iniciativa** (F5.4), lo que se comparte es
 * la iniciativa: su tarjeta y el enlace a su ficha, que es donde la gente se
 * une. Si no, la publicación con su foto o, sin foto, su texto.
 */
export function postShareTarget(post: FeedPost, viewer: Viewer, pathname: string): ShareTarget {
  const authorName = post.author.display_name?.trim() || post.author.username;
  const initiative = post.initiative;

  if (initiative) {
    const url = entityUrl(initiative.slug, pathname);
    return {
      link: { url, title: `${initiative.name} en OVENG`, text: shareSnippet(post.content) },
      cardText: initiativeText(initiative.name, initiative.startsAt),
      card: async () => ({
        kind: 'iniciativa',
        slug: initiative.slug,
        title: initiative.name,
        startsAt: initiative.startsAt,
        place: initiative.locationName ?? initiative.country,
        category: initiative.category,
        coverUrl: post.imageUrl,
        invite: inviteLine(viewer, { id: post.author.id, username: post.author.username }),
        url,
      }),
    };
  }

  const url = postUrl(post.id, pathname);
  return {
    link: { url, title: `Publicación de ${authorName} en OVENG`, text: shareSnippet(post.content) },
    cardText: `Publicación de @${post.author.username} en OVENG:`,
    card: async () => ({
      kind: 'publicacion',
      id: post.id,
      username: post.author.username,
      displayName: post.author.display_name,
      content: post.content,
      imageUrl: post.imageUrl,
      url,
    }),
  };
}

/** La ficha de una iniciativa: la tarjeta pide el @ de quien la organiza. */
export function initiativeShareTarget(
  entity: EntityResult & { starts_at: string },
  viewer: Viewer,
  pathname: string,
): ShareTarget {
  const url = entityUrl(entity.slug, pathname);
  return {
    link: { url, title: `${entity.name} en OVENG`, text: entity.description ?? undefined },
    cardText: initiativeText(entity.name, entity.starts_at),
    card: async () => {
      let organizer: { id: string; username: string } | null = null;
      if (entity.created_by) {
        organizer = await getProfileById(entity.created_by)
          .then((p) => (p ? { id: p.id, username: p.username } : null))
          .catch(() => null);
      }
      return {
        kind: 'iniciativa',
        slug: entity.slug,
        title: entity.name,
        startsAt: entity.starts_at,
        place: entity.location_name ?? entity.country,
        category: entity.category,
        coverUrl: entity.cover_image_url,
        invite: inviteLine(viewer, organizer),
        url,
      };
    },
  };
}
