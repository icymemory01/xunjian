<script>
	import { fmtDate, fmtMoney, fmtQty } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const prefix = $derived(data.jishouPrefix || '');
</script>

<svelte:head><title>急售货源 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">CLEARANCE LISTINGS</div>
			<h1>急售货源</h1>
			<p>钢材尾货、余料与旧库存。请先核对规格、锈蚀、批次和用途，再决定是否现场看货。</p>
		</div>
		<a class="btn btn-primary btn-md" href={prefix + '/publish'}>发布急售</a>
	</div>

	<form class="filter-row" method="GET">
		<input name="q" type="search" value={data.filters.q} placeholder="搜索材料、规格、城市、仓库..." />
		<select name="city" aria-label="城市">
			<option value="">全部城市</option>
			{#each data.stats.cities as item}<option value={item.city} selected={data.filters.city === item.city}>{item.city}</option>{/each}
		</select>
		<select name="category" aria-label="品类">
			<option value="">全部品类</option>
			{#each data.stats.categories as item}<option value={item.category} selected={data.filters.category === item.category}>{item.category}</option>{/each}
		</select>
		<select name="sort" aria-label="排序">
			<option value="">最新发布</option>
			<option value="price_asc" selected={data.filters.sort === 'price_asc'}>价格从低到高</option>
			<option value="price_desc" selected={data.filters.sort === 'price_desc'}>价格从高到低</option>
			<option value="quantity_desc" selected={data.filters.sort === 'quantity_desc'}>数量从大到小</option>
		</select>
		<input name="minPrice" type="number" value={data.filters.minPrice} placeholder="最低价" style="width:90px" />
		<input name="maxPrice" type="number" value={data.filters.maxPrice} placeholder="最高价" style="width:90px" />
		<button class="btn btn-primary btn-sm" type="submit">筛选</button>
		<a class="btn btn-ghost btn-sm" href={prefix + '/listings'}>重置</a>
	</form>

	<div class="section-title"><h2>共 {data.listings.length} 条在售货源</h2><span class="tag">{data.listings.length} 条结果</span></div>

	<div class="card-grid">
		{#each data.listings as listing}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag orange">{listing.category}</span>
					{#if listing.price_check === 'low'}<span class="tag red">低价</span>{/if}
					{#if listing.seller_is_vip}<span class="tag green">VIP</span>{/if}
					<span class="tag">{listing.storage_duration || '库龄未填'}</span>
				</div>
				<h3 style="margin-top:12px"><a href={prefix + '/listings/' + listing.id}>{listing.category} · {listing.spec}</a></h3>
				<p>{listing.city} · {listing.location || '仓库位置待确认'}</p>
				<div class="meta">
					<span><strong>{fmtMoney(listing.price, '吨')}</strong></span>
					<span>数量 <strong>{fmtQty(listing.quantity, listing.unit)}</strong></span>
					<span>咨询 <strong>{listing.inquiries_count}</strong></span>
				</div>
				<div class="meta" style="margin-top:8px">
					<span>锈蚀：{listing.rust_level || '待确认'}</span>
					<span>可看货：{listing.can_inspect ? '支持' : '待确认'}</span>
				</div>
				<div class="card-foot">
					<span>{listing.seller_name} · {fmtDate(listing.published_at)}</span>
					<a href={prefix + '/listings/' + listing.id}>查看详情 →</a>
				</div>
			</article>
		{:else}
			<div class="empty" style="grid-column:1/-1">没有符合条件的急售货源。</div>
		{/each}
	</div>
</div>
