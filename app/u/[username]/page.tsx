import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import {
  Bone,
  Check,
  ChevronLeft,
  ChevronRight,
  LifterHeaderSkeleton,
  LiftTitleTag,
  LiftsSkeleton,
  MostTrustedTag,
  TitleRing,
  TrustBadge,
  navButton,
  Footer,
} from "@/app/board";
import { CosignButton, DoubtButton, FriendButton } from "@/app/forms";
import { lifterMetadata } from "@/app/lifter-metadata";
import { SignInForm } from "@/app/sign-in";
import {
  MOVEMENTS,
  TOTAL_MOVEMENTS,
  summarise,
} from "@/lib/lifters";
import { canDoubt, doubtsBy, lifterByEmail, lifterByUsername, liftTitles, liftsFor, mostTrusted, rankFor, relationship } from "@/lib/cached";
import type { Movement } from "@/lib/movements";
import { batchLabel } from "@/lib/batch";
import { TRUST_LABEL, trustTier } from "@/lib/cosign";
import { plateFor } from "@/lib/plates";
import { weightClassFor } from "@/lib/scoring";
import { Avatar } from "@/app/avatar";
import { Barbell } from "@/app/barbell";
import { LiftTiles } from "@/app/lift-tiles";
import { ArrivingProfile } from "@/app/morph";
import { Roll } from "@/app/roll";
import { TabBar } from "@/app/tab-bar";
import { DotsHelp, HelpPop, TrustHelp } from "@/app/help";

type Params = Promise<{ username: string }>;

// The share card's text lives in app/lifter-metadata.ts, shared with the
// legacy /lifter/<id> route.
export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { username } = await params;
  const lifter = await lifterByUsername(username).catch(() => null);
  return lifterMetadata(lifter);
}

/*
  A lifter's public page, at their handle. Two jobs:

  1. Show the lifts behind a score, so the board is inspectable.
  2. Let a different signed-in lifter at the same college co-sign a set
     they watched.

  Co-signing lives here rather than on /me because the person vouching must
  be someone other than the owner. The owner sends the link; the witness
  does the tapping. The server action re-checks the identity either way.
*/
// `params` is awaited inside the Suspense boundary, not here: with Cache
// Components, reading it in the page shell blocks prerendering of the shell.
export default function LifterPage({ params }: { params: Params }) {
  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-16 pt-10">
        <Suspense
          fallback={
            <div role="status" aria-label="Loading">
              <Bone className="h-11 w-36" />
              {/* Straight after a tap on a board, the lifter's real header,
                  so their avatar and score have somewhere to fly to. */}
              <ArrivingProfile header={<LifterHeaderSkeleton />}>
                <LiftsSkeleton />
              </ArrivingProfile>
            </div>
          }
        >
          <Profile params={params} />
        </Suspense>
        <Footer />
      </main>
      <TabBar />
    </>
  );
}

