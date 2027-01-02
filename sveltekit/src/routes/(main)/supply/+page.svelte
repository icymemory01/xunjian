<script>
	import { fmtMoney, fmtQty, truncate } from '#lib/format.js';
	import XUNJIAN from '#lib/data.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const typeLabel = { normal: '常规供货', urgent: '急售 / 急出' };
</script>

<svelte:head><title>货源大厅 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">SUPPLY HALL</div>
			<h1>货源大厅</h1>
			<p>展示通过人工核验的常规供货与急售货源。常规项目只匹配常规货源，急售采购项目只匹配急售货源；高安全项目自动屏蔽急售与经济型货源。</p>
		</div>
		<a class="btn btn-primary btn-md" href="/publish">发布项目需求</a>
	</div>

	<form class="filter-row" method="GET">
		<input name="q" type="search" value={data.filters.q} placeholder="搜索材料、规格、供应商..." />
		<select name="city" aria-label="城市">
			<option value="">全部城市</option>
			{#each data.cities as city}<option value={city} selected={data.filters.city === city}>{city}</option>{/each}
		</select>
		<select name="category" aria-label="材料">
			<option value="">全部材料</option>
			{#each data.categories as category}<option value={category} selected={data.filters.category === category}>{category}</option>{/each}
		</select>
		<select name="listingType" aria-label="货源类型">
			<option value="">全部货源</option>
			<option value="normal" selected={data.filters.listingType === 'normal'}>常规供货</option>
			<option value="urgent" selected={data.filters.listingType === 'urgent'}>急售 / 急出</option>
		</select>
		<select name="qualityGrade" aria-label="质量等级">
			<option value="">全部质量</option>
			<option value="A" selected={data.filters.qualityGrade === 'A'}>A 优质</option>
			<option value="B" selected={data.filters.qualityGrade === 'B'}>B 合格</option>
			<option value="C" selected={data.filters.qualityGrade === 'C'}>C 经济型</option>
		</select>
		{#if data.filters.supplier}<input type="hidden" name="supplier" value={data.filters.supplier} />{/if}
		<button class="btn btn-primary btn-sm" type="submit">筛选</button>
		<a class="btn btn-ghost btn-sm" href="/supply">重置</a>
	</form>

	<div class="section-title"><h2>共 {data.offers.length} 条货源</h2><span class="tag">{data.offers.length} 条结果</span></div>

	<div class="card-grid">
		{#each data.offers as offer}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag orange">{typeLabel[offer.listingType] || '常规供货'}</span>
					<span class="tag green">已核验</span>
					<span class="tag">质量 {offer.qualityGrade || 'B'}</span>
					{#if offer.urgentReason}<span class="tag red">{offer.urgentReason}</span>{/if}
				</div>
				<h3 style="margin-top:12px">{offer.category}</h3>
				<p><strong>{offer.spec}</strong> · {offer.supplierName}</p>
				<p>{truncate(offer.note || offer.usageNote || '常规供货，支持按项目需求沟通交期。', 86)}</p>
				<div class="meta">
					<span>报价 <strong>{fmtMoney(offer.price, XUNJIAN.catalog[offer.category]?.unit || '')}</strong></span>
					<span>可供 <strong>{fmtQty(offer.capacity, XUNJIAN.catalog[offer.category]?.unit || '')}</strong></span>
				</div>
				<div class="meta" style="margin-top:8px">
					<span>{offer.supplierCity} · {offer.supplierDistrict}</span>
					<span>交期 {offer.leadDays || '—'} 天</span>
				</div>
				<div class="card-foot">
					<span>{offer.batchNo || '批次待确认'}</span>
					<a href={'/supply?supplier=' + offer.supplierId}>查看该供应商 →</a>
				</div>
			</article>
		{:else}
			<div class="empty" style="grid-column:1/-1">没有符合条件的货源。</div>
		{/each}
	</div>
</div>
