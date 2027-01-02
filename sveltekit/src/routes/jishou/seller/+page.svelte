<script>
	import { fmtDate, fmtMoney, fmtQty } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const prefix = $derived(data.jishouPrefix || '');
	const active = $derived(data.listings.filter((l) => l.status === 'active').length);
	const pending = $derived(data.listings.filter((l) => l.status === 'blocked' || l.status === 'appealing').length);
</script>

<svelte:head><title>卖家中心 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">SELLER CENTER</div>
			<h1>卖家中心</h1>
			<p>管理急售货源、查看咨询和 VIP 申请。</p>
		</div>
		<a class="btn btn-primary btn-md" href={prefix + '/publish'}>发布急售</a>
	</div>

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{data.listings.length}</span><span class="label">全部货源</span></div>
		<div class="stat-box"><span class="value">{active}</span><span class="label">在售</span></div>
		<div class="stat-box"><span class="value">{pending}</span><span class="label">下架 / 申诉</span></div>
		<div class="stat-box"><span class="value">{data.inquiries.length}</span><span class="label">咨询 / 意向</span></div>
	</div>

	<div class="section-title"><h2>我的货源</h2><span class="tag">{data.listings.length} 条</span></div>
	<div class="card-grid">
		{#each data.listings as listing}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag orange">{listing.category}</span>
					<span class="tag {listing.status === 'active' ? 'green' : 'orange'}">{listing.status === 'active' ? '在售' : listing.status === 'blocked' ? '已下架' : listing.status === 'appealing' ? '申诉中' : listing.status}</span>
					{#if listing.seller_is_vip}<span class="tag green">VIP</span>{/if}
				</div>
				<h3 style="margin-top:12px"><a href={prefix + '/listings/' + listing.id}>{listing.category} · {listing.spec}</a></h3>
				<div class="meta"><span>{fmtMoney(listing.price, '吨')}</span><span>{fmtQty(listing.quantity, listing.unit)}</span><span>{listing.city}</span></div>
				<div class="meta" style="margin-top:8px"><span>咨询 {listing.inquiries_count}</span><span>浏览 {listing.views}</span><span>发布 {fmtDate(listing.published_at)}</span></div>
				{#if listing.blocked_reason}<div class="notice" style="margin-top:10px">{listing.blocked_reason}</div>{/if}
				<div class="card-foot"><span>{listing.seller_name}</span><a href={prefix + '/listings/' + listing.id}>查看详情 →</a></div>
			</article>
		{:else}
			<div class="empty" style="grid-column:1/-1">还没有发布急售货源。</div>
		{/each}
	</div>

	<div class="section-title"><h2>咨询与意向</h2><span class="tag">{data.inquiries.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>买家</th><th>类型</th><th>内容</th><th>状态</th><th>时间</th></tr></thead>
			<tbody>
				{#each data.inquiries as inquiry}
					<tr>
						<td><strong>{inquiry.listing_category}</strong><br /><small>{inquiry.listing_spec} · {inquiry.listing_city}</small></td>
						<td>{inquiry.buyer_name || '买家'}</td>
						<td><span class="tag {inquiry.kind === 'intent' ? 'orange' : 'gray'}">{inquiry.kind === 'intent' ? '意向' : '咨询'}</span></td>
						<td>{inquiry.message}{#if inquiry.seller_reply}<br /><small>回复：{inquiry.seller_reply}</small>{/if}</td>
						<td>{inquiry.status === 'replied' ? '已回复' : '待回复'}</td>
						<td>{fmtDate(inquiry.created_at)}</td>
					</tr>
				{:else}
					<tr><td colspan="6">暂无咨询。</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>VIP 申请</h2></div>
	{#if data.pendingVip}
		<div class="notice">有一条 VIP 申请待平台审核，审核通过后可获得更多在售额度与更长展示周期。</div>
	{:else}
		<div class="empty">当前没有待审核的 VIP 申请。</div>
	{/if}
</div>
