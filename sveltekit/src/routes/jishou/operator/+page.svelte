<script>
	import { fmtDate, fmtMoney, fmtQty } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const prefix = $derived(data.jishouPrefix || '');
	const queues = $derived(data.queues);
</script>

<svelte:head><title>运营审核 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">OPERATOR QUEUE</div>
			<h1>运营审核</h1>
			<p>急售下架 / 申诉、举报、VIP 申请和品类价格参考。当前为只读审核队列。</p>
		</div>
	</div>

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{queues.blocked.length}</span><span class="label">下架 / 申诉货源</span></div>
		<div class="stat-box"><span class="value">{queues.reports.length}</span><span class="label">待处理举报</span></div>
		<div class="stat-box"><span class="value">{queues.vipRequests.length}</span><span class="label">待审批 VIP</span></div>
		<div class="stat-box"><span class="value">{queues.priceRules.length}</span><span class="label">价格参考品类</span></div>
	</div>

	<div class="section-title"><h2>下架 / 申诉货源</h2><span class="tag">{queues.blocked.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>卖家</th><th>状态</th><th>价格</th><th>数量</th><th>原因 / 申诉</th></tr></thead>
			<tbody>
				{#each queues.blocked as listing}
					<tr><td><strong>{listing.category} · {listing.spec}</strong><br /><small>{listing.city} · {listing.location}</small></td><td>{listing.seller_name}</td><td><span class="tag orange">{listing.status === 'appealing' ? '申诉中' : '已下架'}</span></td><td>{fmtMoney(listing.price, '吨')}</td><td>{fmtQty(listing.quantity, listing.unit)}</td><td>{listing.blocked_reason || '—'}<br /><small>{listing.appeal_text || ''}</small></td></tr>
				{:else}<tr><td colspan="6">暂无下架或申诉货源。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待处理举报</h2><span class="tag">{queues.reports.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>举报人</th><th>类型</th><th>原因 / 说明</th><th>时间</th></tr></thead>
			<tbody>
				{#each queues.reports as report}
					<tr><td><strong>{report.listing_category} · {report.listing_spec}</strong><br /><small>{report.listing_city}</small></td><td>{report.reporter_name}</td><td><span class="tag {report.kind === 'report' ? 'red' : 'gray'}">{report.kind === 'report' ? '举报' : '疑问'}</span></td><td>{report.reason}<br /><small>{report.detail}</small></td><td>{fmtDate(report.created_at)}</td></tr>
				{:else}<tr><td colspan="5">暂无待处理举报。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>VIP 申请</h2><span class="tag">{queues.vipRequests.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>卖家</th><th>申请说明</th><th>时间</th></tr></thead>
			<tbody>
				{#each queues.vipRequests as request}
					<tr><td>{request.seller_id}</td><td>{request.note || '—'}</td><td>{fmtDate(request.created_at)}</td></tr>
				{:else}<tr><td colspan="3">暂无待审批 VIP 申请。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>价格参考区间</h2><span class="tag">{queues.priceRules.length} 类</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>品类</th><th>市场低</th><th>市场高</th><th>低于市场价可解释比例</th><th>备注</th></tr></thead>
			<tbody>
				{#each queues.priceRules as rule}
					<tr><td>{rule.category}</td><td>{rule.market_low}</td><td>{rule.market_high}</td><td>{rule.explainable_ratio}</td><td>{rule.note || '—'}</td></tr>
				{:else}<tr><td colspan="5">暂无价格参考。</td></tr>{/each}
			</tbody>
		</table>
	</div>
</div>
