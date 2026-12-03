"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Submit a form to a `useActionState` action WITHOUT React 19's automatic form reset.
 * (With `<form action={...}>` React resets uncontrolled fields to their initial values after the
 * action finishes — the screen then shows old values and the next save can write them back.)
 *
 *   <form onSubmit={submitWithoutReset(action)}>
 */
export function submitWithoutReset(action: (form: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // include the clicked button's name/value (e.g. "save draft" vs "publish")
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
    const data = new FormData(e.currentTarget, submitter);
    startTransition(() => action(data));
  };
}
