<script>
	import { fmtDate, fmtMoney, fmtQty } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const prefix = $derived(data.jishouPrefix || '');
	const queues = $derived(data.queues);
</script>

<svelte:head><title>运营审核 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">OPERATOR QUEUE</div>
			<h1>运营审核</h1>
			<p>急售申诉、举报、强制下架、VIP 申请和品类价格参考。</p>
		</div>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{queues.blocked.length}</span><span class="label">下架 / 申诉货源</span></div>
		<div class="stat-box"><span class="value">{queues.reports.length}</span><span class="label">待处理举报</span></div>
		<div class="stat-box"><span class="value">{queues.vipRequests.length}</span><span class="label">待审批 VIP</span></div>
		<div class="stat-box"><span class="value">{queues.active.length}</span><span class="label">在售货源</span></div>
	</div>

	<div class="section-title"><h2>申诉货源</h2><span class="tag">{queues.blocked.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>卖家</th><th>状态</th><th>价格</th><th>原因 / 申诉</th><th>操作</th></tr></thead>
			<tbody>
				{#each queues.blocked as listing}
					<tr>
						<td><strong>{listing.category} · {listing.spec}</strong><br /><small>{listing.city} · {listing.location}</small></td><td>{listing.seller_name}</td><td><span class="tag orange">{listing.status === 'appealing' ? '申诉中' : '已拦截'}</span></td><td>{fmtMoney(listing.price, '吨')}</td><td>{listing.blocked_reason || '—'}<br /><small>{listing.appeal_text || ''}</small></td>
						<td>
							{#if listing.status === 'appealing'}
								<div class="btn-row"><form method="POST" action="?/approveAppeal"><input type="hidden" name="id" value={listing.id} /><button class="btn btn-primary btn-sm" type="submit">通过申诉</button></form></div>
								<form method="POST" action="?/rejectAppeal" style="margin-top:6px"><input type="hidden" name="id" value={listing.id} /><input name="note" placeholder="驳回说明" style="width:150px" /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form>
							{:else}<span class="tag gray">待卖家申诉</span>{/if}
						</td>
					</tr>
				{:else}<tr><td colspan="6">暂无下架或申诉货源。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>在售货源 · 强制下架</h2><span class="tag">{queues.active.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>卖家</th><th>价格</th><th>数量</th><th>操作</th></tr></thead>
			<tbody>
				{#each queues.active as listing}
					<tr>
						<td><strong>{listing.category} · {listing.spec}</strong><br /><small>{listing.city} · {listing.location}</small></td><td>{listing.seller_name}</td><td>{fmtMoney(listing.price, '吨')}</td><td>{fmtQty(listing.quantity, listing.unit)}</td>
						<td><form method="POST" action="?/offline" class="btn-row"><input type="hidden" name="id" value={listing.id} /><input name="reason" placeholder="下架原因" style="width:150px" required /><button class="btn btn-danger btn-sm" type="submit">强制下架</button></form></td>
					</tr>
				{:else}<tr><td colspan="5">暂无在售货源。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待处理举报</h2><span class="tag">{queues.reports.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>货源</th><th>举报人</th><th>类型</th><th>原因 / 说明</th><th>处理</th></tr></thead>
			<tbody>
				{#each queues.reports as report}
					<tr>
						<td><strong>{report.listing_category} · {report.listing_spec}</strong><br /><small>{report.listing_city}</small></td><td>{report.reporter_name}</td><td><span class="tag {report.kind === 'report' ? 'red' : 'gray'}">{report.kind === 'report' ? '举报' : '存疑'}</span></td><td>{report.reason}<br /><small>{report.detail}</small></td>
						<td>
							<form method="POST" action="?/resolveReport" class="btn-row"><input type="hidden" name="id" value={report.id} /><input type="hidden" name="action" value="confirm" /><input name="points" type="number" min="1" max="30" value="12" style="width:60px" /><input name="note" placeholder="处理说明" style="width:120px" /><button class="btn btn-primary btn-sm" type="submit">核验成立</button></form>
							<form method="POST" action="?/resolveReport" style="margin-top:6px"><input type="hidden" name="id" value={report.id} /><input type="hidden" name="action" value="dismiss" /><input name="note" placeholder="驳回说明" /><button class="btn btn-outline btn-sm" type="submit">驳回</button></form>
						</td>
					</tr>
				{:else}<tr><td colspan="5">暂无待处理举报。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>VIP 申请</h2><span class="tag">{queues.vipRequests.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>卖家</th><th>申请说明</th><th>时间</th><th>操作</th></tr></thead>
			<tbody>
				{#each queues.vipRequests as request}
					<tr>
						<td>{request.seller_id}</td><td>{request.note || '—'}</td><td>{fmtDate(request.created_at)}</td>
						<td>
							<form method="POST" action="?/approveVip"><input type="hidden" name="id" value={request.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form>
							<form method="POST" action="?/rejectVip" class="btn-row" style="margin-top:6px"><input type="hidden" name="id" value={request.id} /><input name="note" placeholder="驳回说明" style="width:120px" /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form>
						</td>
					</tr>
				{:else}<tr><td colspan="4">暂无待审批 VIP 申请。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>卖家违规记录</h2></div>
	<div class="form-card">
		<form method="POST" action="?/addViolation" class="form-grid" style="grid-template-columns:1.4fr 1fr 90px auto;align-items:end">
			<label class="form-field"><span>卖家</span><select name="sellerId" required><option value="">请选择卖家</option>{#each queues.sellers || [] as seller}<option value={seller.id}>{seller.name || seller.phone || seller.id}{seller.city ? ' · ' + seller.city : ''}</option>{/each}</select></label>
			<label class="form-field"><span>违规原因</span><input name="reason" placeholder="例如：描述与实物不符" required /></label>
			<label class="form-field"><span>扣分</span><input name="points" type="number" min="1" max="30" value="10" /></label>
			<button class="btn btn-danger btn-sm" type="submit" style="height:38px">记录违规</button>
		</form>
	</div>

	<div class="section-title"><h2>价格参考区间</h2><span class="tag">{queues.priceRules.length} 类</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>品类</th><th>市场低</th><th>市场高</th><th>可解释比例</th><th>更新</th></tr></thead>
			<tbody>
				{#each queues.priceRules as rule}
					<tr>
						<td>{rule.category}</td>
						<td colspan="4">
							<form method="POST" action="?/updatePriceRule" class="btn-row">
								<input type="hidden" name="id" value={rule.id} />
								<input name="market_low" type="number" value={rule.market_low} style="width:80px" />
								<input name="market_high" type="number" value={rule.market_high} style="width:80px" />
								<input name="explainable_ratio" type="number" step="0.01" value={rule.explainable_ratio} style="width:70px" />
								<input name="note" value={rule.note || ''} placeholder="规则说明" style="width:140px" />
								<button class="btn btn-primary btn-sm" type="submit">保存并重核</button>
							</form>
						</td>
					</tr>
				{:else}<tr><td colspan="5">暂无价格参考。</td></tr>{/each}
			</tbody>
		</table>
	</div>
</div>
