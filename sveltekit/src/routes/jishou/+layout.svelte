<script>
	import '#lib/styles/jishou.css';
	import '#lib/styles/app.css';
	import { page } from '$app/state';

	/** @type {{ data: any, children: import('svelte').Snippet }} */
	let { data, children } = $props();

	const user = $derived(data.jsqAuth?.user || null);
	const prefix = $derived(data.jishouPrefix || '');
	const home = $derived(prefix || '/');
	const isOperator = $derived(Boolean(user?.isOperator) || Boolean(user?.isAdmin) || Boolean(user?.isSuperAdmin));

	const navItems = $derived([
		{ href: home, label: '首页' },
		{ href: prefix + '/listings', label: '急售区' },
		{ href: prefix + '/publish', label: '发布货源' },
		{ href: prefix + '/seller', label: '卖家中心' },
		{ href: prefix + '/help', label: '帮助与规则' },
		{ href: user ? prefix + '/auth/sso-xunjian' : 'https://xunjian.wwyl-room.cn/', label: '常规货源' },
		...(isOperator ? [{ href: prefix + '/operator', label: '运营审核' }] : [])
	]);

	function isActive(href) {
		const path = page.url.pathname.replace(/^\/jishou/, '') || '/';
		const target = href.replace(/^\/jishou/, '') || '/';
		if (target === '/') return path === '/';
		return path === target || path.startsWith(target + '/');
	}
</script>

<svelte:head>
	<title>寻建 · 钢材急售专区</title>
</svelte:head>

<header class="site-header">
	<div class="container nav-wrap">
		<a class="brand" href={home} aria-label="寻建 · 急售区首页">
			<img src="/assets/brand-icon.png" alt="" width="40" height="40" />
			<span class="brand-text">寻建<small>钢材急售专区 · 建材积压物资</small></span>
		</a>
		<nav class="nav-links" aria-label="主导航">
			{#each navItems as item}
				<a class={isActive(item.href) ? 'active' : ''} href={item.href}>{item.label}</a>
			{/each}
		</nav>
		<div class="nav-actions">
			{#if user}
				<span class="nav-user">{user.name}</span>
				{#if isOperator}<span class="vip-badge">运营</span>{/if}
				<form method="POST" action={prefix + '/auth/logout'} class="inline-form">
					<button class="link-button" type="submit">退出</button>
				</form>
			{:else}
				<a class="btn btn-ghost btn-sm" href={prefix + '/auth'}>登录 / 注册</a>
			{/if}
			<a class="btn btn-primary btn-sm" href={prefix + '/publish'}>发布急售</a>
		</div>
	</div>
</header>

<main id="app" class="app-shell">
	{@render children()}
</main>

<footer class="site-footer">
	<div class="container footer-grid">
		<div class="footer-brand">
			<div class="brand brand-light">
				<img src="/assets/brand-icon.png" alt="" width="40" height="40" />
				<span class="brand-text">寻建<small>钢材急售专区 · 建材积压物资</small></span>
			</div>
			<p>只做钢材尾货、余料、旧库存的急售信息撮合与用途分级展示。常规新货货源请前往 xunjian.wwyl-room.cn。</p>
			<div class="footer-boundary">平台不质检 · 不担保交易 · 请现场验货</div>
		</div>
		<div class="footer-col">
			<h4>板块</h4>
			<a href={home}>首页</a>
			<a href={prefix + '/listings'}>急售区</a>
			<a href={prefix + '/seller'}>卖家中心</a>
			<a href={prefix + '/help'}>帮助与规则</a>
			<a href="https://xunjian.wwyl-room.cn/" target="_blank" rel="noopener">常规货源（xunjian）↗</a>
		</div>
	</div>
	<div class="container footer-bottom">
		<span>© 2026 寻建 · 钢材急售专区</span>
		<span>只做信息撮合，不做质检、不碰资金、不做交易担保</span>
	</div>
</footer>
