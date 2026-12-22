<script lang="ts">
	import { ArrowRight, Check, MapPin } from '@lucide/svelte';
	import { page } from '$app/state';
	import { BIZ } from '$lib/data/seed';
	import type { PageData } from './$types';
	import BlogCard from '$lib/components/BlogCard.svelte';
	import NewsletterForm from '$lib/components/NewsletterForm.svelte';
	import InstagramIcon from '$lib/components/icons/InstagramIcon.svelte';

	let { data }: { data: PageData } = $props();
	// The landing page shows the newest posts; the full list lives at /blog.
	const latestPosts = $derived(data.posts.slice(0, 6));

	const INSTAGRAM_URL = 'https://instagram.com/thepulledpit';
	const INSTAGRAM_HANDLE = '@thepulledpit';

	const title = 'The Pulled Pit | Coming Soon to North Nashville';
	const description =
		'Nashville Bred, Memphis Approved, Tennessee Tradition. The Pulled Pit is the permanent home of SmoQe Signals BBQ, coming soon to North Nashville. Get on the opening list.';

	const memberPerks = [
		'Soft Opening Invites',
		'Our Monthly Newsletter',
		'Pit Tastings',
		'Member Events',
		'Grand Opening'
	];

	// Shon is second-guessing the "No Sauce Needed" card. It stays off the page
	// until that is settled: flip this to true to show it.
	const SHOW_SAUCE_CARD = false;

	const cards = [
		{
			title: 'Wood-Smoked',
			text: 'Slow-smoked the traditional way using hickory and cherry wood for deep, authentic West Tennessee BBQ flavor.'
		},
		{
			title: 'Black-Owned',
			text: 'Founded by Pitmaster Shon Harmon, carrying forward the legacy of Black pitmasters who shaped American BBQ.'
		},
		...(SHOW_SAUCE_CARD
			? [
					{
						title: 'No Sauce Needed',
						text: 'Our BBQ stands on its own — sauce is just a condiment.'
					}
				]
			: [])
	];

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

	function trackInstagram(location: string) {
		window.rybbit?.event?.('instagram_click', { location });
	}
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

	<!-- Catering -->
	<section class="bg-paper py-16">
		<div class="container-tight max-w-3xl text-center">
			<h2 class="display text-ink text-[clamp(1.75rem,4.5vw,2.6rem)]">
				Catering by SmoQe Signals BBQ - Available Now
			</h2>
			<p class="text-ink-soft mx-auto mt-4 max-w-xl text-lg">
				Amazing smoked meats for corporate events, private parties, and weddings.
			</p>
			<a href="/catering#request" class="btn btn-dark mt-7">
				Bring The Pit to Your Event <ArrowRight size={18} />
			</a>
			<p class="text-ink-soft mt-5 text-[15px]">
				Serving Nashville from the SmoQe Signals BBQ food truck.
			</p>
			<p class="mt-1">
				<a
					href={BIZ.phoneHref}
					class="text-ink inline-flex min-h-12 items-center px-2 font-extrabold underline underline-offset-4"
				>
					Call {BIZ.phone}
				</a>
			</p>
		</div>
	</section>

	<!-- Email signup -->
	<section id="opening-list" class="bg-smoke-900 scroll-mt-20 py-[72px] text-white">
		<div class="container-tight max-w-2xl text-center">
			<h2 class="display text-[clamp(2rem,5.5vw,3.25rem)]">Get On the Opening List</h2>
			<p class="text-cream-text mx-auto mt-4 max-w-xl text-lg leading-relaxed">
				Follow the build and be first in the door for our soft opening, pit tastings, and
				invite-only events before we open to the public.
			</p>

			<p class="eyebrow text-ember mt-9 mb-4">What members get</p>
			<ul class="flex flex-wrap justify-center gap-2.5">
				{#each memberPerks as perk (perk)}
					<li
						class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.07] px-3.5 py-2 text-[14.5px] font-bold"
					>
						<Check size={16} class="text-ember" />{perk}
					</li>
				{/each}
			</ul>

			<div class="mx-auto mt-9 max-w-md">
				<NewsletterForm
					source={signupSource}
					buttonLabel="Save My Spot"
					buttonClass="btn-primary max-sm:grow"
				/>
			</div>
			<p class="text-cream-muted mt-4 text-sm">No spam. Just opening news and exclusive invites.</p>
		</div>
	</section>

	<!-- Origin story -->
	<section class="comic py-[72px] sm:py-[88px]">
		<div class="container-tight max-w-5xl">
			<h2 class="comic-title">Origin Story</h2>

			<div class="mt-10 grid gap-6 sm:mt-12 md:grid-cols-12 md:gap-7">
				<div class="comic-panel comic-dropcap p-6 sm:p-8 md:col-span-7">
					<p>
						SmoQe Signals started with a grill, a food truck, and a commitment to doing traditional
						BBQ the right way. Over the years it has built a loyal following across Nashville, known
						for wood-smoked meats, long lines, and real West Tennessee barbecue.
					</p>
				</div>

				<div class="comic-panel comic-photo md:col-span-5 md:rotate-1">
					<img
						src="/images/pulled-pit/food-spread.webp"
						srcset="/images/pulled-pit/food-spread-640.webp 640w, /images/pulled-pit/food-spread.webp 1024w"
						sizes="(min-width: 768px) 420px, 100vw"
						width="1024"
						height="682"
						loading="lazy"
						decoding="async"
						alt="A tray of wood-smoked brisket, turkey and sausage from SmoQe Signals BBQ with sides and sauces"
					/>
				</div>

				<div class="comic-panel comic-punch md:col-span-12 md:-rotate-1">
					<p>Now the SmoQe has a permanent home.</p>
				</div>

				<div class="comic-panel p-6 sm:p-8 md:col-span-12">
					<p>
						The Pulled Pit is the next chapter — a brick-and-mortar built on the same love,
						patience, and SmoQe. Led by Pitmaster Shon Harmon, every cut of meat is cooked low and
						slow over hickory or cherry wood, honoring the traditions of West Tennessee BBQ while
						bringing something new and vibrant to North Nashville.
					</p>
				</div>
			</div>

			<div class="mt-10 text-center">
				<a
					href={INSTAGRAM_URL}
					target="_blank"
					rel="noopener noreferrer"
					class="comic-btn"
					onclick={() => trackInstagram('pulled_pit_origin_story')}
				>
					<InstagramIcon size={24} /> Follow the Build
				</a>
				<p class="text-ink mt-4 font-bold">{INSTAGRAM_HANDLE} on Instagram</p>
			</div>

			<div class={`mt-12 grid gap-6 ${cards.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
				{#each cards as card (card.title)}
					<div class="comic-panel comic-card p-6">
						<h3>{card.title}</h3>
						<p>{card.text}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- Meet the Pitmaster -->
	<section class="bg-smoke-800 py-[72px] text-white sm:py-[88px]">
		<div class="container-tight grid items-center gap-12 md:grid-cols-2">
			<div class="order-2 md:order-1">
				<h2 class="display text-[clamp(2rem,5vw,3.25rem)]">Meet the Pitmaster</h2>
				<div class="text-cream-text mt-6 space-y-5 text-lg leading-relaxed">
					<p>
						Pitmaster Shon Harmon is the founder of SmoQe Signals BBQ and the force behind The
						Pulled Pit. What started with a grill and a food truck grew into one of Nashville's most
						respected underground BBQ brands, earning a loyal following and long lines wherever the
						food truck was set up.
					</p>
					<p>
						The Pulled Pit is the next chapter — bringing that same dedication to traditional West
						Tennessee barbecue to a permanent home in North Nashville.
					</p>
				</div>
			</div>
			<figure class="relative order-1 mx-auto w-full max-w-md md:order-2">
				<img
					src="/images/pulled-pit/pitmaster-shon.webp"
					srcset="/images/pulled-pit/pitmaster-shon-400.webp 400w, /images/pulled-pit/pitmaster-shon.webp 683w"
					sizes="(min-width: 768px) 448px, 90vw"
					width="683"
					height="1024"
					loading="lazy"
					decoding="async"
					alt="Pitmaster Shon Harmon, founder of SmoQe Signals BBQ, standing inside the future home of The Pulled Pit"
					class="w-full rounded-lg shadow-[var(--shadow-lift)]"
				/>
				<figcaption
					class="bg-paper text-ink absolute right-2 -bottom-4 rounded px-5 py-3 font-extrabold shadow-lg sm:-right-4"
				>
					Pitmaster Shon Harmon
				</figcaption>
			</figure>
		</div>
	</section>

	<!-- Location: no street address until Shon announces it -->
	<section class="bg-paper py-16 text-center">
		<div class="container-tight max-w-2xl">
			<h2 class="display text-ink text-[clamp(2rem,5vw,3rem)]">Location</h2>
			<p class="text-ink mt-5 text-2xl font-bold">Nashville, Tennessee</p>
			<p class="text-ink-soft mt-3 text-lg">Exact location to be announced soon. Stay tuned!</p>
			<p class="text-ink mt-6 inline-flex items-center gap-2 font-extrabold">
				<MapPin size={20} /> North Nashville
			</p>
		</div>
	</section>
</div>

<style>
	/* Origin Story is styled as a comic book page. */
	.comic {
		background-color: var(--color-paper-2);
		background-image: radial-gradient(rgba(36, 26, 19, 0.16) 1.3px, transparent 1.5px);
		background-size: 13px 13px;
		color: var(--color-ink);
	}
	.comic-title {
		font-family: var(--font-display);
		font-size: clamp(3.5rem, 16vw, 7.5rem);
		line-height: 0.95;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		text-align: center;
		color: var(--color-ember);
		-webkit-text-stroke: 2px var(--color-ink);
		paint-order: stroke fill;
		text-shadow:
			3px 3px 0 var(--color-ink),
			7px 7px 0 var(--color-flame);
		transform: rotate(-3deg);
	}
	.comic-panel {
		background: #fffdf8;
		border: 4px solid var(--color-ink);
		box-shadow: 7px 7px 0 var(--color-ink);
		font-size: 1.125rem;
		line-height: 1.65;
	}
	.comic-dropcap {
		display: flex;
		align-items: center;
	}
	.comic-dropcap p::first-letter {
		float: left;
		font-family: var(--font-display);
		font-size: 4.4rem;
		line-height: 0.9;
		padding: 0.25rem 0.6rem 0 0;
		color: var(--color-flame);
	}
	.comic-photo {
		overflow: hidden;
		min-height: 15rem;
	}
	.comic-photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.comic-punch {
		padding: 2rem 1.25rem;
		text-align: center;
		background-color: var(--color-smoke-900);
		background-image: radial-gradient(rgba(255, 255, 255, 0.12) 1.6px, transparent 1.8px);
		background-size: 11px 11px;
	}
	.comic-punch p {
		font-family: var(--font-display);
		font-size: clamp(2rem, 7.5vw, 4rem);
		line-height: 1.08;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-ember);
		text-shadow: 3px 3px 0 var(--color-flame);
		text-wrap: balance;
	}
	.comic-card {
		margin-top: 0.75rem;
		font-size: 1.0625rem;
	}
	.comic-card h3 {
		display: inline-block;
		margin: -2.6rem 0 0.9rem -0.5rem;
		padding: 0.3rem 0.85rem 0.2rem;
		background: var(--color-ember);
		border: 3px solid var(--color-ink);
		font-family: var(--font-display);
		font-size: 1.6rem;
		line-height: 1.1;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		transform: rotate(-2deg);
	}
	.comic-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		min-height: 3.75rem;
		padding: 0.6rem 2rem;
		background: var(--color-ember);
		color: var(--color-ink);
		border: 4px solid var(--color-ink);
		box-shadow: 6px 6px 0 var(--color-ink);
		font-family: var(--font-display);
		font-size: 1.7rem;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		transition:
			transform 0.15s ease,
			box-shadow 0.15s ease;
	}
	.comic-btn:hover {
		transform: translate(3px, 3px);
		box-shadow: 3px 3px 0 var(--color-ink);
	}
</style>
