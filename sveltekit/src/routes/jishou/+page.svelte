<script>
	import { fmtMoney, fmtQty, fmtDate } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const prefix = $derived(data.jishouPrefix || '');
</script>

<svelte:head><title>寻建 · 钢材急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">STEEL CLEARANCE</div>
			<h1>钢材急售专区</h1>
			<p>只做钢材尾货、余料、旧库存的急售信息撮合与用途分级展示。常规新货货源请前往寻建主站；平台不做质检、不碰资金、不做交易担保。</p>
		</div>
		<a class="btn btn-primary btn-md" href={prefix + '/listings'}>查看全部急售</a>
	</div>

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{data.stats.active}</span><span class="label">在售急售货源</span></div>
		<div class="stat-box"><span class="value">{data.stats.total}</span><span class="label">累计发布</span></div>
		<div class="stat-box"><span class="value">{data.stats.inquiries}</span><span class="label">咨询 / 意向</span></div>
		<div class="stat-box"><span class="value">{data.stats.contacts}</span><span class="label">联系卖家</span></div>
	</div>

	<div class="notice">
		急售区只提供信息撮合。价格低不代表可以无条件使用，请结合工程部位、锈蚀程度、质保资料和现场验货判断；平台不承诺“可用 / 不可用”。
	</div>

	<div class="section-title"><h2>最新急售货源</h2><a href={prefix + '/listings'}>全部货源 →</a></div>
	<div class="card-grid">
		{#each data.listings as listing}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag orange">{listing.category}</span>
					{#if listing.price_check === 'low'}<span class="tag red">低价</span>{/if}
					{#if listing.seller_is_vip}<span class="tag green">VIP 卖家</span>{/if}
				</div>
				<h3 style="margin-top:12px"><a href={prefix + '/listings/' + listing.id}>{listing.category} · {listing.spec}</a></h3>
				<p>{listing.city} · {listing.location || '仓库位置待确认'}</p>
				<div class="meta">
					<span><strong>{fmtMoney(listing.price, '吨')}</strong></span>
					<span>数量 <strong>{fmtQty(listing.quantity, listing.unit)}</strong></span>
				</div>
				<div class="meta" style="margin-top:8px">
					<span>锈蚀：{listing.rust_level || '待确认'}</span>
					<span>用途：{(listing.scene_tags || []).join(' / ') || '待确认'}</span>
				</div>
				<div class="card-foot">
					<span>{listing.seller_name} · {fmtDate(listing.published_at)}</span>
					<a href={prefix + '/listings/' + listing.id}>查看详情 →</a>
				</div>
			</article>
		{:else}
			<div class="empty">暂无在售急售货源。</div>
		{/each}
	</div>
</div>
