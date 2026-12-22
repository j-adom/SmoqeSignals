<script lang="ts">
	import { ArrowRight } from '@lucide/svelte';
	import { page } from '$app/state';
	import type { PageData } from './$types';
	import BlogCard from '$lib/components/BlogCard.svelte';
	import NewsletterForm from '$lib/components/NewsletterForm.svelte';

	let { data }: { data: PageData } = $props();
	// The landing page shows the newest posts; the full list lives at /blog.
	const latestPosts = $derived(data.posts.slice(0, 6));

	const title = 'The Pulled Pit | Coming Soon to North Nashville';
	const description =
		'Nashville Bred, Memphis Approved, Tennessee Tradition. The Pulled Pit is the permanent home of SmoQe Signals BBQ, coming soon to North Nashville. Get on the opening list.';

	// Links shared on social carry ?src=instagram (or facebook, qr, ...), so each
	// signup records where it came from, e.g. "pulled-pit:instagram".
	const signupSource = $derived.by(() => {
		const raw = page.url.searchParams.get('src') ?? page.url.searchParams.get('utm_source') ?? '';
		const src = raw
			.toLowerCase()
			.replace(/[^a-z0-9_-]/g, '')
			.slice(0, 30);
		return src ? `pulled-pit:${src}` : 'pulled-pit';
	});
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
</svelte:head>

<div class="rise">
	<!-- Top of page -->
	<section class="bg-smoke-900 relative overflow-hidden text-white">
		<div class="absolute inset-0">
			<img
				src="/images/pulled-pit/food-spread.webp"
				srcset="/images/pulled-pit/food-spread-640.webp 640w, /images/pulled-pit/food-spread.webp 1024w"
				sizes="100vw"
				width="1024"
				height="682"
				alt=""
				fetchpriority="high"
				class="h-full w-full object-cover opacity-40"
			/>
			<div
				class="absolute inset-0"
				style="background:linear-gradient(180deg, rgba(12,9,6,.78), rgba(12,9,6,.9))"
			></div>
		</div>
		<div class="container-tight relative max-w-4xl pt-7 pb-10 text-center">
			<p class="display text-[clamp(2.4rem,9.5vw,3.8rem)] leading-[1.02]">
				Nashville Bred,<br />Memphis Approved,<br />Tennessee Tradition
			</p>
			<h1
				class="display text-ember border-ember mt-4 inline-block border-t-[3px] pt-5 text-[clamp(1.9rem,7vw,3.5rem)] tracking-[0.04em]"
			>
				The Pulled Pit
			</h1>
			<p class="mx-auto mt-4 max-w-xl text-lg text-white sm:text-xl">
				From the Pitmaster Behind SmoQe Signals BBQ Foodtruck
			</p>
			<p class="eyebrow text-cream-text mt-4">Coming Soon to North Nashville</p>

			<!-- Signup sits in the first screen so nobody has to scroll to find it. -->
			<div class="mx-auto mt-7 max-w-md">
				<h2 class="text-[17px] font-extrabold sm:text-lg">Join the Opening List</h2>
				<p class="text-cream-text mt-1.5 text-[15px]">
					Recipes, pit tips, and stories from the truck and the trail, in your inbox.
				</p>
				<div class="mt-3">
					<NewsletterForm
						source={signupSource}
						buttonLabel="Save My Spot"
						buttonClass="btn-primary max-sm:grow"
					/>
				</div>
				<p class="text-cream-muted mt-3 text-sm">
					No spam. Just opening news and exclusive invites.
				</p>
			</div>
		</div>
	</section>

	<!-- Latest posts -->
	{#if latestPosts.length}
		<section class="bg-paper border-paper-line border-b py-14">
			<div class="container-wide">
				<div class="mb-8 flex flex-wrap items-end justify-between gap-4">
					<h2 class="display text-ink text-[clamp(1.75rem,4.5vw,2.6rem)]">Latest Posts</h2>
					{#if data.posts.length > latestPosts.length}
						<a
							href="/blog"
							class="text-flame inline-flex min-h-12 items-center gap-2 font-extrabold"
						>
							See all posts <ArrowRight size={18} />
						</a>
					{/if}
				</div>
				<div class="grid gap-6 md:grid-cols-3">
					{#each latestPosts as post (post.id)}
						<BlogCard {post} />
					{/each}
				</div>
			</div>
		</section>
	{/if}
</div>
