import { startTransition, type FormEvent } from "react";

/**
 * Submit a server action without React's automatic `<form action>` reset.
 *
 * That reset puts `<select>` fields back to the value they had when the page
 * opened, so saving twice could silently undo the first save, and a rejected
 * save wiped everything the person had typed. Keep `action={...}` on the form as
 * well, so it still works before JavaScript has loaded.
 */
export function submitKeepingValues(action: (data: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Include the clicked button's name/value (e.g. Save vs Reset), as a normal form post would.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement ? submitter : null);
    startTransition(() => action(data));
  };
}
