<script>
	import { fmtDate, fmtMoney, fmtQty } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const prefix = $derived(data.jishouPrefix || '');
	const listing = $derived(data.listing);
	const isSeller = $derived(data.user?.id === listing.seller_id);
</script>

<svelte:head><title>{listing.category} · {listing.spec} · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">CLEARANCE DETAIL</div>
			<h1>{listing.category} · {listing.spec}</h1>
			<p>{listing.city} · {listing.location || '仓库位置待确认'} · 发布 {fmtDate(listing.published_at)}</p>
		</div>
		<a class="btn btn-ghost btn-md" href={prefix + '/listings'}>返回急售区</a>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	{#if listing.images?.length}
		<div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">
			{#each listing.images as image}<a href={image} target="_blank" rel="noopener"><img src={image} alt={listing.category + ' ' + listing.spec} style="width:170px;height:130px;object-fit:cover;border-radius:8px;border:1px solid var(--line)" /></a>{/each}
		</div>
	{/if}

	<div class="tag-row">
		<span class="tag orange">{listing.category}</span>
		{#if listing.price_check === 'low'}<span class="tag red">低价</span>{/if}
		{#if listing.seller_is_vip}<span class="tag green">VIP 卖家</span>{/if}
		<span class="tag">{listing.storage_duration || '库龄待确认'}</span>
		<span class="tag {listing.status === 'active' ? 'green' : 'orange'}">{listing.status === 'active' ? '在售' : listing.status}</span>
	</div>

	<div class="stat-grid" style="margin-top:18px">
		<div class="stat-box"><span class="value">{fmtMoney(listing.price, '吨')}</span><span class="label">急售单价</span></div>
		<div class="stat-box"><span class="value">{fmtQty(listing.quantity, listing.unit)}</span><span class="label">可供数量</span></div>
		<div class="stat-box"><span class="value">{listing.views}</span><span class="label">浏览</span></div>
		<div class="stat-box"><span class="value">{listing.inquiries_count}</span><span class="label">咨询 / 意向</span></div>
	</div>

	<div class="card-grid" style="grid-template-columns:1.2fr .8fr;align-items:start">
		<div>
			<div class="form-card" style="margin-bottom:14px">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">货物说明</h2>
				<p style="margin:0 0 12px;color:var(--ink-2);font-size:12px;line-height:1.8">{listing.description || '卖家未填写详细说明。'}</p>
				<dl class="kv-list">
					<dt>规格</dt><dd>{listing.spec}</dd>
					<dt>材质 / 牌号</dt><dd>{listing.material_grade || '—'}</dd>
					<dt>直径 / 长度</dt><dd>{listing.diameter || '—'} / {listing.length || '—'}</dd>
					<dt>锈蚀</dt><dd>{listing.rust_level || '待确认'} {listing.rust_description || ''}</dd>
					<dt>外观</dt><dd>{listing.shape_description || '待确认'}</dd>
					<dt>可看货</dt><dd>{listing.can_inspect ? '支持看货' : '待确认'}</dd>
					<dt>可小批量试提</dt><dd>{listing.can_small_trial ? '支持' : '待确认'}</dd>
					<dt>质保资料</dt><dd>{listing.has_warranty ? '有' : '无 / 待确认'}</dd>
					<dt>标识</dt><dd>{listing.has_id_mark ? '有' : '无 / 待确认'}</dd>
				</dl>
			</div>

			<div class="form-card">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">价格参考与风险</h2>
				<div class="table-card">
					<table>
						<thead><tr><th>市场参考低</th><th>市场参考高</th><th>参考中位</th><th>偏离</th><th>判断</th></tr></thead>
						<tbody>
							<tr>
								<td>{listing.price_ref_low ?? '—'}</td>
								<td>{listing.price_ref_high ?? '—'}</td>
								<td>{listing.price_ref_mid ?? '—'}</td>
								<td>{listing.price_deviation == null ? '—' : listing.price_deviation + '%'}</td>
								<td>{listing.price_check === 'low' ? '低价，需说明原因' : listing.price_check === 'abnormal' ? '异常，需复核' : '参考范围内'}</td>
							</tr>
						</tbody>
					</table>
				</div>
				{#if listing.price_reason}<div class="notice" style="margin-top:12px">低价原因：{listing.price_reason}</div>{/if}
				<div class="notice blue" style="margin-top:12px">平台只做信息撮合，未对实物做质检；价格、锈蚀和可用性请以现场验货为准。</div>
			</div>
		</div>

		<div>
			<div class="form-card" style="margin-bottom:14px">
				<h2 style="margin:0 0 10px;font-family:'Microsoft YaHei',sans-serif;font-size:18px">卖家信息</h2>
				<dl class="kv-list">
					<dt>卖家</dt><dd>{listing.seller_name}</dd>
					<dt>城市</dt><dd>{listing.seller_city || listing.city}</dd>
					<dt>会员</dt><dd>{listing.seller_is_vip ? 'VIP 卖家' : '普通卖家'}</dd>
					<dt>咨询</dt><dd>{listing.inquiries_count} 条</dd>
					<dt>联系</dt><dd>{listing.contact_count} 次</dd>
				</dl>
				{#if data.user}
					<div class="notice green" style="margin-top:12px">已登录，可直接联系卖家：{listing.contact_phone || listing.seller_phone || '请联系平台'}</div>
					{#if !isSeller}
						<div class="btn-row" style="margin-top:12px">
							<form method="POST" action="?/contact"><button class="btn btn-primary btn-sm" type="submit">记录联系卖家</button></form>
							<form method="POST" action="?/favorite"><button class="btn btn-outline btn-sm" type="submit">{data.favorite ? '取消收藏' : '收藏'}</button></form>
						</div>
						{#if data.contacted}<small style="color:var(--muted)">你已联系过该卖家。</small>{/if}
					{/if}
				{:else}
					<div class="notice" style="margin-top:12px">登录后可查看联系方式并提交咨询。 <a href={prefix + '/auth'}>去登录 →</a></div>
				{/if}
			</div>

			{#if data.user && !isSeller}
				<div class="form-card" style="margin-bottom:14px">
					<h3 style="margin:0 0 10px;color:var(--ink)">留言 / 意向</h3>
					<form method="POST" action="?/inquiry" class="form-grid" style="grid-template-columns:1fr">
						<label class="form-field"><span>类型</span><select name="kind"><option value="message">普通留言</option><option value="intent">采购意向</option></select></label>
						<label class="form-field"><span>数量（吨，意向时填）</span><input name="intentQuantity" type="number" min="0" step="0.01" /></label>
						<label class="form-field"><span>目标单价（元/吨，意向时填）</span><input name="intentPrice" type="number" min="0" step="0.01" /></label>
						<label class="form-field"><span>内容</span><textarea name="message" rows="3" placeholder="说明采购数量、用途、看货时间等" required></textarea></label>
						<div class="form-actions" style="justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">发送给卖家</button></div>
					</form>
				</div>
				<div class="form-card" style="margin-bottom:14px">
					<h3 style="margin:0 0 10px;color:var(--ink)">举报 / 标记存疑</h3>
					<form method="POST" action="?/report" class="form-grid" style="grid-template-columns:1fr">
						<label class="form-field"><span>类型</span><select name="kind"><option value="report">举报</option><option value="doubt">标记信息存疑</option></select></label>
						<label class="form-field"><span>原因</span><input name="reason" placeholder="例如：规格不符、图片存疑" /></label>
						<label class="form-field"><span>补充说明</span><textarea name="detail" rows="2"></textarea></label>
						<div class="form-actions" style="justify-content:flex-start"><button class="btn btn-outline btn-sm" type="submit">提交</button></div>
					</form>
				</div>
			{/if}

			<div class="form-card">
				<h3 style="margin:0 0 10px;color:var(--ink)">下一步</h3>
				<p style="color:var(--muted);font-size:11px;line-height:1.8">建议先确认仓库位置、批次、锈蚀和是否需要开票；急售货源的价格不代表平台质量结论。</p>
				<div class="btn-row">
					<a class="btn btn-primary btn-sm" href={prefix + '/seller'}>卖家中心</a>
					<a class="btn btn-outline btn-sm" href={prefix + '/help'}>查看规则</a>
				</div>
			</div>
		</div>
	</div>

	{#if data.myInquiries?.length}
		<div class="section-title"><h2>我的留言</h2><span class="tag">{data.myInquiries.length} 条</span></div>
		<div class="table-card">
			<table>
				<thead><tr><th>类型</th><th>内容</th><th>卖家回复</th><th>状态</th><th>时间</th></tr></thead>
				<tbody>
					{#each data.myInquiries as item}
						<tr>
							<td>{item.kind === 'intent' ? '采购意向' : '留言'}</td>
							<td>{item.message}{#if item.kind === 'intent'} <br /><small>意向 {item.intent_quantity ?? '—'} 吨，目标价 {item.intent_price ?? '—'} 元/吨</small>{/if}</td>
							<td>{item.seller_reply || '卖家尚未回复'}</td>
							<td>{item.status === 'replied' ? '已回复' : '待回复'}</td>
							<td>{fmtDate(item.created_at)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
