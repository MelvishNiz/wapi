import { reactive } from "vue";

export type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; danger?: boolean };

// One app-wide confirm dialog (rendered by ConfirmDialog.vue in App.vue); await it like window.confirm
export const confirmState = reactive({ open: false, options: { title: "" } as ConfirmOptions, resolve: (_ok: boolean) => {} });

export const confirmDialog = (options: ConfirmOptions) =>
  new Promise<boolean>((resolve) => {
    confirmState.resolve(false); // a newer prompt cancels any pending one
    Object.assign(confirmState, { open: true, options, resolve });
  });

export const settleConfirm = (ok: boolean) => {
  if (!confirmState.open) return;
  confirmState.open = false;
  confirmState.resolve(ok);
  confirmState.resolve = () => {};
};
