<script>
	import { fmtDate, fmtQty, projectRemaining, truncate } from '#lib/format.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const riskLabel = { low: '低安全', medium: '一般安全', high: '高安全' };
</script>

<svelte:head><title>项目大厅 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">PROJECTS</div>
			<h1>项目大厅</h1>
			<p>先看已核验项目、材料缺口和采购通道，再决定是否报价或联系项目方。高安全项目自动屏蔽急售与经济型货源。</p>
		</div>
		<a class="btn btn-primary btn-md" href="/publish">发布项目需求</a>
	</div>

	<form class="filter-row" method="GET">
		<input name="q" type="search" value={data.filters.q} placeholder="搜索项目、材料、地区..." />
		<select name="city" aria-label="城市">
			<option value="">全部城市</option>
			{#each data.cities as city}<option value={city} selected={data.filters.city === city}>{city}</option>{/each}
		</select>
		<select name="category" aria-label="材料">
			<option value="">全部材料</option>
			{#each data.categories as category}<option value={category} selected={data.filters.category === category}>{category}</option>{/each}
		</select>
		<select name="procurementType" aria-label="采购通道">
			<option value="">全部通道</option>
			<option value="normal" selected={data.filters.procurementType === 'normal'}>普通采购</option>
			<option value="urgent" selected={data.filters.procurementType === 'urgent'}>急售采购</option>
		</select>
		<select name="riskLevel" aria-label="风险等级">
			<option value="">全部风险</option>
			<option value="low" selected={data.filters.riskLevel === 'low'}>低安全</option>
			<option value="medium" selected={data.filters.riskLevel === 'medium'}>一般安全</option>
			<option value="high" selected={data.filters.riskLevel === 'high'}>高安全</option>
		</select>
		<button class="btn btn-primary btn-sm" type="submit">筛选</button>
		<a class="btn btn-ghost btn-sm" href="/projects">重置</a>
	</form>

	<div class="section-title"><h2>共 {data.projects.length} 个项目</h2><span class="tag">{data.projects.length} 条结果</span></div>

	<div class="card-grid">
		{#each data.projects as project}
			<article class="svelte-card">
				<div class="tag-row">
					<span class="tag orange">{project.procurementType === 'urgent' ? '急售采购' : '普通采购'}</span>
					<span class="tag">{riskLabel[project.riskLevel] || '一般安全'}</span>
					{#if project.hot}<span class="tag red">火热</span>{/if}
				</div>
				<h3 style="margin-top:12px"><a href={'/projects/' + project.id}>{project.name}</a></h3>
				<p>{truncate(project.description || '项目描述待补充。', 100)}</p>
				<div class="meta">
					<span>{project.city} · {project.district}</span>
					<span>{project.stage}</span>
					<span>预算 <strong>¥{project.budgetWan} 万</strong></span>
				</div>
				<div class="meta" style="margin-top:8px">
					<span>材料 <strong>{project.materials?.length || 0}</strong> 项</span>
					<span>缺口 <strong>{fmtQty(projectRemaining(project))}</strong></span>
				</div>
				{#if project.tags?.length}
					<div class="tag-row" style="margin-top:10px">{#each project.tags as tag}<span class="tag gray">{tag}</span>{/each}</div>
				{/if}
				<div class="card-foot">
					<span>截止 {fmtDate(project.deadline)}</span>
					<a href={'/projects/' + project.id}>查看详情 →</a>
				</div>
			</article>
		{:else}
			<div class="empty" style="grid-column:1/-1">没有符合条件的项目。</div>
		{/each}
	</div>
</div>