async function Profile({ params }: { params: Params }) {
  const { username } = await params;
  // auth() touches crypto before it reads cookies; marking the render
  // dynamic first keeps prerendering from tripping on the random bytes.
  await connection();
  // Two waits on the database, not four: who this is (and who's looking),
  // then everything about them at once. Each wait is a trip to a database
  // a region away, and this page is opened by tapping a name.
  const [lifter, session] = await Promise.all([
    lifterByUsername(username).catch(() => null),
    auth(),
  ]);
  if (!lifter) notFound();

  const [lifts, card, viewer, holders, titles] = await Promise.all([
    liftsFor(lifter.id),
    // No college, no board, no rank — and passing the id saves a lookup.
    lifter.college ? rankFor(lifter.id, lifter.college.id).catch(() => null) : null,
    session?.user?.email ? lifterByEmail(session.user.email) : null,
    mostTrusted().catch(() => []),
    liftTitles().catch(() => ({}) as Record<string, Movement[]>),
  ]);

  const isOwner = viewer?.id === lifter.id;
  // A co-sign is "I was in the room", so it has to come from the same gym.
  const sameCollege =
    viewer?.college != null && viewer.college.id === lifter.college?.id;
  const canCosign = viewer !== null && !isOwner && sameCollege;
  // Doubts are anonymous, so they also need a college email (canDoubtAt).
  const viewerEmail = session?.user?.email;
  const mayDoubt =
    canCosign && !!viewerEmail && (await canDoubt(viewerEmail, viewer.college!.id));
  // Private to the viewer: the page never learns who else doubted.
  const [myDoubts, relation] = await Promise.all([
    canCosign
      ? doubtsBy(viewer.id, lifter.id).then((ids) => new Set(ids))
      : new Set<string>(),
    // Friends work across colleges; only needs a viewer who isn't this lifter.
    viewer && !isOwner
      ? relationship(viewer.id, lifter.id).catch(() => null)
      : null,
  ]);

  const summary = summarise(lifts, lifter.bodyweightKg, lifter.sex);
  const byMovement = new Map(lifts.map((l) => [l.movement, l]));
  // A disputed lift counts as not co-signed.
  const perLift = TOTAL_MOVEMENTS.map((m) => {
    const lift = byMovement.get(m);
    return lift && !lift.disputed ? lift.cosigners : [];
  });
  const tier = trustTier(perLift);
  const vouchers = new Set(perLift.flat().map((w) => w.id)).size;
  const isMostTrusted = holders.some((h) => h.lifterId === lifter.id);
  const myTitles = titles[lifter.id] ?? [];
  const weightClass = weightClassFor(lifter.bodyweightKg);
  const boardHref = lifter.college ? `/c/${lifter.college.slug}` : "/colleges";

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Link href={boardHref} className={navButton}>
          <ChevronLeft />
          {lifter.college ? `${lifter.college.shortName} board` : "All colleges"}
        </Link>
        {relation && <FriendButton friendId={lifter.id} relation={relation} />}
      </div>
      <div className="pt-8">
        {isOwner && (
          <Link
            href="/me"
            className="mb-6 flex items-center justify-between rounded-sm border border-rule bg-iron-raised px-4 py-3 text-[13px] text-chalk-dim transition-colors hover:border-chalk-faint hover:text-chalk"
          >
            <span>
              You&rsquo;re viewing your public page.{" "}
              <span className="font-bold text-chalk">Back to your lifts</span>
            </span>
            <ChevronRight />
          </Link>
        )}
        {/* No rise here: after a tap on a board, this header is where the
            avatar and score land (app/morph.tsx), and a fade would dim them
            mid-flight. The names below must match the ones in morph.tsx. */}
        <section
          className="glow"
          style={{ "--glow-color": plateFor(weightClass) } as React.CSSProperties}
        >
          {/* The Most trusted lifter's name plate wears the aurora. */}
          <div
            className={`flex items-center gap-4 ${
              isMostTrusted ? "aurora -mx-3 rounded-sm px-3 py-3" : ""
            }`}
          >
            <TitleRing titles={myTitles} color={plateFor(weightClass)}>
              <ViewTransition name={`avatar-${lifter.id}`} share="morph" default="none">
                <Avatar
                  name={lifter.displayName}
                  ring={plateFor(weightClass)}
                  size={64}
                  avatar={lifter.avatar}
                />
              </ViewTransition>
            </TitleRing>
            <div className="min-w-0">
              <h1
                className={`text-[1.75rem] font-extrabold leading-none tracking-[-0.03em] ${
                  myTitles.length ? "name-shine" : ""
                }`}
              >
                {lifter.displayName}
              </h1>
              <p className="mt-1.5 text-[13px] text-chalk-dim">
                <span className="text-chalk">@{lifter.username}</span>
                {lifter.college && <span> · {lifter.college.shortName}</span>}
                {lifter.batchYear !== null && (
                  <span> · {batchLabel(lifter.batchYear)}</span>
                )}
                <span> · {weightClass}</span>
                {summary.totalKg !== null && (
                  <span className="tnum"> · {summary.totalKg.toFixed(0)} kg total</span>
                )}
              </p>
            </div>
          </div>

          {/* The trust tier, spelled out; tap for what the levels mean. */}
          {tier && (
            <button
              type="button"
              popoverTarget="trust-help"
              className="press mt-4 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-rule py-1 pl-2 pr-3 text-[13px] text-chalk hover:border-chalk-faint"
            >
              <TrustBadge tier={tier} size={16} named />
              <span className="font-bold">{TRUST_LABEL[tier]}</span>
              <span className="text-chalk-dim">
                · {vouchers} {vouchers === 1 ? "person vouches" : "people vouch"}
              </span>
              {isMostTrusted && lifter.college && (
                <>
                  <MostTrustedTag />
                  <span className="text-chalk-dim">at {lifter.college.shortName}</span>
                </>
              )}
              <span aria-hidden className="text-chalk-faint">?</span>
            </button>
          )}
          {myTitles.length > 0 && (
            <p className="mt-2 flex flex-wrap items-center gap-1.5">
              {myTitles.map((m) => <LiftTitleTag key={m} movement={m} />)}
              <span className="text-[12px] text-chalk-dim">at {lifter.college?.shortName}</span>
            </p>
          )}

          {summary.dots !== null && (
            <div className="mt-5 flex items-end gap-4">
              <p className="tnum text-[3.5rem] font-extrabold leading-none tracking-[-0.045em]">
                <ViewTransition name={`score-${lifter.id}`} share="morph" default="none">
                  <Roll value={summary.dots} />
                </ViewTransition>
              </p>
              <div className="pb-1 text-[13px] leading-tight text-chalk-dim">
                <p className="flex items-center">
                  DOTS
                  <DotsHelp />
                </p>
                {card && (
                  <p className="mt-1 flex items-center gap-1.5 font-bold text-chalk">
                    {card.overallRank <= 3 && (
                      <span
                        className="medal"
                        style={
                          {
                            "--medal": [
                              "var(--gold)",
                              "var(--silver)",
                              "var(--bronze)",
                            ][card.overallRank - 1],
                          } as React.CSSProperties
                        }
                      >
                        {card.overallRank}
                      </span>
                    )}
                    <span className="tnum">
                      #{card.overallRank} of {card.totalLifters}
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}
          {summary.dots !== null && summary.estimated.length > 0 && (
            <p className="mt-3 text-[13px] text-chalk-dim">
              Includes an estimated lift, so it isn&rsquo;t ranked.
            </p>
          )}
        </section>

        <div className="rise pt-8" style={{ "--i": 1 } as React.CSSProperties}>
          <LiftTiles lifts={byMovement} titles={myTitles} />
        </div>
        <section className="rise pt-10" style={{ "--i": 1 } as React.CSSProperties}>
          <h2 className="border-b border-rule pb-2 caption">
            Lifts
          </h2>
          {lifts.length === 0 && (
            <p className="pt-4 text-[13px] text-chalk-faint">Nothing entered yet.</p>
          )}
          {MOVEMENTS.map((movement, i) => {
            const lift = byMovement.get(movement.id);
            if (!lift) return null;
            const isPullups = movement.id === "pullups";
            // Any number of people can vouch for a lift, each once.
            const canAdd = canCosign && !lift.isEstimate && !lift.cosigners.some((c) => c.id === viewer?.id);
            return (
              <div key={movement.id} className="border-b border-rule py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{movement.label}</p>
                    <p className="tnum mt-0.5 text-[13px] text-chalk-dim">
                      {isPullups
                        ? `${lift.reps} reps`
                        : lift.isEstimate
                          ? "Not lifted yet"
                          : `${lift.weightKg} kg × ${lift.reps}`}
                    </p>
                  </div>
                  {lift.weightKg !== null && (
                    <Barbell kg={lift.weightKg} delayMs={200 + i * 120} />
                  )}
                  {/* The estimate is what the boards rank on: the row's number, right-aligned like a board's. */}
                  <div className="min-w-16 shrink-0 text-right">
                    <p className="tnum text-[1.375rem] font-extrabold leading-none tracking-[-0.03em] text-chalk">
                      {isPullups ? lift.reps : Number((lift.est1rmKg ?? 0).toFixed(1))}{!isPullups && <span className="ml-0.5 text-[12px] font-bold text-chalk-dim">kg</span>}
                    </p>
                    <p className="mt-1 text-[10px] leading-none text-chalk-faint">
                      {isPullups ? "reps" : lift.isEstimate ? "estimate" : "est. 1RM"}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {/* A count, not names: the lifter sees who on their own page. */}
                  {lift.cosigners.length > 0 && (
                    <span className="tnum flex shrink-0 items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--success)_50%,transparent)] bg-[color-mix(in_oklab,var(--success)_14%,transparent)] px-2.5 py-1 text-[12px] font-bold text-chalk">
                      <Check />
                      {lift.cosigners.length} co-sign{lift.cosigners.length === 1 ? "" : "s"}
                    </span>
                  )}
                  {/* A count only: who doubted stays private. */}
                  {lift.doubts > 0 && (
                    <button
                      type="button"
                      popoverTarget="disputed-help"
                      className="press tnum shrink-0 rounded-full border border-[color-mix(in_oklab,var(--danger)_45%,transparent)] bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] px-2.5 py-1 text-[12px] font-bold text-chalk"
                    >
                      {lift.disputed && <>Disputed · </>}
                      {lift.doubts} doubt{lift.doubts === 1 ? "" : "s"}{" "}
                      <span aria-hidden className="font-normal text-chalk-dim">?</span>
                    </button>
                  )}
                  {canAdd && !myDoubts.has(lift.id) ? (
                    <CosignButton liftId={lift.id} weightKg={lift.weightKg} reps={lift.reps} />
                  ) : lift.cosigners.length === 0 && !lift.isEstimate ? (
                    // Tap to learn what it means and how to fix it.
                    <button
                      type="button"
                      popoverTarget="unverified-help"
                      className="press shrink-0 rounded-full border border-rule px-2.5 py-1 text-[12px] text-chalk-faint hover:border-chalk-faint hover:text-chalk"
                    >
                      unverified <span aria-hidden>?</span>
                    </button>
                  ) : null}
                  {/* Anyone can take back a doubt they already made. */}
                  {canAdd && (mayDoubt || myDoubts.has(lift.id)) && (
                    <DoubtButton
                      liftId={lift.id}
                      weightKg={lift.weightKg}
                      reps={lift.reps}
                      doubted={myDoubts.has(lift.id)}
                    />
                  )}
                </div>
              </div>
            );
          })}
          <HelpPop id="unverified-help">
            <span className="block font-bold text-chalk">Unverified</span>
            <span className="mt-1.5 block">
              Nobody has co-signed this set yet. A co-sign is someone
              {lifter.college ? ` at ${lifter.college.shortName}` : ""} vouching
              that they watched it: they open this page and tap &ldquo;I saw this&rdquo;.
            </span>
            <span className="mt-1.5 block">
              With all three of squat, bench and deadlift co-signed, a lifter
              joins the global board.
            </span>
          </HelpPop>
          <TrustHelp />
          <HelpPop id="disputed-help">
            <span className="block font-bold text-chalk">Doubts</span>
            <span className="mt-1.5 block">
              Gym-mates at the same college can doubt a set they don&rsquo;t
              believe. The count is public; who doubted isn&rsquo;t. Doubts
              expire after 30 days.
            </span>
            <span className="mt-1.5 block">
              With two or more doubts and more doubts than co-signs, a set is
              disputed: it stops counting as co-signed, which takes the lifter
              off the global board. Their college score stays. More co-signs,
              or redoing and re-saving the set, clears it.
            </span>
          </HelpPop>
        </section>

        {!viewer && lifts.length > 0 && (
          <section className="rise pt-8" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="text-[13px] leading-relaxed text-chalk-dim">
              Watched one of these sets? Sign in to co-sign it. You need a
              profile of your own first — a co-sign is worth exactly as much as
              the name behind it.
            </p>
            <SignInForm
              redirectTo={`/u/${lifter.username}`}
              label="Continue with Google"
              className={navButton}
              formClassName="pt-3"
            />
          </section>
        )}

        {viewer && !isOwner && !sameCollege && lifts.length > 0 && (
          <section className="rise pt-8" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="text-[13px] leading-relaxed text-chalk-faint">
              Co-signs come from lifters at the same college — someone who
              could have been in the room.
            </p>
          </section>
        )}

        {isOwner && (
          <section className="rise pt-8" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="text-[13px] leading-relaxed text-chalk-faint">
              This is your page as other people see it. Share the link to get a
              set co-signed.
            </p>
            <Link href="/me" className={`${navButton} mt-3`}>
              Your lifts
              <ChevronRight />
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
