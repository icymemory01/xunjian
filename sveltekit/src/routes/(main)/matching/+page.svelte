<script>
	import { fmtQty, projectRemaining } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
</script>

<svelte:head><title>智能匹配 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">MATCHING</div>
			<h1>智能匹配</h1>
			<p>按材料品类、采购通道、质量等级和风险级别，把已核验项目与已核验货源放到同一张匹配清单里。</p>
		</div>
		<a class="btn btn-primary btn-md" href="/projects">查看项目大厅</a>
	</div>

	<div class="stat-grid">
		<div class="stat-box"><span class="value">{data.projects.length}</span><span class="label">已核验项目</span></div>
		<div class="stat-box"><span class="value">{data.suppliers}</span><span class="label">已核验供应商</span></div>
		<div class="stat-box"><span class="value">{data.offers}</span><span class="label">可匹配货源</span></div>
		<div class="stat-box"><span class="value">5</span><span class="label">匹配维度</span></div>
	</div>

	<div class="card-grid two">
		{#each data.projects as project}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag orange">{project.procurementType === 'urgent' ? '急售采购' : '普通采购'}</span>
					<span class="tag">{project.riskLevel === 'high' ? '高安全' : project.riskLevel === 'low' ? '低安全' : '一般安全'}</span>
					<span class="tag gray">待匹配 {fmtQty(projectRemaining(project))}</span>
				</div>
				<h3 style="margin-top:12px"><a href={'/projects/' + project.id}>{project.name}</a></h3>
				<p>{project.city} · {project.district} · {project.stage}</p>
				<div class="material-list" style="margin-top:12px">
					{#each project.materials as material}
						<div class="material-item">
							<div><strong>{material.category}</strong><small>{material.spec} · 需求 {fmtQty(material.quantity, material.unit)} · 已锁定 {fmtQty(material.locked || 0, material.unit)}</small></div>
							<span class="tag {material.matchCount ? 'green' : 'gray'}">{material.matchCount ? '可匹配 ' + material.matchCount + ' 条' : '暂无匹配'}</span>
						</div>
					{/each}
				</div>
				<div class="card-foot">
					<span>截止 {project.deadline || '—'}</span>
					<a href={'/projects/' + project.id}>查看匹配详情 →</a>
				</div>
			</article>
		{:else}
			<div class="empty">暂无已核验项目。</div>
		{/each}
	</div>
</div>
