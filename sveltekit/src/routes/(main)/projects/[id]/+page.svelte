<script>
	import { fmtDate, fmtMoney, fmtQty, projectRemaining } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const project = $derived(data.project);
	const canDelete = $derived(Boolean(data.user && (data.user.isAdmin || (data.user.workspaceId && project.ownerId === data.user.workspaceId && !project.verified && project.createdByUser))));
	const riskLabel = { low: '低安全', medium: '一般安全', high: '高安全' };
</script>

<svelte:head><title>{project.name} · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">PROJECT DETAIL</div>
			<h1>{project.name}</h1>
			<p>{project.description || '项目描述待补充。'}</p>
		</div>
		<div class="btn-row">
			<a class="btn btn-ghost btn-md" href="/projects">返回项目大厅</a>
			{#if canDelete}<form method="POST" action="?/deleteProject"><button class="btn btn-danger btn-md" type="submit">移除项目</button></form>{/if}
		</div>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<div class="tag-row">
		<span class="tag">{project.city} · {project.district}</span>
		<span class="tag">{project.stage}</span>
		<span class="tag orange">{project.procurementType === 'urgent' ? '急售采购' : '普通采购'}</span>
		<span class="tag">{riskLabel[project.riskLevel] || '一般安全'}</span>
		{#if project.verified}<span class="tag green">标书已核验</span>{:else}<span class="tag gray">待核验</span>{/if}
		{#if project.hot}<span class="tag red">火热</span>{/if}
	</div>

	<div class="stat-grid" style="margin-top:20px">
		<div class="stat-box"><span class="value">¥{project.budgetWan} 万</span><span class="label">项目预算</span></div>
		<div class="stat-box"><span class="value">{project.materials?.length || 0}</span><span class="label">材料需求项</span></div>
		<div class="stat-box"><span class="value">{fmtQty(projectRemaining(project))}</span><span class="label">待匹配总量</span></div>
		<div class="stat-box"><span class="value">{fmtDate(project.deadline)}</span><span class="label">截止日期</span></div>
	</div>

	<div class="card-grid" style="grid-template-columns:1.25fr .75fr;align-items:start">
		<div class="form-card">
			<div class="section-title" style="margin-top:0"><h2>材料需求与匹配</h2><span class="tag">{project.materials?.length || 0} 项</span></div>
			{#each project.materials || [] as material}
				<article class="svelte-card" style="margin-bottom:14px">
					<div class="tag-row">
						<span class="tag orange">{material.category}</span>
						<span class="tag gray">{material.spec}</span>
					</div>
					<h3 style="margin-top:10px">{material.category} · {material.spec}</h3>
					<div class="meta">
						<span>需求 <strong>{fmtQty(material.quantity, material.unit)}</strong></span>
						<span>已锁定 <strong>{fmtQty(material.locked || 0, material.unit)}</strong></span>
						<span>目标单价 <strong>{fmtMoney(material.targetPrice, material.unit)}</strong></span>
					</div>
					{#if data.canManage}<div class="btn-row" style="margin-top:8px"><a class="btn btn-outline btn-sm" href={'/projects/' + project.id + '/sms/' + material.id}>短信通知供应商</a></div>{/if}
					<div class="material-list" style="margin-top:12px">
						{#each data.matched[material.id] || [] as offer}
							<div class="material-item">
								<div><strong>{offer.supplierName}</strong><small>{offer.spec} · 质量 {offer.qualityGrade} · {offer.listingType === 'urgent' ? '急售' : '常规'}</small></div>
								<div style="text-align:right"><strong>{fmtMoney(offer.price, material.unit)}</strong><small>可供 {fmtQty(offer.capacity, material.unit)}</small></div>
							</div>
							{#if data.user?.role === 'enterprise'}
								<form method="POST" action="?/quote" class="form-grid" style="grid-template-columns:repeat(4,1fr);margin:8px 0 14px">
									<input type="hidden" name="materialId" value={material.id} />
									<input type="hidden" name="supplierId" value={offer.supplierId} />
									<input type="hidden" name="offerId" value={offer.id} />
									<label class="form-field"><span>报价数量</span><input name="quantity" type="number" min="0.01" step="0.01" value={Math.max(0, (material.quantity || 0) - (material.locked || 0))} required /></label>
									<label class="form-field"><span>报价单价</span><input name="price" type="number" min="0.01" step="0.01" value={offer.price} required /></label>
									<label class="form-field"><span>交期（天）</span><input name="leadDays" type="number" min="0" step="1" value={offer.leadDays || 7} required /></label>
									<label class="form-field"><span>备注</span><input name="note" placeholder="分批 / 含运费等" /></label>
									<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-outline btn-sm" type="submit">提交报价</button></div>
								</form>
							{/if}
							{#if data.canManage}
								<form method="POST" action="?/lockSupply" class="form-grid" style="grid-template-columns:repeat(4,1fr);margin:8px 0 14px">
									<input type="hidden" name="materialId" value={material.id} />
									<input type="hidden" name="supplierId" value={offer.supplierId} />
									<input type="hidden" name="offerId" value={offer.id} />
									<label class="form-field"><span>锁定数量</span><input name="quantity" type="number" min="0.01" step="0.01" value={Math.min(Math.max(0, (material.quantity || 0) - (material.locked || 0)), offer.capacity || 0)} required /></label>
									<label class="form-field"><span>锁定单价</span><input name="price" type="number" min="0.01" step="0.01" value={offer.price} required /></label>
									<label class="form-field"><span>交期（天）</span><input name="days" type="number" min="0" step="1" value={offer.leadDays || 7} required /></label>
									<label class="form-field"><span>备注</span><input name="note" placeholder="进场安排" /></label>
									<div class="form-actions" style="grid-column:1/-1;justify-content:flex-start"><button class="btn btn-primary btn-sm" type="submit">确认锁定供货</button></div>
								</form>
							{/if}
						{:else}
							<div class="empty" style="padding:14px">暂无匹配的已核验货源。</div>
						{/each}
					</div>
				</article>
			{/each}
		</div>

		<div>
			<div class="form-card" style="margin-bottom:14px">
				<div class="eyebrow">PROJECT INFO</div>
				<h2 style="margin:0 0 8px;font-family:'Microsoft YaHei',sans-serif;font-size:17px">项目信息</h2>
				<dl class="kv-list">
					<dt>项目方</dt><dd>{project.ownerName || '—'}</dd>
					<dt>状态</dt><dd>{project.verified ? '已核验' : '待核验'}</dd>
					<dt>预算</dt><dd>¥{project.budgetWan} 万</dd>
					<dt>发布</dt><dd>{fmtDate(project.publishedAt || project.createdAt)}</dd>
					<dt>截止</dt><dd>{fmtDate(project.deadline)}</dd>
					<dt>采购通道</dt><dd>{project.procurementType === 'urgent' ? '急售采购' : '普通采购'}</dd>
					{#if project.bidFiles?.length}<dt>标书附件</dt><dd>{#each project.bidFiles as file}<a href={file.url} target="_blank" rel="noopener">{file.originalName || '附件'}</a><br />{/each}</dd>{/if}
				</dl>
			</div>

			<div class="form-card" style="margin-bottom:14px">
				<h3 style="margin:0 0 8px;color:var(--ink)">收到的报价 <span class="tag">{data.quotes.length}</span></h3>
				{#each data.quotes as quote}
					<div class="credit-line" style="border-bottom:1px solid var(--line);padding:8px 0">
						<div><strong>{data.supplierMap[quote.supplierId]?.name || '供应商'}</strong><small style="display:block;color:var(--muted);font-size:10px">{quote.spec || ''} · {quote.listingType === 'urgent' ? '急售' : '常规'} · {fmtMoney(quote.price, quote.unit)}</small></div>
						<span class="tag {quote.listingType === 'urgent' ? 'orange' : ''}">{quote.qualityGrade || 'B'}</span>
					</div>
				{:else}
					<div class="empty" style="padding:16px">还没有收到报价。</div>
				{/each}
			</div>

			<div class="form-card">
				<h3 style="margin:0 0 8px;color:var(--ink)">锁定进度</h3>
				{#each data.deals as deal}
					<div class="credit-line" style="padding:8px 0">
						<div><strong>{data.supplierMap[deal.supplierId]?.name || '供应商'}</strong><small style="display:block;color:var(--muted);font-size:10px">锁定 {fmtQty(deal.quantity)} · {fmtMoney(deal.unitPrice)}</small></div>
						<span class="tag green">已锁定</span>
					</div>
				{:else}
					<div class="empty" style="padding:16px">尚未锁定供货。</div>
				{/each}
			</div>
		</div>
	</div>
</div>
