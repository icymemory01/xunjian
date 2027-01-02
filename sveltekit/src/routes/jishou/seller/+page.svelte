<script>
	import { fmtDate, fmtMoney, fmtQty } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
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
			<p>管理急售货源、查看咨询、回复买家、提交申诉和 VIP 申请。</p>
		</div>
		<a class="btn btn-primary btn-md" href={prefix + '/publish'}>发布急售</a>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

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
					<span class="tag {listing.status === 'active' ? 'green' : 'orange'}">{listing.status === 'active' ? '在售' : listing.status === 'blocked' ? '已拦截' : listing.status === 'appealing' ? '申诉中' : listing.status === 'offline' ? '已下架' : listing.status === 'expired' ? '已过期' : listing.status}</span>
					{#if listing.seller_is_vip}<span class="tag green">VIP</span>{/if}
				</div>
				<h3 style="margin-top:12px"><a href={prefix + '/listings/' + listing.id}>{listing.category} · {listing.spec}</a></h3>
				<div class="meta"><span>{fmtMoney(listing.price, '吨')}</span><span>{fmtQty(listing.quantity, listing.unit)}</span><span>{listing.city}</span></div>
				<div class="meta" style="margin-top:8px"><span>咨询 {listing.inquiries_count}</span><span>浏览 {listing.views}</span><span>发布 {fmtDate(listing.published_at)}</span></div>
				{#if listing.blocked_reason}<div class="notice" style="margin-top:10px">{listing.blocked_reason}</div>{/if}
				{#if listing.appeal_text}<div class="notice blue" style="margin-top:10px">申诉：{listing.appeal_text}</div>{/if}
				{#if listing.status === 'active'}
					<div class="btn-row" style="margin-top:10px"><form method="POST" action="?/offline"><input type="hidden" name="listingId" value={listing.id} /><button class="btn btn-outline btn-sm" type="submit">下架</button></form></div>
				{:else if listing.status === 'blocked'}
					<form method="POST" action="?/appeal" class="form-grid" style="grid-template-columns:1fr;margin-top:10px">
						<input type="hidden" name="listingId" value={listing.id} />
						<label class="form-field"><span>申诉说明（至少 10 字）</span><textarea name="message" rows="2" placeholder="说明低价原因、货源来源、批次与验货条件" required></textarea></label>
						<button class="btn btn-primary btn-sm" type="submit">提交申诉</button>
					</form>
				{:else if listing.status === 'offline' || listing.status === 'expired'}
					<div class="btn-row" style="margin-top:10px"><form method="POST" action="?/renew"><input type="hidden" name="listingId" value={listing.id} /><button class="btn btn-primary btn-sm" type="submit">重新上架 / 续期</button></form></div>
				{/if}
				<div class="card-foot"><span>{listing.seller_name}</span><span class="btn-row"><a href={prefix + '/listings/' + listing.id + '/edit'}>编辑</a><a href={prefix + '/listings/' + listing.id}>查看详情 →</a></span></div>
			</article>
		{:else}
			<div class="empty" style="grid-column:1/-1">还没有发布急售货源。</div>
		{/each}
	</div>

	<div class="section-title"><h2>咨询与意向</h2><span class="tag">{data.inquiries.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>买家</th><th>类型</th><th>内容</th><th>状态 / 回复</th><th>时间</th></tr></thead>
			<tbody>
				{#each data.inquiries as inquiry}
					<tr>
						<td><strong>{inquiry.listing_category}</strong><br /><small>{inquiry.listing_spec} · {inquiry.listing_city}</small></td>
						<td>{inquiry.buyer_name || '买家'}</td>
						<td><span class="tag {inquiry.kind === 'intent' ? 'orange' : 'gray'}">{inquiry.kind === 'intent' ? '意向' : '咨询'}</span></td>
						<td>{inquiry.message}{#if inquiry.kind === 'intent'}<br /><small>数量 {inquiry.intent_quantity ?? '—'} 吨，目标价 {inquiry.intent_price ?? '—'} 元/吨</small>{/if}</td>
						<td>
							{#if inquiry.seller_reply}<small>已回复：{inquiry.seller_reply}</small>{/if}
							<form method="POST" action="?/replyInquiry" class="btn-row" style="margin-top:6px">
								<input type="hidden" name="id" value={inquiry.id} />
								<input name="reply" placeholder="回复买家" style="width:150px" required />
								<button class="btn btn-primary btn-sm" type="submit">回复</button>
							</form>
						</td>
						<td>{fmtDate(inquiry.created_at)}</td>
					</tr>
				{:else}
					<tr><td colspan="6">暂无咨询。</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>卖家信用记录</h2><span class="tag">{data.creditEvents?.length || 0} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>类型</th><th>扣分</th><th>说明</th><th>时间</th></tr></thead>
			<tbody>
				{#each data.creditEvents || [] as event}
					<tr><td><span class="tag orange">{event.type === 'violation' ? '违规' : event.type}</span></td><td>{event.points}</td><td>{event.detail}</td><td>{fmtDate(event.created_at)}</td></tr>
				{:else}<tr><td colspan="4">暂无信用记录。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>VIP 信息服务</h2></div>
	{#if data.pendingVip}
		<div class="notice">有一条 VIP 申请待平台审核，审核通过后可获得更多在售额度与更长展示周期。</div>
	{:else}
		<div class="form-card">
			<p style="margin:0 0 10px;color:var(--muted);font-size:12px;line-height:1.8">VIP 为信息服务：优先展示、更多同时在售货源、更长展示周期和数据统计；不收取交易佣金、保证金，不提供资金托管。由平台运营确认后开通。</p>
			<form method="POST" action="?/vipApply" class="form-grid" style="grid-template-columns:1fr 1fr;align-items:end">
				<label class="form-field"><span>申请说明</span><input name="note" placeholder="说明经营品类、城市和预计发布量" /></label>
				<button class="btn btn-primary btn-sm" type="submit" style="height:38px">申请 VIP</button>
			</form>
		</div>
	{/if}
</div>
