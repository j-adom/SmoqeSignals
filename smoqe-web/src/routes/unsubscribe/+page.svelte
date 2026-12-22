<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check } from '@lucide/svelte';
	import type { PageProps } from './$types';
	import { BIZ } from '$lib/data/seed';
	import Tristar from '$lib/components/Tristar.svelte';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);

	const linkProblem = $derived(!data.id || form?.problem === 'not-found');
</script>

<svelte:head>
	<title>Unsubscribe | Smoqe Signals BBQ</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="rise">
	<section class="py-[88px]">
		<div class="container-tight max-w-xl">
			<div class="mb-3.5 flex items-center gap-3">
				<Tristar lg /><span class="eyebrow text-flame">Newsletter</span>
			</div>

			<div class="card-brand p-[30px]">
				{#if form?.done}
					<div class="py-6 text-center">
						<div
							class="bg-flame/15 text-flame mx-auto mb-[18px] grid h-14 w-14 place-items-center rounded-full"
						>
							<Check size={30} />
						</div>
						<h1 class="display text-[28px]">You're unsubscribed</h1>
						<p class="text-ink-soft mt-3 leading-relaxed">
							You won't get any more newsletter emails from us. Changed your mind? You can sign up
							again any time from the bottom of any page.
						</p>
						<a href="/" class="btn btn-ghost border-paper-line mt-[22px]">Back to the site</a>
					</div>
				{:else if linkProblem}
					<h1 class="display text-[28px]">This link didn't work</h1>
					<p class="text-ink-soft mt-3 leading-relaxed">
						We couldn't match this unsubscribe link to a subscription. Use the link at the bottom of
						the most recent newsletter, or email
						<a class="text-flame font-semibold" href={`mailto:${BIZ.email}`}>{BIZ.email}</a> and we'll
						take you off the list.
					</p>
				{:else}
					<h1 class="display text-[28px]">Unsubscribe from the newsletter?</h1>
					<p class="text-ink-soft mt-3 mb-6 leading-relaxed">
						Press the button to stop newsletter emails from Smoqe Signals BBQ. Order and catering
						emails are not affected.
					</p>
					{#if form?.problem === 'failed'}
						<p
							class="border-flame/30 bg-flame/10 text-flame mb-4 rounded border px-4 py-3 text-sm font-semibold"
							role="alert"
						>
							That didn't go through. Please try again, or email {BIZ.email} and we'll take you off the
							list.
						</p>
					{/if}
					<form
						method="POST"
						use:enhance={() => {
							submitting = true;
							return async ({ update }) => {
								await update();
								submitting = false;
							};
						}}
					>
						<input type="hidden" name="id" value={data.id} />
						<button class="btn btn-primary btn-block min-h-[54px]" disabled={submitting}>
							{submitting ? 'Unsubscribing…' : 'Unsubscribe'}
						</button>
					</form>
				{/if}
			</div>
		</div>
	</section>
</div>
