import Link from "next/link";
import { navButton } from "./board";
import { TabBar } from "./tab-bar";

export const metadata = { title: "Not found — Gym Rank" };

/** A mistyped handle, a deleted lifter, or a college that isn't listed. */
export default function NotFound() {
  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-16 pt-10">
        <h1 className="text-[1.75rem] font-extrabold leading-none tracking-[-0.03em]">
          Nothing on this bar
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-chalk-dim">
          This page doesn&rsquo;t exist. The link may be mistyped, or the
          lifter may have changed their username or left.
        </p>
        <Link href="/" className={`${navButton} mt-6 w-fit`}>
          Find your college board
        </Link>
      </main>
      <TabBar />
    </>
  );
}
