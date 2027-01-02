<script>
	import '#lib/styles/base.css';
	import '#lib/styles/main.css';
	import '#lib/styles/app.css';
	import { page } from '$app/state';

	/** @type {{ data: any, children: import('svelte').Snippet }} */
	let { data, children } = $props();

	const user = $derived(data.auth?.user || null);
	const isAdmin = $derived(Boolean(user?.isAdmin));
	const isEnterprise = $derived(user?.role === 'enterprise');
	const urgentHref = $derived(user ? '/auth/sso-jishou' : 'https://xunjian-jishou.wwyl-room.cn/');

	const navItems = $derived([
		{ href: '/', label: '首页', show: true },
		{ href: urgentHref, label: '急售', show: true, external: !user },
		{ href: '/projects', label: '项目大厅', show: true },
		{ href: '/supply', label: '货源大厅', show: true },
		{ href: '/matching', label: '智能匹配', show: true },
		{ href: '/ai', label: 'AI 小寻', show: true },
		{ href: '/credit', label: '信用中心', show: true },
		{ href: '/account', label: '个人中心', show: Boolean(user) },
		{ href: '/enterprise', label: '企业', show: isEnterprise },
		{ href: '/workbench', label: '工作台', show: isAdmin }
	]);

	function isActive(href) {
		if (!href.startsWith('/')) return false;
		if (href === '/') return page.url.pathname === '/';
		return page.url.pathname === href || page.url.pathname.startsWith(href + '/');
	}
</script>

<svelte:head>
	<title>寻建 · 建筑建材供需协同平台</title>
</svelte:head>

<header class="site-header">
	<div class="container header-inner">
		<a class="brand" href="/" aria-label="返回首页">
			<span class="brand-mark" aria-hidden="true"><img src="/assets/brand-icon.png" alt="" /></span>
			<span class="brand-text"><strong>寻建</strong><small>XUNJIAN</small></span>
		</a>

		<nav class="site-nav" aria-label="主导航">
			{#each navItems as item}
				{#if item.show}
					{#if item.external}
						<a class="nav-link nav-jishou" href={item.href}>{item.label}</a>
					{:else}
						<a class={isActive(item.href) ? 'nav-link is-active' : 'nav-link'} href={item.href}>{item.label}</a>
					{/if}
				{/if}
			{/each}
		</nav>

		<div class="header-actions">
			<div class="header-account">
				{#if user}
					<span class="header-user-name">{user.name}</span>
					{#if user.isSuperAdmin}<span class="role-pill">总管理</span>{:else if user.isAdmin}<span class="role-pill">管理员</span>{/if}
					<form method="POST" action="/auth/logout">
						<button class="text-link" type="submit">退出</button>
					</form>
				{:else}
					<a class="btn btn-outline btn-sm" href="/auth">登录 / 注册</a>
				{/if}
			</div>
			<a class="btn btn-primary btn-sm header-cta" href="/publish">发布需求</a>
		</div>
	</div>
</header>

<main>
	{@render children()}
</main>

<footer class="site-footer">
	<div class="container footer-bottom">
		<span>寻建 · 建筑建材供需协同平台</span>
		<span>项目、货源、报价与信用，一条链路看清楚。</span>
	</div>
</footer>
