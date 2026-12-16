import { useEffect } from 'react';
import { useConfirm } from '@/design-system/components/Feedback';

let requestConfirmation: ((navigate: () => void) => void) | undefined;
let confirmationOpen = false;

export function navigateWithUnsavedCheck(navigate: () => void) {
  if (requestConfirmation) requestConfirmation(navigate);
  else navigate();
}

export function hasUnsavedNavigation() {
  return Boolean(requestConfirmation);
}

export function useUnsavedNavigation(dirty: boolean, discard: () => void) {
  const confirm = useConfirm();
  useEffect(() => {
    if (!dirty) return;
    let active = true;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    const request = async (navigate: () => void) => {
      if (confirmationOpen) return;
      confirmationOpen = true;
      try {
        const result = await confirm({
          title: 'Leave with unsaved team notes?',
          description: 'Save your team notes before leaving, or discard your edits.',
          cancelLabel: 'Keep editing',
          confirmLabel: 'Discard edits',
          tone: 'danger',
        });
        if (!result.confirmed || !active) return;
        requestConfirmation = undefined;
        discard();
        navigate();
      } finally {
        confirmationOpen = false;
      }
    };
    requestConfirmation = request;
    window.addEventListener('beforeunload', warn);
    return () => {
      active = false;
      if (requestConfirmation === request) requestConfirmation = undefined;
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty, discard, confirm]);
}
