import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ConfirmDialog, Sheet, SheetAction } from '@/components/ui';
import { showToast } from '@/components/ui/toast';
import { cancelInitiative, initiativeCancellationAvailable, initiativeErrorMessage } from '@/lib/initiatives';
import { countParticipants } from '@/lib/participants';
import { colors, spacing } from '@/theme';

export type InitiativeOptionsProps = {
  initiative: { id: string; slug: string; name: string; startsAt: string; createdBy: string | null; cancelledAt?: string | null };
  viewerId: string | null;
  /** Tras cancelarla: la ficha se recarga, el feed retira el anuncio. */
  onCancelled?: () => void;
  size?: number;
};

/** «Avisaremos a las 3 personas que se han unido.» */
export function cancelMessage(count: number): string {
  const who =
    count === 0
      ? 'Nadie se ha unido todavía.'
      : count === 1
        ? 'Avisaremos a la persona que se ha unido.'
        : `Avisaremos a las ${count} personas que se han unido.`;
  return `${who} Desaparecerá del feed y del mapa, y no se puede deshacer.`;
}

/**
 * El «···» de una iniciativa propia (F6.3), en su ficha y en su anuncio del
 * feed: «Editar iniciativa» y «Cancelar iniciativa». Solo lo ve quien la
 * organiza, mientras siga en pie y por llegar; RLS es la garantía real.
 */
export function InitiativeOptions({ initiative, viewerId, onCancelled, size = 24 }: InitiativeOptionsProps) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // La hora se fija al montar: un render no puede leer el reloj (React Compiler).
  const [now] = useState(() => Date.now());

  const mine = viewerId !== null && viewerId === initiative.createdBy;
  const upcoming = new Date(initiative.startsAt).getTime() > now;
  if (!mine || !upcoming || initiative.cancelledAt) return null;

  async function askCancel() {
    setMenu(false);
    // Sin la `018` no hay cancelación en la base: se dice antes de preguntar.
    if (!(await initiativeCancellationAvailable())) {
      showToast(initiativeErrorMessage(new Error('cancelar-no-disponible')));
      return;
    }
    const counts = await countParticipants([initiative.id]);
    setConfirm(counts.get(initiative.id) ?? 0);
  }

  async function cancel() {
    if (busy || confirm === null) return;
    setBusy(true);
    try {
      await cancelInitiative(initiative.id);
      setConfirm(null);
      showToast(
        confirm === 0
          ? 'Iniciativa cancelada.'
          : `Iniciativa cancelada. Hemos avisado a ${confirm === 1 ? '1 persona' : `${confirm} personas`}.`,
      );
      onCancelled?.();
    } catch (cause) {
      setConfirm(null);
      showToast(initiativeErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Pressable
        onPress={() => setMenu(true)}
        accessibilityRole="button"
        accessibilityLabel="Opciones de la iniciativa"
        hitSlop={spacing.sm}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Ionicons name="ellipsis-horizontal" size={size} color={colors.iconPrimary} />
      </Pressable>
      <Sheet visible={menu} onClose={() => setMenu(false)} testID="initiative-options">
        <SheetAction
          icon="create-outline"
          label="Editar iniciativa"
          onPress={() => {
            setMenu(false);
            router.push(`/iniciativa?entidad=${initiative.slug}`);
          }}
        />
        <SheetAction icon="close-circle-outline" label="Cancelar iniciativa" destructive onPress={() => void askCancel()} />
      </Sheet>
      <ConfirmDialog
        visible={confirm !== null}
        title={`¿Cancelar «${initiative.name}»?`}
        message={cancelMessage(confirm ?? 0)}
        confirmLabel="Cancelar iniciativa"
        cancelLabel="Volver"
        busy={busy}
        onConfirm={() => void cancel()}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { padding: spacing.xs },
  pressed: { opacity: 0.5 },
});
