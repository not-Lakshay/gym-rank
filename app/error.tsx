"use client";

import { useEffect } from "react";

/** Mostly this means the database didn't answer; trying again usually works. */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16 pt-10">
      <h1 className="text-[1.75rem] font-extrabold leading-none tracking-[-0.03em]">
        That didn&rsquo;t load
      </h1>
      <p className="mt-3 text-[14px] leading-relaxed text-chalk-dim">
        Something went wrong on our side. Try again in a moment.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="press mt-6 inline-flex min-h-11 items-center rounded-sm bg-chalk px-5 text-[15px] font-bold text-iron hover:opacity-85"
      >
        Try again
      </button>
    </main>
  );
}
