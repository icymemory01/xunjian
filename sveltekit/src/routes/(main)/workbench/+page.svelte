<script>
	import { fmtDate, fmtNumber, fmtQty } from '#lib/format.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const dashboard = $derived(data.dashboard);
</script>

<svelte:head><title>平台工作台 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">OPERATIONS</div>
			<h1>平台工作台</h1>
			<p>项目核验、企业审核、货源审核、信用线索和急售运营队列。</p>
		</div>
		<a class="btn btn-outline btn-md" href="/workbench/chamber">商会公告导入</a>
	</div>

	{#if form?.message}<div class="flash success">{form.message}</div>{/if}
	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{fmtNumber(dashboard.projects.verified)}</span><span class="label">已核验项目</span></div>
		<div class="stat-box"><span class="value">{fmtNumber(dashboard.suppliers.verified)}</span><span class="label">已核验供应商</span></div>
		<div class="stat-box"><span class="value">{fmtNumber(dashboard.urgent.active || 0)}</span><span class="label">急售在售</span></div>
		<div class="stat-box"><span class="value">{fmtNumber(data.openReports)}</span><span class="label">待处理举报</span></div>
	</div>

	<div class="card-grid four">
		<article class="svelte-card"><h3>项目审核</h3><p>待核验 {data.pendingProjects.length} 个</p></article>
		<article class="svelte-card"><h3>供应商审核</h3><p>待核验 {data.pendingSuppliers.length} 家</p></article>
		<article class="svelte-card"><h3>货源审核</h3><p>待审核 {data.pendingOffers.length} 条</p></article>
		<article class="svelte-card"><h3>信用线索</h3><p>待核验 {data.pendingCredit.length} 条</p></article>
		<article class="svelte-card"><h3>企业审核</h3><p>待审核 / 评级 {data.pendingEnterprises.length} 家</p></article>
		<article class="svelte-card"><h3>管理员申请</h3><p>待审批 {data.pendingAdminRequests.length} 人</p></article>
		<article class="svelte-card"><h3>急售运营</h3><p>在售 {data.urgent.active || 0} / 下架 {data.urgent.blocked || 0} / 申诉 {data.urgent.appealing || 0}</p></article>
		<article class="svelte-card"><h3>VIP 申请</h3><p>待审批 {data.pendingVip} 条</p></article>
	</div>

	<div class="section-title"><h2>待核验项目</h2><span class="tag">{data.pendingProjects.length} 个</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>项目</th><th>项目方</th><th>城市</th><th>预算</th><th>采购通道</th><th>提交时间</th><th>操作</th></tr></thead>
			<tbody>
				{#each data.pendingProjects as project}
					<tr>
						<td><strong>{project.name}</strong></td><td>{project.ownerName || '—'}</td><td>{project.city} · {project.district}</td><td>¥{project.budgetWan} 万</td><td>{project.procurementType === 'urgent' ? '急售采购' : '普通采购'}</td><td>{fmtDate(project.createdAt)}</td>
						<td><div class="btn-row"><form method="POST" action="?/approveProject"><input type="hidden" name="id" value={project.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectProject"><input type="hidden" name="id" value={project.id} /><button class="btn btn-danger btn-sm" type="submit">移除</button></form></div></td>
					</tr>
				{:else}<tr><td colspan="7">暂无待核验项目。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待核验供应商</h2><span class="tag">{data.pendingSuppliers.length} 家</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>供应商</th><th>城市</th><th>资质</th><th>可供品类</th><th>操作</th></tr></thead>
			<tbody>
				{#each data.pendingSuppliers as supplier}
					<tr>
						<td><strong>{supplier.name}</strong><br /><small>{supplier.licenseNo || '—'}</small></td>
						<td>{supplier.city} · {supplier.district || '—'}</td>
						<td>{(supplier.qualifications || []).join(' / ') || '—'}</td>
						<td>{(supplier.offers || []).length} 项</td>
						<td><div class="btn-row"><form method="POST" action="?/approveSupplier"><input type="hidden" name="id" value={supplier.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectSupplier"><input type="hidden" name="id" value={supplier.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div></td>
					</tr>
				{:else}<tr><td colspan="5">暂无待核验供应商。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待审核企业</h2><span class="tag">{data.pendingEnterprises.length} 家</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>企业</th><th>统一社会信用代码</th><th>城市</th><th>状态</th><th>评级 / 审核</th></tr></thead>
			<tbody>
				{#each data.pendingEnterprises as enterprise}
					<tr>
						<td><strong>{enterprise.name}</strong></td><td>{enterprise.credit_code}</td><td>{enterprise.city || '—'}</td><td><span class="tag orange">{enterprise.status}</span></td>
						<td>
							<form method="POST" action="?/approveEnterprise" class="btn-row">
								<input type="hidden" name="id" value={enterprise.id} />
								<input name="creditGrade" placeholder="等级 A/B/C" value={enterprise.credit_grade || ''} style="width:90px" />
								<input name="creditScore" type="number" min="0" max="100" placeholder="信用分" value={enterprise.credit_score ?? ''} style="width:80px" />
								<input name="reviewNote" placeholder="审核备注" style="width:120px" />
								<button class="btn btn-primary btn-sm" type="submit">通过</button>
							</form>
							<form method="POST" action="?/rejectEnterprise" style="margin-top:6px"><input type="hidden" name="id" value={enterprise.id} /><input name="reviewNote" placeholder="驳回原因" style="width:180px" /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form>
						</td>
					</tr>
				{:else}<tr><td colspan="5">暂无待审核企业。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待审核货源</h2><span class="tag">{data.pendingOffers.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>供应商</th><th>材料</th><th>规格</th><th>价格</th><th>可供</th><th>审核状态</th><th>操作</th></tr></thead>
			<tbody>
				{#each data.pendingOffers as offer}
					<tr>
						<td><strong>{offer.supplierName}</strong></td><td>{offer.category}</td><td>{offer.spec}</td><td>¥{offer.price}</td><td>{fmtQty(offer.capacity)}</td><td><span class="tag orange">{offer.reviewStatus === 'rejected' ? '已驳回' : '待审核'}</span></td>
						<td><div class="btn-row"><form method="POST" action="?/approveOffer"><input type="hidden" name="supplierId" value={offer.supplierId} /><input type="hidden" name="offerId" value={offer.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectOffer"><input type="hidden" name="supplierId" value={offer.supplierId} /><input type="hidden" name="offerId" value={offer.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div></td>
					</tr>
				{:else}<tr><td colspan="7">暂无待审核货源。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待核验信用线索</h2><span class="tag">{data.pendingCredit.length} 条</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>企业</th><th>类型</th><th>说明</th><th>提交时间</th><th>操作</th></tr></thead>
			<tbody>
				{#each data.pendingCredit as submission}
					<tr>
						<td><strong>{submission.companyId}</strong></td><td>{submission.type || '线索'}</td><td>{submission.description || '—'}</td><td>{fmtDate(submission.createdAt)}</td>
						<td><div class="btn-row"><form method="POST" action="?/verifyCredit"><input type="hidden" name="id" value={submission.id} /><button class="btn btn-primary btn-sm" type="submit">已核验</button></form><form method="POST" action="?/rejectCredit"><input type="hidden" name="id" value={submission.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div></td>
					</tr>
				{:else}<tr><td colspan="5">暂无待核验信用线索。</td></tr>{/each}
			</tbody>
		</table>
	</div>

	<div class="section-title"><h2>待审批管理员申请</h2><span class="tag">{data.pendingAdminRequests.length} 人</span></div>
	<div class="table-card">
		<table>
			<thead><tr><th>姓名</th><th>手机号</th><th>邮箱</th><th>申请时间</th><th>操作</th></tr></thead>
			<tbody>
				{#each data.pendingAdminRequests as request}
					<tr>
						<td><strong>{request.name}</strong></td><td>{request.phone || '—'}</td><td>{request.email || '—'}</td><td>{fmtDate(request.admin_requested_at)}</td>
						<td><div class="btn-row"><form method="POST" action="?/approveAdmin"><input type="hidden" name="id" value={request.id} /><button class="btn btn-primary btn-sm" type="submit">通过</button></form><form method="POST" action="?/rejectAdmin"><input type="hidden" name="id" value={request.id} /><button class="btn btn-danger btn-sm" type="submit">驳回</button></form></div></td>
					</tr>
				{:else}<tr><td colspan="5">暂无待审批管理员申请。</td></tr>{/each}
			</tbody>
		</table>
	</div>
</div>
