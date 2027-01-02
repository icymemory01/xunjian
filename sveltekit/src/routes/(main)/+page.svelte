<script>
	import { fmtDate, fmtMoney, fmtNumber, fmtQty, projectRemaining, truncate } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();

	const riskLabel = { low: '低安全', medium: '一般安全', high: '高安全' };
	const typeLabel = { normal: '常规供货', urgent: '急售 / 急出' };
</script>

<div class="home-hero">
	<div class="container home-hero-inner">
		<div class="eyebrow">CONSTRUCTION SUPPLY NETWORK</div>
		<h1>让项目需求与建材供给<br /><em>更早遇见、更快对齐。</em></h1>
		<p>寻建把项目材料需求、已核验供应商、货源、报价与锁定进度放在同一条链路上；急售尾货单独成区，规则、证据和信用前置，减少反复询价与信息不对称。</p>
		<div class="hero-actions">
			<a class="btn btn-accent btn-lg" href="/projects">查看项目大厅</a>
			<a class="btn btn-on-dark btn-lg" href="/publish">发布项目需求</a>
		</div>
		<div class="hero-facts">
			<span>项目先核验后展示</span>
			<span>供应商资料核验</span>
			<span>急售与常规供货分流</span>
		</div>
	</div>
</div>

<div class="container">
	<div class="stat-grid">
		<div class="stat-box"><span class="value">{fmtNumber(data.stats.verified)}</span><span class="label">已核验项目</span></div>
		<div class="stat-box"><span class="value">{fmtNumber(data.stats.suppliers)}</span><span class="label">已核验供应商</span></div>
		<div class="stat-box"><span class="value">{fmtNumber(data.stats.urgent.active)}</span><span class="label">急售在售货源</span></div>
		<div class="stat-box"><span class="value">{fmtNumber(data.stats.companies)}</span><span class="label">信用档案企业</span></div>
	</div>

	<section class="page-section">
		<div class="section-title"><h2>火热项目</h2><a href="/projects">进入项目大厅 →</a></div>
		<div class="card-grid">
			{#each data.featuredProjects as project}
				<article class="svelte-card">
					<div class="tag-row">
						<span class="tag orange">{project.procurementType === 'urgent' ? '急售采购' : '普通采购'}</span>
						<span class="tag">{riskLabel[project.riskLevel] || '一般安全'}</span>
						{#if project.hot}<span class="tag red">火热</span>{/if}
					</div>
					<h3 style="margin-top:12px"><a href={'/projects/' + project.id}>{project.name}</a></h3>
					<p>{truncate(project.description || '项目描述待补充。', 96)}</p>
					<div class="meta">
						<span>{project.city} · {project.district}</span>
						<span>{project.stage}</span>
						<span>预算 <strong>¥{project.budgetWan} 万</strong></span>
					</div>
					<div class="meta" style="margin-top:8px">
						<span>材料 {project.materials?.length || 0} 项</span>
						<span>待匹配 <strong>{fmtQty(projectRemaining(project))}</strong></span>
					</div>
					<div class="card-foot">
						<span>截止 {fmtDate(project.deadline)}</span>
						<a href={'/projects/' + project.id}>查看详情 →</a>
					</div>
				</article>
			{:else}
				<div class="empty">暂时没有已核验项目。</div>
			{/each}
		</div>
	</section>

	<section class="page-section alt">
		<div class="section-title"><h2>精选供应商</h2><a href="/supply">查看货源大厅 →</a></div>
		<div class="card-grid">
			{#each data.featuredSuppliers as supplier}
				<article class="svelte-card">
					<div class="tag-row">
						<span class="tag green">已核验</span>
						<span class="tag">{supplier.city} · {supplier.district}</span>
					</div>
					<h3 style="margin-top:12px">{supplier.name}</h3>
					<p>{truncate(supplier.qualifications?.join(' / ') || '资质资料已提交，等待补充。', 80)}</p>
					<div class="meta">
						<span>服务区域 <strong>{supplier.serviceAreas?.join('、') || supplier.city}</strong></span>
					</div>
					<div class="card-foot">
						<span>可供品类 {supplier.offers?.length || 0} 项</span>
						<a href={'/supply?supplier=' + supplier.id}>查看货源 →</a>
					</div>
				</article>
			{:else}
				<div class="empty">暂时没有已核验供应商。</div>
			{/each}
		</div>
	</section>

	<section class="page-section">
		<div class="section-title"><h2>最新货源</h2><a href="/supply">全部货源 →</a></div>
		<div class="card-grid four">
			{#each data.featuredOffers as offer}
				<article class="svelte-card">
					<div class="tag-row">
						<span class="tag orange">{typeLabel[offer.listingType] || '常规供货'}</span>
						<span class="tag">质量 {offer.qualityGrade || 'B'}</span>
					</div>
					<h3 style="margin-top:12px">{offer.category}</h3>
					<p>{offer.spec} · {offer.supplierName}</p>
					<div class="meta">
						<span><strong>{fmtMoney(offer.price)}</strong></span>
						<span>可供 {fmtQty(offer.capacity)}</span>
					</div>
					<div class="card-foot">
						<span>{offer.supplierCity || '浙江'}</span>
						<a href="/supply">查看 →</a>
					</div>
				</article>
			{:else}
				<div class="empty">暂时没有已核验货源。</div>
			{/each}
		</div>
	</section>

	<section class="page-section alt">
		<div class="section-title"><h2>信用与风险</h2><a href="/credit">进入信用中心 →</a></div>
		<div class="home-credit">
			<div class="home-credit-panel">
				<h2>先看信用，再谈价格。</h2>
				<p>平台对供应商资料、质量证据与历史记录做人工核验；对举报线索和风险信息保留公示与追溯入口，核验不等于质量担保，交易仍需现场验货。</p>
				<div class="stat-row">
					<div><strong>{data.stats.chamberRecords}</strong><span>商会 / 协会记录</span></div>
					<div><strong>{data.stats.blacklist}</strong><span>黑名单公示</span></div>
				</div>
			</div>
			<div class="home-credit-list">
				{#each data.featuredCompanies as company}
					<div class="credit-line">
						<div><strong>{company.name}</strong><span>{company.city} · {company.type || '建材企业'}</span></div>
						<div><strong>{company.creditScore ?? '—'}</strong><span>信用分</span></div>
					</div>
				{:else}
					<div class="empty">暂无信用档案。</div>
				{/each}
			</div>
		</div>
	</section>
</div>
