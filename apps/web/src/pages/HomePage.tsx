import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import type { Cartoon } from '@toonhouse/api';
import { useState } from 'react';

import {
  ApiError,
  cartoonQuery,
  cartoonsQuery,
  createCartoon,
  deleteCartoon,
  meQuery,
} from '../api.ts';
import { AppHeader } from '../components/AppHeader.tsx';
import { Dialog } from '../components/Dialog.tsx';
import {
  DeleteIcon,
  EditIcon,
  PlayIcon,
  PlusIcon,
} from '../components/icons.tsx';
import { PreviewImage } from '../components/PreviewImage.tsx';
import { PageMessage } from '../components/RequireUser.tsx';
import { SharingButton, useSharingText } from '../components/SharingDialog.tsx';
import { clearKeptContent } from '../editor/keptContent.ts';
import { useI18n } from '../i18n/index.tsx';

export function HomePage() {
  const { tr } = useI18n();
  const me = useQuery(meQuery);
  const loggedIn = !!me.data?.user;
  const create = useCreateCartoon();
  return (
    <div className="page">
      <AppHeader
        actions={
          loggedIn && (
            <button
              type="button"
              className="button primary"
              disabled={create.isPending}
              onClick={() => create.mutate()}
            >
              <PlusIcon />
              {tr('home.newCartoon')}
            </button>
          )
        }
      />
      <main className="home">
        {create.isError && (
          <p role="alert" className="error">
            {create.error instanceof ApiError && create.error.status === 409
              ? tr('home.tooManyCartoons')
              : tr('home.newCartoonError')}
          </p>
        )}
        <CartoonLists loggedIn={loggedIn} />
      </main>
    </div>
  );
}

function useCreateCartoon() {
  const { tr } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createCartoon(tr('home.newCartoonTitle')),
    onSuccess: async (cartoon) => {
      queryClient.setQueryData(cartoonQuery(cartoon.id).queryKey, cartoon);
      await queryClient.invalidateQueries(cartoonsQuery);
      await navigate({
        to: '/cartoons/$cartoonId/edit',
        params: { cartoonId: cartoon.id },
      });
    },
  });
}

function CartoonLists({ loggedIn }: { loggedIn: boolean }) {
  const { tr } = useI18n();
  const cartoons = useQuery(cartoonsQuery);

  if (cartoons.isPending) return <PageMessage text="loading" />;
  if (cartoons.isError) return <PageMessage text="loadError" />;

  if (!loggedIn) {
    return (
      <CartoonList
        title={tr('home.publicCartoons')}
        cartoons={cartoons.data}
        empty={tr('home.noPublicCartoons')}
      />
    );
  }
  const own = cartoons.data.filter((c) => c.canEdit);
  const shared = cartoons.data.filter((c) => !c.canEdit);
  return (
    <>
      <CartoonList
        title={tr('home.myCartoons')}
        cartoons={own}
        empty={tr('home.noCartoons')}
      />
      {shared.length > 0 && (
        <CartoonList title={tr('home.sharedCartoons')} cartoons={shared} />
      )}
    </>
  );
}

function CartoonList(props: {
  title: string;
  cartoons: Cartoon[];
  empty?: string;
}) {
  return (
    <section className="cartoon-list">
      <div className="list-heading">
        <h1>{props.title}</h1>
        <span className="count">{props.cartoons.length}</span>
      </div>
      {props.cartoons.length === 0 ? (
        <p className="empty">{props.empty}</p>
      ) : (
        <div className="cartoon-grid">
          {props.cartoons.map((c) => (
            <CartoonCard key={c.id} cartoon={c} />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * A tap on the picture plays the cartoon. The owner gets buttons to edit it,
 * to share it and to delete it.
 */
function CartoonCard({ cartoon }: { cartoon: Cartoon }) {
  const { tr } = useI18n();
  const edited = useEditedText(cartoon.updatedAt);
  const sharing = useSharingText(cartoon);
  const [deleting, setDeleting] = useState(false);
  return (
    <article className="cartoon-card">
      {cartoon.broken ? (
        <div className="preview-image" title={tr('cartoonBroken')}>
          <PreviewImage cartoon={cartoon} />
          <span className="broken-badge">{tr('home.broken')}</span>
        </div>
      ) : (
        <Link
          to="/cartoons/$cartoonId"
          params={{ cartoonId: cartoon.id }}
          aria-label={tr('home.watch', { title: cartoon.title })}
          className="preview-image"
        >
          <PreviewImage cartoon={cartoon} />
          <span className="play-badge">
            <PlayIcon size={26} />
          </span>
        </Link>
      )}
      <div className="card-row">
        <div className="card-info">
          <div className="card-title">{cartoon.title}</div>
          <div className="card-meta">
            {cartoon.canEdit
              ? `${edited} · ${sharing}`
              : tr('home.byOwner', { name: cartoon.owner.displayName })}
          </div>
        </div>
        {cartoon.canEdit && !cartoon.broken && (
          <Link
            to="/cartoons/$cartoonId/edit"
            params={{ cartoonId: cartoon.id }}
            className="icon-button"
            aria-label={tr('home.edit', { title: cartoon.title })}
            title={tr('home.edit', { title: cartoon.title })}
          >
            <EditIcon />
          </Link>
        )}
        {cartoon.canEdit && <SharingButton cartoon={cartoon} />}
        {cartoon.canEdit && (
          <button
            type="button"
            className="icon-button"
            aria-label={tr('home.delete', { title: cartoon.title })}
            title={tr('home.delete', { title: cartoon.title })}
            onClick={() => setDeleting(true)}
          >
            <DeleteIcon />
          </button>
        )}
      </div>
      {deleting && (
        <DeleteDialog cartoon={cartoon} onClose={() => setDeleting(false)} />
      )}
    </article>
  );
}

function DeleteDialog(props: { cartoon: Cartoon; onClose: () => void }) {
  const { tr } = useI18n();
  const queryClient = useQueryClient();
  const { id } = props.cartoon;
  const remove = useMutation({
    mutationFn: () => deleteCartoon(id),
    onSuccess: async () => {
      clearKeptContent(id);
      queryClient.removeQueries({ queryKey: cartoonQuery(id).queryKey });
      await queryClient.invalidateQueries(cartoonsQuery);
    },
  });
  return (
    <Dialog
      title={tr('home.deleteTitle', { title: props.cartoon.title })}
      onClose={props.onClose}
    >
      <p className="muted">{tr('home.deleteInfo')}</p>
      {remove.isError && (
        <p role="alert" className="error">
          {tr('home.deleteError')}
        </p>
      )}
      <div className="row end">
        <button type="button" className="button" onClick={props.onClose}>
          {tr('cancel')}
        </button>
        <button
          type="button"
          className="button danger"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {tr('home.deleteConfirm')}
        </button>
      </div>
    </Dialog>
  );
}

/** "Edited today", "Edited yesterday" or "Edited 9.11.2026". */
function useEditedText(iso: string): string {
  const { tr, formatDate } = useI18n();
  const days = daysAgo(new Date(iso));
  if (days === 0) return tr('home.editedToday');
  if (days === 1) return tr('home.editedYesterday');
  return tr('home.editedOn', { date: formatDate(iso) });
}

function daysAgo(date: Date): number {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
}
